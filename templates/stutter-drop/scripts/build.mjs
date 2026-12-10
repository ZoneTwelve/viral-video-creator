#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const require = createRequire(path.join(root, 'package.json'));
const imageTypes = ['.jpg', '.jpeg', '.png', '.webp'], audioTypes = ['.mp3', '.m4a', '.wav', '.aac'];
const fontWeights = [400, 700, 900];
const round = value => Math.round(value * 1000) / 1000;

// ── The timing map ────────────────────────────────────────────────────────────────────────────────────────────────
// Measured on the bundled track (assets/sample/music.m4a, the reference's own audio): spectral-flux onsets, an RMS
// envelope in 5 ms steps, and a fitted grid (the period and phase that put the most onset strength on the ticks).
// Every picture change hangs on these moments; a config swaps words and pictures, never times.

// One tick every 0.2955 s from 0.0855 s: 203 a minute, eighth notes at 101.5 BPM. Every tick that carries a hit (and
// the half ticks 6.5 and 22.5) sits within 5 ms of its onset peak, but tick 0, which rises from silence and peaks 10 ms
// early. Bars of eight ticks start on ticks 1, 9, 17 and 25 (tick 0 is a pickup).
export const GRID = { period: 0.2955, phase: 0.0855 };
// The reference's length. Its audio runs to 9.916 s (the last tick, 33, falls at 9.837 s, after the picture ends).
export const LENGTH = 9.8;
export const tick = k => GRID.phase + k * GRID.period;

// When a change shows. The renderer draws frame n at exactly n / 30 s. A change on a moment of the track (a tick, or
// the instant a sound stops) shows on the first frame that starts at least LAG after it: 10–43 ms after the moment,
// with it and never ahead of it, and never a frame late.
export const FPS = 30, LAG = 0.01;
export const frameOf = t => Math.ceil((t + LAG) * FPS - 1e-9) / FPS;
const ms = t => Math.ceil(t * 1000 - 1e-6) / 1000;
// The step starts on the moment itself, or 2 ms after the frame before its frame when the moment comes earlier: that
// frame shows none of the change, and a move is already 10–31 ms under way on its own frame. (A move started a hair
// before its frame barely shows there and reads a frame late.)
export const land = t => ms(Math.max(t, frameOf(t) - 1 / FPS + 0.002));
export const cue = k => land(tick(k));
// 2 ms after the n-th frame of a change that lands for moment `t` has been drawn: where an n-frame flash ends.
export const over = (t, n) => ms(frameOf(t) + (n - 1) / FPS + 0.002);

export const MAP = {
  // Ticks 0–9, the riff: a hit on every tick and on the half tick 6.5. The five strongest get a flash. Riff pictures
  // change on the strong hits after the first second and on the 6.5 pickup; the one from 9 holds through the breakdown.
  riff: { hits: [0, 1, 2, 3, 4, 5, 6, 6.5, 7, 8, 9], strong: [0, 3, 5, 6, 9], slides: [3, 5, 6, 6.5, 9] },
  // Ticks 10–16: the drums drop out after the hit on 9 and only the melody plays. The picture holds still.
  breakdown: { from: 10, to: 17 },
  // Ticks 17–24, the stutter: stabs on 17, 19, 21, 22.5 and 24, a soft bass note on 18 and 20, silence between.
  stabs: [17, 19, 21, 22.5, 24], ghosts: [18, 20],
  // Tick 25 is the drop; a hit on every tick after it (26 is soft). One transition per tick.
  drop: 25,
  cards: [25, 27, 28, 30, 31], punches: [26, 29], end: 32
};
// Ticks 25–31 hold seven hits before the end burst on 32. Five pictures share them with two punch-ins (the default
// above), six with one, seven take one tick each. Whatever the count, 25 slams, 30 bursts and 31 whips; others cut.
export const DROP_PLANS = {
  5: { cards: MAP.cards, punches: MAP.punches },
  6: { cards: [25, 27, 28, 29, 30, 31], punches: [26] },
  7: { cards: [25, 26, 27, 28, 29, 30, 31], punches: [] }
};
// Silences: below −27 dB for 50 ms or more. `from` is the second the sound stops; each ends on the hit of tick `until`.
// The picture empties on the first frame at least 10 ms after `from` and the next picture lands on its own first frame
// after `until`, so every pause is one or more blank frames and never outlasts its silence. The lead-in is the one held
// instead of blanked: frame 0 is the thumbnail, so the hook waits there, still.
export const PAUSES = [
  { name: 'lead-in', from: 0, until: 0 },
  { name: 'breath', from: 2.397, until: 8 },
  { name: 'stutter-1', from: 5.355, until: 18 },
  { name: 'stutter-2', from: 5.56, until: 19 },
  { name: 'stutter-3', from: 5.944, until: 20 },
  { name: 'stutter-4', from: 6.119, until: 21 },
  { name: 'stutter-5', from: 6.533, until: 22.5 },
  { name: 'pre-drop', from: 7.421, until: 25 }
];
const blank = p => land(p.from);

