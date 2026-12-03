#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { imageTypes, audioTypes, videoTypes, esc, fixed, asset as resolve, normalizeVoice, lines, Narration, synthesize, mixdown, caption, marked } from './voiceover.mjs';

export const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const require = createRequire(path.join(root, 'package.json'));
const asset = relative => resolve(root, relative);
export const kinds = ['question', 'choice', 'term', 'lanes', 'steps', 'show', 'end'];

// Stroke icons (24×24, drawn for this template).
export const glyphs = {
  play: '<circle cx="12" cy="12" r="9"/><path d="m10 8.5 5.5 3.5-5.5 3.5z"/>',
  check: '<path d="m4 12.5 5.5 5.5L20 6.5"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h6v16H6a2 2 0 0 0-2 2zM20 5a2 2 0 0 0-2-2h-6v16h6a2 2 0 0 1 2 2z"/>',
  rocket: '<path d="M12 3c4 2.5 5 7 4 11H8c-1-4 0-8.500 4-11zM8 14l-3 3 3 1M16 14l3 3-3 1M10.500 18l1.500 3 1.500-3"/><circle cx="12" cy="9" r="1.6"/>',
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0M16 5.200a3.200 3.200 0 0 1 0 5.600M17.500 14.200A6 6 0 0 1 21 20"/>',
  loop: '<path d="M20 12a8 8 0 0 1-14 5.300M4 12a8 8 0 0 1 14-5.300"/><path d="M18 3v4h-4M6 21v-4h4"/>',
  sprout: '<path d="M12 21v-9M12 12c0-4-3-6-7-6 0 4 3 6 7 6zM12 15c0-3 2.500-5 6-5 0 3-2.500 5-6 5z"/>',
  flag: '<path d="M6 21V4M6 5h11l-2.500 3.500L17 12H6"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 10.900c.6.5 1 1.300 1 2.100h5c0-.8.4-1.600 1-2.100A6 6 0 0 0 12 3z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M5.600 18.400l2.100-2.100M16.300 7.700l2.100-2.100"/>',
  megaphone: '<path d="M4 10v4h3l8 4V6l-8 4zM18 9.500a3.500 3.500 0 0 1 0 5M8 14v5h3v-3.500"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.200"/>',
  star: '<path d="m12 3 2.700 5.600 6.100.8-4.500 4.300 1.100 6.100L12 16.900 6.600 19.800l1.100-6.100L3.200 9.400l6.100-.8z"/>',
  code: '<path d="m8 7-5 5 5 5M16 7l5 5-5 5"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M14.500 9c-.5-1-1.400-1.500-2.500-1.500-1.500 0-2.500.9-2.500 2.100 0 3 5.200 1.500 5.200 4.500 0 1.300-1.100 2.300-2.700 2.300-1.300 0-2.300-.6-2.800-1.700M12 5.800v12.400"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.500h8M8 12.500h5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.500 2"/>'
};

const defaults = {
  voice: { speaker: 'Daniel', rate: 170, gap: 0.16, volume: 1 },
  music: { file: '', volume: 0.5, bed: true },
  sfx: true,
  colors: { night: '#000000', line: '#FFFFFF' },
  scenes: []
};

const hex = /^#[0-9a-f]{6}$/i;
function text(value, max, label, optional = false) {
  if (optional && (value === undefined || value === '')) return '';
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error(label + ' must be text up to ' + max + ' characters.');
  return value;
}
function titleLines(value, label, optional = false) {
  if (optional && (value === undefined || value === '')) return [];
  const list = Array.isArray(value) ? value : [value];
  if (!list.length || list.length > 3) throw new Error(label + ' must be 1–3 lines.');
  list.forEach((line, i) => text(line, 28, label + '[' + i + ']'));
  return list;
}
function glyph(value, label, optional = false) {
  if (optional && (value === undefined || value === '')) return '';
  if (!(value in glyphs)) throw new Error(label + ' must be one of ' + Object.keys(glyphs).join(', ') + '.');
  return value;
}
function levels(value, min, max, label) {
  if (!Array.isArray(value) || value.length < min || value.length > max || value.some(v => !Number.isFinite(v) || v < 0 || v > 1)) throw new Error(label + ' must list ' + min + '–' + max + ' numbers from 0 to 1.');
  return value;
}
// What a frame can hold: a curve or bars drawn from 0–1 values, a line icon, or a few big characters.
function visual(value, label) {
  if (!value || typeof value !== 'object') throw new Error(label + ' needs a visual: { "type": "curve" | "bars" | "glyph" | "text", … }.');
  if (value.type === 'curve') return { type: 'curve', values: levels(value.values, 2, 16, label + '.values') };
  if (value.type === 'bars') return { type: 'bars', values: levels(value.values, 2, 10, label + '.values') };
  if (value.type === 'glyph') return { type: 'glyph', glyph: glyph(value.glyph, label + '.glyph') };
  if (value.type === 'text') return { type: 'text', text: text(value.text, 10, label + '.text') };
  throw new Error(label + '.type must be curve, bars, glyph or text.');
}

