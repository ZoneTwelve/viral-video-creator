#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const require = createRequire(path.join(root, 'package.json'));
export const kinds = ['stat', 'hello', 'lines', 'roll', 'cards', 'pair', 'list', 'count', 'wall', 'sign', 'clip'];
const imageTypes = ['.jpg', '.jpeg', '.png', '.webp'], videoTypes = ['.mp4', '.mov', '.m4v', '.webm'], audioTypes = ['.mp3', '.m4a', '.wav', '.aac'];
const fontWeights = [400, 700, 900];
// Small drawn tiles (a colour and a glyph) for sources, platforms and file formats; no third-party logo files are shipped.
// A third entry is the glyph used when the film is not in Chinese.
export const icons = {
  web: ['www', '#2F6BFF'], podcast: ['◉', '#8E44EC'], note: ['✎', '#F2A900'], pdf: ['PDF', '#E5352B'], word: ['W', '#2B5FC7'], md: ['M↓', '#2A2B30'], ppt: ['P', '#E0572B'],
  video: ['▶', '#7B5CF0'], html: ['&lt;/&gt;', '#F08A1D'], image: ['▣', '#D6477A'], srt: ['SRT', '#3A8F6B'], card: ['▤', '#0FA3B1'], wechat: ['微', '#07C160', 'We'], youtube: ['▶', '#E62117'], tiktok: ['♪', '#111318'], douyin: ['♪', '#161823'],
  instagram: ['◎', '#D6307A'], x: ['𝕏', '#111318'], reddit: ['r/', '#FF4500'], bilibili: ['bili', '#FB7299'], xiaohongshu: ['小红书', '#FF2442', 'RED'], threads: ['@', '#101010'], linkedin: ['in', '#0A66C2']
};
// A config is checked once: build() accepts a raw or an already checked one.
const checked = Symbol('checked');

const defaults = {
  language: 'zh-CN',
  // portrait is 1080×1920; landscape lays the same scenes out on 1920×1080 (scripts/landscape.css and `wide` in build()).
  format: 'portrait',
  // YouMind's own dark and light interface backgrounds, with the reference's blue as the one accent.
  colors: { dark: '#141414', light: '#F7F7F7', accent: '#214FFD' },
  brand: 'YouMind',
  // SVG files used in place of the brand name: the wordmark (header and sign-off) and the mark (the tile that ends a roll).
  logo: { wordmark: 'assets/brand/youmind-logo.svg', mark: 'assets/brand/youmind-mark.svg' },
  // beats: the seconds at which the track hits (its onsets). Scene cuts and every change inside a scene move onto them.
  music: { file: '', volume: 1, beats: [] },
  scenes: []
};

export const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const fixed = value => Number(value).toFixed(3).replace(/0+$/, '').replace(/\.$/, '');

function text(value, max, label, optional = false) {
  if (optional && (value === undefined || value === '')) return '';
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error(label + ' must be text up to ' + max + ' characters.');
  return value;
}
function list(value, min, max, label) {
  if (!Array.isArray(value) || value.length < min || value.length > max) throw new Error(label + ' must list ' + min + '–' + max + ' items.');
  return value;
}
export function asset(file, types, label) {
  if (typeof file !== 'string' || !types.includes(path.extname(file).toLowerCase())) throw new Error(label + ' must be a file of type ' + types.join(', ') + '.');
  const full = path.resolve(root, file);
  if (!full.startsWith(root + path.sep) || !fs.existsSync(full)) throw new Error(label + ' was not found in the template folder: ' + file);
  return file;
}

// Widths are estimated here, so a line is sized to fit before the page lays out.
const wide = ch => /[⺀-鿿豈-﫿＀-￯　-〿]/.test(ch);
export function measure(value) {
  let em = 0;
  for (const ch of value) em += wide(ch) ? 0.97 : ch === ' ' ? 0.24 : /[·.,:;!|'’、il1]/.test(ch) ? 0.28 : /[A-Z0-9+]/.test(ch) ? 0.64 : 0.54;
  return em;
}
export const fit = (value, base, max) => Math.max(24, Math.min(base, Math.floor(max / measure(value))));
// A line of display type. `dot` ends it on the accent square (or colours its own full stop's place).
const line = (value, size, { id, dot = false, cls = '' } = {}) =>
  '<span' + (id ? ' id="' + id + '"' : '') + ' class="t' + (cls ? ' ' + cls : '') + '" style="font-size:' + size + 'px">' + esc(dot ? value.replace(/[。.]$/, '') : value) + (dot ? '<i class="sq"></i>' : '') + '</span>';

// The glyphs of a wordmark, left to right, each with the <path> data that draws it. A <path> is one glyph or part of
// one (the dot of an i): parts that overlap by more than a unit are joined. Glyphs are shown whole, one at a time, so a
// letter is never sliced, even where two letters overlap (the arm of a Y over an o).
export function glyphs(svg) {
  const size = { M: 2, L: 2, C: 6, S: 4, Q: 4, T: 2, H: 1, V: 0, A: 7, Z: 0 }, parts = [];
  for (const [, d] of svg.matchAll(/ d="([^"]+)"/g)) {
    if (/[a-z]/.test(d.replace(/e-?\d/g, ''))) throw new Error('logo.wordmark must use absolute path commands.');
    const tokens = d.match(/[A-Z]|-?\d*\.?\d+(?:e-?\d+)?/g), xs = [];
    for (let i = 0, cmd = 'M'; i < tokens.length;) {
      if (/[A-Z]/.test(tokens[i])) { cmd = tokens[i++]; continue; }
      if (cmd === 'V') { i++; continue; }
      const values = tokens.slice(i, i + size[cmd]).map(Number);
      i += size[cmd];
      if (cmd === 'H') xs.push(values[0]); else if (cmd === 'A') xs.push(values[5]); else values.forEach((v, k) => { if (k % 2 === 0) xs.push(v); });
    }
    parts.push({ from: Math.min(...xs), to: Math.max(...xs), paths: [d] });
  }
  parts.sort((a, b) => a.from - b.from);
  const out = [];
  for (const part of parts) {
    const last = out.at(-1);
    if (last && last.to - part.from > 1) { last.to = Math.max(last.to, part.to); last.paths.push(...part.paths); } else out.push(part);
  }
  return out;
}