// A config is checked once: build() accepts a raw or an already checked one.
const checked = Symbol('checked');
const defaults = {
  language: 'zh-CN',
  // YouMind's dark interface ground and the reference's white, with the reference's red as the one accent.
  colors: { ground: '#141414', ink: '#F7F7F7', accent: '#EC0004' },
  brand: 'YouMind',
  logo: { wordmark: 'assets/brand/youmind-logo.svg' },
  music: { file: '', volume: 1 },
  url: ''
};

export const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const fixed = value => Number(value).toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
// *Words between asterisks* take the accent colour.
const plain = value => value.replaceAll('*', '');
const rich = value => esc(value).replace(/\*([^*]+)\*/g, '<em>$1</em>');

function text(value, max, label, optional = false) {
  if (optional && (value === undefined || value === '')) return '';
  if (typeof value !== 'string' || !value.trim() || plain(value).length > max) throw new Error(label + ' must be text up to ' + max + ' characters.');
  if ((value.match(/\*/g) || []).length % 2) throw new Error(label + ' has an unpaired * (accent marks come in pairs).');
  return value;
}
function list(value, min, max, label) {
  if (!Array.isArray(value) || value.length < min || value.length > max) throw new Error(label + ' must list ' + (min === max ? min : min + '–' + max) + ' items.');
  return value;
}
const lines = (value, max, label, most = 2) => list(typeof value === 'string' ? [value] : value, 1, most, label).map((l, k) => text(l, max, label + '[' + k + ']'));
export function asset(file, types, label) {
  if (typeof file !== 'string' || !types.includes(path.extname(file).toLowerCase())) throw new Error(label + ' must be a file of type ' + types.join(', ') + '.');
  const full = path.resolve(root, file);
  if (!full.startsWith(root + path.sep) || !fs.existsSync(full)) throw new Error(label + ' was not found in the template folder: ' + file);
  return file;
}
// The point of a picture to keep in view (and to zoom towards), in percent of its width and height.
function focus(value, label) {
  if (value === undefined) return [50, 50];
  if (!Array.isArray(value) || value.length !== 2 || value.some(v => !Number.isFinite(v) || v < 0 || v > 100)) throw new Error(label + ' must be [x, y] in percent (0–100).');
  return value;
}
// How a picture fills its frame: `crop` (the default) fills a fixed frame and crops at `focus`, for close-ups of a
// screen; `whole` shows the whole picture in a frame of its own shape, for slides.
function fitting(value, label) {
  if (value === undefined) return 'crop';
  if (!['crop', 'whole'].includes(value)) throw new Error(label + ' must be crop or whole.');
  return value;
}
// A picture's size in pixels, read from the file's header (JPEG, PNG or WebP).
export function imageSize(file) {
  const b = fs.readFileSync(path.resolve(root, file));
  if (b.readUInt32BE(0) === 0x89504e47) return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
    const kind = b.toString('ascii', 12, 16);
    if (kind === 'VP8 ') return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
    if (kind === 'VP8L') { const v = b.readUInt32LE(21); return { width: (v & 0x3fff) + 1, height: ((v >> 14) & 0x3fff) + 1 }; }
    if (kind === 'VP8X') return { width: b.readUIntLE(24, 3) + 1, height: b.readUIntLE(27, 3) + 1 };
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    for (let i = 2; i + 9 < b.length;) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5) };
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  throw new Error(file + ': cannot read its size (JPEG, PNG or WebP only).');
}
// The largest frame of the picture's own shape that fits in maxW × maxH.
const within = (file, maxW, maxH) => {
  const { width, height } = imageSize(file), k = Math.min(maxW / width, maxH / height);
  return [Math.round(width * k), Math.round(height * k)];
};
// Traditional Chinese films set their CJK glyphs in Noto Sans TC; every other language uses Noto Sans SC.
export const traditional = language => /^zh-(TW|HK|MO|Hant)\b/i.test(language);