export function readConfig(file = path.join(root, 'template.json')) { return normalizeConfig(JSON.parse(fs.readFileSync(file, 'utf8'))); }
export function normalizeConfig(input) {
  if (!input || typeof input !== 'object') throw new Error('template.json must be an object.');
  const c = { ...defaults, ...input, voice: { ...defaults.voice, ...input.voice }, music: { ...defaults.music, ...input.music }, colors: { ...defaults.colors, ...input.colors } };
  normalizeVoice(c.voice);
  if (c.music.file && !audioTypes.concat(videoTypes).includes(path.extname(c.music.file).toLowerCase())) throw new Error('music.file must be an audio file.');
  if (!Number.isFinite(c.music.volume) || c.music.volume < 0 || c.music.volume > 1) throw new Error('music.volume must be 0–1.');
  if (typeof c.music.bed !== 'boolean') throw new Error('music.bed must be true or false.');
  if (typeof c.sfx !== 'boolean') throw new Error('sfx must be true or false.');
  for (const color of Object.values(c.colors)) if (!hex.test(color)) throw new Error('Colours must be #RRGGBB: ' + color);
  if (!Array.isArray(c.scenes) || c.scenes.length < 2 || c.scenes.length > 14) throw new Error('scenes must list 2–14 scenes.');
  c.scenes = c.scenes.map((s, i) => {
    const at = 'scenes[' + i + ']';
    if (!s || !kinds.includes(s.kind)) throw new Error(at + '.kind must be one of ' + kinds.join(', ') + '.');
    const out = { kind: s.kind, say: lines(s.say, at + '.say'), background: s.background || '' };
    if (out.background && !hex.test(out.background)) throw new Error(at + '.background must be #RRGGBB.');
    if (s.kind === 'question') Object.assign(out, { title: titleLines(s.title, at + '.title'), glyph: glyph(s.glyph, at + '.glyph', true) });
    if (s.kind === 'choice') {
      if (!Array.isArray(s.options) || s.options.length !== 2) throw new Error(at + '.options must list exactly two options.');
      out.options = s.options.map((o, k) => ({ label: text(o.label, 18, at + '.options[' + k + '].label'), note: text(o.note, 44, at + '.options[' + k + '].note', true), visual: visual(o.visual, at + '.options[' + k + '].visual') }));
      if (s.answer !== undefined && s.answer !== 0 && s.answer !== 1) throw new Error(at + '.answer must be 0 or 1 (leave it out to compare without picking).');
      out.answer = s.answer;
    }
    if (s.kind === 'term') Object.assign(out, { word: titleLines(s.word, at + '.word'), sub: text(s.sub, 60, at + '.sub', true) });
    if (s.kind === 'lanes') {
      if (!Array.isArray(s.lanes) || s.lanes.length < 2 || s.lanes.length > 3) throw new Error(at + '.lanes must list 2–3 lanes.');
      out.lanes = s.lanes.map((lane, k) => {
        const where = at + '.lanes[' + k + ']';
        if (lane.end !== undefined && !['fade', 'flag'].includes(lane.end)) throw new Error(where + '.end must be fade or flag.');
        return { label: text(lane.label, 30, where + '.label'), hops: levels(lane.hops, 2, 16, where + '.hops'), end: lane.end || '' };
      });
    }
    if (s.kind === 'steps') {
      if (!Array.isArray(s.items) || s.items.length < 2 || s.items.length > 5) throw new Error(at + '.items must list 2–5 steps.');
      out.title = titleLines(s.title, at + '.title', true);
      out.items = s.items.map((item, k) => ({ glyph: glyph(item.glyph, at + '.items[' + k + '].glyph'), label: text(item.label, 22, at + '.items[' + k + '].label'), note: text(item.note, 40, at + '.items[' + k + '].note', true) }));
    }
    if (s.kind === 'show') Object.assign(out, { title: titleLines(s.title, at + '.title', true), visual: visual(s.visual, at + '.visual'), note: text(s.note, 60, at + '.note', true), frame: s.frame !== false });
    if (s.kind === 'end') {
      out.brand = text(s.brand, 24, at + '.brand');
      out.logo = s.logo || '';
      if (out.logo && !imageTypes.includes(path.extname(out.logo).toLowerCase())) throw new Error(at + '.logo must be an image (.png, .svg, .jpg, .webp).');
      out.tagline = text(s.tagline, 60, at + '.tagline', true);
      if (!Array.isArray(s.contact) || !s.contact.length || s.contact.length > 3) throw new Error(at + '.contact must list 1–3 lines (a link, an email, a handle).');
      out.contact = s.contact.map((line, k) => text(line, 48, at + '.contact[' + k + ']'));
    }
    return out;
  });
  if (c.scenes.at(-1).kind !== 'end' || c.scenes.filter(s => s.kind === 'end').length !== 1) throw new Error('The last scene, and only the last, must be the end card (kind "end").');
  return c;
}

