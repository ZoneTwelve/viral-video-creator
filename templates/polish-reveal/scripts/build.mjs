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
// Measured on the bundled track (assets/sample/music.m4a, the reference's own audio): spectral-flux onsets, band
// energies and an RMS envelope at 1–5 ms, and a grid fitted to the drop's hits. Every picture change hangs on these
// moments; a config swaps words and pictures, never times.

// The drop's grid: one tick every 0.30465 s from 0.227 s (196.95 a minute, eighth notes at 98.5 BPM), the least-squares
// line through its 13 hits (ticks 39–53, 52.5 included); every one sits within 7 ms of its tick. Tick 38 is the swell
// that leads into the drop, 39 is where it lands, the claps fall on 40–43 and then on every odd tick to 53.
export const GRID = { period: 0.30465, phase: 0.227 };
// The reference's picture length is 17.012 s (493 frames at 28.98 fps): 510 frames at 30 fps. Its audio runs 16.975 s.
export const LENGTH = 17;
export const tick = k => GRID.phase + k * GRID.period;

// When a change shows. The renderer draws frame n at exactly n / 30 s. A change on a moment of the track (a tick, a
// section change of the drone, or the instant a sound stops) shows on the first frame that starts at least LAG after
// it: 10–43 ms after the moment, with it and never ahead of it, and never a frame late.
export const FPS = 30, LAG = 0.01;
export const frameOf = t => Math.ceil((t + LAG) * FPS - 1e-9) / FPS;
const ms = t => Math.ceil(t * 1000 - 1e-6) / 1000;
// The step starts on the moment itself, or 2 ms after the frame before its frame when the moment comes earlier: that
// frame shows none of the change, and a move is already 10–31 ms under way on its own frame.
export const land = t => ms(Math.max(t, frameOf(t) - 1 / FPS + 0.002));
export const cue = k => land(tick(k));
// 2 ms after the n-th frame of a change that lands for moment `t` has been drawn: where an n-frame flash ends.
export const over = (t, n) => ms(frameOf(t) + (n - 1) / FPS + 0.002);

// The first 9.7 s are a sustained tone with no pulse (its onsets show no period, and the drop's grid finds nothing on
// its ticks), so the picture there changes where the sound changes. Each moment is measured to the millisecond.
export const MOMENTS = {
  // The tone rises out of digital silence.
  tone: 0.026,
  // A low note (150–300 Hz) enters under the tone, and leaves 2.006 s later.
  lowIn: 4.684,
  lowOut: 6.69,
  // The tone breaks off (its upper partials stop; 5 dB down in 20 ms, 4 ms after tick 31) and dies away to −55 dB.
  break: 9.675,
  // The track is cut dead (−11 to −41 dB in 4 ms), 30 ms before tick 55.
  stop: 16.954
};
export const MAP = {
  // The swell rises out of the silence on tick 38 (1 ms after it) and lands on 39: full bass and a lead note.
  swell: 38, land: 39,
  // The claps: four in a row (40–43), then one on every odd tick. The softer hits between them (44, 46.5, 48, 50,
  // 52.5) change nothing: each slide holds still until its next clap.
  claps: [40, 41, 42, 43, 45, 47, 49, 51, 53], kicks: [44, 46.5, 48, 50, 52.5],
  // The last clap: the slides go and the lockup is left alone to the end.
  end: 53
};
// Slides land on the claps that change a shot; the others punch in. Seven slides take 39 and every odd clap; with six
// the plain cut on 47 becomes a punch, with five 43 too. Whatever the count, each tick keeps its own kind of change.
export const DROP_PLANS = {
  5: { cards: [39, 41, 45, 49, 51], punches: [40, 42, 43, 47] },
  6: { cards: [39, 41, 43, 45, 49, 51], punches: [40, 42, 47] },
  7: { cards: [39, 41, 43, 45, 47, 49, 51], punches: [40, 42] }
};
// How each slide comes in, after the reference: the slam with a white frame on the landing, whip blurs, a zoom blur
// with a burst of light, a hard cut, a white-flash cut.
export const ENTRANCES = { 39: 'slam', 41: 'whip', 43: 'whip-back', 45: 'zoom', 47: 'cut', 49: 'whip', 51: 'flash' };
// The pauses, each a still picture from the first frame after `from` to the first frame of `until`. The lead-in is
// held (frame 0 is the thumbnail); in the break the frame freezes, drained of colour, while the tone dies away; after
// the stop the lockup holds to the last frame.
export const PAUSES = [
  { name: 'lead-in', from: 0, until: MOMENTS.tone },
  { name: 'break', from: MOMENTS.break, until: tick(MAP.swell) },
  { name: 'stop', from: MOMENTS.stop, until: LENGTH }
];