// Widths are estimated here, so a line is sized to fit before the page lays out.
const wide = ch => /[⺀-鿿豈-﫿＀-￯　-〿]/.test(ch);
export function measure(value) {
  let em = 0;
  for (const ch of plain(value)) em += wide(ch) ? 0.97 : ch === ' ' ? 0.26 : /[·.,:;!|'’、il1]/.test(ch) ? 0.3 : /[A-Z0-9+]/.test(ch) ? 0.68 : 0.58;
  return em;
}
export const fit = (value, base, max) => Math.max(24, Math.min(base, Math.floor(max / measure(value))));

// Flat stand-ins for the reference's glitch overlay: one to three grey bands across the frame, placed from a fixed seed
// so a build is the same every time.
export function bands(seed) {
  let s = Math.round(seed * 1000) + 7919;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  rnd();
  return Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => ({ top: Math.round(60 + rnd() * 1760), height: Math.round(12 + rnd() ** 2 * 260), tone: [10, 18, 30][Math.floor(rnd() * 3)] }));
}

export function readConfig(file = path.join(root, 'template.json')) {
  return normalizeConfig(JSON.parse(fs.readFileSync(file, 'utf8')));
}

export function normalizeConfig(input) {
  if (!input || typeof input !== 'object') throw new Error('template.json must be an object.');
  if (input[checked]) return input;
  const c = { ...defaults, ...input, colors: { ...defaults.colors, ...input.colors }, logo: input.logo === null ? {} : { ...defaults.logo, ...input.logo }, music: { ...defaults.music, ...input.music } };
  if (typeof c.language !== 'string' || !c.language) throw new Error('language must be a BCP 47 tag such as zh-CN or en.');
  for (const name of ['ground', 'ink', 'accent']) if (!/^#[0-9a-fA-F]{6}$/.test(c.colors[name] ?? '')) throw new Error('colors.' + name + ' must be a colour such as #EC0004.');
  c.brand = text(c.brand, 16, 'brand');
  if (c.logo.wordmark) asset(c.logo.wordmark, ['.svg'], 'logo.wordmark');
  if (c.music.file) asset(c.music.file, audioTypes, 'music.file');
  if (!Number.isFinite(c.music.volume) || c.music.volume < 0 || c.music.volume > 2) throw new Error('music.volume must be 0–2.');
  c.url = text(c.url, 30, 'url', true);
  c.hook = lines(c.hook, 22, 'hook');
  c.hold = c.hold === undefined || c.hold === '' ? null : lines(c.hold, 22, 'hold');
  // Optional: one picture for each riff slide tick. With them the hook moves up and the pictures pile up under it.
  c.riff = c.riff === undefined ? [] : list(c.riff, MAP.riff.slides.length, MAP.riff.slides.length, 'riff').map((v, k) => {
    const at = 'riff[' + k + ']';
    if (!v || !v.image) throw new Error(at + ' needs an image.');
    return { image: asset(v.image, imageTypes, at + '.image'), focus: focus(v.focus, at + '.focus'), fit: fitting(v.fit, at + '.fit') };
  });
  c.stabs = list(c.stabs, MAP.stabs.length, MAP.stabs.length, 'stabs').map((item, k) => {
    const at = 'stabs[' + k + ']', v = typeof item === 'string' ? { word: item } : item ?? {};
    if (!v.word && !v.image) throw new Error(at + ' needs a word or an image.');
    return { word: text(v.word, 10, at + '.word', true), image: v.image ? asset(v.image, imageTypes, at + '.image') : '', focus: focus(v.focus, at + '.focus'), fit: fitting(v.fit, at + '.fit') };
  });
  if (!c.drop || typeof c.drop !== 'object') throw new Error('drop must have lines and cards.');
  const logo = c.drop.logo ?? 44;
  if (!Number.isFinite(logo) || logo < 24 || logo > 120) throw new Error('drop.logo must be the wordmark height in px, 24–120.');
  c.drop = {
    lines: lines(c.drop.lines, 22, 'drop.lines', 4),
    logo,
    cards: list(c.drop.cards, 5, 7, 'drop.cards').map((item, k) => {
      const at = 'drop.cards[' + k + ']', v = typeof item === 'string' ? { title: item } : item ?? {};
      return v.image ? { image: asset(v.image, imageTypes, at + '.image'), focus: focus(v.focus, at + '.focus'), fit: fitting(v.fit, at + '.fit') } : { title: text(v.title, 20, at + '.title'), focus: [50, 50], fit: 'crop' };
    })
  };
  Object.defineProperty(c, checked, { value: true });
  return c;
}

export function build(input = readConfig(), { write = true } = {}) {
  const config = normalizeConfig(input), steps = [], html = [];
  const at = (sel, t, to, d = 0, from, ease) => steps.push({ sel, t: round(t), to, ...(d ? { d: round(d) } : {}), ...(from ? { from } : {}), ...(ease ? { ease } : {}) });
  const show = (sel, t) => at(sel, t, { opacity: 1 }), hide = (sel, t) => at(sel, t, { opacity: 0 });
  // A flash on tick k: full on its first `hold` frames, then gone over the next two.
  const flash = (sel, k, hold = 1) => { show(sel, cue(k)); at(sel, over(tick(k), hold), { opacity: 0 }, 0.066, null, 'power2.out'); };
  const key = k => String(k).replace('.', 'h');
  const block = (values, size, id = '') => '<span' + (id ? ' id="' + id + '"' : '') + ' class="lines">' + values.map(l => '<span class="t" style="font-size:' + size + 'px">' + rich(l) + '</span>').join('') + '</span>';
  // Pictures are backgrounds, not <img>: HyperFrames reads an element nested in a clip as a timeline row.
  const pic = (file, [x, y], id = '') => '<span' + (id ? ' id="' + id + '"' : '') + ' class="pic" style="background-image:url(&quot;' + esc(file) + '&quot;);background-position:' + x + '% ' + y + '%;transform-origin:' + x + '% ' + y + '%"></span>';
  // The wordmark is drawn as a mask, so it takes the colour of the text around it.
  const brand = height => {
    const file = config.logo.wordmark;
    if (!file) return '<span class="t" style="font-size:' + Math.round(height * 0.9) + 'px">' + esc(config.brand) + '</span>';
    const box = fs.readFileSync(path.join(root, file), 'utf8').match(/viewBox="[\d.]+ [\d.]+ ([\d.]+) ([\d.]+)"/);
    if (!box) throw new Error('logo.wordmark needs a viewBox.');
    return '<span class="logo" style="width:' + Math.round(height * box[1] / box[2]) + 'px;height:' + height + 'px;-webkit-mask-image:url(&quot;' + esc(file) + '&quot;);mask-image:url(&quot;' + esc(file) + '&quot;)"></span>';
  };
  // Every word stays where TikTok, Reels and Shorts draw nothing over it: 288–1248 px down, 120–888 px across
  // (780 px below 840 px). Type is centred in the band above 840 px and fitted to 660 px: a centred line may reach
  // 696 px before it crosses 888 px, and the width estimate runs a little short for full-width punctuation.
  const BAND = 660;
  const hookSize = Math.min(...config.hook.map(l => fit(l, 150, BAND)));
  // With riff pictures the hook sits as a compact block at the top of the band (from 300 px) and each picture fills the
  // zone under it, down to 1250 px: whole, or a square close-up at `focus`.
  const headSize = Math.min(...config.hook.map(l => fit(l, 96, BAND))), zoneTop = 300 + Math.round(config.hook.length * headSize * 1.12) + 44, zoneH = 1250 - zoneTop;
  const head = (id, cls = '') => '<span class="head' + cls + '"' + (id ? ' id="' + id + '"' : '') + '>' + block(config.hook, headSize) + '</span>';
  const placed = (p, id, cls = '') => {
    const [w, h] = p.fit === 'whole' ? within(p.image, 960, zoneH) : [Math.min(720, zoneH), Math.min(720, zoneH)];
    return '<span class="rp' + cls + '"' + (id ? ' id="' + id + '"' : '') + ' style="left:' + Math.round(540 - w / 2) + 'px;top:' + Math.round(zoneTop + (zoneH - h) / 2) + 'px;width:' + w + 'px;height:' + h + 'px"><span class="' + (p.fit === 'whole' ? 'shot' : 'crop') + '"' + (id ? ' id="' + id + 'i"' : '') + '>' + pic(p.image, p.focus) + '</span></span>';
  };
  const stops = (from, to) => PAUSES.filter(p => p.until > 0 && tick(p.until) > from && tick(p.until) < to);

  const scenes = [
    // Ticks 0–9. The hook is already there, small and still, on frame 0 (the thumbnail) through the silence before the
    // first hit; on that hit it starts pushing in until the drums stop, the ground flashes grey on the five strong hits
    // and grey bands cross it on the others. The breath before tick 8 is a blank frame. With riff pictures the push-in
    // ends on tick 3 (the first second): the hook cuts to the top and a picture slams in under it on each slide tick.
    ['riff', 0, cue(MAP.breakdown.from), id => {
      let out = '<span class="flash" id="' + id + '-f"></span>';
      for (const k of MAP.riff.strong) { show('#' + id + '-f', cue(k)); hide('#' + id + '-f', over(tick(k), 1)); }
      for (const k of MAP.riff.hits.filter(k => !MAP.riff.strong.includes(k))) {
        const sel = id + '-b' + key(k);
        out += '<span class="bars" id="' + sel + '">' + bands(k).map(b => '<i style="top:' + b.top + 'px;height:' + b.height + 'px;background:color-mix(in srgb,var(--ink) ' + b.tone + '%,var(--ground))"></i>').join('') + '</span>';
        show('#' + sel, cue(k)); hide('#' + sel, over(tick(k), 2));
      }
      const pics = config.riff, slides = MAP.riff.slides;
      at('#' + id + '-in', cue(0), { scale: 1 }, cue(pics.length ? slides[0] : MAP.breakdown.from) - cue(0), { scale: 0.72 }, 'power2.out');
      for (const p of stops(tick(0), tick(MAP.breakdown.from))) { hide('#' + id + '-box', blank(p)); show('#' + id + '-box', cue(p.until)); }
      let inner = '<span class="band" id="' + id + '-hook"><span id="' + id + '-in">' + block(config.hook, hookSize) + '</span></span>';
      if (pics.length) {
        hide('#' + id + '-hook', cue(slides[0])); show('#' + id + '-top', cue(slides[0]));
        inner += head(id + '-top', ' later');
        pics.forEach((p, n) => {
          const sel = '#' + id + '-p' + n, t = cue(slides[n]);
          show(sel, t); if (n < pics.length - 1) hide(sel, cue(slides[n + 1]));
          at(sel + 'i', t, { scale: 1 }, 0.12, { scale: 1.08 }, 'power3.out');
          inner += placed(p, id + '-p' + n);
        });
      }
      return out + '<span class="fill" id="' + id + '-box">' + inner + '</span>';
    }],
    // Ticks 10–16, the breakdown: one still frame (the hold line, or the hook where it stopped; with riff pictures, the
    // hook over the last of them) and no motion at all.
    ['hold', cue(MAP.breakdown.from), cue(MAP.breakdown.to), () => {
      if (config.riff.length) return head('') + placed(config.riff.at(-1), '', ' on');
      const values = config.hold ?? config.hook;
      return '<span class="band">' + block(values, config.hold ? Math.min(...values.map(l => fit(l, 150, BAND))) : hookSize) + '</span>';
    }],
    // Ticks 17–24, the stutter: one picture per stab, its echo on the soft notes, the empty ground in every silence.
    // The last stab zooms into a blur until the silence before the drop.
    ['stutter', cue(MAP.breakdown.to), cue(MAP.drop), id => {
      // A picture stab is its word (if any) over the picture: a square close-up at `focus`, or with `fit: whole` the whole
      // picture in a frame of its own shape, up to 960 × 720. A word stab is the word alone, large.
      const frame = s => {
        if (s.fit !== 'whole') return '<span class="crop">' + pic(s.image, s.focus) + '</span>';
        const [w, h] = within(s.image, 960, 720);
        return '<span class="shot" style="width:' + w + 'px;height:' + h + 'px">' + pic(s.image, s.focus) + '</span>';
      };
      const stab = s => s.image
        ? '<span class="pile">' + (s.word ? '<span class="t" style="font-size:' + fit(s.word, 150, BAND) + 'px">' + rich(s.word) + '</span>' : '') + frame(s) + '</span>'
        : '<span class="band"><span class="t" style="font-size:' + fit(s.word, 300, BAND) + 'px">' + rich(s.word) + '</span></span>';
      const events = [
        ...MAP.stabs.map((k, n) => ({ t: cue(k), sel: '#' + id + '-k' + n, n, ghost: false })),
        ...MAP.ghosts.map((k, n) => ({ t: cue(k), sel: '#' + id + '-g' + n, n: MAP.stabs.filter(s => s < k).length - 1, ghost: true })),
        ...stops(tick(MAP.breakdown.to), tick(MAP.drop) + 0.01).map(p => ({ t: blank(p) }))
      ].sort((a, b) => a.t - b.t);
      let out = '';
      events.forEach((e, k) => {
        if (!e.sel) return;
        show(e.sel, e.t); if (events[k + 1]) hide(e.sel, events[k + 1].t);
        if (e.ghost) { out += '<span class="stab" id="' + e.sel.slice(1) + '"><span class="fill dim">' + stab(config.stabs[e.n]) + '</span></span>'; return; }
        at(e.sel + 'i', e.t, { scale: 1 }, 0.12, { scale: 1.12 }, 'power3.out');
        if (e.n === MAP.stabs.length - 1) at(e.sel + 'z', e.t, { scale: 1.5, filter: 'blur(18px)' }, events[k + 1].t - e.t, { scale: 1, filter: 'blur(0px)' }, 'power2.in');
        out += '<span class="stab" id="' + e.sel.slice(1) + '"><span class="fill" id="' + e.sel.slice(1) + 'z"><span class="fill" id="' + e.sel.slice(1) + 'i">' + stab(config.stabs[e.n]) + '</span></span></span>';
      });
      return out;
    }],
    // Tick 25 on: the drop. A white frame, then the lines and the brand above a new product picture on each hit: with
    // five pictures a slam, a punch-in, two hard cuts, a punch-in, a zoom-blur with a burst of light, a whip (with six
    // or seven, cuts take the punch-ins' ticks). On tick 32 an accent burst takes the picture away and the lines and
    // the brand are left on the ground, as the reference ends.
    ['drop', cue(MAP.drop), LENGTH, id => {
      const size = Math.min(...config.drop.lines.map(l => fit(l, 96, BAND))), { cards: ticks, punches } = DROP_PLANS[config.drop.cards.length];
      // When every picture is shown whole (slides), the lines and the brand sit compact at the top of the band and the
      // slides fill the frame under them, up to 1040 px wide and down to 1300 px.
      const slides = config.drop.cards.every(c => c.fit === 'whole');
      const lock = Math.round(config.drop.lines.length * size * 1.08 + 26 + config.drop.logo + (config.url ? 42 : 0)), zTop = 300 + lock + 50, zH = 1300 - zTop;
      const cards = config.drop.cards.map((c, n) => {
        const sel = '#' + id + '-c' + n, k0 = ticks[n], t = cue(k0), next = ticks[n + 1] ?? MAP.end;
        show(sel, t); hide(sel, cue(next));
        if (k0 === MAP.drop) at(sel + 'i', t, { scale: 1 }, 0.18, { scale: 1.16 }, 'power3.out');
        if (k0 === 30) { at(sel + 'i', t, { scale: 1, filter: 'blur(0px)' }, 0.12, { scale: 1.35, filter: 'blur(16px)' }, 'power2.out'); flash('#' + id + '-burst', k0); }
        if (k0 === 31) at(sel + 'i', t, { x: 0, filter: 'blur(0px)' }, 0.1, { x: 760, filter: 'blur(12px)' }, 'power3.out');
        for (const k of punches.filter(k => k > k0 && k < next)) at(sel + 'p', cue(k), { scale: 1.3 }, 0.14, { scale: 1 }, 'power3.out');
        const inner = c.image ? pic(c.image, c.focus, id + '-c' + n + 'p') : '<span class="skel" id="' + id + '-c' + n + 'p"><b>' + esc(c.title) + '</b>' + '<i></i>'.repeat(9) + '</span>';
        // A whole picture gets a frame of its own shape: in the slide layout up to 1040 wide in the zone under the lines,
        // otherwise up to 860 × 560 on the default card's centre.
        const frame = ([w, h], cy) => ' style="left:' + Math.round(540 - w / 2) + 'px;top:' + Math.round(cy - h / 2) + 'px;width:' + w + 'px;height:' + h + 'px"';
        const box = c.fit !== 'whole' ? '' : slides ? frame(within(c.image, 1040, zH), zTop + zH / 2) : frame(within(c.image, 860, 560), 1115);
        return '<span class="card" id="' + sel.slice(1) + '"' + box + '><span class="in" id="' + sel.slice(1) + 'i">' + inner + '</span></span>';
      }).join('');
      flash('#' + id + '-white', MAP.drop);
      show('#' + id + '-top', cue(MAP.drop)); at('#' + id + '-topi', cue(MAP.drop), { scale: 1 }, 0.16, { scale: 1.08 }, 'power3.out');
      flash('#' + id + '-accent', MAP.end, 2);
      return cards
        + '<span class="band top" id="' + id + '-top"' + (slides ? ' style="top:300px;height:' + lock + 'px;justify-content:flex-start"' : '') + '><span id="' + id + '-topi">' + block(config.drop.lines, size) + '</span>'
        + '<span class="sig">' + brand(config.drop.logo) + (config.url ? '<small>' + esc(config.url) + '</small>' : '') + '</span></span>'
        + '<span class="wash white" id="' + id + '-white"></span><span class="wash burst" id="' + id + '-burst"></span><span class="wash accent" id="' + id + '-accent"></span>';
    }]
  ];

  const plan = scenes.map(([kind, start, end, render], i) => {
    const id = 's' + i, d = round(end - start), timing = ' data-start="' + fixed(start) + '" data-duration="' + fixed(d) + '"';
    // Inside a clip everything is a <span>: HyperFrames reads a nested <div> as a timeline element of its own.
    html.push('<div id="' + id + '" class="clip scene"' + timing + ' data-track-index="1">' + render(id) + '</div>');
    return { id, kind, start: round(start), end: round(end) };
  });
  const audio = config.music.file ? '<audio id="music" class="clip" src="' + esc(config.music.file) + '" data-start="0" data-duration="' + fixed(LENGTH) + '" data-track-index="5" data-volume="' + config.music.volume + '" preload="auto"></audio>' : '';
  const cjk = traditional(config.language) ? 'noto-sans-tc' : 'noto-sans-sc';
  const tokens = { LANG: esc(config.language), CJK_CSS: 'assets/vendor/' + cjk + '/' + cjk + '.css', CJK_FAMILY: traditional(config.language) ? 'Noto Sans TC' : 'Noto Sans SC', DURATION: fixed(LENGTH), GROUND: config.colors.ground, INK: config.colors.ink, ACCENT: config.colors.accent,
    SCENES: html.join('\n'), AUDIO: audio, PLAN: JSON.stringify({ duration: LENGTH, steps }) };
  const page = fs.readFileSync(path.join(root, 'scripts/stutter-drop.html'), 'utf8').replace(/\{\{([A-Z0-9_]+)\}\}/g, (_, name) => {
    if (!(name in tokens)) throw new Error('Unknown template field ' + name); return String(tokens[name]);
  });
  const metadata = { duration: LENGTH, width: 1080, height: 1920, scenes: plan, music: config.music.file || null };
  if (!write) return { config, metadata, steps, html: page };
  vendor(cjk);
  fs.writeFileSync(path.join(root, 'index.html.tmp'), page);
  fs.renameSync(path.join(root, 'index.html.tmp'), path.join(root, 'index.html'));
  console.log('Built stutter-drop: ' + LENGTH.toFixed(2) + 's, ' + plan.map(s => s.kind + ' ' + s.start.toFixed(2)).join(' → ') + (config.music.file ? '' : '. No music: set music.file.'));
  return { config, metadata, steps, html: page };
}

// GSAP and the Chinese face (Simplified or Traditional) come from node_modules, so neither is committed.
function vendor(cjk) {
  fs.mkdirSync(path.join(root, 'assets/vendor'), { recursive: true });
  fs.copyFileSync(require.resolve('gsap/dist/gsap.min.js'), path.join(root, 'assets/vendor/gsap.min.js'));
  const from = path.dirname(require.resolve('@fontsource/' + cjk + '/package.json')), to = path.join(root, 'assets/vendor/' + cjk);
  if (fs.existsSync(path.join(to, cjk + '.css'))) return;
  fs.mkdirSync(path.join(to, 'files'), { recursive: true });
  const css = fontWeights.map(weight => fs.readFileSync(path.join(from, weight + '.css'), 'utf8').replace(/, url\([^)]*\.woff\) format\('woff'\)/g, '').replaceAll('url(./files/', 'url(files/')).join('\n');
  for (const [, file] of css.matchAll(/url\(files\/([^)]+)\)/g)) fs.copyFileSync(path.join(from, 'files', file), path.join(to, 'files', file));
  fs.writeFileSync(path.join(to, cjk + '.css'), css);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values } = parseArgs({ allowPositionals: true, options: { config: { type: 'string' } } });
    build(readConfig(values.config ? path.resolve(values.config) : undefined));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