// The built-in music when no file is given: a slow, low minor pad that swells once per bar, with a faint high note
// on each chord change. Cached by length.
function musicBed(duration) {
  const bar = 4.8, chords = [[110, 164.81, 220, 261.63], [87.31, 174.61, 220, 261.63], [130.81, 196, 261.63, 329.63], [98, 196, 246.94, 293.66]];
  const voice = f => `sin(2*PI*${f}*t)+sin(2*PI*${(f * 1.004).toFixed(3)}*t)`;
  const at = k => `eq(floor(mod(t\\,${4 * bar})/${bar})\\,${k})`;
  const pad = chords.map((ch, k) => `${at(k)}*(${ch.map(voice).join('+')}+1.8*sin(2*PI*${(ch[0] / 2).toFixed(2)}*t))`).join('+');
  const bell = chords.map((ch, k) => `${at(k)}*sin(2*PI*${(ch[3] * 2).toFixed(2)}*t)`).join('+');
  const full = `0.04*pow(sin(PI*mod(t\\,${bar})/${bar})\\,0.5)*(${pad})+0.03*exp(-2.2*mod(t\\,${bar}))*(${bell})`;
  const relative = 'assets/voice/bed-' + createHash('sha1').update(full + duration.toFixed(2)).digest('hex').slice(0, 12) + '.m4a', target = path.join(root, relative);
  if (fs.existsSync(target)) return relative;
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const result = spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-f', 'lavfi', '-i', `aevalsrc=${full}|${full}:s=48000:d=${(duration + 0.5).toFixed(2)}`,
    '-af', 'lowpass=f=2400,aecho=0.8:0.6:240|480:0.25|0.14,afade=t=in:d=1.5', '-t', (duration + 0.5).toFixed(2), '-c:a', 'aac', '-b:a', '160k', target + '.tmp.m4a'], { encoding: 'utf8' });
  if (result.error || result.status !== 0) throw new Error('ffmpeg could not generate the music bed. ' + (result.stderr || ''));
  fs.renameSync(target + '.tmp.m4a', target);
  return relative;
}

// Drawings are background images: a timed clip should hold plain content, not nested <svg> or <img>.
const svg = (w, h, inner, color, stroke = 5) => "url('data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" fill="none" stroke="' + color
  + '" stroke-width="' + stroke + '" stroke-linecap="round" stroke-linejoin="round">' + inner + '</svg>') + "')";
const r1 = n => Math.round(n * 10) / 10;
// A smooth line through the points (Catmull-Rom as cubic Béziers).
function smooth(points) {
  let d = 'M' + points[0].map(r1);
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i - 1] || points[i], b = points[i], c = points[i + 1], e = points[i + 2] || c;
    d += 'C' + [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6, c[0], c[1]].map(r1);
  }
  return d;
}
// A bouncing ball's trace: one parabola per hop, wider for higher hops, flat where the height is 0.
export function hopPath(hops, width, base, rise) {
  const weights = hops.map(h => 0.35 + Math.sqrt(h)), total = weights.reduce((a, b) => a + b, 0);
  let x = 0, d = 'M0,' + base;
  const parts = hops.map((h, i) => {
    const w = width * weights[i] / total, to = x + w;
    d += h ? 'Q' + r1(x + w / 2) + ',' + r1(base - 2 * h * rise) + ' ' + r1(to) + ',' + base : 'L' + r1(to) + ',' + base;
    x = to;
    return { w: Number((weights[i] / total).toFixed(4)), h: Math.round(h * rise) };
  });
  return { d, parts };
}