export function readConfig(file = path.join(root, 'template.json')) {
  return normalizeConfig(JSON.parse(fs.readFileSync(file, 'utf8')));
}

// An item is a name, optionally with one of the drawn icons.
function named(value, max, label) {
  const v = typeof value === 'string' ? { name: value } : value;
  if (v?.icon !== undefined && !(v.icon in icons)) throw new Error(label + '.icon must be one of ' + Object.keys(icons).join(', ') + '.');
  return { name: text(v?.name, max, label + '.name'), icon: v.icon ?? '' };
}
// Explicit moments (seconds from the start of the film) for a scene's changes, in place of the ones the build would pick.
// `count` null takes any length (checked later); `together` lets two changes share a moment.
function moments(value, count, label, together = false) {
  if (value === undefined) return null;
  if (!Array.isArray(value) || (count !== null && value.length !== count) || value.some((t, k) => !Number.isFinite(t) || (k && (together ? t < value[k - 1] : t <= value[k - 1]))))
    throw new Error(label + ' must list ' + (count ?? 'the') + ' rising times in seconds.');
  return value;
}
// A picture or a piece of footage, and where in the footage to start.
function media(s, label, optional) {
  s.media = optional && !s.media ? '' : asset(s.media, imageTypes.concat(videoTypes), label + '.media');
  s.mediaStart = s.mediaStart ?? 0;
  if (!Number.isFinite(s.mediaStart) || s.mediaStart < 0) throw new Error(label + '.mediaStart must be 0 or more seconds.');
}
function header(value, label) {
  if (!value) return null;
  return { label: text(value.label, 16, label + '.label', true), title: text(value.title, 14, label + '.title') };
}

