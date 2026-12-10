#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { PRESETS, MARKS, FONTS } from './presets.mjs';

export { PRESETS, MARKS, FONTS };
export const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const require = createRequire(path.join(root, 'package.json'));
const audioTypes = ['.mp3', '.m4a', '.wav', '.aac'], imageTypes = ['.jpg', '.jpeg', '.png', '.webp'], videoTypes = ['.mp4', '.mov', '.webm', '.m4v'];
const round = value => Math.round(value * 1000) / 1000;

// ── The timing map ────────────────────────────────────────────────────────────────────────────────────────────────
// Measured on the bundled track (assets/sample/music.m4a, the reference's own audio, stream-copied; it decodes to the
// same samples as the reference file). Method: 48 kHz mono, 256-point spectra every 1 ms; a tick is the first
// millisecond where the band above 4 kHz stands 10 dB (6 dB for the soft ones) over its minimum of the 10 ms before,
// a swell or a thump the half-rise or +10 dB point of the band under 200 Hz. The track has no beat: a pad, a whoosh,
// clicks and two hits. Every change in the film sits on one of these moments; a config swaps words, never times.
export const SOUND = {
  // The opening hit (the track is silent before it): the light streak.
  hit: 0.074,
  // Four light ticks: the wordmark is typed.
  brand1: [0.677, 0.820, 0.991, 1.158],
  // The whoosh: the band under 200 Hz stands 10 dB over the pad from 2.060 (the cut to the dark ground) and attacks at
  // 2.142 (the particle letter and its flare).
  dark: 2.060, burst: 2.142,
  // A low thump: the particles blow apart.
  scatter: 3.722,
  // A soft tick, then the hit (+6 dB in both bands at 4.031–4.034): the cut into the interface, then its focus.
  ui: 3.969, focus: 4.032,
  // Soft ticks: the question, the input's tool row, the caret, the chips.
  question: 4.148, tools: 4.509, caret: 4.967, chips: 5.275,
  // Thirty key clicks, one per character in the reference ("Help me organize this Document" is 30 characters).
  // The first 29 type the prompt; the 30th is Enter.
  keys: [5.540, 5.578, 5.636, 5.683, 5.740, 5.807, 5.848, 5.884, 5.968, 6.003, 6.052, 6.100, 6.146, 6.191, 6.240,
    6.291, 6.346, 6.414, 6.466, 6.501, 6.563, 6.619, 6.685, 6.727, 6.772, 6.817, 6.861, 6.909, 6.953],
  enter: 7.001,
  // The button: its label, the file dragged in, dropped (it tilts), a thud (it wobbles), the collapse into light.
  label: 7.117, drag: 7.412, drop: 7.720, thud: 8.023, collapse: 8.328,
  // Analyzing: the pill, then a tick per dot step.
  analyze: 8.540, dots: [8.632, 8.939, 9.399, 9.856, 10.164],
  // The pill streaks away; the result card's strong hit (a glint), the flip, the surge, the glow collapse into the ring.
  out: 10.469, glint: 11.381, flip: 11.593, surge: 11.842, ring: 11.995,
  // The ring's glow flattens into a streak; four ticks type the wordmark again.
  streak: 12.301, brand2: [12.541, 12.682, 12.821, 12.961],
  // A soft tick as the pad's low end drops out (the band under 200 Hz falls 15 dB at 13.675): the sign-off dissolves in.
  // The loudest low hit of the track (13.940) then lands on the held sign-off, as in the reference.
  sign: 13.674, low: 13.940
};
// The reference's picture is 14.8 s; its audio decodes to 14.83 s. The film holds black to a round 14.9 s.
export const LENGTH = 14.9;
// The last stretch: the sign-off blurs out to black.
export const FADE = { from: 14.5, to: 14.8 };

// When a change shows. The renderer draws frame n at exactly n / 30 s. A change on a moment of the track shows on the
// first frame that starts at least LAG after it: 10–43 ms after the moment, never ahead of it, never a frame late.
export const FPS = 30, LAG = 0.01;
export const frameOf = t => Math.ceil((t + LAG) * FPS - 1e-9) / FPS;
const ms = t => Math.ceil(t * 1000 - 1e-6) / 1000;
// The step starts on the moment itself, or 2 ms after the frame before its frame when the moment comes earlier.
export const land = t => ms(Math.max(t, frameOf(t) - 1 / FPS + 0.002));

// ── The frame ─────────────────────────────────────────────────────────────────────────────────────────────────────
export const W = 1920, H = 1080, CX = 960, CY = 540;
// The interface at rest (from 7.0 s): a 1280-wide column, centred.
export const UI = { left: 320, width: 1280, helloTop: 262, qTop: 320, box: { top: 462, height: 230 }, chipsTop: 726 };
// Wordmark font sizes (px) for the three lockups: the light opening, over the particles, the close; the mark is 0.95 em.
export const LOCK = { a: 180, b: 118, f: 112, mark: 0.95, markF: 0.7, gap: 0.36, maxWidth: 1500 };
// The particle letter: its height on screen and the number of particles.
export const PARTICLES = { height: 640, count: 3000, strays: 520 };
// The result card's box (a video card keeps its clip's shape inside it).
export const CARD = { w: 1300, h: 770 };
// The reference's closing "Neon" has a 54 px cap height at 720p at 13.3 s: 81 px at 1080p. The lockup is ×1.035 into
// its slow push by then, so it is fitted at 78 px.
export const OUTRO_CAP = 78;
// Style "restrained": the horizon (a dark disc 2600 px across, its top edge at y 840; 780 in the outro), the close
// camera (one component at a time; input text about 4.5 % of the frame high at the rest scale 1.6–1.7), the status
// pill the button shrinks into (plane px), the result card, and the sparse even dots of the particle letter.
export const RS_HZ = { top: 840, r: 1300, outroY: -60 };
export const RS_CAMERA = {
  greet: { x: 1453, y: 670, scale: 2.7, rotationX: 9, rotationY: -15, rotation: -2 },
  question: { x: 410, y: 348, scale: 2.0, rotationX: 5, rotationY: -8, rotation: -1 },
  field: { x: 640, y: 38, scale: 1.6, rotationX: 3, rotationY: -5, rotation: 0 },
  typed: { x: 447, y: 41, scale: 1.72, rotationX: 1, rotationY: -2, rotation: 0 },
  button: { x: 0, y: -53, scale: 1.42, rotationX: 0, rotationY: 0, rotation: 0 },
  push: { x: 0, y: -56, scale: 1.5 }
};
export const RS_PILL = { w: 320, h: 64 };
export const RS_CARD = { w: 1240, h: 360 };
export const RS_PARTICLES = { count: 700, height: 740, dy: -100 };
export const STYLES = ['glow', 'restrained'];
// The question's size in the reference face; other faces are scaled at runtime to the same line width.
export const QUESTION_SIZE = 76;
// The interface camera: zoomed in on the greeting and turned away at the cut, pulled back and squared up by 7.0 s.
export const CAMERA = {
  start: { x: 860, y: 500, scale: 2.5, rotationX: 9, rotationY: -15, rotation: -2 },
  mid: { at: 5.5, x: 600, y: 40, scale: 1.54, rotationX: 4, rotationY: -7, rotation: -1 },
  rest: { at: 7.0, x: 0, y: 0, scale: 1, rotationX: 0, rotationY: 0, rotation: 0 },
  drift: { x: -20, y: -62, scale: 1.05 }
};

// The reference's own words, shared by every preset ("Hi Rey" is the original creator's name, so the greeting is not
// copied). `{name}` is replaced by the brand's name.
export const SHARED = {
  language: 'en',
  preset: 'neon',
  music: { file: '', volume: 1 },
  // Render-time motion blur on fast moves (HyperFrames data-motion-blur).
  motionBlur: true,
  greeting: 'Hi Alex',
  question: 'Where should we start?',
  tools: 'Tools',
  prompt: 'Help me organize this Document',
  upload: { label: 'Upload Document' },
  analyzing: 'Analyzing',
  result: {
    kind: 'doc',
    title: 'Q2 Marketing Campaign — Productivity Tool Launch',
    sections: [
      { heading: 'Overview', lines: ['Launching a cross-channel Q2 campaign to introduce the next-generation {name} workspace, positioning it as the fastest AI workflow companion for modern creators and teams.'] },
      { heading: 'Goals', bullets: true, lines: ['Increase product awareness and qualified organic sign-ups by 45% across Q2.', 'Drive rapid onboarding conversion through interactive document intelligence demos.', 'Establish brand authority with high-craft visual storytelling and creator partnerships.'] },
      { heading: 'Target Audience', lines: ['Creative directors, product teams, independent designers, and founders seeking instant synthesis, clean visual hierarchy, and zero-friction document organization.'] },
      { heading: 'Competitive Positioning', lines: ['Unlike legacy productivity suites, {name} unifies instant reasoning, drag-and-drop analysis, and real-time execution inside one minimalist dark-mode studio.'] }
    ]
  }
};
export const ICONS = ['image', 'music', 'pen', 'book', 'code', 'coffee', 'bulb', 'doc', 'chart', 'spark', 'search', 'news', 'bolt', 'flame', 'video', 'camera', 'film', 'shirt', 'slides', 'none'];
const LOOK_KEYS = Object.keys(PRESETS.neon.look);

const checked = Symbol('checked');
export const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const fixed = value => Number(value).toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
const px = v => round(v) + 'px';