export function build(input = readConfig(), { write = true } = {}) {
  const config = normalizeConfig(input), line = config.colors.line;
  const narration = new Narration(root, config.voice);
  const scenes = [], anims = [];
  const anim = (t, sel, kind, extra = {}) => anims.push({ t: Number(t.toFixed(3)), sel, kind, ...extra });
  const say = list => list.map(l => narration.say(l, { scene: scenes.length }));
  // Close the scene after its last line (plus a beat), or after the minimum it needs to play out.
  const close = (start, spoken, { tail = 0.35, min = 0 } = {}) => {
    const end = Math.max(spoken.length ? spoken.at(-1).end + tail : start, start + min);
    narration.t = end;
    return end;
  };
  const glyphImage = name => svg(24, 24, glyphs[name], line, 1.6);
  const title = (id, list, top) => list.length ? '<span class="box title" style="top:' + top + 'px">' + list.map((l, i) => '<span id="' + id + '-h' + i + '" class="title-line">' + marked(l, 'thin') + '</span>').join('') + '</span>' : '';
  const titleIn = (id, list, t) => list.forEach((_, i) => anim(t + i * 0.16, '#' + id + '-h' + i, 'blur'));
  // Draws a visual into a w×h box and plays it from t over d seconds.
  const draw = (v, id, w, h, t, d) => {
    if (v.type === 'curve') {
      const pad = 44, pts = v.values.map((y, i) => [pad + i * (w - 2 * pad) / (v.values.length - 1), h - pad - y * (h - 2 * pad)]);
      anim(t, '#' + id, 'wipe', { d });
      return '<span class="axis" style="left:' + pad + 'px;top:' + (h - pad) + 'px;width:' + (w - 2 * pad) + 'px"></span><span id="' + id + '" class="drawing glow" style="background-image:' + svg(w, h, '<path d="' + smooth(pts) + '"/>', line, 6) + '"></span>';
    }
    if (v.type === 'bars') {
      const pad = 56, room = h - 2 * pad;
      return '<span class="bars" style="left:' + pad + 'px;top:' + pad + 'px;width:' + (w - 2 * pad) + 'px;height:' + room + 'px">' + v.values.map((y, i) => {
        anim(t + d * 0.8 * i / v.values.length, '#' + id + '-b' + i, 'grow');
        return '<i id="' + id + '-b' + i + '" class="bar" style="height:' + Math.max(6, Math.round(y * room)) + 'px"></i>';
      }).join('') + '</span>';
    }
    if (v.type === 'glyph') { anim(t, '#' + id, 'pop'); return '<span id="' + id + '" class="drawing glow glyph" style="background-image:' + glyphImage(v.glyph) + '"></span>'; }
    anim(t, '#' + id, 'blur');
    return '<span id="' + id + '" class="big glow">' + esc(v.text) + '</span>';
  };

  config.scenes.forEach(s => {
    const id = 's' + scenes.length, start = narration.t;
    let html = '', end;
    if (s.kind === 'question') { // The icon holds the first line (and is the thumbnail when the video opens on it); the question replaces it on the next.
      narration.wait(0.2);
      const spoken = say(s.say), ask = spoken[1] ? spoken[1].start : s.glyph ? start + 1 : start + 0.1;
      if (s.glyph) {
        if (scenes.length) anim(start + 0.08, '#' + id + '-g', 'pop'); anim(ask, '#' + id + '-g', 'hide'); narration.sound('click', start + 0.1);
        html += '<span id="' + id + '-g" class="box q-glyph glow" style="background-image:' + glyphImage(s.glyph) + '"></span>';
      }
      titleIn(id, s.title, ask); narration.sound('whoosh', ask);
      html += title(id, s.title, 720);
      end = close(start, spoken, { tail: 0.4, min: ask + 1.6 - start });
    }
    if (s.kind === 'choice') { // Two framed options, one per line; the last line gives the answer away.
      narration.wait(0.15);
      const spoken = say(s.say), picks = s.answer !== undefined;
      const shown = [spoken[0] ? spoken[0].start : start + 0.2, spoken[1] ? spoken[1].start : (spoken[0] ? spoken[0].end : start + 0.9)];
      const verdict = picks && spoken.length >= 3 ? spoken.at(-1) : null;
      const revealAt = verdict ? verdict.start + verdict.seconds * 0.5 : (spoken.length ? spoken.at(-1).end : shown[1] + 1.4) + 0.25;
      s.options.forEach((o, k) => {
        const top = 200 + k * 620, t = k ? shown[1] : start + 0.05, spell = spoken[k] ? spoken[k].seconds * 0.85 : 1.1;
        anim(t, '#' + id + '-l' + k, 'rise'); anim(t + 0.05, '#' + id + '-f' + k, 'frame'); narration.sound('tick', t + 0.05);
        if (o.note) anim(shown[k] + spell * 0.6, '#' + id + '-n' + k, 'fade');
        html += '<span id="' + id + '-o' + k + '" class="box option" style="top:' + top + 'px"><span id="' + id + '-l' + k + '" class="label">' + esc(o.label) + '</span>'
          + '<span id="' + id + '-f' + k + '" class="frame">' + draw(o.visual, id + '-v' + k, 620, 380, shown[k] + 0.15, spell) + '</span>'
          + (o.note ? '<span id="' + id + '-n' + k + '" class="note">' + esc(o.note) + '</span>' : '') + '</span>';
      });
      anim(start + 0.3, '#' + id + '-rule', 'stretch');
      html += '<span id="' + id + '-rule" class="box rule"></span>';
      if (picks) {
        anim(revealAt, '#' + id + '-o' + (1 - s.answer), 'defocus'); anim(revealAt, '#' + id + '-tick', 'pop'); narration.sound('ding', revealAt);
        html += '<span id="' + id + '-tick" class="box tick glow" style="top:' + (385 + s.answer * 620) + 'px;background-image:' + svg(24, 24, glyphs.check, line, 3) + '"></span>';
      }
      end = close(start, spoken, { tail: 0.5, min: (picks ? revealAt + 1.1 : shown[1] + 1.6) - start });
    }
    if (s.kind === 'term') { // The name of the idea, inside a frame that draws itself.
      narration.wait(0.15);
      const spoken = say(s.say), at = spoken[0] ? spoken[0].start + spoken[0].seconds * 0.3 : start + 0.4;
      anim(start + 0.05, '#' + id + '-f', 'frame'); narration.sound('whoosh', start + 0.05);
      s.word.forEach((_, i) => anim(at + i * 0.16, '#' + id + '-w' + i, 'blur'));
      if (s.sub) anim(at + 0.6, '#' + id + '-sub', 'fade');
      html += '<span id="' + id + '-f" class="box frame term-frame">' + s.word.map((w, i) => '<span id="' + id + '-w' + i + '" class="term-word glow">' + esc(w) + '</span>').join('') + '</span>'
        + (s.sub ? '<span id="' + id + '-sub" class="box sub">' + esc(s.sub) + '</span>' : '');
      end = close(start, spoken, { tail: 0.45, min: at + 1.6 - start });
    }
    if (s.kind === 'lanes') { // Bouncing balls race side by side: one trace per lane, all on the same clock.
      narration.wait(0.15);
      const spoken = say(s.say), from = (spoken[0] ? spoken[0].start : start + 0.3) + 0.25, d = Math.max(3, (spoken.length ? spoken.at(-1).end : from + 4) - from);
      const block = s.lanes.length === 2 ? 450 : 350, first = s.lanes.length === 2 ? 300 : 220, width = 840, base = 180, rise = 150;
      s.lanes.forEach((lane, k) => {
        const path = hopPath(lane.hops, width, base, rise), lid = id + '-k' + k;
        anim(start + 0.05 + k * 0.12, '#' + lid + '-label', 'fade');
        anim(from, '#' + lid + '-trace', 'wipe', { d, ease: 'none' }); anim(from - 0.2, '#' + lid + '-ball', 'fade');
        anim(from, '#' + lid + '-ball', 'ball', { d, x: width, hops: path.parts });
        if (lane.end === 'fade') { anim(from + d, '#' + lid + '-ball', 'fadeout'); anim(from + d, '#' + lid + '-trace', 'dim'); }
        if (lane.end === 'flag') { anim(from + d - 0.15, '#' + lid + '-flag', 'pop'); narration.sound('ding', from + d - 0.1); }
        html += '<span class="box lane" style="top:' + (first + k * block) + 'px"><span id="' + lid + '-label" class="lane-label">' + esc(lane.label) + '</span>'
          + '<span class="lane-track"><span class="lane-base"></span><span id="' + lid + '-trace" class="drawing" style="background-image:' + svg(width, 200, '<path d="' + path.d + '"/>', line, 3) + '"></span>'
          + '<i id="' + lid + '-ball" class="ball"></i>' + (lane.end === 'flag' ? '<i id="' + lid + '-flag" class="flag" style="background-image:' + svg(24, 24, '<path d="M6 21V4"/><path d="M6 5h11l-2.5 3.5L17 12H6z" fill="' + line + '"/>', line, 1.8) + '"></i>' : '')
          + '</span></span>';
      });
      end = close(start, spoken, { tail: 0.6, min: from + d + 1 - start });
    }
    if (s.kind === 'steps') { // A short list that builds down the screen, one step per line (earlier lines are the lead-in).
      narration.wait(0.15);
      const spoken = say(s.say), n = s.items.length, top = s.title.length ? 240 + s.title.length * 90 + 80 : 300, gap = Math.min(250, (1360 - top) / n);
      const lead = Math.max(0, spoken.length - n), span = spoken.length ? [spoken[0].start, spoken.at(-1).end] : [start + 0.3, start + 0.3 + n * 0.9];
      const times = s.items.map((_, i) => spoken.length >= n ? spoken[lead + i].start + 0.1 : span[0] + (span[1] - span[0]) * i / n);
      titleIn(id, s.title, start + 0.05);
      html += title(id, s.title, 240);
      s.items.forEach((item, i) => {
        const y = top + i * gap, t = times[i];
        anim(t, '#' + id + '-i' + i, 'pop'); anim(t + 0.08, '#' + id + '-t' + i, 'rise'); narration.sound('pop', t, 0.7);
        if (i) anim(t - 0.25, '#' + id + '-c' + i, 'unroll');
        html += (i ? '<i id="' + id + '-c' + i + '" class="link" style="top:' + (y - gap + 136) + 'px;height:' + (gap - 152) + 'px"></i>' : '')
          + '<span id="' + id + '-i' + i + '" class="box step-icon glow" style="top:' + y + 'px;background-image:' + glyphImage(item.glyph) + '"></span>'
          + '<span id="' + id + '-t' + i + '" class="box step-text" style="top:' + (y + (item.note ? 4 : 26)) + 'px"><span class="step-label">' + esc(item.label) + '</span>' + (item.note ? '<span class="step-note">' + esc(item.note) + '</span>' : '') + '</span>';
      });
      end = close(start, spoken, { tail: 0.5, min: times.at(-1) + 1.3 - start });
    }
    if (s.kind === 'show') { // One drawing, with a heading above and a note below.
      narration.wait(0.15);
      const spoken = say(s.say), from = spoken[0] ? spoken[0].start + 0.1 : start + 0.3, d = Math.max(1.2, (spoken.length ? spoken.at(-1).end : from + 1.6) - from - 0.2);
      titleIn(id, s.title, start + 0.05); if (s.frame) { anim(start + 0.1, '#' + id + '-f', 'frame'); narration.sound('whoosh', start + 0.1); }
      if (s.note) anim(from + d * 0.7, '#' + id + '-note', 'fade');
      html += title(id, s.title, 280) + '<span id="' + id + '-f" class="box ' + (s.frame ? 'frame ' : '') + 'show-frame">' + draw(s.visual, id + '-v', 760, 520, from, d) + '</span>'
        + (s.note ? '<span id="' + id + '-note" class="box sub show-note">' + esc(s.note) + '</span>' : '');
      end = close(start, spoken, { tail: 0.5, min: from + d + 0.6 - start });
    }
    if (s.kind === 'end') { // Logo (or the name set as a wordmark), a line, and where to reach the team.
      narration.wait(0.2);
      const spoken = say(s.say), top = s.logo ? 740 : 600;
      anim(start + 0.1, '#' + id + '-brand', 'blur'); narration.sound('whoosh', start + 0.1);
      if (s.logo) { asset(s.logo); anim(start + 0.05, '#' + id + '-logo', 'pop'); html += '<span id="' + id + '-logo" class="box logo" style="background-image:url(\'' + esc(s.logo) + '\')"></span>'; }
      if (s.tagline) anim(start + 0.6, '#' + id + '-tag', 'fade');
      s.contact.forEach((_, i) => anim(start + 1 + i * 0.18, '#' + id + '-c' + i, 'rise'));
      html += '<span id="' + id + '-brand" class="box brand glow" style="top:' + top + 'px">' + esc(s.brand) + '</span>'
        + (s.tagline ? '<span id="' + id + '-tag" class="box sub" style="top:' + (top + 190) + 'px">' + esc(s.tagline) + '</span>' : '')
        + '<span class="box contacts" style="top:' + (top + 330) + 'px">' + s.contact.map((c, i) => '<span id="' + id + '-c' + i + '" class="contact">' + esc(c) + '</span>').join('') + '</span>';
      end = close(start, spoken, { tail: 1.4, min: 3.4 });
    }
    scenes.push({ id, kind: s.kind, background: s.background || config.colors.night, start, end, html });
  });

  const duration = scenes.at(-1).end;
  // Captions: each line stays up until the next one starts (or its scene ends).
  const spoken = narration.spoken, reveals = [];
  const captions = spoken.map((entry, i) => {
    const next = spoken[i + 1], until = next && next.scene === entry.scene ? next.start : scenes[entry.scene].end;
    const cap = caption('cap' + i, entry);
    reveals.push(...cap.reveals);
    return '<div id="cap' + i + '" class="cap clip" data-start="' + fixed(entry.start) + '" data-duration="' + fixed(until - entry.start) + '" data-track-index="3">' + cap.html + '</div>';
  });
  if (narration.pending.length) { synthesize(root, config.voice, narration.pending); return build(input, { write }); }
  const music = config.music.file ? config.music : config.music.bed && config.music.volume > 0 ? { file: musicBed(duration), volume: config.music.volume } : {};
  const mix = mixdown(narration, duration, { sfx: config.sfx, music });
  const tokens = {
    DURATION: fixed(duration), PLAN: JSON.stringify({ duration, anims, reveals }), NIGHT: config.colors.night, LINE: line,
    SCENES: scenes.map(s => '    <div id="' + s.id + '" class="scene ' + s.kind + (s.background === config.colors.night ? '' : ' tinted') + ' clip" style="background:' + s.background + '" data-start="' + fixed(s.start) + '" data-duration="' + fixed(s.end - s.start) + '" data-track-index="1">' + s.html + '</div>').join('\n'),
    CAPTIONS: captions.join('\n'),
    AUDIO: mix ? '<audio id="soundtrack" class="clip" src="' + esc(mix) + '" data-start="0" data-duration="' + fixed(duration) + '" data-track-index="5" data-volume="1" preload="auto"></audio>' : ''
  };
  const html = fs.readFileSync(path.join(root, 'scripts/line-lesson.html'), 'utf8').replace(/\{\{([A-Z_]+)\}\}/g, (_, name) => {
    if (!(name in tokens)) throw new Error('Unknown template field ' + name); return String(tokens[name]);
  });
  const metadata = { duration, width: 1080, height: 1920, scenes: scenes.map(s => ({ kind: s.kind, start: s.start, end: s.end })), lines: spoken.length, soundtrack: mix };
  if (!write) return { config, metadata, html };
  fs.mkdirSync(path.join(root, 'assets/vendor'), { recursive: true });
  fs.copyFileSync(require.resolve('gsap/dist/gsap.min.js'), path.join(root, 'assets/vendor/gsap.min.js'));
  fs.writeFileSync(path.join(root, 'index.html.tmp'), html);
  fs.renameSync(path.join(root, 'index.html.tmp'), path.join(root, 'index.html'));
  console.log('Built line-lesson: ' + duration.toFixed(2) + 's, ' + scenes.length + ' scenes, ' + spoken.length + ' voice lines.');
  return { config, metadata, html };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values, positionals } = parseArgs({ allowPositionals: true, options: { config: { type: 'string' } } });
    if ((positionals[0] || 'build') !== 'build') throw new Error('Usage: node scripts/build.mjs [build] [--config file.json]');
    build(readConfig(values.config ? path.resolve(values.config) : undefined));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