export function normalizeConfig(input) {
  if (!input || typeof input !== 'object') throw new Error('template.json must be an object.');
  if (input[checked]) return input;
  const c = { ...defaults, ...input, colors: { ...defaults.colors, ...input.colors }, logo: input.logo === null ? {} : { ...defaults.logo, ...input.logo }, music: { ...defaults.music, ...input.music } };
  if (typeof c.language !== 'string' || !c.language) throw new Error('language must be a BCP 47 tag such as zh-CN or en.');
  if (!['portrait', 'landscape'].includes(c.format)) throw new Error('format must be portrait or landscape.');
  for (const name of ['dark', 'light', 'accent']) if (!/^#[0-9a-fA-F]{6}$/.test(c.colors[name] ?? '')) throw new Error('colors.' + name + ' must be a colour such as #214FFD.');
  c.brand = text(c.brand, 16, 'brand');
  for (const name of ['wordmark', 'mark']) if (c.logo[name]) asset(c.logo[name], ['.svg'], 'logo.' + name);
  if (c.music.file) asset(c.music.file, audioTypes, 'music.file');
  if (!Number.isFinite(c.music.volume) || c.music.volume < 0 || c.music.volume > 2) throw new Error('music.volume must be 0–2.');
  if (!Array.isArray(c.music.beats) || c.music.beats.some((b, k) => !Number.isFinite(b) || b < 0 || (k && b <= c.music.beats[k - 1]))) throw new Error('music.beats must list rising times in seconds.');
  c.scenes = list(c.scenes, 1, 40, 'scenes').map((input, i) => {
    const label = 'scenes[' + i + ']', s = { ...input };
    if (!kinds.includes(s.kind)) throw new Error(label + '.kind must be one of ' + kinds.join(', ') + '.');
    // A quarter second is one eighth note at 120 BPM: the shortest cut that still lands on a beat.
    if (!Number.isFinite(s.seconds) || s.seconds < 0.25 || s.seconds > 20) throw new Error(label + '.seconds must be 0.25–20.');
    s.ground ??= 'dark';
    if (!['dark', 'light'].includes(s.ground)) throw new Error(label + '.ground must be dark or light.');
    if (s.kind === 'stat') { s.value = text(s.value, 10, label + '.value'); s.label = text(s.label, 30, label + '.label', true); }
    else if (s.kind === 'hello') s.word = text(s.word, 6, label + '.word');
    else if (s.kind === 'lines') {
      s.lines = list(s.lines, 1, 4, label + '.lines').map((l, k) => text(l, 14, label + '.lines[' + k + ']'));
      s.at = moments(s.at, s.lines.length, label + '.at');
    }
    else if (s.kind === 'roll') {
      s.header = header(s.header, label + '.header');
      s.items = list(s.items, 2, 20, label + '.items').map((item, k) => {
        const at = label + '.items[' + k + ']', value = typeof item === 'string' ? { name: item } : item;
        if (value.image && value.photo) throw new Error(at + ' takes image or photo, not both.');
        return { ...named(value, 16, at), image: value.image ? asset(value.image, imageTypes.concat('.svg'), at + '.image') : '', photo: value.photo ? asset(value.photo, imageTypes, at + '.photo') : '' };
      });
      s.tile = text(s.tile, 12, label + '.tile', true);
      // slam: each name lands from a larger size instead of simply appearing. true is a soft landing from 1.35x; a number
      // (or one number per name) is a hard one: from that size, linear and motion-blurred, landed two frames after its moment.
      const slams = Array.isArray(s.slam) ? s.slam : typeof s.slam === 'number' ? s.items.map(() => s.slam) : null;
      if (slams && (slams.length !== s.items.length || slams.some(n => !Number.isFinite(n) || n < 1 || n > 4))) throw new Error(label + '.slam must be true, a size of 1–4, or one size per item.');
      s.slam = slams ?? s.slam === true;
      s.at = moments(s.at, s.items.length + (s.tile ? 1 : 0), label + '.at');
    } else if (s.kind === 'cards') {
      s.header = header(s.header, label + '.header');
      s.cards = list(s.cards, 3, 16, label + '.cards').map((card, k) => {
        const at = label + '.cards[' + k + ']', value = typeof card === 'string' ? { title: card } : card;
        return value?.image ? { image: asset(value.image, imageTypes, at + '.image') } : { title: text(value?.title, 20, at + '.title') };
      });
      // pop: no strip sliding past; every card pops up in place, one per moment.
      s.pop = s.pop === true;
      s.at = moments(s.at, s.pop ? s.cards.length : s.cards.length - Math.min(3, s.cards.length - 1), label + '.at');
    } else if (s.kind === 'pair') { s.label = text(s.label, 16, label + '.label', true); s.word = text(s.word, 10, label + '.word'); }
    else if (s.kind === 'list') {
      s.header = header(s.header, label + '.header');
      s.pairs = s.pairs === true;
      s.items = list(s.items, 2, s.pairs ? 12 : 6, label + '.items').map((value, k) => named(value, 12, label + '.items[' + k + ']'));
      s.at = moments(s.at, s.pairs ? Math.ceil(s.items.length / 2) : s.items.length, label + '.at');
    } else if (s.kind === 'count') {
      s.values = list(s.values, 3, 9, label + '.values').map((v, k) => text(v, 6, label + '.values[' + k + ']'));
      s.unit = text(s.unit, 10, label + '.unit', true);
      s.final = { value: text(s.final?.value, 10, label + '.final.value'), label: text(s.final?.label, 16, label + '.final.label', true) };
      s.at = moments(s.at, s.values.length + 1, label + '.at');
    } else if (s.kind === 'clip') media(s, label);
    else if (s.kind === 'wall') {
      media(s, label, true);
      s.cards = list(s.cards ?? [], 0, 20, label + '.cards').map((card, k) => text(card, 16, label + '.cards[' + k + ']'));
      if (!s.media && s.cards.length < 4) throw new Error(label + ' needs media or at least four cards.');
      s.lines = list(s.lines, 1, 2, label + '.lines').map((l, k) => text(l, 20, label + '.lines[' + k + ']'));
      s.at = moments(s.at, s.lines.length, label + '.at');
    } else if (s.kind === 'sign') {
      s.name = text(s.name ?? c.brand, 12, label + '.name'); s.tagline = text(s.tagline, 30, label + '.tagline', true); s.url = text(s.url, 30, label + '.url', true);
      s.wipe ??= true;
      // Landscape only: the sign-off is centred, or kept to the left (which leaves the right half free, e.g. for a QR code).
      s.align ??= 'center';
      if (!['center', 'left'].includes(s.align)) throw new Error(label + '.align must be center or left.');
      // One moment per wordmark glyph (glyphs may share one), then the tagline's; the count is checked against the file.
      s.at = moments(s.at, null, label + '.at', true);
    }
    return s;
  });
  Object.defineProperty(c, checked, { value: true });
  return c;
}

export function build(input = readConfig(), { write = true } = {}) {
  const config = normalizeConfig(input), steps = [], html = [], extra = [];
  const round = value => Math.round(value * 1000) / 1000;
  // The canvas, and a choice between the portrait and the landscape value of a size.
  const wide = config.format === 'landscape', W = wide ? 1920 : 1080, H = wide ? 1080 : 1920, pick = (portrait, landscape) => wide ? landscape : portrait;
  const at = (sel, t, to, d = 0, from, ease) => steps.push({ sel, t: round(t), to, ...(d ? { d: round(d) } : {}), ...(from ? { from } : {}), ...(ease ? { ease } : {}) });
  const show = (sel, t) => at(sel, t, { opacity: 1 }), hide = (sel, t) => at(sel, t, { opacity: 0 });
  const rise = (sel, t, y = 24) => at(sel, t, { opacity: 1, y: 0 }, 0.3, { opacity: 0, y });
  // Type arrives soft and settles sharp, the way the reference brings a word in.
  const focus = (sel, t) => at(sel, t, { opacity: 1, scale: 1, filter: 'blur(0px)' }, 0.28, { opacity: 0, scale: 0.86, filter: 'blur(14px)' });
  const beats = config.music.beats;
  // The nearest beat, when one is close enough to move a cut onto.
  const snap = (t, reach = 0.15) => { const near = beats.filter(b => Math.abs(b - t) <= reach).sort((x, y) => Math.abs(x - t) - Math.abs(y - t)); return near.length ? near[0] : t; };
  // n moments between a and b for n changes in a row: every beat in the window (or every second, third … one when there
  // are plenty), so each change lands on a hit. Without enough beats they are spread evenly.
  const pulse = (a, b, n) => {
    const inside = [];
    for (const beat of beats) if (beat >= a - 0.06 && beat <= b - 0.05 && (!inside.length || beat - inside.at(-1) >= 0.15)) inside.push(beat);
    if (inside.length < n) return Array.from({ length: n }, (_, k) => a + k * (b - a) / n);
    const stride = Math.floor(inside.length / n);
    return Array.from({ length: n }, (_, k) => inside[k * stride]);
  };
  // Chinese films keep the Chinese glyphs and the Chinese full stop; any other language gets the Latin ones.
  const chinese = /^zh\b/i.test(config.language), stop = chinese || /^ja\b/i.test(config.language) ? '。' : '.';
  const icon = (name, size) => { const [native, color, latin] = icons[name], glyph = !chinese && latin ? latin : native, long = glyph.replace(/&[a-z]+;/g, 'x').length; return '<i class="ico" style="width:' + size + 'px;height:' + size + 'px;font-size:' + Math.round(size * (long > 2 ? 0.26 : long > 1 ? 0.36 : 0.5)) + 'px;background:' + color + '">' + glyph + '</i>'; };
  const typed = (sel, t, d, value) => steps.push({ sel, t: round(t), d: round(d), text: value });
  // A pop: the whole element appears on its moment (so the frame of the beat is the frame it arrives), a little small,
  // and settles with a slight overshoot within three frames.
  const pop = (sel, t, from = 0.8) => { show(sel, t); at(sel, t, { scale: 1 }, 0.05, { scale: from }, 'back.out(2)'); };
  // Pictures are backgrounds, not <img>: HyperFrames reads an element nested in a clip as a timeline row.
  const pic = file => '<span class="pic" style="background-image:url(&quot;' + esc(file) + '&quot;)"></span>';
  // A brand file is drawn as a mask, so it takes the colour of the text around it. Its shape comes from the file's viewBox.
  const brandFile = (name, height, id) => {
    const file = config.logo[name], box = fs.readFileSync(path.join(root, file), 'utf8').match(/viewBox="[\d.]+ [\d.]+ ([\d.]+) ([\d.]+)"/);
    if (!box) throw new Error('logo.' + name + ' needs a viewBox.');
    const width = Math.round(height * box[1] / box[2]);
    return { width, html: '<span' + (id ? ' id="' + id + '"' : '') + ' class="logo" style="width:' + width + 'px;height:' + height + 'px;-webkit-mask-image:url(&quot;' + esc(file) + '&quot;);mask-image:url(&quot;' + esc(file) + '&quot;)"></span>' };
  };
  // `side` (landscape cards): the header stands at mid-height in a column on the left, sized to fit it.
  const head = (h, id, t, side = false) => {
    if (!h) return '';
    rise('#' + id + '-hdr', t, 12);
    return '<span class="hdr' + (side ? ' side' : '') + '" id="' + id + '-hdr">' + (h.label ? '<small>' + esc(h.label) + '</small>' : '') + '<b' + (side ? ' style="font-size:' + fit(h.title, 96, 470) + 'px"' : '') + '>' + esc(h.title.replace(/[。.]$/, '')) + '<i class="sq"></i></b></span>';
  };

  const scenes = {
    stat(s, id, T, d) {
      // The figure holds, then swells out of focus as the accent block takes its place.
      focus('#' + id + '-val', T(0)); rise('#' + id + '-lab', T(0) + 0.12, 10);
      at('#' + id + '-box', T(1) - 0.34, { scale: 3.4, opacity: 0, filter: 'blur(16px)' }, 0.3, null, 'power2.in');
      at('#' + id + '-blot', T(1) - 0.2, { opacity: 1, scale: 1 }, 0.2, { opacity: 0, scale: 0.2 }, 'power2.out');
      return '<span class="brand">' + (config.logo.wordmark ? brandFile('wordmark', pick(34, 40)).html : esc(config.brand) + '<i class="sq"></i>') + '</span><span class="stat" id="' + id + '-box">' + line(s.value, fit(s.value, pick(300, 400), pick(900, 1500)), { id: id + '-val' })
        + (s.label ? '<span class="lab" id="' + id + '-lab">' + esc(s.label) + '</span>' : '') + '</span><span class="blot" id="' + id + '-blot"></span>';
    },
    hello(s, id, T, d) {
      focus('#' + id + '-w', T(0));
      at('#' + id + '-w', T(1) - 0.22, { opacity: 0, scale: 0.3, filter: 'blur(10px)' }, 0.2, null, 'power2.in');
      return '<span class="hello" id="' + id + '-w">' + line(s.word, fit(s.word, pick(480, 560), pick(840, 1500)), { dot: true }) + '</span>';
    },
    lines(s, id, T, d) {
      const size = Math.min(...s.lines.map(l => fit(l, pick(160, Math.min(230, Math.floor(760 / (1.06 * s.lines.length)))), pick(860, 1560)))), total = s.lines.join('').length, typing = Math.min(d * 0.55, total * 0.07);
      let done = 0;
      const out = s.lines.map((l, k) => {
        const value = k === s.lines.length - 1 ? l.replace(/[。.]$/, '') : l, dot = k === s.lines.length - 1 ? '<i class="sq" id="' + id + '-dot"></i>' : '';
        // Pinned lines are not typed: each pops in whole on its moment, like a drum hit.
        if (s.at) { pop('#' + id + '-l' + k, s.at[k]); return '<span class="t pop" id="' + id + '-l' + k + '" style="font-size:' + size + 'px">' + esc(value) + dot + '</span>'; }
        typed('#' + id + '-l' + k, T(0) + typing * done / total, typing * l.length / total, value);
        done += l.length;
        return '<span class="t" style="font-size:' + size + 'px"><span id="' + id + '-l' + k + '"></span>' + dot + '</span>';
      }).join('');
      show('#' + id + '-dot', s.at ? s.at.at(-1) : T(0) + typing + 0.05);
      at('#' + id + '-box', T(1) - 0.18, { opacity: 0, filter: 'blur(10px)' }, 0.16, null, 'power2.in');
      return '<span class="lines" id="' + id + '-box">' + out + '</span>';
    },
    roll(s, id, T, d) {
      // Names flick past one per beat; the brand tile lands last and collapses to a dot.
      const n = s.items.length, lead = Math.min(0.3, d * 0.08), ts = s.at ? [...s.at, T(1)] : pulse(T(0) + lead, T(1) - (s.tile ? Math.min(0.95, d * 0.24) : 0), n + 1), tile = T(1) - ts[n];
      const out = s.items.map((item, k) => {
        const t = ts[k], sel = '#' + id + '-i' + k;
        show(sel, t); hide(sel, ts[k + 1]); show(sel + 'x', t); hide(sel + 'x', ts[k + 1]);
        // A slam: the name arrives larger on its moment and lands within five frames (or two, for a hard slam).
        if (s.slam === true) at(sel, t, { scale: 1 }, 0.08, { scale: 1.35 }, 'power3.out');
        else if (s.slam) at(sel, t, { scale: 1, filter: 'blur(0px)' }, 0.033, { scale: s.slam[k], filter: 'blur(' + fixed(12 * (s.slam[k] - 1)) + 'px)' }, 'none');
        // A photo sits in a rounded tile above its name; an image (a logo) stands in for the name.
        return '<span class="roll-item' + (item.photo ? ' with-photo' : '') + '" id="' + id + '-i' + k + '">' + (item.photo ? '<span class="badge-row"><span class="photo">' + pic(item.photo) + '</span>' + line(item.name, fit(item.name, pick(120, 170), pick(780, 820)), { dot: true }) + '</span>' : item.image ? pic(item.image) : item.icon ? '<span class="badge-row">' + icon(item.icon, pick(260, 300)) + line(item.name, fit(item.name, pick(120, 190), pick(780, 1000))) + '</span>' : line(item.name, fit(item.name, pick(150, 240), pick(780, 1500)), { dot: true, cls: 'v' + k % 6 })) + '</span>'
          + '<span class="idx" id="' + id + '-i' + k + 'x"><b>' + String(k + 1).padStart(2, '0') + '</b>' + esc(item.name) + '</span>';
      }).join('');
      if (s.tile) {
        const t = ts[n];
        at('#' + id + '-tile', t, { opacity: 1, scale: 1 }, 0.14, { opacity: 0, scale: 0.7 });
        at('#' + id + '-tile b', t + tile * 0.55, { opacity: 0 }, 0.1);
        at('#' + id + '-tile', t + tile * 0.6, { scale: 0.09 }, tile * 0.3, null, 'power3.inOut');
        if (s.header) hide('#' + id + '-hdr', t + tile * 0.6);
      }
      return head(s.header, id, T(0)) + out + (s.tile ? '<span class="tile" id="' + id + '-tile"><b>' + (config.logo.mark ? brandFile('mark', 96).html : esc(s.tile)) + '</b></span>' : '');
    },
    cards(s, id, T, d) {
      // A strip slides past, then single cards replace each other in the middle, a little larger each time.
      const card = (c, attrs = '') => '<span class="card"' + attrs + '>' + (c.image ? pic(c.image) : '<span class="skel"><b>' + esc(c.title) + '</b>' + '<i></i>'.repeat(9) + '</span>') + '</span>';
      // Landscape: the header stands on the left with the cards beside it; without a header the cards are larger and centred.
      const solos = wide && !s.header ? 'card solo lone' : 'card solo', hdr = () => head(s.header, id, T(0), wide);
      if (s.pop) {
        const ts = s.at ?? pulse(T(0), T(1), s.cards.length);
        return hdr() + s.cards.map((c, k) => {
          const sel = '#' + id + '-c' + k;
          pop(sel, ts[k], 0.6);
          if (k < s.cards.length - 1) hide(sel, ts[k + 1]);
          return card(c, ' id="' + id + '-c' + k + '"').replace('class="card"', 'class="' + solos + '"');
        }).join('');
      }
      const stripCount = Math.min(3, s.cards.length - 1), solo = s.cards.slice(stripCount), ts = s.at ?? pulse(T(0.28), T(1), solo.length), stripEnd = ts[0], step = (T(1) - stripEnd) / solo.length;
      // Landscape: the strip runs in a window to the right of the header and stops with its last card where the single cards stand.
      const win = s.header ? { left: 600, card: 1120, solo: 690 } : { left: 0, card: 1380, solo: 270 };
      show('#' + id + '-strip', T(0)); at('#' + id + '-strip', T(0), { x: pick(-1800, win.solo - win.left - (stripCount - 1) * (win.card + 34)) }, stripEnd - T(0), { x: pick(1080, W - win.left) }, 'power2.out');
      hide('#' + id + '-strip', stripEnd);
      const singles = solo.map((c, k) => {
        const sel = '#' + id + '-c' + k, t = ts[k], grow = 1 + 0.07 * k / Math.max(1, solo.length - 1);
        show(sel, t); at(sel, t, { scale: grow }, Math.min(0.14, step * 0.6), { scale: grow * 0.94 });
        if (k < solo.length - 1) hide(sel, ts[k + 1]);
        return card(c, ' id="' + id + '-c' + k + '"').replace('class="card"', 'class="' + solos + '"');
      }).join('');
      const strip = '<span class="strip" id="' + id + '-strip">' + s.cards.slice(0, stripCount).map(c => card(c)).join('') + '</span>';
      return hdr() + (wide ? '<span class="strip-win' + (s.header ? '' : ' lone') + '">' + strip + '</span>' : strip) + singles;
    },
    pair(s, id, T, d) {
      if (s.label) rise('#' + id + '-lab', T(0), 10);
      focus('#' + id + '-w', T(0) + 0.12);
      return '<span class="pair">' + (s.label ? '<small id="' + id + '-lab">' + esc(s.label) + '</small>' : '') + line(s.word, fit(s.word, pick(190, 280), pick(860, 1560)), { id: id + '-w', dot: true }) + '</span>';
    },
    list(s, id, T, d) {
      // Each new item lands large; the ones before it step up into a small list above.
      if (s.pairs) {
        // Two items side by side on every beat, so a long list fits a short run; a row of small tiles keeps count above.
        const n = s.items.length, beatsNeeded = Math.ceil(n / 2), ts = s.at ?? pulse(T(0) + Math.min(0.2, d * 0.05), T(1), beatsNeeded), tiny = Math.min(64, Math.floor((840 - (n - 1) * 12) / n));
        const cell = (it, k) => '<span class="duo-cell" id="' + id + '-d' + k + '">' + (it.icon ? icon(it.icon, pick(250, 230)) : '') + line(it.name, fit(it.name, pick(76, 110), pick(400, 520))) + '</span>';
        let out = head(s.header, id, T(0)) + '<span class="tally">' + s.items.map((it, k) => it.icon ? '<span id="' + id + '-m' + k + '" class="tally-i">' + icon(it.icon, tiny) + '</span>' : '').join('') + '</span>';
        for (let b = 0; b < beatsNeeded; b++) {
          const sel = '#' + id + '-p' + b, pair = s.items.slice(b * 2, b * 2 + 2);
          show(sel, ts[b]); if (b < beatsNeeded - 1) hide(sel, ts[b + 1]);
          pair.forEach((it, j) => {
            at('#' + id + '-d' + (b * 2 + j), ts[b], { opacity: 1, scale: 1 }, 0.16, { opacity: 0, scale: 0.8 }, 'back.out(2)');
            if (it.icon) show('#' + id + '-m' + (b * 2 + j), ts[b]);
          });
          out += '<span class="duo" id="' + id + '-p' + b + '">' + pair.map((it, j) => cell(it, b * 2 + j)).join('') + '<span class="duo-n"><b>' + String(Math.min(n, b * 2 + 2)).padStart(2, '0') + '</b> / ' + n + '</span></span>';
        }
        return out;
      }
      const ts = s.at ?? pulse(T(0) + Math.min(0.2, d * 0.05), T(1), s.items.length);
      return head(s.header, id, T(0)) + s.items.map((item, k) => {
        const sel = '#' + id + '-s' + k, t = ts[k];
        show(sel, t); if (k < s.items.length - 1) hide(sel, ts[k + 1]);
        at(sel + ' .t', t, { y: 0, opacity: 1 }, 0.22, { y: 40, opacity: 0 });
        const before = s.items.slice(0, k).map(prev => '<small>' + (prev.icon ? icon(prev.icon, pick(44, 50)) : '') + esc(prev.name) + stop + '</small>').join('');
        // Landscape: the earlier items stand in a column of their own on the right, beside the new one.
        return '<span class="state" id="' + id + '-s' + k + '">' + (wide ? '<span class="done">' + before + '</span>' : before)
          + '<span class="big-row">' + (item.icon ? icon(item.icon, pick(150, 190)) : '') + line(item.name, fit(item.name, pick(170, 220), item.icon ? pick(600, 820) : pick(860, 1040)), { dot: true }) + '</span>' + '</span>';
      }).join('');
    },
    count(s, id, T, d) {
      // Squares double on every beat (rows, then columns) while the figure climbs; the last beat is a full field and a badge.
      const ts = s.at ?? pulse(T(0), T(1) - Math.min(1.9, d * 0.46) + 0.3, s.values.length + 1);
      const grids = s.values.map((value, k) => {
        // The longer side of the canvas takes the extra doubling.
        const n = k + 1, few = 2 ** Math.floor(n / 2), many = 2 ** Math.ceil(n / 2), cols = pick(few, many), rows = pick(many, few), cell = Math.min((W - 120) / cols, (H - 200) / rows), size = Math.max(6, cell * 0.28), gap = cell - size;
        const w = cols * cell - gap, h = rows * cell - gap, t = ts[k], sel = '#' + id + '-g' + k;
        show(sel, t); hide(sel, ts[k + 1]); show(sel + 'n', t); hide(sel + 'n', ts[k + 1]);
        const bx = Math.floor(cols * 0.72) * cell, by = Math.floor(rows * 0.62) * cell;
        return '<span class="grid" id="' + id + '-g' + k + '" style="left:' + fixed((W - w) / 2) + 'px;top:' + fixed((H - h) / 2) + 'px;width:' + fixed(w) + 'px;height:' + fixed(h) + 'px;background-color:var(--square);'
          + 'background-image:linear-gradient(var(--ground) ' + fixed(gap) + 'px,transparent ' + fixed(gap) + 'px),linear-gradient(90deg,var(--ground) ' + fixed(gap) + 'px,transparent ' + fixed(gap) + 'px);'
          + 'background-size:' + fixed(cell) + 'px ' + fixed(cell) + 'px;background-position:-' + fixed(gap) + 'px -' + fixed(gap) + 'px"><u style="left:' + fixed(bx) + 'px;top:' + fixed(by) + 'px;width:' + fixed(size) + 'px;height:' + fixed(size) + 'px"></u></span>'
          + '<span class="num" id="' + id + '-g' + k + 'n"><b>' + esc(value) + '</b>' + (s.unit ? '<small>' + esc(s.unit) + '</small>' : '') + '</span>';
      }).join('');
      const end = ts.at(-1);
      show('#' + id + '-field', end); show('#' + id + '-badge', end);
      at('#' + id + '-field', T(1) - 0.3, { scale: 1.5, filter: 'blur(8px)' }, 0.3, null, 'power2.in');
      return grids + '<span class="grid" id="' + id + '-field" style="left:0;top:0;width:' + W + 'px;height:' + H + 'px;background-color:var(--square);background-image:linear-gradient(var(--ground) 8px,transparent 8px),linear-gradient(90deg,var(--ground) 8px,transparent 8px);background-size:30px 30px">'
        + '<u style="left:' + pick(698, 1238) + 'px;top:' + pick(1118, 608) + 'px;width:22px;height:22px"></u></span><span class="num badge" id="' + id + '-badge"><b>' + esc(s.final.value) + '</b>' + (s.final.label ? '<small>' + esc(s.final.label) + '</small>' : '') + '</span>';
    },
    clip(s, id, T, d, timing) {
      // Footage or a picture filling the frame, cut in and out with the scene.
      if (videoTypes.includes(path.extname(s.media).toLowerCase())) {
        extra.push('<video id="' + id + '-video" class="clip full-video" src="' + esc(s.media) + '"' + timing + ' data-media-start="' + fixed(s.mediaStart) + '" data-track-index="2" muted playsinline preload="auto"></video>');
        return '';
      }
      return '<span class="full">' + pic(s.media) + '</span>';
    },
    wall(s, id, T, d, timing) {
      const size = Math.min(...s.lines.map(l => fit(l, pick(78, 96), pick(860, 680)))), total = s.lines.join('').length, typing = Math.min(d * 0.45, total * 0.08);
      let done = 0, top = '';
      if (s.media && videoTypes.includes(path.extname(s.media).toLowerCase())) {
        // A video has to be a clip of its own for HyperFrames to play it.
        extra.push('<video id="' + id + '-video" class="clip wall-video" src="' + esc(s.media) + '"' + timing + ' data-media-start="' + fixed(s.mediaStart) + '" data-track-index="2" muted playsinline preload="auto"></video>');
      } else if (s.media) {
        show('#' + id + '-top', T(0));
        top = '<span class="wall-top" id="' + id + '-top">' + pic(s.media) + '</span>';
      } else {
        show('#' + id + '-top', T(0));
        at('#' + id + '-bricks', T(0), { x: -260, y: -160 }, d, { x: 120, y: 80 }, 'none');
        top = '<span class="wall-top" id="' + id + '-top"><span class="tilt"><span class="bricks" id="' + id + '-bricks">'
          + Array.from({ length: 35 }, (_, k) => '<span class="brick b' + (k * 3) % 5 + '">' + esc(s.cards[(k * 3) % s.cards.length]) + '</span>').join('') + '</span></span></span>';
      }
      const under = s.lines.map((l, k) => {
        const last = k === s.lines.length - 1, value = last ? l.replace(/[。.]$/, '') : l, dot = last ? '<i class="sq" id="' + id + '-dot"></i>' : '';
        if (s.at) { pop('#' + id + '-l' + k, s.at[k]); return '<span class="t pop" id="' + id + '-l' + k + '" style="font-size:' + size + 'px">' + esc(value) + dot + '</span>'; }
        typed('#' + id + '-l' + k, T(0.12) + typing * done / total, typing * l.length / total, value);
        done += l.length;
        return '<span class="t" style="font-size:' + size + 'px"><span id="' + id + '-l' + k + '"></span>' + dot + '</span>';
      }).join('');
      show('#' + id + '-dot', s.at ? s.at.at(-1) : T(0.12) + typing + 0.05);
      return top + '<span class="under">' + under + '</span>';
    },
    sign(s, id, T, d) {
      const wipe = s.wipe ? Math.min(0.6, d * 0.25) : 0, typing = Math.min((d - wipe) * 0.6, s.name.length * 0.24);
      let mark = null;
      if (config.logo.wordmark) {
        const svg = fs.readFileSync(path.join(root, config.logo.wordmark), 'utf8'), box = svg.match(/viewBox="([\d.]+ [\d.]+ ([\d.]+) ([\d.]+))"/);
        if (!box) throw new Error('logo.wordmark needs a viewBox.');
        const height = pick(136, 170), width = Math.round(height * box[2] / box[3]);
        mark = { glyphs: glyphs(svg), html: '' };
        // Every glyph is the full-size logo masked down to its own paths, so they all sit exactly where the file puts them.
        mark.html = '<span class="word" style="width:' + width + 'px;height:' + height + 'px">' + mark.glyphs.map((g, k) => {
          const uri = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box[1] + '">' + g.paths.map(d => '<path d="' + d + '"/>').join('') + '</svg>');
          return '<span class="logo glyph" id="' + id + '-g' + k + '" style="-webkit-mask-image:url(&quot;' + uri + '&quot;);mask-image:url(&quot;' + uri + '&quot;)"></span>';
        }).join('') + '</span>';
      }
      const tag = s.tagline || s.url;
      if (s.at) {
        // Pinned: each glyph shows at its moment and the tagline settles on the next one.
        const want = (mark ? mark.glyphs.length : 0) + (tag ? 1 : 0);
        if (s.at.length !== want) throw new Error('sign.at must list ' + want + ' moments: one per glyph of the wordmark' + (tag ? ', then the tagline' : '') + '.');
        if (mark) mark.glyphs.forEach((g, k) => show('#' + id + '-g' + k, s.at[k]));
        if (tag) pop('#' + id + '-tag', s.at.at(-1), 0.85);
      } else {
        // One whole glyph per beat.
        if (mark) pulse(T(0) + 0.15, T(0) + 0.15 + typing, mark.glyphs.length).forEach((t, k) => show('#' + id + '-g' + k, t));
        if (tag) rise('#' + id + '-tag', T(0) + 0.15 + typing + 0.25, 10);
      }
      if (s.wipe) {
        // An accent sheet drops over the sign-off and lifts off a light ground, so the reel loops into its opening.
        const t = T(1) - wipe;
        at('#wipe', t, { y: H }, wipe * 0.45, { y: 0 }, 'power2.inOut');
        show('#after', t + wipe * 0.45);
        at('#wipe', t + wipe * 0.5, { y: 2 * H }, wipe * 0.5, null, 'power2.inOut');
      }
      const left = wide && s.align === 'left' ? ' left' : '';
      return '<span class="sign' + left + '">' + (mark ? mark.html : '<span class="t" style="font-size:' + fit(s.name, pick(180, 260), pick(800, 1400)) + 'px"><span id="' + id + '-name"></span><i class="sq" id="' + id + '-dot"></i></span>') + '</span>'
        + (s.tagline || s.url ? '<span class="sign-tag' + left + '" id="' + id + '-tag">' + esc(s.tagline) + (s.url ? '<small>' + esc(s.url) + '</small>' : '') + '</span>' : '');
    }
  };

  // Cuts move onto the nearest beat; the film's length stays the sum of the scenes' seconds.
  const total = round(config.scenes.reduce((sum, s) => sum + s.seconds, 0)), cuts = [0];
  config.scenes.slice(0, -1).reduce((sum, s) => { cuts.push(round(Math.max(cuts.at(-1) + 0.3, snap(sum + s.seconds)))); return sum + s.seconds; }, 0);
  cuts.push(total);
  const plan = config.scenes.map((s, i) => {
    const id = 's' + i, start = cuts[i], d = round(cuts[i + 1] - start), timing = ' data-start="' + fixed(start) + '" data-duration="' + fixed(d) + '"';
    // Inside a clip everything is a <span>: HyperFrames reads a nested <div> as a timeline element of its own.
    html.push('<div id="' + id + '" class="clip scene' + (s.ground === 'light' ? ' light' : '') + '"' + timing + ' data-track-index="1">' + scenes[s.kind](s, id, f => start + d * f, d, timing) + '</div>');
    return { id, kind: s.kind, start, end: cuts[i + 1] };
  });
  const clock = total;
  const duration = round(clock);
  const audio = config.music.file ? '<audio id="music" class="clip" src="' + esc(config.music.file) + '" data-start="0" data-duration="' + fixed(duration) + '" data-track-index="5" data-volume="' + config.music.volume + '" preload="auto"></audio>' : '';
  // Traditional Chinese films take Traditional glyph shapes and Japanese films Japanese ones (Noto Sans TC / Noto Sans JP,
  // which HyperFrames fetches from Google Fonts when it renders); every other film keeps the bundled Noto Sans SC.
  const face = /^zh-(TW|HK|MO|Hant)\b/i.test(config.language) ? "'Noto Sans TC', " : /^ja\b/i.test(config.language) ? "'Noto Sans JP', " : '';
  const fonts = "'Reel', " + face + "'Noto Sans SC', sans-serif";
  const tokens = { LANG: esc(config.language), FONTS: fonts, W, H, LANDSCAPE: wide ? '\n' + fs.readFileSync(path.join(root, 'scripts/landscape.css'), 'utf8').trimEnd() : '', DURATION: fixed(duration), DARK: config.colors.dark, LIGHT: config.colors.light, BLUE: config.colors.accent,
    SCENES: html.concat(extra).join('\n'), AUDIO: audio, PLAN: JSON.stringify({ duration, steps }) };
  const page = fs.readFileSync(path.join(root, 'scripts/pulse-reel.html'), 'utf8').replace(/\{\{([A-Z0-9_]+)\}\}/g, (_, name) => {
    if (!(name in tokens)) throw new Error('Unknown template field ' + name); return String(tokens[name]);
  });
  const metadata = { duration, width: W, height: H, scenes: plan, music: config.music.file || null };
  if (!write) return { config, metadata, steps, html: page };
  vendor();
  fs.writeFileSync(path.join(root, 'index.html.tmp'), page);
  fs.renameSync(path.join(root, 'index.html.tmp'), path.join(root, 'index.html'));
  console.log('Built pulse-reel: ' + (wide ? 'landscape, ' : '') + duration.toFixed(2) + 's, ' + plan.length + ' scenes (' + plan.map(s => s.kind).join(' → ') + ')' + (config.music.file ? '' : '. No music: set music.file.'));
  return { config, metadata, steps, html: page };
}