// Widths are estimated here (Inter: a CJK character is about 1 em, a Latin letter about 0.55), so a line is sized to
// fit before the page lays out. `units` is the limit unit used in the field list: CJK 1, anything else 0.5.
const wide = ch => /[⺀-鿿豈-﫿＀-￯　-〿가-힯]/.test(ch);
export function measure(value) {
  let em = 0;
  for (const ch of String(value)) em += wide(ch) ? 1 : ch === ' ' ? 0.26 : /[·.,:;!|'’、il1Ijft[\]]/.test(ch) ? 0.3 : /[MWmw]/.test(ch) ? 0.86 : /[A-Z0-9+?&]/.test(ch) ? 0.66 : 0.56;
  return em;
}
// Fonts other than Inter run narrower or wider; a monospace is 0.6 em a character.
const FONT_WIDTH = { inter: 1, instrument: 0.8, jetbrains: null, poppins: 1.1, nunito: 1.02 };
export const measureIn = (value, font) => FONT_WIDTH[font] === null ? [...String(value)].length * 0.6 : measure(value) * (FONT_WIDTH[font] ?? 1);
export const units = value => [...String(value)].reduce((n, ch) => n + (wide(ch) ? 1 : 0.5), 0);
export const fit = (value, base, max, floor = 18, font = 'inter') => Math.max(floor, Math.min(base, Math.floor(max / measureIn(value, font))));

function text(value, max, label, optional = false) {
  if (optional && (value === undefined || value === null || value === '')) return '';
  if (typeof value !== 'string' || !value.trim() || units(value) > max) throw new Error(label + ' must be text up to ' + max + ' characters (a CJK character counts 1, a Latin letter 0.5).');
  return value;
}
function list(value, min, max, label) {
  if (!Array.isArray(value) || value.length < min || value.length > max) throw new Error(label + ' must list ' + (min === max ? min : min + '–' + max) + ' items.');
  return value;
}
export function asset(file, types, label) {
  if (typeof file !== 'string' || !types.includes(path.extname(file).toLowerCase())) throw new Error(label + ' must be a file of type ' + types.join(', ') + '.');
  const full = path.resolve(root, file);
  if (!full.startsWith(root + path.sep) || !fs.existsSync(full)) throw new Error(label + ' was not found in the template folder: ' + file);
  return file;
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
// A media file's length in seconds, from its movie header ('mvhd'); null when it has none (WAV, MP3).
export function mediaDuration(file) {
  const b = fs.readFileSync(path.resolve(root, file)), i = b.indexOf('mvhd');
  if (i < 0) return null;
  const v = b[i + 4];
  return v === 1 ? Number(b.readBigUInt64BE(i + 28)) / b.readUInt32BE(i + 24) : b.readUInt32BE(i + 20) / b.readUInt32BE(i + 16);
}
// A video's picture size, read from the first track header ('tkhd') with a non-zero size.
export function videoSize(file) {
  const b = fs.readFileSync(path.resolve(root, file));
  for (let i = b.indexOf('tkhd'); i > 0; i = b.indexOf('tkhd', i + 4)) {
    const version = b[i + 4], end = i + 4 + (version === 1 ? 96 : 84);
    const width = b.readUInt32BE(end - 8) / 65536, height = b.readUInt32BE(end - 4) / 65536;
    if (width > 0 && height > 0) return { width: Math.round(width), height: Math.round(height) };
  }
  throw new Error(file + ': cannot read its picture size.');
}

// n items onto k measured ticks. More items than ticks: they pair up, the extra ones on the last ticks (7 letters on
// 4 ticks type 1, 2, 2, 2). Fewer: they spread over the ticks, first and last kept. Returns each item's tick index.
export function assign(n, k) {
  if (n <= 0) return [];
  if (n <= k) return Array.from({ length: n }, (_, i) => n === 1 ? 0 : Math.round(i * (k - 1) / (n - 1)));
  const base = Math.floor(n / k), extra = n % k, out = [];
  for (let t = 0; t < k; t++) for (let j = 0; j < base + (t >= k - extra ? 1 : 0); j++) out.push(t);
  return out;
}
// Text as typed units, one per tick. A space rides on the character after it while there are more characters than
// ticks; after that, characters pair up evenly. Returns [{ text, tick }].
export function keystrokes(value, k) {
  let parts = [...value];
  for (let i = 0; parts.length > k && i < parts.length - 1;) {
    if (parts[i] === ' ') parts.splice(i, 2, ' ' + parts[i + 1]); else i++;
  }
  if (parts.length > k) {
    const at = assign(parts.length, k), out = [];
    parts.forEach((u, i) => { out[at[i]] = (out[at[i]] || '') + u; });
    parts = out;
  }
  const at = assign(parts.length, k);
  return parts.map((u, i) => ({ text: u, tick: at[i] }));
}

export function readConfig(file = path.join(root, 'template.json')) {
  return normalizeConfig(JSON.parse(fs.readFileSync(file, 'utf8')));
}

// Shared copy ← the preset's own words and look ← the config. `brand` overrides the preset's look field by field.
export function normalizeConfig(input) {
  if (!input || typeof input !== 'object') throw new Error('template.json must be an object.');
  if (input[checked]) return input;
  const presetName = input.preset ?? SHARED.preset;
  const preset = PRESETS[presetName];
  if (!preset) throw new Error('preset must be one of ' + Object.keys(PRESETS).join(', ') + '.');
  const b = input.brand ?? {};
  const brand = {
    name: b.name ?? preset.name, signoff: b.signoff ?? preset.signoff, model: b.model ?? preset.model,
    mark: b.mark ?? preset.mark, particle: { ...preset.particle, ...b.particle }, fonts: { ...preset.fonts, ...b.fonts }, weights: { ...preset.weights, ...b.weights }, look: { ...preset.look, ...b.look },
    restrained: { ...preset.restrained, ...b.restrained }
  };
  const c = {
    ...SHARED, placeholder: preset.placeholder, chips: preset.chips, ...input, preset: presetName, brand,
    music: { ...SHARED.music, ...input.music }, upload: { ...SHARED.upload, ...input.upload }, result: input.result ?? SHARED.result
  };
  if (typeof c.language !== 'string' || !c.language) throw new Error('language must be a BCP 47 tag such as en or zh-TW.');
  c.motionBlur = c.motionBlur !== false;
  c.style = input.style ?? 'glow';
  if (!STYLES.includes(c.style)) throw new Error('style must be one of ' + STYLES.join(', ') + '.');
  brand.name = text(brand.name, 8, 'brand.name');
  brand.signoff = text(brand.signoff, 12, 'brand.signoff');
  brand.model = text(brand.model, 6, 'brand.model', true);
  // The mark is a logo file: a preset key, or { file, mono } (mono: one colour, tinted to the ground).
  if (typeof brand.mark === 'string') {
    if (!MARKS[brand.mark]) throw new Error('brand.mark must be one of ' + Object.keys(MARKS).join(', ') + ', or { file, mono }.');
    brand.mark = MARKS[brand.mark];
  }
  if (!brand.mark || typeof brand.mark.file !== 'string') throw new Error('brand.mark must be { file, mono }.');
  brand.mark = { file: asset(brand.mark.file, ['.svg', '.png', '.webp'], 'brand.mark.file'), mono: !!brand.mark.mono };
  for (const role of ['display', 'ui']) if (!FONTS[brand.fonts[role]]) throw new Error('brand.fonts.' + role + ' must be one of ' + Object.keys(FONTS).join(', ') + '.');
  for (const k of LOOK_KEYS) if (brand.look[k] === undefined) throw new Error('brand.look.' + k + ' is missing.');
  const fill = v => typeof v === 'string' ? v.replaceAll('{name}', brand.name) : v;
  if (c.music.file) asset(c.music.file, audioTypes, 'music.file');
  if (!Number.isFinite(c.music.volume) || c.music.volume < 0 || c.music.volume > 2) throw new Error('music.volume must be 0–2.');
  c.greeting = text(fill(c.greeting), 16, 'greeting');
  c.question = text(fill(c.question), 20, 'question');
  c.placeholder = text(fill(c.placeholder), 22, 'placeholder');
  c.tools = text(c.tools, 8, 'tools', true);
  c.chips = list(c.chips, 5, 5, 'chips').map((chip, k) => {
    const v = typeof chip === 'string' ? { label: chip } : chip;
    if (!v || typeof v !== 'object') throw new Error('chips[' + k + '] must be text or { label, icon }.');
    const icon = v.icon ?? 'none';
    if (!ICONS.includes(icon)) throw new Error('chips[' + k + '].icon must be one of ' + ICONS.join(', ') + '.');
    return { label: text(fill(v.label), 9, 'chips[' + k + '].label'), icon };
  });
  // The five chips sit on one row under the input; together they must fit the frame with a margin.
  const row = chipRow(c.chips);
  if (row.width > 1720) throw new Error('chips are too long together (' + Math.round(row.width) + ' px of 1720): shorten a label.');
  c.prompt = text(fill(c.prompt), 30, 'prompt');
  c.upload = { label: text(fill(c.upload.label), 14, 'upload.label'), image: c.upload.image ? asset(c.upload.image, imageTypes, 'upload.image') : '' };
  c.analyzing = text(fill(c.analyzing), 10, 'analyzing');
  const r = c.result;
  if (!r || typeof r !== 'object') throw new Error('result must be { kind: "doc", title, sections } or { kind: "video", video }.');
  if ((r.kind ?? 'doc') === 'doc') {
    c.result = {
      kind: 'doc', title: text(fill(r.title), 30, 'result.title'),
      sections: list(r.sections, 2, 5, 'result.sections').map((s, k) => ({
        heading: text(fill(s?.heading), 16, 'result.sections[' + k + '].heading'), bullets: !!s?.bullets,
        lines: list(typeof s?.lines === 'string' ? [s.lines] : s?.lines, 1, 4, 'result.sections[' + k + '].lines').map((l, j) => text(fill(l), 110, 'result.sections[' + k + '].lines[' + j + ']'))
      }))
    };
    // The document must fit the card: 19 px lines, about 100 Latin letters to a line.
    const lines = c.result.sections.reduce((n, s) => n + 1.6 + s.lines.reduce((m, l) => m + Math.ceil(measure(l) * 24 / (CARD.w - 140)), 0), 0);
    if (lines > 18) throw new Error('result is too long for the card (' + lines.toFixed(1) + ' of 18 lines).');
  } else if (r.kind === 'video') {
    const video = asset(r.video, videoTypes, 'result.video');
    const start = r.start ?? 0, rate = r.rate ?? 1;
    if (!Number.isFinite(start) || start < 0) throw new Error('result.start must be seconds into the video.');
    if (!Number.isFinite(rate) || rate < 0.25 || rate > 4) throw new Error('result.rate must be 0.25–4.');
    c.result = { kind: 'video', video, start, rate, size: videoSize(video) };
  } else throw new Error('result.kind must be doc or video.');
  Object.defineProperty(c, checked, { value: true });
  return c;
}

// ── Icons (drawn; no third-party files) ───────────────────────────────────────────────────────────────────────────
const svgIcon = (body, size) => '<svg class="ic" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + body + '</svg>';
const ICON = {
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5L5 20"/>',
  music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  pen: '<path d="M4 20l4-1L19 8l-3-3L5 16z"/><path d="M14 7l3 3"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/>',
  code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5"/>',
  coffee: '<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 10h1.5a2.5 2.5 0 0 1 0 5H17M8 3v3M12 3v3"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  doc: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  spark: '<path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  news: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h10M7 12h10M7 16h6"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  flame: '<path d="M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5.3 1.8 1.3 2.6 2 2.6C11 8.5 11 6 12 3z"/>',
  video: '<rect x="3" y="5" width="13" height="14" rx="2"/><path d="M16 10l5-3v10l-5-3z"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  film: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 3v18M17 3v18M3 8h4M3 16h4M17 8h4M17 16h4"/>',
  shirt: '<path d="M8 3l-5 3 2 4 3-1v12h8V9l3 1 2-4-5-3c-.5 1.5-2 2.5-4 2.5S8.5 4.5 8 3z"/>',
  slides: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  caret: '<path d="M7 10l5 5 5-5"/>',
  upload: '<path d="M12 15V4M7.5 8.5L12 4l4.5 4.5"/><path d="M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15"/>'
};
// Chip geometry (px): font, padding, icon, gap. The row's width is estimated from the labels.
const CHIP = { font: 24, pad: 24, icon: 26, iconGap: 11, gap: 16, height: 64 };
export function chipRow(chips) {
  const widths = chips.map(c => CHIP.pad * 2 + measure(c.label) * CHIP.font + (c.icon !== 'none' ? CHIP.icon + CHIP.iconGap : 0));
  return { widths, width: widths.reduce((a, b) => a + b, 0) + CHIP.gap * (chips.length - 1) };
}

const rgbOf = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)).join(',');
// A soft light: a radial falloff close to a Gaussian, `peak` alpha at the centre and nothing at the rim, so it has no
// visible edge.
const soft = (color, peak, { rx = '80%', ry = '85%', at = '50% 50%', sigma = 0.55 } = {}) => 'radial-gradient(ellipse ' + rx + ' ' + ry + ' at ' + at + ', '
  + Array.from({ length: 11 }, (_, i) => {
    const r = i / 10, a = i === 10 ? 0 : peak * Math.exp(-((r / sigma) ** 2));
    return 'color-mix(in srgb, ' + color + ' ' + (a * 100).toFixed(2) + '%, transparent) ' + i * 10 + '%';
  }).join(', ') + ')';
// The light ground's dot grid varies dot to dot: a soft noise mask (alpha 0.5–0.9) laid over the regular grid.
const DOT_MASK = 'data:image/svg+xml,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='540' height='540'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.05' numOctaves='2' seed='7' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .9 0 0 0 .1'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>");
// Restrained grain: coarser and stronger (about 0.105 over the frame).
const GRAIN_RS = 'data:image/svg+xml,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='256' height='256'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.7' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 1.6 -.3'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>");
// The interface and result scenes sit a step darker than the particle scene and the outro (as in the reference).
const SHADE = 0.85;
// Fine film grain: fractal noise tiled over the frame at a few percent, moved every frame.
const GRAIN = 'data:image/svg+xml,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='256' height='256'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 1.6 -.3'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>");