// A config is checked once: build() accepts a raw or an already checked one.
const checked = Symbol('checked');
const defaults = {
  language: 'zh-CN',
  // YouMind's dark interface ground, white type and one red accent.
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
// The point of a picture to keep in view (and to push in towards), in percent of its width and height.
function focus(value, label) {
  if (value === undefined) return [50, 50];
  if (!Array.isArray(value) || value.length !== 2 || value.some(v => !Number.isFinite(v) || v < 0 || v > 100)) throw new Error(label + ' must be [x, y] in percent (0–100).');
  return value;
}
// A picture item: a path, or { image, focus }.
function picture(item, label) {
  const v = typeof item === 'string' ? { image: item } : item ?? {};
  if (!v.image) throw new Error(label + ' needs an image.');
  return { image: asset(v.image, imageTypes, label + '.image'), focus: focus(v.focus, label + '.focus') };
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
// The largest frame of the picture's own shape that fits in maxW × maxH; a drawn slide is 16:9.
const within = (file, maxW, maxH) => {
  const { width, height } = file ? imageSize(file) : { width: 16, height: 9 }, k = Math.min(maxW / width, maxH / height);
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

export function readConfig(file = path.join(root, 'template.json')) {
  return normalizeConfig(JSON.parse(fs.readFileSync(file, 'utf8')));
}

export function normalizeConfig(input) {
  if (!input || typeof input !== 'object') throw new Error('template.json must be an object.');
  if (input[checked]) return input;
  const c = { ...defaults, ...input, colors: { ...defaults.colors, ...input.colors }, logo: input.logo === null ? {} : { ...defaults.logo, ...input.logo }, music: { ...defaults.music, ...input.music } };
  if (typeof c.language !== 'string' || !c.language) throw new Error('language must be a BCP 47 tag such as zh-TW or en.');
  for (const name of ['ground', 'ink', 'accent']) if (!/^#[0-9a-fA-F]{6}$/.test(c.colors[name] ?? '')) throw new Error('colors.' + name + ' must be a colour such as #EC0004.');
  c.brand = text(c.brand, 16, 'brand');
  if (c.logo.wordmark) asset(c.logo.wordmark, ['.svg'], 'logo.wordmark');
  if (c.music.file) asset(c.music.file, audioTypes, 'music.file');
  if (!Number.isFinite(c.music.volume) || c.music.volume < 0 || c.music.volume > 2) throw new Error('music.volume must be 0–2.');
  c.url = text(c.url, 30, 'url', true);
  c.hook = lines(c.hook, 22, 'hook');
  // Optional: two to four slides that scroll by under the hook.
  c.deck = c.deck === undefined ? [] : list(c.deck, 2, 4, 'deck').map((v, k) => picture(v, 'deck[' + k + ']'));
  // The close-up on the low note: a picture (a full-frame crop at `focus`) or a word.
  const close = typeof c.close === 'string' ? { word: c.close } : c.close;
  if (!close || typeof close !== 'object' || (!close.image && !close.word)) throw new Error('close needs an image or a word.');
  c.close = close.image ? picture(close, 'close') : { word: text(close.word, 8, 'close.word') };
  // The slide that is frozen in the break: a picture shown whole under its tag, or a drawn slide.
  const before = c.before ?? {};
  if (typeof before !== 'object') throw new Error('before must be an object with a tag and an image.');
  c.before = { tag: text(before.tag ?? 'Before', 12, 'before.tag'), ...(before.image ? picture(before, 'before') : { image: '', focus: [50, 50] }) };
  if (!c.drop || typeof c.drop !== 'object') throw new Error('drop must have cards.');
  // The wordmark is 5.9 times as wide as it is high: 110 px high is 649 px wide, inside the 660 px text column.
  const logo = c.drop.logo ?? 96;
  if (!Number.isFinite(logo) || logo < 24 || logo > 110) throw new Error('drop.logo must be the wordmark height in px, 24–110.');
  c.drop = {
    lines: lines(c.drop.lines ?? ['Try this'], 22, 'drop.lines', 2),
    logo,
    cards: list(c.drop.cards, 5, 7, 'drop.cards').map((item, k) => {
      const at = 'drop.cards[' + k + ']', v = typeof item === 'string' ? { title: item } : item ?? {};
      return v.image ? picture(v, at) : { title: text(v.title, 20, at + '.title'), image: '', focus: [50, 50] };
    })
  };
  Object.defineProperty(c, checked, { value: true });
  return c;
}

export function build(input = readConfig(), { write = true } = {}) {
  const config = normalizeConfig(input), steps = [], html = [];
  const at = (sel, t, to, d = 0, from, ease) => steps.push({ sel, t: round(t), to, ...(d ? { d: round(d) } : {}), ...(from ? { from } : {}), ...(ease ? { ease } : {}) });
  const show = (sel, t) => at(sel, t, { opacity: 1 }), hide = (sel, t) => at(sel, t, { opacity: 0 });
  // A flash for moment t: full on its first `hold` frames, then gone over the next two.
  const flash = (sel, t, hold = 1) => { show(sel, land(t)); at(sel, over(t, hold), { opacity: 0 }, 0.066, null, 'power2.out'); };
  const block = (values, size, id = '') => '<span' + (id ? ' id="' + id + '"' : '') + ' class="lines">' + values.map(l => '<span class="t" style="font-size:' + size + 'px">' + rich(l) + '</span>').join('') + '</span>';
  const box = ([w, h], left, top) => 'left:' + Math.round(left) + 'px;top:' + Math.round(top) + 'px;width:' + w + 'px;height:' + h + 'px';
  // Pictures are backgrounds, not <img>: HyperFrames reads an element nested in a clip as a timeline row.
  const pic = (file, [x, y], id = '') => '<span' + (id ? ' id="' + id + '"' : '') + ' class="pic" style="background-image:url(&quot;' + esc(file) + '&quot;);background-position:' + x + '% ' + y + '%;transform-origin:' + x + '% ' + y + '%"></span>';
  // A drawn slide for a config without pictures: a title (if any) over grey bars.
  const skel = (title, id = '') => '<span class="skel"' + (id ? ' id="' + id + '"' : '') + '>' + (title ? '<b>' + esc(title) + '</b>' : '') + '<i></i>'.repeat(title ? 8 : 10) + '</span>';
  const slide = (p, id = '') => p.image ? pic(p.image, p.focus, id) : skel(p.title, id);
  // The wordmark is drawn as a mask, so it takes the colour of the text around it.
  const brand = height => {
    const file = config.logo.wordmark;
    if (!file) return '<span class="t" style="font-size:' + Math.round(height * 0.9) + 'px">' + esc(config.brand) + '</span>';
    const vb = fs.readFileSync(path.join(root, file), 'utf8').match(/viewBox="[\d.]+ [\d.]+ ([\d.]+) ([\d.]+)"/);
    if (!vb) throw new Error('logo.wordmark needs a viewBox.');
    return '<span class="logo" style="width:' + Math.round(height * vb[1] / vb[2]) + 'px;height:' + height + 'px;-webkit-mask-image:url(&quot;' + esc(file) + '&quot;);mask-image:url(&quot;' + esc(file) + '&quot;)"></span>';
  };
  // Every word stays where TikTok, Reels and Shorts draw nothing over it: 288–840 px down, centred, fitted to 660 px.
  // Pictures may run outside the band (slides down to 1300 px).
  const BAND = 660, BOTTOM = 1300;
  // The label of the before and after (the tag, the lockup) sits a quarter of the way down: from 360 px.
  const LABEL = 360;
  const { tone, lowIn, lowOut } = MOMENTS;

  const scenes = [
    // The tone, up to the low note. The hook is still from frame 0 (the thumbnail); from the first frame after the tone
    // starts, the deck scrolls by under it at an even speed (with no deck the hook pushes in slowly instead).
    ['hook', 0, land(lowIn), id => {
      const span = land(lowIn) - land(tone);
      if (!config.deck.length) {
        at('#' + id + '-in', land(tone), { scale: 1 }, span, { scale: 0.9 }, 'none');
        return '<span class="band"><span id="' + id + '-in">' + block(config.hook, Math.min(...config.hook.map(l => fit(l, 150, BAND)))) + '</span></span>';
      }
      // The hook as a compact block at the top of the band; the slides one under the other in the window below it,
      // up to 960 px wide and clear of the window's faded edges: the first centred in the window on frame 0, the last
      // centred at the cut.
      const size = Math.min(...config.hook.map(l => fit(l, 104, BAND))), top = 300 + Math.round(config.hook.length * size * 1.12) + 40, h = BOTTOM - top;
      let y = 0, out = '';
      const tops = config.deck.map(p => {
        const [w, sh] = within(p.image, 960, h - 88), at0 = y;
        out += '<span class="slide" style="' + box([w, sh], 540 - w / 2, at0) + '">' + pic(p.image, p.focus) + '</span>';
        y += sh + 48;
        return [at0, sh];
      });
      const [first, last] = [tops[0], tops.at(-1)], start = (h - first[1]) / 2, end = (h - last[1]) / 2 - last[0];
      at('#' + id + '-reel', land(tone), { y: Math.round(end - start) }, span, { y: 0 }, 'none');
      return '<span class="head">' + block(config.hook, size) + '</span>'
        + '<span class="view" style="top:' + top + 'px;height:' + h + 'px"><span class="reel" id="' + id + '-reel" data-layout-allow-overflow style="top:' + Math.round(start) + 'px">' + out + '</span></span>';
    }],
    // The low note: a cut, on its first frame, to a close-up that fills the frame (a crop of the picture at `focus`),
    // pushing in at an even speed until the note leaves. A word instead is set large in the band.
    ['close', land(lowIn), land(lowOut), id => {
      at('#' + id + '-z', land(lowIn), { scale: 1.08 }, land(lowOut) - land(lowIn), { scale: 1 }, 'none');
      if (config.close.word) return '<span class="band"><span id="' + id + '-z"><span class="t" style="font-size:' + fit(config.close.word, 240, BAND) + 'px">' + rich(config.close.word) + '</span></span></span>';
      return '<span class="full" data-layout-allow-overflow>' + pic(config.close.image, config.close.focus, id + '-z') + '</span>';
    }],
    // The low note leaves: the frame goes dark on its first frame after, and the tag and the before slide rise out of
    // it. The slide creeps in at an even speed until the tone breaks; from the first frame after the break it is
    // frozen, its colour drained, while the tone dies away (no step at all). On the swell (tick 38) it is drawn back
    // into the dark, at an even speed, until the drop.
    ['before', land(lowOut), cue(MAP.land), id => {
      const brk = land(MOMENTS.break), size = fit(config.before.tag, 120, BAND), top = LABEL + Math.round(size * 1.1) + 40;
      const [w, h] = within(config.before.image, 1000, BOTTOM - top);
      at('#' + id + '-box', land(lowOut), { opacity: 1 }, 0.3, { opacity: 0 }, 'power2.out');
      at('#' + id + '-s', land(lowOut), { scale: 1.06 }, brk - land(lowOut), { scale: 0.96 }, 'none');
      at('#' + id + '-g', brk, { filter: 'grayscale(1) brightness(0.82)' });
      at('#' + id + '-box', cue(MAP.swell), { scale: 0.84 }, cue(MAP.land) - cue(MAP.swell), { scale: 1 }, 'none');
      at('#' + id + '-sh', cue(MAP.swell), { opacity: 0.9 }, cue(MAP.land) - cue(MAP.swell), { opacity: 0 }, 'none');
      return '<span class="fill" id="' + id + '-box"><span class="tag" style="top:' + LABEL + 'px">' + block([config.before.tag], size) + '</span>'
        + '<span class="bs" id="' + id + '-s" style="' + box([w, h], 540 - w / 2, top + (BOTTOM - top - h) / 2) + '"><span class="shot" id="' + id + '-g">' + slide(config.before) + '</span></span>'
        + '<span class="shade" id="' + id + '-sh"></span></span>';
    }],
    // The drop (tick 39): a white frame, the lockup (the lines over the wordmark) a quarter of the way down and the
    // first slide slammed in under it. A new slide on each clap that changes the shot, a punch-in on the others. On
    // the last clap (53) an accent burst takes the slide away and the lockup holds alone, through the stop, to the end.
    ['drop', cue(MAP.land), LENGTH, id => {
      const size = Math.min(...config.drop.lines.map(l => fit(l, 120, BAND))), { cards: ticks, punches } = DROP_PLANS[config.drop.cards.length];
      const lock = Math.round(config.drop.lines.length * size * 1.08 + 26 + config.drop.logo + (config.url ? 42 : 0)), zTop = LABEL + lock + 50, zH = BOTTOM - zTop;
      const cards = config.drop.cards.map((c, n) => {
        const sel = '#' + id + '-c' + n, k0 = ticks[n], t = cue(k0), next = ticks[n + 1] ?? MAP.end, kind = ENTRANCES[k0];
        show(sel, t); hide(sel, cue(next));
        if (kind === 'slam') at(sel + 'i', t, { scale: 1 }, 0.18, { scale: 1.16 }, 'power3.out');
        if (kind === 'whip' || kind === 'whip-back') at(sel + 'i', t, { x: 0, filter: 'blur(0px)' }, 0.1, { x: kind === 'whip' ? 760 : -760, filter: 'blur(12px)' }, 'power3.out');
        if (kind === 'zoom') { at(sel + 'i', t, { scale: 1, filter: 'blur(0px)' }, 0.12, { scale: 1.35, filter: 'blur(16px)' }, 'power2.out'); flash('#' + id + '-burst', tick(k0)); }
        if (kind === 'flash') flash('#' + id + '-white', tick(k0));
        // Punch-ins push 6 % further each, towards `focus`.
        punches.filter(k => k > k0 && k < next).forEach((k, j) => at(sel + 'p', cue(k), { scale: 1 + 0.06 * (j + 1) }, 0.14, { scale: 1 + 0.06 * j }, 'power3.out'));
        const [w, h] = within(c.image, 1040, zH);
        return '<span class="card" id="' + sel.slice(1) + '" style="' + box([w, h], 540 - w / 2, zTop + (zH - h) / 2) + '"><span class="in" id="' + sel.slice(1) + 'i">' + slide(c, sel.slice(1) + 'p') + '</span></span>';
      }).join('');
      flash('#' + id + '-white', tick(MAP.land));
      show('#' + id + '-top', cue(MAP.land)); at('#' + id + '-topi', cue(MAP.land), { scale: 1 }, 0.16, { scale: 1.08 }, 'power3.out');
      flash('#' + id + '-accent', tick(MAP.end), 2);
      return cards
        + '<span class="band top" id="' + id + '-top" style="top:' + LABEL + 'px;height:' + lock + 'px"><span id="' + id + '-topi">' + block(config.drop.lines, size) + '</span>'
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
  // The plan reads in time order (a stable sort: steps at the same moment keep the order they were made in).
  steps.sort((a, b) => a.t - b.t);
  const audio = config.music.file ? '<audio id="music" class="clip" src="' + esc(config.music.file) + '" data-start="0" data-duration="' + fixed(LENGTH) + '" data-track-index="5" data-volume="' + config.music.volume + '" preload="auto"></audio>' : '';
  const cjk = traditional(config.language) ? 'noto-sans-tc' : 'noto-sans-sc';
  const tokens = { LANG: esc(config.language), CJK_CSS: 'assets/vendor/' + cjk + '/' + cjk + '.css', CJK_FAMILY: traditional(config.language) ? 'Noto Sans TC' : 'Noto Sans SC', DURATION: fixed(LENGTH), GROUND: config.colors.ground, INK: config.colors.ink, ACCENT: config.colors.accent,
    SCENES: html.join('\n'), AUDIO: audio, PLAN: JSON.stringify({ duration: LENGTH, steps }) };
  const page = fs.readFileSync(path.join(root, 'scripts/polish-reveal.html'), 'utf8').replace(/\{\{([A-Z0-9_]+)\}\}/g, (_, name) => {
    if (!(name in tokens)) throw new Error('Unknown template field ' + name); return String(tokens[name]);
  });
  const metadata = { duration: LENGTH, width: 1080, height: 1920, scenes: plan, music: config.music.file || null };
  if (!write) return { config, metadata, steps, html: page };
  vendor(cjk);
  fs.writeFileSync(path.join(root, 'index.html.tmp'), page);
  fs.renameSync(path.join(root, 'index.html.tmp'), path.join(root, 'index.html'));
  console.log('Built polish-reveal: ' + LENGTH.toFixed(2) + 's, ' + plan.map(s => s.kind + ' ' + s.start.toFixed(2)).join(' → ') + (config.music.file ? '' : '. No music: set music.file.'));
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