// GSAP and the Chinese face come from node_modules, so neither is committed.
function vendor() {
  fs.mkdirSync(path.join(root, 'assets/vendor'), { recursive: true });
  fs.copyFileSync(require.resolve('gsap/dist/gsap.min.js'), path.join(root, 'assets/vendor/gsap.min.js'));
  const from = path.dirname(require.resolve('@fontsource/noto-sans-sc/package.json')), to = path.join(root, 'assets/vendor/noto-sans-sc');
  if (fs.existsSync(path.join(to, 'noto-sans-sc.css'))) return;
  fs.mkdirSync(path.join(to, 'files'), { recursive: true });
  const css = fontWeights.map(weight => fs.readFileSync(path.join(from, weight + '.css'), 'utf8').replace(/, url\([^)]*\.woff\) format\('woff'\)/g, '').replaceAll('url(./files/', 'url(files/')).join('\n');
  for (const [, file] of css.matchAll(/url\(files\/([^)]+)\)/g)) fs.copyFileSync(path.join(from, 'files', file), path.join(to, 'files', file));
  fs.writeFileSync(path.join(to, 'noto-sans-sc.css'), css);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    // --format landscape (or portrait) builds the config in that format, whatever it says itself.
    const { values } = parseArgs({ allowPositionals: true, options: { config: { type: 'string' }, format: { type: 'string' } } });
    const config = JSON.parse(fs.readFileSync(values.config ? path.resolve(values.config) : path.join(root, 'template.json'), 'utf8'));
    build(values.format ? { ...config, format: values.format } : config);
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