export function build(input = readConfig(), { write = true } = {}) {
  const config = normalizeConfig(input), steps = [], states = new Map();
  const brand = config.brand, look = brand.look;
  // Style "restrained": one light per scene (a horizon under a dark disc), dry type and interface.
  const RS = config.style === 'restrained', rs = brand.restrained;
  // Every animated element starts from a known state (a set at 0) and each move is a fromTo from the state before it,
  // so any frame can be drawn on its own.
  const init = (sel, props) => {
    if (states.has(sel)) throw new Error(sel + ' has two start states');
    states.set(sel, { ...props }); steps.push({ sel, t: 0, to: { ...props } });
  };
  const set = (sel, t, props) => {
    const now = states.get(sel);
    if (!now) throw new Error('No start state for ' + sel);
    for (const k of Object.keys(props)) if (!(k in now)) throw new Error(sel + ' has no start value for ' + k);
    Object.assign(now, props); steps.push({ sel, t: round(t), to: { ...props } });
  };
  const move = (sel, t, d, props, ease = 'none') => {
    const now = states.get(sel);
    if (!now) throw new Error('No start state for ' + sel);
    const from = {};
    for (const k of Object.keys(props)) {
      if (!(k in now)) throw new Error(sel + ' has no start value for ' + k);
      from[k] = now[k];
    }
    Object.assign(now, props);
    steps.push({ sel, t: round(t), d: round(d), from, to: { ...props }, ease });
  };
  // Shown is 'inherit', never 'visible': a child set visible would show through a hidden parent.
  const show = (sel, t) => set(sel, t, { visibility: 'inherit' }), hide = (sel, t) => set(sel, t, { visibility: 'hidden' });
  const blur = b => 'blur(' + b + 'px)';

  const S = SOUND;
  // A clip result needs two seconds on screen: the pill streaks off on the third dot tick (9.399) instead of 10.469.
  // Restrained: a short wait (the box becomes the status pill for 0.6 s) and the time saved goes to the result.
  const OUT = RS ? S.dots[1] : config.result.kind === 'video' ? S.dots[2] : S.out;
  const T = {
    hit: land(S.hit), brand1: S.brand1.map(land), dark: land(S.dark), burst: land(S.burst), scatter: land(S.scatter),
    ui: land(S.ui), focus: land(S.focus), question: land(S.question), tools: land(S.tools), caret: land(S.caret), chips: land(S.chips),
    keys: S.keys.map(land), enter: land(S.enter), label: land(S.label), drag: land(S.drag), drop: land(S.drop), thud: land(S.thud),
    collapse: land(S.collapse), analyze: land(S.analyze), dots: S.dots.map(land), out: land(OUT),
    glint: land(S.glint), flip: land(S.flip), surge: land(S.surge), ring: land(S.ring), streak: land(S.streak),
    brand2: S.brand2.map(land), sign: land(S.sign)
  };

  // ── Brand pieces ──
  // The logo exactly as the file draws it; a one-colour file takes the ground's ink (black on light, white on dark).
  const mark = brand.mark, aspect = 1;
  const logo = (tint, forceMono = false) => mark.mono || forceMono ? '<i class="mkm" style="-webkit-mask-image:url(&quot;' + esc(mark.file) + '&quot;);mask-image:url(&quot;' + esc(mark.file) + '&quot;);background:' + tint + '"></i>'
    : '<i class="mkf" style="background-image:url(&quot;' + esc(mark.file) + '&quot;)"></i>';
  // Where the logo's own colour would sit on light of the same hue (Claude orange, ByteDance cyan), the dark-ground
  // lockups use the official one-colour version of the mark in ivory.
  const monoDark = look.outroMark === 'mono';
  const glowRgb = rgbOf(look.glow), tintDark = look.core, tintLight = look.lightGlow;
  const display = brand.fonts.display, typing = keystrokes(brand.name, 4);

  // A lockup: the mark and the wordmark on one centred line. Typed, the name comes in groups (one per tick); each group
  // grows from no width to its own, so the line re-centres as it grows and the mark slides left, as in the reference.
  // `exact`: each group grows to its own measured width (the page measures it once the faces are loaded: a value
  // '@w:#id' is that element's laid-out width), so the line stays on the frame's centre the whole time. `sign` adds the
  // sign-off over the wordmark at the same start, for an in-place dissolve.
  const lockup = (p, size, { typed = false, tone = 'ink', word = brand.name, weight = brand.weights.word, markRatio = LOCK.mark, exact = false, sign = '', halo = false, fringe = false, monoMark = false } = {}) => {
    const longest = sign && measureIn(sign, display) > measureIn(word, display) ? sign : word;
    const fs_ = Math.min(size, fit(longest, size, LOCK.maxWidth - size * (markRatio * aspect + LOCK.gap), 24, display));
    const mh = round(fs_ * markRatio), mw = round(mh * aspect), gap = round(fs_ * LOCK.gap);
    const parts = typed ? typing : [{ text: word, tick: 0 }];
    const groups = '<span class="wtx" id="' + p + '-wtx">' + parts.map((u, n) => '<span class="gl" id="' + p + '-g' + n + '"' + (n === 0 ? ' style="padding-left:' + px(gap) + '"' : '') + '>' + esc(u.text).replaceAll(' ', '&nbsp;') + '</span>').join('') + '</span>';
    const html = '<span class="lock ' + tone + (fringe ? ' fringe' : '') + (tone === 'glow' && look.textEdge ? ' contrast' : '') + '" id="' + p + '-lock" style="font-size:' + fs_ + 'px;font-weight:' + weight + '">'
      + '<span class="mkw" id="' + p + '-mk" style="width:' + px(mw) + ';height:' + px(mh) + '">' + (halo ? '<i class="mhalo" id="' + p + '-halo"></i>' : '') + '<span class="mk" style="width:' + px(mw) + ';height:' + px(mh) + '">' + logo(tone === 'ink' ? look.ink : look.text, tone !== 'ink' && (monoDark || monoMark)).replace('<i class="mkm"', '<i class="mkm" id="' + p + '-mkm"') + '</span></span>'
      + (sign ? '<span class="wsw" id="' + p + '-wsw">' + groups + '<span class="wtx sgn" id="' + p + '-sg" style="padding-left:' + px(gap) + ';font-weight:' + brand.weights.signoff + '">' + esc(sign).replaceAll(' ', '&nbsp;') + '</span></span>' : groups) + '</span>';
    // The most each group grows to: its measured width, or an estimate with room to spare.
    const caps = parts.map((u, n) => exact ? '@w:#' + p + '-g' + n : round(measureIn(u.text, display) * fs_ * 1.15 + (n === 0 ? gap : 0) + 8));
    return { html, parts, caps, size: fs_, gap };
  };
  // A typed group comes in tinted with the brand's light and a glow, and settles to its colour within 0.35 s (on the
  // main wordmark it settles to a faint red/cyan fringe).
  const trail = (tint, fringe) => ({ from: { color: tint, textShadow: '-0px 0px 16px rgba(' + glowRgb + ',0.9), 0px 0px 5px rgba(' + glowRgb + ',0.7)' },
    to: { textShadow: fringe ? '-1.2px 0px 0px rgba(255,40,80,0.3), 1.2px 0px 0px rgba(0,220,255,0.3)' : '-0px 0px 0px rgba(' + glowRgb + ',0), 0px 0px 0px rgba(' + glowRgb + ',0)' } });
  const typeLock = (p, L, ticks, { tint, final, fringe = false }) => {
    L.parts.forEach((u, n) => {
      const g = '#' + p + '-g' + n, t = ticks[u.tick], next = L.parts[n + 1] ? ticks[L.parts[n + 1].tick] : t + 1, tr = trail(tint, fringe);
      init(g, { opacity: 0, filter: blur(10), maxWidth: 0, ...tr.from });
      move(g, t, round(Math.min(0.15, next - t - 0.004)), { maxWidth: L.caps[n] }, 'spring');
      move(g, t, 0.12, { opacity: 1, filter: blur(0) }, 'power2.out');
      move(g, t, 0.35, { color: final, ...tr.to }, 'power1.out');
    });
  };

  const keys = keystrokes(config.prompt, S.keys.length), row = chipRow(config.chips);
  // The result card's size: the document card, or a clip's own shape two thirds of the frame high.
  const R = config.result;
  let cardW = RS ? RS_CARD.w : CARD.w, cardH = RS ? RS_CARD.h : CARD.h;
  if (R.kind === 'video') { const k = Math.min(1500 / R.size.width, 720 / R.size.height); cardW = Math.round(R.size.width * k); cardH = Math.round(R.size.height * k); }
  let A, B, F, cardIn;
  if (RS) ({ A, B, F, cardIn } = restrained());
  else {
  // ── Grounds ──
  init('#g-light', { visibility: 'inherit' });
  init('#g-dark', { visibility: 'hidden' });
  init('#g-glow', { opacity: 0, scale: 1 });
  init('#g-spot', { opacity: 0 });
  init('#g-shade', { opacity: 0 });
  const gain = look.glowGain ?? 1;
  init('#vig', { visibility: 'hidden' });
  // The grain moves to a new place every frame.
  init('#grain', { backgroundPosition: '0px 0px' });
  move('#grain', 0, LENGTH, { backgroundPosition: '113237px 70411px' }, 'steps(' + Math.round(LENGTH * FPS) + ')');
  init('#g-wash', { opacity: 0, x: -60 });
  init('#fade', { opacity: 0 });

  // ── 1–3 · The light opening (0–2.10 s). Frame 0 is the empty dotted ground. On the hit a streak of light runs in from
  // the right to the centre, swells into a glow and leaves the mark there; a ring runs out to the edges. On the four
  // ticks the wordmark types itself beside the mark, the lockup sliding to stay centred, and the camera eases in.
  A = lockup('a', LOCK.a, { typed: true, tone: 'ink', exact: true, fringe: true });
  init('#a', { visibility: 'inherit' });
  init('#a-streak', { x: 1980, scaleX: 1, opacity: 1 });
  move('#a-streak', T.hit, 0.12, { x: CX - 40 }, 'sine.out');
  move('#a-streak', round(T.hit + 0.12), 0.12, { scaleX: 0, opacity: 0 }, 'power2.out');
  init('#a-blob', { scale: 0.3, opacity: 0 });
  move('#a-blob', round(T.hit + 0.1), 0.14, { scale: 1, opacity: 1 }, 'power2.out');
  move('#a-blob', round(T.hit + 0.24), 0.3, { scale: 1.2, opacity: 0 }, 'sine.out');
  init('#a-ring', { xPercent: -50, yPercent: -50, width: 140, height: 140, opacity: 0 });
  move('#a-ring', round(T.hit + 0.12), 0.06, { opacity: 1 }, 'none');
  move('#a-ring', round(T.hit + 0.12), 0.26, { width: 1640, height: 1640 }, 'power2.out');
  move('#a-ring', round(T.hit + 0.38), 0.84, { width: 2300, height: 2300, opacity: 0 }, 'none');
  init('#a-mk', { scale: 0.3, rotation: -40, opacity: 0 });
  move('#a-mk', round(T.hit + 0.12), 0.18, { scale: 1, rotation: 0, opacity: 1 }, 'back.out(1.6)');
  typeLock('a', A, T.brand1, { tint: tintLight, final: look.ink, fringe: true });
  init('#a-lock', { scale: 0.88 });
  move('#a-lock', T.brand1[0], round(T.dark - T.brand1[0] - 0.05), { scale: 1 }, 'sine.out');

  const B_DEFOCUS = 3.5, B_SWEEP = 3.5, B_RING_GONE = 2.7;
  // ── 4–6 · The dark particle scene (2.10–4.00 s). Hard cut to the deep ground and its central glow alone. On the
  // whoosh's attack the wordmark's first letter appears as thousands of drifting points of light (drawn on the canvas)
  // with the lockup glowing over it, a horizontal flare and a ring running out; the camera pushes in slowly. On the low
  // thump the lockup blurs away and the particles blow apart; the glow stays alone until the cut.
  B = lockup('b', LOCK.b, { tone: 'glow' });
  hide('#a', T.dark); hide('#g-light', T.dark); show('#g-dark', T.dark); show('#vig', T.dark);
  set('#g-glow', T.dark, { opacity: gain });
  init('#b', { visibility: 'hidden', scale: 1 });
  show('#b', T.burst);
  move('#b', T.burst, round(T.scatter - T.burst), { scale: 1.07 }, 'sine.out');
  init('#b-lock', { opacity: 0, filter: blur(16) });
  move('#b-lock', T.burst, 0.14, { opacity: 1, filter: blur(0) }, 'power2.out');
  // The lockup starts to defocus a beat before the particles go, then blurs away with them.
  move('#b-lock', B_DEFOCUS, round(T.scatter - B_DEFOCUS), { filter: blur(3.5) }, 'sine.in');
  move('#b-lock', T.scatter, 0.24, { opacity: 0, filter: blur(18) }, 'power1.out');
  // The anamorphic flare sweeps slowly from left of the text to right of it.
  init('#b-flare', { opacity: 0, scaleX: 1.5, scaleY: 3.2, x: -250 });
  set('#b-flare', T.burst, { opacity: 1 });
  move('#b-flare', T.burst, 0.5, { scaleX: 1, scaleY: 1, opacity: 0.85 }, 'power2.out');
  move('#b-flare', T.burst, round(B_SWEEP - T.burst), { x: 300 }, 'sine.inOut');
  move('#b-flare', T.scatter, 0.3, { opacity: 0 }, 'power1.out');
  // A thick, heavily blurred ring, brighter on one side, runs out and is gone by 2.7 s.
  init('#b-ring', { xPercent: -50, yPercent: -50, width: 820, height: 820, opacity: 0 });
  set('#b-ring', T.burst, { opacity: 1 });
  move('#b-ring', T.burst, round(B_RING_GONE - T.burst), { width: 2100, height: 2100, opacity: 0 }, 'power1.out');
  move('#g-glow', T.scatter, round(T.ui - T.scatter - 0.04), { scale: 1.12 }, 'sine.out');
  hide('#b', T.ui);

  // ── 7–12 · The interface (4.00–8.33 s). Hard cut on the soft tick to a glassy dark UI close up and turned away, the
  // greeting blurred; it comes into focus on the hit. The camera pulls back and squares up the whole time. The question
  // blurs in, the input's tool row and caret come on, the chips slide in left to right, then the prompt types one key
  // click at a time. Enter turns the input into a bright button; its label lands, a file is dragged in, dropped (the
  // button tips in 3D) and thuds.
  const C0 = CAMERA.start, CM = CAMERA.mid, CR = CAMERA.rest, CD = CAMERA.drift;
  set('#g-glow', T.ui, { opacity: 0, scale: 1 });
  set('#g-spot', T.ui, { opacity: gain });
  set('#g-shade', T.ui, { opacity: SHADE });
  // Depth of field: the far side of the turned close-up is soft until the plane squares up.
  init('#c-dof', { opacity: 1 });
  move('#c-dof', CM.at - 0.2, 1.2, { opacity: 0 }, 'sine.inOut');
  init('#c', { visibility: 'hidden' });
  show('#c', T.ui);
  init('#c-ui', { x: C0.x, y: C0.y, scale: C0.scale, rotationX: C0.rotationX, rotationY: C0.rotationY, rotation: C0.rotation, filter: blur(14) });
  move('#c-ui', T.ui, round(T.focus - T.ui + 0.04), { filter: blur(0) }, 'power1.out');
  set('#c-ui', round(T.focus + 0.06), { filter: 'none' });
  move('#c-ui', T.ui, round(CM.at - T.ui), { x: CM.x, y: CM.y, scale: CM.scale, rotationX: CM.rotationX, rotationY: CM.rotationY, rotation: CM.rotation }, 'none');
  move('#c-ui', CM.at, round(CR.at - CM.at), { x: CR.x, y: CR.y, scale: CR.scale, rotationX: 0, rotationY: 0, rotation: 0 }, 'power1.out');
  move('#c-ui', CR.at, round(T.collapse - CR.at), { x: CD.x, y: CD.y, scale: CD.scale }, 'sine.inOut');
  init('#c-q', { opacity: 0, y: 30, filter: blur(16) });
  move('#c-q', T.question, 0.15, { opacity: 1, y: 0, filter: blur(0) }, 'power2.out');
  init('#c-row', { opacity: 0 });
  move('#c-row', T.tools, 0.2, { opacity: 1 }, 'power1.out');
  // The caret: on with its tick, one blink, solid while typing.
  init('#c-caret', { opacity: 0 });
  set('#c-caret', T.caret, { opacity: 1 });
  set('#c-caret', round(T.caret + 0.3), { opacity: 0 });
  set('#c-caret', T.keys[0], { opacity: 1 });
  config.chips.forEach((chip, k) => {
    init('#c-chip' + k, { opacity: 0, x: -70, filter: blur(10) });
    move('#c-chip' + k, round(T.chips + k * 0.045), 0.45, { opacity: 1, x: 0, filter: blur(0) }, 'spring');
  });
  // The prompt: one key click, one unit.
  init('#c-ph', { display: 'inline' });
  set('#c-ph', T.keys[0], { display: 'none' });
  keys.forEach((u, k) => {
    const tr = trail(tintDark, false);
    init('#c-k' + k, { display: 'none', ...tr.from });
    set('#c-k' + k, T.keys[u.tick], { display: 'inline' });
    move('#c-k' + k, T.keys[u.tick], 0.35, { color: look.text, ...tr.to }, 'power1.out');
  });
  // Enter: the input fills with light, its contents go, a sheen crosses it.
  init('#c-fill', { opacity: 0 });
  init('#c-halo', { opacity: 0 });
  init('#c-field', { opacity: 1 });
  init('#c-sheen', { x: -520 });
  move('#c-fill', T.enter, 0.1, { opacity: 1 }, 'power1.out');
  move('#c-halo', T.enter, 0.16, { opacity: 1 }, 'power1.out');
  move('#c-field', T.enter, 0.08, { opacity: 0 }, 'power1.out');
  move('#c-row', T.enter, 0.08, { opacity: 0 }, 'power1.out');
  set('#c-caret', T.enter, { opacity: 0 });
  move('#c-sheen', T.enter, 0.38, { x: UI.width + 200 }, 'power1.out');
  init('#c-label', { opacity: 0, scale: 0.94, filter: blur(10) });
  move('#c-label', T.label, 0.4, { opacity: 1, scale: 1, filter: blur(0) }, 'spring');
  // The file and the hand rise into the button; the drop tips the button; the thud wobbles it.
  init('#c-doc', { opacity: 0, y: 330, rotation: -10 });
  init('#c-hand', { opacity: 0, x: 30, y: 360 });
  move('#c-doc', T.drag, 0.3, { opacity: 1, y: 0, rotation: 0 }, 'spring');
  move('#c-hand', T.drag, 0.26, { opacity: 1, x: 0, y: 0 }, 'power3.out');
  init('#c-btn', { rotationX: 0, rotationY: 0, rotation: 0, scale: 1, filter: 'blur(0px) brightness(1)', opacity: 1 });
  move('#c-btn', T.drop, 0.3, { rotationX: 14, rotationY: -9, rotation: 3.6, scale: 1.05 }, 'spring');
  move('#c-doc', T.drop, 0.2, { y: 8 }, 'power2.out');
  move('#c-hand', T.drop, 0.22, { x: 16, y: -22 }, 'power2.out');
  move('#c-btn', T.thud, 0.09, { rotationX: 8, rotation: 1.8 }, 'power2.out');
  move('#c-btn', round(T.thud + 0.09), 0.2, { rotationX: 12, rotation: 3 }, 'sine.inOut');

  // ── 13 · The collapse (8.33 s). The button shrinks into a glowing pill of light, a ring runs out from it, the rest of
  // the interface blurs away and light washes in behind.
  const btnY = round(CY + (UI.box.top + UI.box.height / 2 - CY) * CD.scale + CD.y);
  move('#c-btn', T.collapse, 0.14, { scale: 0.3, rotationX: 0, rotationY: 0, rotation: 0, opacity: 0, filter: 'blur(6px) brightness(2.4)' }, 'power2.out');
  for (const sel of ['#c-hello', '#c-chips']) init(sel, { opacity: 1, filter: blur(0) });
  for (const sel of ['#c-hello', '#c-q', '#c-chips']) move(sel, round(T.collapse + 0.12), 0.24, { opacity: 0, filter: blur(12) }, 'sine.in');
  init('#c-pill', { xPercent: -50, yPercent: -50, opacity: 0, scale: 2.6, y: btnY });
  move('#c-pill', T.collapse, 0.14, { opacity: 1, scale: 1 }, 'power2.out');
  move('#c-pill', round(T.collapse + 0.14), round(T.analyze - T.collapse - 0.14), { y: 486 }, 'sine.inOut');
  init('#c-ring', { xPercent: -50, yPercent: -50, width: 300, height: 300, opacity: 0, y: btnY });
  set('#c-ring', T.collapse, { opacity: 0.95 });
  move('#c-ring', T.collapse, 0.6, { width: 2600, height: 2600, opacity: 0 }, 'power2.out');
  move('#g-wash', T.collapse, 0.32, { opacity: look.washGain ?? gain }, 'power1.out');
  move('#g-shade', T.collapse, 0.32, { opacity: 0.65 }, 'power1.out');

  // ── 14 · Analyzing (8.54–10.47 s). The light pill becomes the Analyzing pill; its dots step on the ticks, a spinner
  // turns, a sheen crosses it on the third tick, the camera pushes in and the light behind it drifts.
  init('#d', { visibility: 'hidden' });
  show('#d', T.analyze);
  move('#c-pill', T.analyze, 0.1, { opacity: 0, scale: 1.25 }, 'power1.out');
  hide('#c', round(T.analyze + 0.12));
  init('#d-pill', { opacity: 0, scale: 0.86, filter: blur(10) });
  move('#d-pill', T.analyze, 0.12, { opacity: 1, scale: 1, filter: blur(0) }, 'power2.out');
  set('#d-pill', round(T.analyze + 0.13), { filter: 'none' });
  init('#d-push', { scale: 1 });
  move('#d-push', round(T.analyze + 0.12), round(T.out - T.analyze - 0.12), { scale: 1.36 }, 'power1.out');
  init('#d-spin', { rotation: 0 });
  move('#d-spin', T.analyze, round(T.out - T.analyze), { rotation: round(360 * (T.out - T.analyze) / 0.85) }, 'none');
  move('#g-wash', round(T.collapse + 0.32), round(T.out - T.collapse - 0.32), { x: 60 }, 'sine.inOut');
  const dotSteps = [1, 2, 3, 1, 2];
  for (const k of [1, 2, 3]) init('#d-' + k, { opacity: 0 });
  T.dots.forEach((t, n) => { if (t < T.out - 1e-6) for (const k of [1, 2, 3]) set('#d-' + k, t, { opacity: k <= dotSteps[n] ? 1 : 0 }); });

  // ── 15 · The pill streaks off and the result card arrives (10.47–11.6 s): a dark frame, then the card out of a blur,
  // swinging in from the upper right and turning slowly in 3D. The strong hit sends a glint across it.
  init('#d-stretch', { x: 0, scaleX: 1, scaleY: 1, opacity: 1, filter: blur(0) });
  move('#d-stretch', T.out, 0.1, { x: 520, scaleX: 3, scaleY: 0.32, opacity: 0, filter: blur(14) }, 'power1.out');
  init('#d-streak', { opacity: 0, scaleX: 0.3, x: 0 });
  set('#d-streak', T.out, { opacity: 1 });
  move('#d-streak', T.out, 0.12, { scaleX: 1.6, x: 700, opacity: 0 }, 'power2.out');
  move('#g-wash', T.out, 0.12, { opacity: 0 }, 'power1.out');
  move('#g-shade', T.out, 0.2, { opacity: SHADE }, 'power1.out');
  hide('#d', round(T.out + 0.14));
  move('#g-spot', T.out, 0.2, { opacity: 0 }, 'power1.out');
  cardIn = round(frameOf(OUT) + 2 / FPS - 0.03);
  init('#e', { visibility: 'hidden' });
  show('#e', cardIn);
  init('#e-in', { opacity: 0, filter: blur(26) });
  move('#e-in', cardIn, 0.28, { opacity: 1, filter: blur(0) }, 'power2.out');
  set('#e-in', round(cardIn + 0.29), { filter: 'none' });
  init('#e-card', { x: 340, y: -170, scale: 0.78, rotationX: 16, rotationY: -40, rotation: -4 });
  move('#e-card', cardIn, 0.45, { x: 0, y: 0, scale: 1, rotationX: 6, rotationY: -8, rotation: -1.5 }, 'spring');
  move('#e-card', round(cardIn + 0.45), round(T.flip - cardIn - 0.45), { rotationX: 4, rotationY: 7, rotation: 1, scale: 1.04 }, 'sine.inOut');
  init('#e-glint', { x: -1100 });
  move('#e-glint', T.glint, 0.42, { x: 1100 }, 'power1.out');
  init('#e-edge', { opacity: 0 });
  move('#e-edge', T.glint, 0.06, { opacity: 1 }, 'power1.out');
  move('#e-edge', round(T.glint + 0.06), 0.4, { opacity: 0.25 }, 'sine.out');

  // ── 16 · Flip and glow collapse (11.6–12.0 s): the card turns over to a glowing face, surges at the camera on the
  // next tick and collapses into a point of light.
  move('#e-card', T.flip, 0.15, { rotationY: 183, rotationX: 4, rotation: 0 }, 'power2.out');
  init('#e-layers', { opacity: 1 });
  set('#e-layers', T.flip, { opacity: 0 });
  init('#e-back', { filter: 'brightness(1)' });
  move('#e-card', T.surge, 0.08, { scale: 1.2 }, 'power2.out');
  move('#e-back', T.surge, 0.08, { filter: look.glass ? 'brightness(1.12)' : 'brightness(1.35)' }, 'power2.out');
  const fold = round(T.ring - 0.075);
  move('#e-card', round(T.surge + 0.08), round(fold - T.surge - 0.08), { scale: 0.04 }, 'power2.in');
  move('#e-in', round(T.surge + 0.08), round(fold - T.surge - 0.08), { opacity: 0 }, 'power2.in');
  hide('#e', T.ring);

  // ── 17–21 · Ring, lockup, sign-off (12.0–14.9 s). On the hit a ring and a glow open around the mark; the glow
  // flattens into a horizontal streak; the wordmark types itself again, glowing, one group a tick; as the pad's low end
  // drops out the lockup dissolves into the sign-off (three frames, both blurred), which holds through the low hit; the
  // last half second blurs out to black.
  F = lockup('f', LOCK.f, { typed: true, tone: 'glow', markRatio: LOCK.markF, exact: true, sign: brand.signoff, halo: look.halo > 0, fringe: true });
  init('#f', { visibility: 'hidden', opacity: 1, filter: blur(0) });
  show('#f', T.ring);
  set('#g-shade', T.ring, { opacity: 0 });
  init('#f-ring', { xPercent: -50, yPercent: -50, width: 900, height: 900, opacity: 0 });
  set('#f-ring', T.ring, { opacity: 0.75 });
  move('#f-ring', T.ring, 0.26, { width: 1480, height: 1480 }, 'power2.out');
  move('#f-ring', round(T.ring + 0.26), round(T.streak - T.ring - 0.26), { width: 1540, height: 1540 }, 'none');
  move('#f-ring', T.streak, 0.45, { width: 1700, height: 1700, opacity: 0 }, 'sine.out');
  // The round glow inside the ring collapses into a thin streak on the next tick: brightest under the lockup's centre,
  // trailing off to the right. A big soft bloom, centred and edgeless, sits behind it all to the end.
  init('#f-glow', { opacity: 0, scale: 0.5 });
  move('#f-glow', T.ring, 0.26, { opacity: 1, scale: 1 }, 'power2.out');
  move('#f-glow', T.streak, 0.34, { opacity: 0, scale: 0.55 }, 'power2.out');
  const bs = look.bloomSize;
  init('#f-bloom', { opacity: 0, scale: round(0.8 * bs) });
  move('#f-bloom', T.ring, 0.3, { opacity: round(0.75 * gain), scale: round(0.92 * bs) }, 'power2.out');
  move('#f-bloom', T.streak, 0.5, { opacity: gain, scale: bs }, 'power2.out');
  init('#f-streak', { opacity: 0, scaleX: 0.12 });
  move('#f-streak', T.streak, 0.36, { opacity: 1, scaleX: 1 }, 'power2.out');
  init('#f-mk', { scale: 0.55, opacity: 0 });
  move('#f-mk', T.ring, 0.24, { scale: 1, opacity: 1 }, 'power2.out');
  typeLock('f', F, T.brand2, { tint: tintDark, final: '#FFFFFF', fringe: true });
  // A white mark inside white light is lit from behind: it stands as a dark silhouette in the ring's glow and turns
  // white as the glow collapses into the streak (no disc behind it).
  if (look.ringMark && mark.mono) { init('#f-mkm', { backgroundColor: look.ringMark }); move('#f-mkm', round(T.streak + 0.08), 0.14, { backgroundColor: look.text }, 'power1.inOut'); }
  // The dark disc behind the mark is only needed inside the ring's bright glow; it fades as the glow flattens.
  if (look.halo > 0) { init('#f-halo', { opacity: look.halo }); move('#f-halo', T.streak, 0.5, { opacity: 0 }, 'sine.out'); }
  // The lockup scales about the frame's centre, so it stays centred while it breathes in.
  init('#f-lock', { scale: 1 });
  move('#f-lock', T.brand2[0], round(FADE.from - T.brand2[0]), { scale: 1.06 }, 'sine.out');
  // The sign-off dissolve: the wordmark blurs out and the sign-off blurs in from the same start after the mark, while
  // the line widens from one measured width to the other, so the mark slides to its new place without a jump.
  init('#f-wsw', { width: 'auto' });
  set('#f-wsw', T.sign, { width: '@w:#f-wtx' });
  move('#f-wsw', T.sign, 0.12, { width: '@w:#f-sg' }, 'power2.out');
  init('#f-wtx', { opacity: 1, filter: blur(0) });
  move('#f-wtx', T.sign, 0.1, { opacity: 0, filter: blur(14) }, 'power1.out');
  init('#f-sg', { opacity: 0, filter: blur(14) });
  move('#f-sg', T.sign, 0.1, { opacity: 1, filter: blur(0) }, 'power1.out');
  move('#f', FADE.from, round(FADE.to - FADE.from), { opacity: 0, filter: blur(14) }, 'sine.in');
  move('#fade', round(FADE.from + 0.05), round(FADE.to - FADE.from - 0.05), { opacity: 1 }, 'sine.in');
  }

  // ── Style "restrained": the same moments, one light per scene ──
  function restrained() {
    const lag = 0.08, K = RS_CAMERA, PW = RS_PILL.w, PH = RS_PILL.h;
    // A typed group comes in dry: it widens on its tick, sharpens, rises a few pixels with a spring and settles to its colour.
    const typeDry = (p, L, ticks, from, final) => L.parts.forEach((u, n) => {
      const g = '#' + p + '-g' + n, t = ticks[u.tick], next = L.parts[n + 1] ? ticks[L.parts[n + 1].tick] : t + 1;
      init(g, { opacity: 0, filter: blur(8), maxWidth: 0, y: 10, color: from });
      move(g, t, round(Math.min(0.15, next - t - 0.004)), { maxWidth: L.caps[n] }, 'spring');
      move(g, t, 0.12, { opacity: 1, filter: blur(0) }, 'power2.out');
      move(g, t, 0.4, { y: 0 }, 'spring');
      move(g, t, 0.3, { color: final }, 'power1.out');
    });
    // Grounds: the paper, the neutral dark, the interface's soft top light, the waiting light, the horizon.
    init('#g-light', { visibility: 'inherit' });
    init('#g-dark', { visibility: 'hidden' });
    init('#g-spot', { opacity: 0 });
    init('#vig', { visibility: 'hidden' });
    init('#grain', { backgroundPosition: '0px 0px' });
    move('#grain', 0, LENGTH, { backgroundPosition: '113237px 70411px' }, 'steps(' + Math.round(LENGTH * FPS) + ')');
    init('#g-wash', { opacity: 0, x: -80 });
    init('#fade', { opacity: 0 });
    init('#hz', { visibility: 'hidden', y: 40, opacity: 1 });
    init('#hz-glow', { opacity: 0 });
    init('#hz-line', { opacity: 0 });
    init('#hz-flare', { opacity: 0, scaleX: 0.5 });

    // 1–3 · The light opening: the paper's soft bloom is the one light. The mark springs in on the hit; the wordmark
    // types itself on the four ticks.
    const A = lockup('a', LOCK.a, { typed: true, tone: 'ink', exact: true });
    init('#a', { visibility: 'inherit' });
    init('#a-mk', { scale: 0.4, rotation: -30, opacity: 0 });
    move('#a-mk', T.hit, 0.12, { opacity: 1 }, 'power2.out');
    move('#a-mk', T.hit, 0.55, { scale: 1, rotation: 0 }, 'spring');
    typeDry('a', A, T.brand1, '#9A9AA2', look.ink);
    init('#a-lock', { scale: 0.92 });
    move('#a-lock', T.brand1[0], round(T.dark - T.brand1[0] - 0.05), { scale: 1 }, 'sine.out');

    // 4–6 · Hard cut to the dark: the horizon lies dim under its disc. On the whoosh it rises and lights; the letter
    // appears above it in sparse even dots with the lockup over it. On the low thump the lockup blurs away, the dots
    // blow apart and the horizon dims.
    const B = lockup('b', LOCK.b, { tone: 'glow', monoMark: true }), BY = RS_PARTICLES.dy;
    hide('#a', T.dark); hide('#g-light', T.dark); show('#g-dark', T.dark); show('#vig', T.dark);
    show('#hz', T.dark); set('#hz-glow', T.dark, { opacity: 0.28 }); set('#hz-line', T.dark, { opacity: 0.2 });
    move('#hz', T.burst, 0.7, { y: 0 }, 'spring');
    move('#hz-glow', T.burst, 0.5, { opacity: 1 }, 'power2.out');
    move('#hz-line', T.burst, 0.3, { opacity: 1 }, 'power2.out');
    init('#b', { visibility: 'hidden', scale: 1 });
    show('#b', T.burst);
    move('#b', T.burst, round(T.scatter - T.burst), { scale: 1.05 }, 'sine.out');
    init('#b-lock', { opacity: 0, filter: blur(10), y: BY + 24 });
    move('#b-lock', T.burst, 0.16, { opacity: 1, filter: blur(0) }, 'power2.out');
    move('#b-lock', T.burst, 0.6, { y: BY }, 'spring');
    move('#b-lock', 3.5, round(T.scatter - 3.5), { filter: blur(2.5) }, 'sine.in');
    move('#b-lock', T.scatter, 0.24, { opacity: 0, filter: blur(14) }, 'power1.out');
    move('#hz-glow', T.scatter, 0.28, { opacity: 0.4 }, 'power1.out');
    move('#hz-line', T.scatter, 0.28, { opacity: 0.35 }, 'power1.out');
    move('#hz', T.scatter, round(T.ui - T.scatter - 0.02), { y: 26 }, 'power1.out');
    hide('#b', T.ui); hide('#hz', T.ui);
    set('#hz-glow', round(T.ui + 0.1), { opacity: 0 }); set('#hz-line', round(T.ui + 0.1), { opacity: 0 });

    // 7–12 · The interface, close: the camera holds one component at a time (the greeting, the question, the field
    // while it types, the button), turned away at first and squaring up, with small push-ins. A focus band follows the
    // caret, then the hand.
    set('#g-spot', T.ui, { opacity: 1 });
    init('#c', { visibility: 'hidden' });
    show('#c', T.ui);
    init('#c-ui', { ...K.greet, filter: blur(12) });
    move('#c-ui', T.ui, round(T.focus - T.ui + 0.04), { filter: blur(0) }, 'power1.out');
    set('#c-ui', round(T.focus + 0.06), { filter: 'none' });
    move('#c-ui', T.question, 0.7, K.question, 'power3.out');
    move('#c-ui', T.caret, 0.6, K.field, 'power3.out');
    move('#c-ui', round(T.caret + 0.6), round(T.enter - T.caret - 0.6), K.typed, 'sine.inOut');
    move('#c-ui', T.enter, 0.6, K.button, 'power3.out');
    move('#c-ui', round(T.enter + 0.6), round(T.collapse - T.enter - 0.6), K.push, 'sine.inOut');
    init('#c-dof', { opacity: 1, '--fx': '960px' });
    move('#c-dof', T.question, 0.7, { opacity: 0.8 }, 'power2.out');
    move('#c-dof', T.caret, 0.6, { opacity: 0.6, '--fx': '640px' }, 'power3.out');
    move('#c-dof', round(T.caret + 0.6), round(T.enter - T.caret - 0.6), { '--fx': '1184px' }, 'none');
    move('#c-dof', T.enter, 0.35, { opacity: 0.35, '--fx': '960px' }, 'power2.out');
    move('#c-dof', T.drag, 0.3, { '--fx': '1011px' }, 'power2.out');
    move('#c-dof', T.collapse, 0.3, { opacity: 0 }, 'power1.out');
    init('#c-q', { opacity: 0, y: 24, filter: blur(14) });
    move('#c-q', T.question, 0.15, { opacity: 1, filter: blur(0) }, 'power2.out');
    move('#c-q', T.question, 0.5, { y: 0 }, 'spring');
    init('#c-row', { opacity: 0 });
    move('#c-row', T.tools, 0.2, { opacity: 1 }, 'power1.out');
    // One thing at a time: when the caret comes on, the greeting and the question fall out of focus; on Enter they
    // and the chips leave, so the button is alone.
    init('#c-hello', { opacity: 1, filter: blur(0) });
    init('#c-chips', { opacity: 1, filter: blur(0) });
    for (const sel of ['#c-hello', '#c-q']) {
      move(sel, T.caret, 0.5, { opacity: 0.3, filter: blur(5) }, 'power2.out');
      move(sel, T.enter, 0.3, { opacity: 0, filter: blur(10) }, 'power2.out');
    }
    move('#c-chips', T.enter, 0.3, { opacity: 0, filter: blur(10) }, 'power2.out');
    init('#c-caret', { opacity: 0 });
    set('#c-caret', T.caret, { opacity: 1 });
    set('#c-caret', round(T.caret + 0.3), { opacity: 0 });
    set('#c-caret', T.keys[0], { opacity: 1 });
    config.chips.forEach((chip, k) => {
      init('#c-chip' + k, { opacity: 0, y: 26, filter: blur(8) });
      move('#c-chip' + k, round(T.chips + k * 0.06), 0.18, { opacity: 1, filter: blur(0) }, 'power2.out');
      move('#c-chip' + k, round(T.chips + k * 0.06), 0.5, { y: 0 }, 'spring');
    });
    init('#c-ph', { display: 'inline' });
    set('#c-ph', T.keys[0], { display: 'none' });
    keys.forEach((u, k) => {
      init('#c-k' + k, { display: 'none', color: look.muted });
      set('#c-k' + k, T.keys[u.tick], { display: 'inline' });
      move('#c-k' + k, T.keys[u.tick], 0.25, { color: look.text }, 'power1.out');
    });
    // Enter: the field turns into the light-grey button; its label (the icon in the brand colour) lands.
    init('#c-fill', { opacity: 0 });
    init('#c-field', { opacity: 1 });
    move('#c-fill', T.enter, 0.12, { opacity: 1 }, 'power1.out');
    move('#c-field', T.enter, 0.08, { opacity: 0 }, 'power1.out');
    move('#c-row', T.enter, 0.08, { opacity: 0 }, 'power1.out');
    set('#c-caret', T.enter, { opacity: 0 });
    init('#c-label', { opacity: 0, scale: 0.94, filter: blur(8) });
    move('#c-label', T.label, 0.16, { opacity: 1, filter: blur(0) }, 'power2.out');
    move('#c-label', T.label, 0.45, { scale: 1 }, 'spring');
    // The file and the hand rise in; the drop tips the button, the thud wobbles it; its shadow follows 0.08 s late.
    init('#c-doc', { opacity: 0, y: 330, rotation: -10 });
    init('#c-hand', { opacity: 0, x: 30, y: 360 });
    move('#c-doc', T.drag, 0.3, { opacity: 1, y: 0, rotation: 0 }, 'spring');
    move('#c-hand', T.drag, 0.26, { opacity: 1, x: 0, y: 0 }, 'power3.out');
    const btn0 = { rotationX: 0, rotationY: 0, rotation: 0, scale: 1, x: 0, y: 0, width: UI.width, height: UI.box.height };
    init('#c-btn', { ...btn0 });
    init('#c-bsh', { ...btn0, opacity: 1 });
    const both = (t, d, props, ease) => { move('#c-btn', t, d, props, ease); move('#c-bsh', round(t + lag), d, props, ease); };
    both(T.drop, 0.3, { rotationX: 14, rotationY: -9, rotation: 3.6, scale: 1.04 }, 'spring');
    move('#c-doc', T.drop, 0.2, { y: 8 }, 'power2.out');
    move('#c-hand', T.drop, 0.22, { x: 16, y: -22 }, 'power2.out');
    both(T.thud, 0.09, { rotationX: 8, rotation: 1.8 }, 'power2.out');
    both(round(T.thud + 0.09), 0.2, { rotationX: 12, rotation: 3 }, 'sine.inOut');

    // 13–14 · Waiting (8.33–8.94 s): the same box shrinks into the status pill (squared up, centred), the label goes,
    // the status comes in with a shimmer across it, a dot steps on the tick, and the waiting light drifts behind.
    const pill = { width: PW, height: PH, x: round((UI.width - PW) / 2), y: round((UI.box.height - PH) / 2), rotationX: 0, rotationY: 0, rotation: 0, scale: 1 };
    both(T.collapse, 0.45, pill, 'expo.out');
    init('#c-box', { borderRadius: Math.round(36 * look.radius) });
    move('#c-box', T.collapse, 0.45, { borderRadius: PH / 2 }, 'expo.out');
    move('#c-label', T.collapse, 0.1, { opacity: 0, filter: blur(8) }, 'power1.out');
    move('#c-doc', T.collapse, 0.12, { opacity: 0 }, 'power1.out');
    move('#c-hand', T.collapse, 0.12, { opacity: 0 }, 'power1.out');
    init('#c-status', { opacity: 0, filter: blur(6), y: 10 });
    move('#c-status', T.analyze, 0.16, { opacity: 1, filter: blur(0) }, 'power2.out');
    move('#c-status', T.analyze, 0.45, { y: 0 }, 'spring');
    init('#c-stx', { backgroundPosition: '110% 0%' });
    move('#c-stx', T.analyze, round(T.out - T.analyze), { backgroundPosition: '-10% 0%' }, 'none');
    init('#c-spin', { rotation: 0 });
    move('#c-spin', T.analyze, round(T.out - T.analyze), { rotation: round(360 * (T.out - T.analyze) / 0.8) }, 'none');
    for (const k of [1, 2, 3]) init('#d-' + k, { opacity: 0 });
    T.dots.forEach((t, n) => { if (t < T.out - 1e-6) for (const k of [1, 2, 3]) set('#d-' + k, t, { opacity: k <= [1, 2, 3, 1, 2][n] ? 1 : 0 }); });
    move('#g-spot', T.collapse, 0.3, { opacity: 0 }, 'power1.out');
    move('#g-wash', T.collapse, 0.4, { opacity: 1 }, 'power1.out');
    move('#g-wash', round(T.collapse + 0.4), round(T.flip - T.collapse - 0.4), { x: 80 }, 'sine.inOut');

    // 15 · The result (8.94–11.59 s): the pill opens into the card on the same frame, the content sharpens in after
    // it, the other sections stand behind as defocused cards, the camera pushes in slowly; the hit underlines the key
    // line in the brand colour.
    const at = (w, h, dy = 0) => ({ width: round(w), height: round(h), x: round((cardW - w) / 2), y: round((cardH - h) / 2 + dy) });
    const sp = K.push.scale, w0 = PW * sp, h0 = PH * sp;
    hide('#c', T.out);
    init('#e', { visibility: 'hidden' });
    show('#e', T.out);
    init('#e-card', { ...at(w0, h0), borderRadius: round(h0 / 2), rotationX: 0, rotationY: 0 });
    init('#e-sh', { ...at(w0, h0), opacity: 0 });
    move('#e-card', T.out, 0.5, { ...at(cardW, cardH), borderRadius: Math.round(28 * look.radius) }, 'expo.out');
    move('#e-sh', round(T.out + lag), 0.5, { ...at(cardW, cardH), opacity: 1 }, 'expo.out');
    move('#e-card', round(T.out + 0.6), round(T.flip - T.out - 0.6), { rotationX: 2, rotationY: 3 }, 'sine.inOut');
    init('#e-in', { scale: 1 });
    move('#e-in', round(T.out + 0.5), round(T.flip - T.out - 0.5), { scale: 1.035 }, 'sine.inOut');
    init('#e-content', { opacity: 0, filter: blur(8), y: 14 });
    move('#e-content', round(T.out + 0.2), 0.25, { opacity: 1, filter: blur(0) }, 'power2.out');
    move('#e-content', round(T.out + 0.2), 0.5, { y: 0 }, 'spring');
    const backs = R.kind === 'doc' ? Math.min(3, R.sections.length - 1) : 0;
    for (let k = 0; k < backs; k++) {
      init('#e-bc' + k, { opacity: 0, scale: 0.9, y: 30 });
      move('#e-bc' + k, round(T.out + 0.3 + lag * k), 0.25, { opacity: 1 }, 'power2.out');
      move('#e-bc' + k, round(T.out + 0.3 + lag * k), 0.6, { scale: 1, y: 0 }, 'spring');
      move('#e-bc' + k, T.flip, 0.15, { opacity: 0 }, 'power1.out');
    }
    if (R.kind === 'doc') { init('#e-ul', { scaleX: 0 }); move('#e-ul', T.glint, 0.5, { scaleX: 1 }, 'power3.out'); }
    move('#g-wash', T.out, 0.4, { opacity: 0.45 }, 'power1.out');

    // 16 · No flash: on the flip the content goes and the card closes into a small dark disc; on the surge the disc
    // drops and grows into the horizon's planet; on the hit its rim lights.
    const D = 200, hzTop = RS_HZ.top + RS_HZ.outroY;
    move('#e-content', T.flip, 0.1, { opacity: 0, filter: blur(8) }, 'power1.out');
    init('#e-dim', { opacity: 0 });
    move('#e-dim', T.flip, 0.18, { opacity: 1 }, 'power2.out');
    move('#e-card', T.flip, 0.22, { ...at(D, D), borderRadius: D / 2, rotationX: 0, rotationY: 0 }, 'power3.out');
    move('#e-sh', T.flip, 0.15, { opacity: 0 }, 'power1.out');
    move('#e-in', T.flip, 0.2, { scale: 1 }, 'power2.out');
    move('#g-wash', T.flip, 0.2, { opacity: 0 }, 'power1.out');
    move('#e-card', T.surge, round(T.ring - T.surge), { ...at(2 * RS_HZ.r, 2 * RS_HZ.r, hzTop + RS_HZ.r - CY), borderRadius: RS_HZ.r }, 'power2.out');
    hide('#e', T.ring);

    // 17–21 · The outro: the rim lights under the lockup; the light gathers low at the top of the arc on the next
    // tick; the white wordmark types itself, dry, and dissolves into the sign-off; the last half second fades out.
    // The mark stands alone over the horizon for half a second, so it keeps the full mark size.
    const F = lockup('f', LOCK.f, { typed: true, tone: 'glow', markRatio: LOCK.mark, exact: true, sign: brand.signoff, monoMark: true });
    init('#f', { visibility: 'hidden', opacity: 1, filter: blur(0) });
    show('#f', T.ring);
    set('#hz', T.ring, { visibility: 'inherit', y: RS_HZ.outroY });
    move('#hz-glow', T.ring, 0.5, { opacity: 1 }, 'power2.out');
    move('#hz-line', T.ring, 0.3, { opacity: 1 }, 'power2.out');
    move('#hz-flare', T.streak, 0.35, { opacity: 1, scaleX: 1 }, 'power2.out');
    move('#hz-flare', round(T.streak + 0.35), round(FADE.from - T.streak - 0.35), { opacity: 0.6 }, 'sine.inOut');
    init('#f-mk', { scale: 0.6, opacity: 0, y: 12 });
    move('#f-mk', T.ring, 0.14, { opacity: 1 }, 'power2.out');
    move('#f-mk', T.ring, 0.5, { scale: 1, y: 0 }, 'spring');
    typeDry('f', F, T.brand2, '#9A9AA2', '#FFFFFF');
    init('#f-lock', { scale: 1 });
    move('#f-lock', T.brand2[0], round(FADE.from - T.brand2[0]), { scale: 1.04 }, 'sine.out');
    init('#f-wsw', { width: 'auto' });
    set('#f-wsw', T.sign, { width: '@w:#f-wtx' });
    move('#f-wsw', T.sign, 0.12, { width: '@w:#f-sg' }, 'power2.out');
    init('#f-wtx', { opacity: 1, filter: blur(0) });
    move('#f-wtx', T.sign, 0.1, { opacity: 0, filter: blur(14) }, 'power1.out');
    init('#f-sg', { opacity: 0, filter: blur(14) });
    move('#f-sg', T.sign, 0.1, { opacity: 1, filter: blur(0) }, 'power1.out');
    move('#f', FADE.from, round(FADE.to - FADE.from), { opacity: 0, filter: blur(14) }, 'sine.in');
    move('#hz', FADE.from, round(FADE.to - FADE.from), { opacity: 0 }, 'sine.in');
    move('#fade', round(FADE.from + 0.05), round(FADE.to - FADE.from - 0.05), { opacity: 1 }, 'sine.in');
    return { A, B, F, cardIn: T.out };
  }

  // ── Markup ──
  const icon = (name, size) => name === 'none' ? '' : svgIcon(ICON[name], size);
  const hello = '<span class="hello" id="c-hello"><span class="mk" style="width:38px;height:38px;filter:drop-shadow(0 0 12px rgba(' + glowRgb + ',.8))">' + logo(look.text) + '</span><span class="hi">' + esc(config.greeting) + '</span></span>';
  const qSize = fit(config.question, QUESTION_SIZE, UI.width, 30, display);
  const question = '<span class="q" id="c-q" style="font-size:' + qSize + 'px">' + esc(config.question) + '</span>';
  const fieldSize = Math.min(32, fit(config.prompt, 32, UI.width - 120), fit(config.placeholder, 32, UI.width - 120));
  const field = '<span class="field" id="c-field" style="font-size:' + fieldSize + 'px"><span class="ph" id="c-ph">' + esc(config.placeholder) + '</span>'
    + keys.map((u, k) => '<span class="tk" id="c-k' + k + '">' + esc(u.text).replaceAll(' ', '&nbsp;') + '</span>').join('') + '<span class="caret" id="c-caret"></span></span>';
  const toolsRow = '<span class="row" id="c-row"><span class="rl">' + icon('plus', 28) + '<span class="tools">' + icon('sliders', 26) + (config.tools ? '<span>' + esc(config.tools) + '</span>' : '') + '</span></span>'
    + '<span class="rr">' + (brand.model ? '<span class="model">' + esc(brand.model) + icon('caret', 20) + '</span>' : '') + icon('mic', 26) + '</span></span>';
  const labelSize = fit(config.upload.label, 34, 900);
  let file;
  if (config.upload.image) {
    const s = imageSize(config.upload.image), h = 96, w = Math.round(Math.min(170, Math.max(72, h * s.width / s.height)));
    file = '<span class="doc pic" id="c-doc" style="width:' + w + 'px;height:' + h + 'px;left:' + (640 - w / 2) + 'px;top:' + (115 - h / 2) + 'px;background-image:url(&quot;' + esc(config.upload.image) + '&quot;)"></span>';
  } else file = '<span class="doc" id="c-doc"><i></i><i></i><i></i><i class="s"></i></span>';
  const hand = '<span class="hand" id="c-hand"><svg width="48" height="54" viewBox="0 0 24 27"><path d="M8.5 1.5c1 0 1.8.8 1.8 1.8v8.1l.9-.2V9.3c0-1 .8-1.7 1.8-1.7s1.7.8 1.7 1.7v2l.6-.1v-.9c0-1 .8-1.7 1.7-1.7s1.8.8 1.8 1.7v1.6l.4-.1c1-.2 2 .6 2 1.6v5.3c0 4.2-3 7.3-7.1 7.3h-1.9c-2.3 0-4.3-1.2-5.5-3.2L2 16.2c-.6-1-.2-2.2.8-2.7.9-.4 2-.1 2.5.7l1.4 2.1V3.3c0-1 .8-1.8 1.8-1.8z" fill="#FFFFFF" stroke="#0B1220" stroke-width="1.3" stroke-linejoin="round"/></svg></span>';
  const button = '<span class="btn" id="c-btn"><span class="halo" id="c-halo"></span><span class="box" id="c-box"><span class="fill" id="c-fill"></span>'
    + field + toolsRow + '<span class="label" id="c-label" style="font-size:' + labelSize + 'px">' + esc(config.upload.label) + '</span><span class="sheen" id="c-sheen" data-layout-allow-overflow></span></span>' + file + hand + '</span>';
  const chips = '<span class="chips" id="c-chips">' + config.chips.map((c, k) => '<span class="chip" id="c-chip' + k + '">' + (c.icon !== 'none' ? '<span class="ci ci-' + c.icon + '">' + icon(c.icon, CHIP.icon) + '</span>' : '') + '<span>' + esc(c.label) + '</span></span>').join('') + '</span>';
  const ui = '<span class="scene persp" id="c"><span class="ui" id="c-ui">' + hello + question + button + chips + '</span><span class="dof" id="c-dof"></span>'
    + '<span class="pill" id="c-pill"></span><span class="ring cring add" id="c-ring"></span></span>';

  const analyzing = '<span class="scene" id="d"><span class="dstreak" id="d-streak"></span><span class="dstretch" id="d-stretch"><span class="dpill" id="d-pill"><span class="dpush" id="d-push"><span class="dbody">'
    + '<span class="spin" id="d-spin"></span><span class="dtext" style="font-size:' + fit(config.analyzing + '...', 52, 560) + 'px">' + esc(config.analyzing) + '<span class="dots"><i id="d-1">.</i><i id="d-2">.</i><i id="d-3">.</i></span></span>'
    + '</span></span></span></span></span>';

  // The result: the reference's document, or a generated clip playing in a card of its own shape.
  let front;
  if (R.kind === 'doc') {
    front = '<span class="face front doc-face" data-layout-allow-overlap><span class="ctitle" style="font-size:' + fit(R.title, 40, CARD.w - 140, 18) + 'px">' + esc(R.title) + '</span><span class="rule"></span>'
      + R.sections.map(s => '<span class="sec"><span class="sh">' + esc(s.heading) + '</span>' + s.lines.map(l => '<span class="sl' + (s.bullets ? ' bl' : '') + '">' + esc(l) + '</span>').join('') + '</span>').join('')
      + '<span class="glint" id="e-glint"></span><span class="edge" id="e-edge"></span></span>';
  } else {
    // A clip plays in a card two thirds of the frame high.
    const video = '<video id="e-video" class="clip evid" src="' + esc(R.video) + '" data-start="' + fixed(cardIn) + '" data-duration="' + fixed(round(T.ring - cardIn)) + '" data-media-start="' + fixed(R.start) + '"'
      + (R.rate !== 1 ? ' data-playback-rate="' + R.rate + '"' : '') + ' data-track-index="2" muted playsinline preload="auto"></video>';
    front = '<span class="face front vid-face">' + video + '<span class="glint" id="e-glint"></span><span class="edge" id="e-edge"></span></span>';
  }
  // Two faint glass layers behind the front give the card depth; they go when it turns over.
  const layers = '<span class="layers" id="e-layers"><i class="layer l1"></i><i class="layer l2"></i></span>';
  const card = '<span class="scene" id="e"><span class="ein" id="e-in"><span class="card" id="e-card" style="width:' + cardW + 'px;height:' + cardH + 'px;left:' + (CX - cardW / 2) + 'px;top:' + (CY - cardH / 2) + 'px">'
    + layers + front + '<span class="face back' + (look.glass ? ' glass' : '') + '" id="e-back"><span class="bglow"></span></span></span></span></span>';

  const CONE = '<i class="cone main"></i><i class="cone red"></i><i class="cone cyan"></i>';
  // The restrained page: the same scenes, dry, with the horizon in place of the glows.
  const rsScenes = () => {
    const helloR = '<span class="hello" id="c-hello"><span class="mk" style="width:38px;height:38px">' + logo(look.text, true) + '</span><span class="hi">' + esc(config.greeting) + '</span></span>';
    const status = '<span class="status" id="c-status" style="font-size:' + fit(config.analyzing + '...', 26, RS_PILL.w - 80) + 'px"><span class="rspin" id="c-spin"></span><span class="stx" id="c-stx">' + esc(config.analyzing) + '</span>'
      + '<span class="dots"><i id="d-1">.</i><i id="d-2">.</i><i id="d-3">.</i></span></span>';
    const labelR = '<span class="label" id="c-label" style="font-size:' + labelSize + 'px"><span class="lic">' + icon(config.upload.image ? 'image' : 'upload', Math.round(labelSize * 1.05)) + '</span><span>' + esc(config.upload.label) + '</span></span>';
    const buttonR = '<span class="bsh" id="c-bsh"></span><span class="btn" id="c-btn"><span class="box" id="c-box"><span class="fill" id="c-fill"></span>' + field + toolsRow + labelR + status + '</span>' + file + hand + '</span>';
    const uiR = '<span class="scene persp" id="c"><span class="ui" id="c-ui">' + helloR + question + buttonR + chips + '</span><span class="dof" id="c-dof"></span></span>';
    let frontR, backsR = '';
    if (R.kind === 'doc') {
      const s0 = R.sections[0];
      frontR = '<span class="face front rcard" id="e-front"><span class="rcontent" id="e-content"><span class="reye">' + esc(s0.heading) + '</span><span class="rtitle" style="font-size:' + fit(R.title, 44, cardW - 128, 24, display) + 'px">' + esc(R.title) + '</span>'
        + '<span class="rkey">' + esc(s0.lines[0]) + '</span><span class="rul" id="e-ul"></span></span><span class="rdim" id="e-dim"></span></span>';
      backsR = R.sections.slice(1, 4).map((s, k) => '<span class="bcard bc' + k + '" id="e-bc' + k + '"><span class="sh">' + esc(s.heading) + '</span>' + s.lines.slice(0, 2).map(l => '<span class="sl">' + esc(l) + '</span>').join('') + '</span>').join('');
    } else {
      const video = '<video id="e-video" class="clip evid" src="' + esc(R.video) + '" data-start="' + fixed(cardIn) + '" data-duration="' + fixed(round(T.ring - cardIn)) + '" data-media-start="' + fixed(R.start) + '"'
        + (R.rate !== 1 ? ' data-playback-rate="' + R.rate + '"' : '') + ' data-track-index="2" muted playsinline preload="auto"></video>';
      frontR = '<span class="face front rcard rvid" id="e-front"><span class="rcontent" id="e-content">' + video + '</span><span class="rdim" id="e-dim"></span></span>';
    }
    const box = 'width:' + cardW + 'px;height:' + cardH + 'px;left:' + (CX - cardW / 2) + 'px;top:' + (CY - cardH / 2) + 'px';
    const cardR = '<span class="scene" id="e"><span class="ein" id="e-in">' + backsR + '<span class="csh" id="e-sh" style="' + box + '"></span><span class="card" id="e-card" style="' + box + '" data-layout-allow-overlap>' + frontR + '</span></span></span>';
    return [
      '<span class="ground light" id="g-light"></span>',
      '<span class="ground dark" id="g-dark" data-layout-allow-occlusion></span>',
      '<span class="gspot" id="g-spot"></span>',
      '<span class="gwash" id="g-wash"></span>',
      '<span class="scene" id="a">' + A.html + '</span>',
      '<canvas class="dots" id="dots" width="' + W + '" height="' + H + '"></canvas>',
      '<span class="hz" id="hz" data-layout-allow-occlusion data-layout-allow-overflow><i class="hzd"></i><i class="hzg" id="hz-glow"></i><i class="hzl" id="hz-line"></i><i class="hzf" id="hz-flare"></i></span>',
      '<span class="scene" id="b">' + B.html + '</span>',
      uiR, cardR,
      '<span class="scene" id="f">' + F.html + '</span>',
      '<span class="vig" id="vig" data-layout-allow-occlusion></span><span class="grain" id="grain" data-layout-allow-occlusion></span>',
      '<span class="fade" id="fade" data-layout-allow-occlusion></span>'
    ].join('\n');
  };
  const scenes = RS ? rsScenes() : [
    '<span class="ground light" id="g-light"></span>',
    '<span class="ground dark" id="g-dark" data-layout-allow-occlusion></span>',
    '<span class="ground shade" id="g-shade" data-layout-allow-occlusion></span>',
    '<span class="gglow add" id="g-glow"></span>',
    '<span class="gspot add" id="g-spot"></span>',
    '<span class="gwash add" id="g-wash"></span>',
    '<span class="scene" id="a"><span class="ring aring" id="a-ring"></span><span class="blob" id="a-blob"></span><span class="streak" id="a-streak"></span>' + A.html + '</span>',
    '<canvas class="dots add" id="dots" width="' + W + '" height="' + H + '"></canvas>',
    '<span class="scene" id="b"><span class="ring bring add" id="b-ring">' + CONE + '</span><span class="flare add" id="b-flare"></span>' + B.html + '</span>',
    ui, analyzing, card,
    '<span class="scene" id="f"><span class="fbloom add" id="f-bloom"></span><span class="ring fring add" id="f-ring">' + CONE + '</span><span class="fglow add" id="f-glow"></span><span class="fstreak add" id="f-streak"></span>' + F.html + '</span>',
    // Full-frame finishing layers (vignette, grain, the closing fade) lie over everything on purpose.
    '<span class="vig" id="vig" data-layout-allow-occlusion></span><span class="grain" id="grain" data-layout-allow-occlusion></span>',
    '<span class="fade" id="fade" data-layout-allow-occlusion></span>'
  ].join('\n');
  // The wrapper is untimed (a timed wrapper may not hold a <video>); the root carries the length.
  const body = '<div id="s0" class="scene-root' + (RS ? ' rs' : '') + '">\n' + scenes + '\n</div>';
  const musicLength = config.music.file ? Math.min(LENGTH, Math.floor((mediaDuration(config.music.file) ?? LENGTH) * 1000) / 1000) : 0;
  const audio = config.music.file ? '<audio id="music" class="clip" src="' + esc(config.music.file) + '" data-start="0" data-duration="' + fixed(musicLength) + '" data-track-index="5" data-volume="' + config.music.volume + '" preload="auto"></audio>' : '';

  // Fonts: the display face (wordmark, greeting, question, sign-off, particle letter) and the interface face.
  const fd = FONTS[display], fu = FONTS[brand.fonts.ui];
  const fp = FONTS[brand.particle.font] ?? fd, wp = brand.particle.weight ?? brand.weights.word;
  const faces = [...new Set([fd, fu, fp])].flatMap(x => [{ file: x.file, weight: x.weight }, ...(x.extra || [])].map(f => "@font-face { font-family: '" + x.family + "'; src: url('" + f.file + "'); font-weight: " + f.weight + '; }')).join('\n    ');
  // The particle letter: the wordmark's first letter in the display face, drawn on the canvas by the page.
  const pe = brand.particle;
  const shape = { letter: [...brand.name][0], font: wp + ' 400px "' + fp.family + '"', height: PARTICLES.height, count: PARTICLES.count,
    strays: pe.strays !== undefined ? Math.round(PARTICLES.count * pe.strays) : PARTICLES.strays, edge: pe.edge ?? 3.5, drift: pe.drift ?? 1, dy: pe.dy ?? 0,
    from: T.burst, scatter: T.scatter, until: T.ui, colors: look.particles };
  // Restrained: about 700 small solid dots spread evenly over a letter 70 % of the frame high, above the horizon.
  if (RS) Object.assign(shape, { mode: 'dots', height: RS_PARTICLES.height, count: RS_PARTICLES.count, strays: 0, edge: 0, drift: 0.5, dy: RS_PARTICLES.dy, colors: ['#F2F2F2'] });
  const loads = [...new Set([brand.weights.word, brand.weights.greeting, brand.weights.question, brand.weights.signoff].map(w => w + ' 40px "' + fd.family + '"').concat([400, 500, 600].map(w => w + ' 40px "' + fu.family + '"'), [wp + ' 40px "' + fp.family + '"']))];
  // The question is sized at runtime to the reference line's width (SHARED.question in Inter at the Neon weight).
  const question_ = { text: SHARED.question, font: PRESETS.neon.weights.question + ' ' + QUESTION_SIZE + 'px "' + FONTS.inter.family + '"', max: QUESTION_SIZE * 1.1 };
  // The closing wordmark takes the reference's cap height; a longer name may run up to 40 % of the frame wide. The
  // sign-off shares the size. Measured in the page.
  const fitLock = { lock: '#f-lock', word: '#f-wtx', sign: '#f-sg', cap: OUTRO_CAP, font: brand.weights.word + ' 200px "' + fd.family + '"', maxWord: Math.round(W * 0.4) };
  // Restrained: the closing wordmark is at most a quarter of the frame wide, its sign-off at most 30 %.
  if (RS) { delete fitLock.cap; delete fitLock.font; fitLock.maxWord = Math.round(W * 0.25); fitLock.maxSign = Math.round(W * 0.3); }
  const plan = { fitLock, duration: LENGTH, steps: steps.sort((a, b) => a.t - b.t), particles: shape, fonts: loads.concat([PRESETS.neon.weights.question + ' 40px "' + FONTS.inter.family + '"']), question: question_ };
  const L = look, rr = v => Math.round(v * L.radius);
  const tokens = {
    LANG: esc(config.language), DURATION: fixed(LENGTH), WIDTH: W, HEIGHT: H, FACES: faces, DISPLAY: "'" + fd.family + "'", UIFONT: "'" + fu.family + "'",
    PAPER: L.paper, PAPER_EDGE: L.paperEdge, BLOOM: L.bloom, DOT: L.dot, INK: L.ink, LIGHT_GLOW: L.lightGlow, OPENER_RING: L.openerRing ?? L.bloom, OPENER_BLOOM: L.openerBloom ?? L.lightGlow,
    NIGHT: L.night, NIGHT_TOP: L.nightTop, SLATE: L.slate ?? L.night,
    // The grounds and broad lights, fitted to the reference's Neon frames at 3.0, 9.5 and 13.3 s (40 px patches on a
    // 9 × 5 grid): the dark ground is lit from the top left; the lights are Gaussian (σ in px in the comments).
    SOFT_GROUND: soft('var(--slate)', 1, { rx: '107.6%', ry: '186.6%', at: '3% 12%', sigma: 0.45 }),            // σ 930 × 907
    SOFT_GLOW: soft('var(--glow)', 0.52, { rx: '58.1%', ry: '79.8%', sigma: 0.45 }),                               // σ 502 × 388
    SOFT_SPOT: soft('var(--glow)', 0.03, { rx: '70%', ry: '80%', at: '30% 25%', sigma: 0.5 }),
    SOFT_WASH: soft('var(--wash)', 0.7, { rx: '51.3%', ry: '67.2%', at: '44.4% 29.5%', sigma: 0.45 }) + ', '       // σ 554 × 399
      + soft('var(--wash)', 0.5, { rx: '46.5%', ry: '68%', at: '62.8% 61.4%', sigma: 0.45 }),                      // σ 502 × 404
    SOFT_BLOOM: soft('var(--glow)', 0.47, { rx: '56.9%', ry: '44.3%', sigma: 0.45 }),                              // σ 512 × 279
    GLOW: L.glow, PALE: L.pale, HALO: L.halo, BLOOM_SIZE: L.bloomSize, STREAK: L.streak ?? 1, GRAIN: RS ? GRAIN_RS : GRAIN, DOT_MASK, GRAIN_OPACITY: RS ? 0.105 : 0.045, GRAIN_BLEND: RS ? 'normal' : 'overlay', HZ_TOP: RS_HZ.top,
    RIM: rs.rim ?? L.glow, WA: rs.wash?.[0] ?? L.wash, WB: rs.wash?.[1] ?? L.accent2, WC: rs.wash?.[2] ?? '#BFAE9A', RS_ICON: rs.icon ?? L.accent, MOTION_BLUR: config.motionBlur ? ' data-motion-blur="on"' : '',
    SURFACE: L.surface, SURFACE2: L.surface2, LINE: L.line, TEXT: L.text, MUTED: L.muted, ACCENT: L.accent, ACCENT2: L.accent2, ON_ACCENT: L.onAccent, WASH: L.wash,
    BK0: L.back[0], BK1: L.back[1], BK2: L.back[2], BK3: L.back[3], CORE: L.core, RING_CORE: L.ringCore ?? L.core, DOC_LINE: L.docLine, R_BOX: rr(36), R_CHIP: rr(18), R_CARD: rr(22), R_PILL: rr(54), R_DOC: rr(14),
    W_GREET: brand.weights.greeting, W_Q: brand.weights.question,
    UI_LEFT: UI.left, UI_WIDTH: UI.width, HELLO_TOP: UI.helloTop, Q_TOP: UI.qTop, BOX_TOP: UI.box.top, BOX_H: UI.box.height,
    CHIPS_TOP: UI.chipsTop, CHIP_FONT: CHIP.font, CHIP_PAD: CHIP.pad, CHIP_GAP: CHIP.gap, CHIP_H: CHIP.height, SCENES: body, AUDIO: audio, PLAN: JSON.stringify(plan)
  };
  const page = fs.readFileSync(path.join(root, 'scripts/glow-prompt.html'), 'utf8').replace(/\{\{([A-Z0-9_]+)\}\}/g, (_, name) => {
    if (!(name in tokens)) throw new Error('Unknown template field ' + name); return String(tokens[name]);
  });
  const moments = Object.fromEntries(Object.entries(T).map(([k, v]) => [k, Array.isArray(v) ? v.map(x => round(x)) : round(v)]));
  const metadata = { duration: LENGTH, width: W, height: H, fps: FPS, preset: config.preset, style: config.style, moments, keystrokes: keys, wordmark: typing, chipRow: Math.round(row.width), card: [cardW, cardH], music: config.music.file || null };
  if (!write) return { config, metadata, steps, html: page };
  vendor();
  fs.writeFileSync(path.join(root, 'index.html.tmp'), page);
  fs.renameSync(path.join(root, 'index.html.tmp'), path.join(root, 'index.html'));
  console.log('Built glow-prompt (' + config.preset + '): ' + LENGTH.toFixed(2) + 's, ' + steps.length + ' steps, ' + keys.length + ' prompt units on ' + S.keys.length + ' key clicks, wordmark ' + typing.map(u => u.text).join('|') + (config.music.file ? '' : '. No music: set music.file.'));
  return { config, metadata, steps, html: page };
}

// GSAP comes from node_modules, so it is not committed.
function vendor() {
  fs.mkdirSync(path.join(root, 'assets/vendor'), { recursive: true });
  fs.copyFileSync(require.resolve('gsap/dist/gsap.min.js'), path.join(root, 'assets/vendor/gsap.min.js'));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values } = parseArgs({ allowPositionals: true, options: { config: { type: 'string' } } });
    build(readConfig(values.config ? path.resolve(values.config) : undefined));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
