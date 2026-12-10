#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const require = createRequire(path.join(root, 'package.json'));
const imageTypes = ['.jpg', '.jpeg', '.png', '.webp'], audioTypes = ['.mp3', '.m4a', '.wav', '.aac'];
const round = value => Math.round(value * 1000) / 1000;

// ── The timing map ────────────────────────────────────────────────────────────────────────────────────────────────
// Measured on the bundled track (assets/sample/music.m4a, the reference's own audio, stream-copied): RMS in 10 ms
// windows every 1 ms, a 1 ms peak envelope, spectral flux (full band, under 150 Hz, over 4 kHz) and band envelopes.
// The track is sound, not music: a motorbike's engine and wind, then the totem's whoosh. There is no beat to fit: the
// best grid (any period from 0.25 to 1 s, any phase) catches no more onset strength than it does on the same onsets
// shuffled. So the map is the measured events themselves. A config swaps words and pictures, never times.
export const SOUND = {
  // Three bursts of engine: the second is a sample copy of the first (correlation 0.93), the third plays on.
  rev1: 0.228, rev2: 0.531, go: 0.803,
  // The throttle closes: the level falls through −27 dB at 2.598 and comes back with an attack at 2.875.
  off: 2.598, on: 2.875,
  // The engine fades from 4.40 and falls through −27 dB at 4.562: the impact is silence.
  silence: 4.562,
  // The totem's whoosh: a hard attack at 4.722 (peak 1.39 at 4.724), loud to about 6.45.
  totem: 4.722,
  // Three low thumps inside it (half-rise of the band under 200 Hz): the totem's wobble.
  thumps: [5.813, 5.967, 6.038],
  // The last thump; after it the level settles back to the engine (−16 dB) for good.
  drop: 6.404,
  // Small thumps in the steady engine after the save.
  land: 7.129, line: 8.313, brand: 9.423
};
// The reference's picture length. Its audio runs to 12.145 s.
export const LENGTH = 12.1;
// Silences: below −27 dB for 50 ms or more. `from` is the moment the sound stops, `until` the attack that ends it.
// The picture is still from the first frame at least 10 ms after `from` to the frame before the one that shows `until`.
export const PAUSES = [
  { name: 'lead-in', from: 0, until: SOUND.rev1 },
  { name: 'rev-1', from: 0.390, until: SOUND.rev2 },
  { name: 'rev-2', from: 0.693, until: SOUND.go },
  { name: 'throttle-off', from: SOUND.off, until: SOUND.on },
  { name: 'impact', from: SOUND.silence, until: SOUND.totem }
];

// When a change shows. The renderer draws frame n at exactly n / 30 s. A change on a moment of the track shows on the
// first frame that starts at least LAG after it: 10–43 ms after the moment, never ahead of it, never a frame late.
export const FPS = 30, LAG = 0.01;
export const frameOf = t => Math.ceil((t + LAG) * FPS - 1e-9) / FPS;
const ms = t => Math.ceil(t * 1000 - 1e-6) / 1000;
// The step starts on the moment itself, or 2 ms after the frame before its frame when the moment comes earlier.
export const land = t => ms(Math.max(t, frameOf(t) - 1 / FPS + 0.002));
// 2 ms after the n-th frame of a change that lands for moment `t`: where an n-frame flash ends.
export const over = (t, n) => ms(frameOf(t) + (n - 1) / FPS + 0.002);
// A pause shows from its first frame: every move before it ends on that frame (so the frame before still moves a full
// frame's worth), and nothing starts again before the step for `until`.
export const still = p => round(frameOf(p.from));
const pause = name => PAUSES.find(p => p.name === name);

// A config is checked once: build() accepts a raw or an already checked one.
const checked = Symbol('checked');
const defaults = {
  language: 'zh-CN',
  // The draft studio's grey, the type's ink, and the reborn slide's one accent.
  colors: { ground: '#D9D8D3', ink: '#141414', accent: '#0F9F78' },
  brand: 'YouMind',
  logo: { wordmark: 'assets/brand/youmind-logo.svg', mark: 'assets/brand/youmind-mark.svg' },
  music: { file: '', volume: 1 },
  url: '',
  format: 'portrait'
};

export const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const fixed = value => Number(value).toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
// *Words between asterisks* take the accent colour (in the captions; on the slides the stars are dropped).
const plain = value => value.replaceAll('*', '');
const rich = value => esc(value).replace(/\*([^*]+)\*/g, '<em>$1</em>');

function text(value, max, label, optional = false) {
  if (optional && (value === undefined || value === '')) return '';
  // The limit is a width: a CJK character counts 1, anything else (a Latin letter, a digit, a space) half.
  if (typeof value !== 'string' || !value.trim() || [...plain(value)].reduce((n, ch) => n + (wide(ch) ? 1 : 0.5), 0) > max) throw new Error(label + ' must be text up to ' + max + ' characters.');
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
function fitting(value, label) {
  if (value === undefined) return 'whole';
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
// Traditional Chinese films set their CJK glyphs in Noto Sans TC (and the old slide in Noto Serif TC); every other
// language uses the SC faces.
export const traditional = language => /^zh-(TW|HK|MO|Hant)\b/i.test(language);

// Widths are estimated here, so a line is sized to fit before the page lays out.
const wide = ch => /[⺀-鿿豈-﫿＀-￯　-〿]/.test(ch);
export function measure(value) {
  let em = 0;
  for (const ch of plain(value)) em += wide(ch) ? 0.97 : ch === ' ' ? 0.26 : /[·.,:;!|'’、il1]/.test(ch) ? 0.3 : /[A-Z0-9+]/.test(ch) ? 0.68 : 0.58;
  return em;
}
export const fit = (value, base, max) => Math.max(24, Math.min(base, Math.floor(max / measure(value))));

// A fixed-seed generator: the particles and shards are placed in the build, so every render is the same.
export function seeded(seed) {
  let s = (Math.round(seed * 7919) % 2147483646) + 1;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

export function readConfig(file = path.join(root, 'template.json')) {
  return normalizeConfig(JSON.parse(fs.readFileSync(file, 'utf8')));
}

export function normalizeConfig(input) {
  if (!input || typeof input !== 'object') throw new Error('template.json must be an object.');
  if (input[checked]) return input;
  const c = { ...defaults, ...input, colors: { ...defaults.colors, ...input.colors }, logo: input.logo === null ? {} : { ...defaults.logo, ...input.logo }, music: { ...defaults.music, ...input.music } };
  if (typeof c.language !== 'string' || !c.language) throw new Error('language must be a BCP 47 tag such as zh-TW or en.');
  for (const name of ['ground', 'ink', 'accent']) if (!/^#[0-9a-fA-F]{6}$/.test(c.colors[name] ?? '')) throw new Error('colors.' + name + ' must be a colour such as #0F9F78.');
  if (!Object.hasOwn(FORMATS, c.format)) throw new Error('format must be ' + Object.keys(FORMATS).join(' or ') + '.');
  c.brand = text(c.brand, 16, 'brand');
  if (c.logo.wordmark) asset(c.logo.wordmark, ['.svg'], 'logo.wordmark');
  if (c.logo.mark) asset(c.logo.mark, ['.svg'], 'logo.mark');
  if (c.music.file) asset(c.music.file, audioTypes, 'music.file');
  if (!Number.isFinite(c.music.volume) || c.music.volume < 0 || c.music.volume > 2) throw new Error('music.volume must be 0–2.');
  c.url = text(c.url, 30, 'url', true);
  c.hook = lines(c.hook, 14, 'hook');
  c.end = lines(c.end, 14, 'end');
  const s = c.slide;
  if (!s || typeof s !== 'object') throw new Error('slide must have a title and points.');
  const picture = (v, at) => {
    if (v === undefined || v === null) return null;
    if (!v.image) throw new Error(at + ' needs an image.');
    return { image: asset(v.image, imageTypes, at + '.image'), fit: fitting(v.fit, at + '.fit') };
  };
  c.slide = {
    title: text(s.title, 10, 'slide.title'),
    // 15: the WordArt arch sizes itself to the character count and the new slide's line has room; a five-word English line fits.
    subtitle: text(s.subtitle, 15, 'slide.subtitle', true),
    points: list(s.points, 3, 4, 'slide.points').map((p, k) => text(p, 8, 'slide.points[' + k + ']')),
    tag: text(s.tag ?? '', 4, 'slide.tag', true),
    before: picture(s.before, 'slide.before'),
    after: picture(s.after, 'slide.after')
  };
  Object.defineProperty(c, checked, { value: true });
  return c;
}

// ── Colour and geometry ───────────────────────────────────────────────────────────────────────────────────────────
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, k) => '#' + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * k).toString(16).padStart(2, '0')).join('');
const shade = (c, k) => k >= 0 ? mix(c, '#FFFFFF', k) : mix(c, '#000000', -k);
// Baked light from above, a little from the camera's side and the left: each face of a box takes its share.
const LIGHT = { top: 0.24, front: 0.04, back: 0.08, left: -0.02, right: -0.16, bottom: -0.34 };
const px = v => round(v) + 'px';
// A box of w × h × d centred at (x, y, z) in its parent, six faces lit by LIGHT. "front" is its −z face (the man faces
// −z), "back" its +z face.
function box([w, h, d], [x, y, z], color, { radius = 0 } = {}) {
  const r = radius ? 'border-radius:' + radius + 'px;' : '';
  const face = (name, fw, fh, tf) => '<i class="fc ' + name + '" style="width:' + px(fw) + ';height:' + px(fh) + ';left:' + px(-fw / 2) + ';top:' + px(-fh / 2) + ';transform:' + tf + ';' + r + 'background:' + shade(color, LIGHT[name]) + '"></i>';
  return '<span class="bx" style="transform:translate3d(' + px(x) + ',' + px(y) + ',' + px(z) + ')">'
    + face('back', w, h, 'translateZ(' + px(d / 2) + ')')
    + face('front', w, h, 'rotateY(180deg) translateZ(' + px(d / 2) + ')')
    + face('right', d, h, 'rotateY(90deg) translateZ(' + px(w / 2) + ')')
    + face('left', d, h, 'rotateY(-90deg) translateZ(' + px(w / 2) + ')')
    + face('top', w, d, 'rotateX(90deg) translateZ(' + px(h / 2) + ')')
    + face('bottom', w, d, 'rotateX(-90deg) translateZ(' + px(h / 2) + ')')
    + '</span>';
}

// ── The world ─────────────────────────────────────────────────────────────────────────────────────────────────────
// Units are CSS pixels in a 3D world: the floor is y = 0 (y grows downward), the man runs toward −z. The camera is a
// perspective of 1800 px (a 56° vertical field on the 1920 px frame); it sits at CAMERA positions and looks at a point.
export const LENS = 1800;
// The board: a 16:9 slide of 1280 × 720 in a dark bezel, standing on two legs; its face looks toward +z.
export const BOARD = { x: 0, y: -520, z: -1400, w: 1280, h: 720, bezel: 36 };
const FACE_Z = BOARD.z + BOARD.bezel / 2 + 1;
// Inside the slide: the far wall the man hits, 1700 behind the face.
export const WALL = { z: BOARD.z - 1700 };
// The camera at each beat: where it is and the point it looks at. Frame 0 shows the whole old slide under the hook
// with the man in front of it; the two bursts punch in; the run ends three-quarters behind him at the face; inside it
// rides straight at the far wall; back in the studio it settles on the whole new slide under the end line.
export const CAMERA = {
  start: [[-380, -420, 1300], [60, -620, -1300]],
  rev1: [[-350, -410, 1150], [40, -610, -1300]],
  rev2: [[-320, -390, 1000], [20, -600, -1300]],
  run: [[-450, -560, -100], [0, -460, -1382]],
  freeze: [[-480, -600, -480], [0, -440, -1382]],
  enter: [[0, -480, -560], [0, -520, -3100]],
  wall: [[0, -800, -1600], [0, -800, -3100]],
  totem: [[0, -790, -1700], [0, -800, -3100]],
  drop: [[-200, -520, 500], [0, -560, -1300]],
  landed: [[-240, -440, 1150], [10, -640, -1300]],
  end: [[-140, -450, 1180], [20, -640, -1300]]
};
// Where he hits the wall (his hips), and where he lands back in the studio.
export const SPLAT = [0, -560, WALL.z + 26];
export const LANDING = [-120, -84, -100];
// Inside, the pieces hang at these places, relative to the face's centre (z goes into the slide): x, y, z, scale,
// turn and tilt. The camera flies past the first three (they leave the frame and are put away at PASSED, before it
// reaches them); the last three stay round the man at the wall and turn over on the totem's thumps.
export const PLACES = {
  title: [-60, -300, 120, 0.8, 0, -3],
  subtitle: [260, 300, -300, 0.9, 0, -6],
  button: [-330, 200, -150, 1.4, 16, 4],
  points: [-90, -30, -900, 0.26, 18, 0],
  chart: [140, 10, -1100, 0.4, -18, 3],
  tag: [220, -610, -1300, 0.55, 0, 14]
};
export const PASSED = { button: 3.6, title: 3.7, subtitle: 3.75 };
// The frame. `portrait` (1080 × 1920) is the film as measured above. `landscape` (1920 × 1080) keeps every time, pose
// and path and re-frames it: a longer lens further back (the man and the slide side by side, the hook and the end line
// in the clear left third), the camera inside the slide off to one side (the man left, the totem right), a wider far
// wall. `totem` is where the totem rises on the frame; `wall` the far wall's size and what is drawn on it.
export const FORMATS = {
  portrait: { width: 1080, height: 1920, lens: LENS, camera: CAMERA, places: PLACES, wall: { w: 1500, h: 2300 }, totem: [540, 640], band: 660, type: 108 },
  landscape: {
    width: 1920, height: 1080, lens: 2400,
    camera: {
      start: [[520, -430, 2700], [-480, -450, -1300]],
      rev1: [[480, -420, 2475], [-465, -450, -1300]],
      rev2: [[440, -410, 2250], [-450, -450, -1300]],
      run: [[-560, -520, 1250], [-575, -470, -1382]],
      freeze: [[-750, -560, 800], [-585, -470, -1382]],
      enter: [[0, -390, -200], [0, -480, -3100]],
      wall: [[250, -640, -1300], [250, -640, -3100]],
      totem: [[250, -630, -1400], [250, -640, -3100]],
      drop: [[380, -500, 1300], [-300, -480, -1300]],
      landed: [[1120, -430, 2400], [-540, -440, -1300]],
      end: [[1190, -430, 2460], [-550, -440, -1300]]
    },
    places: {
      title: [-60, -220, 120, 0.8, 0, -3],
      subtitle: [300, 190, -300, 0.9, 0, -6],
      button: [-420, 130, -150, 1.4, 16, 4],
      points: [227, 8, -900, 0.26, -8, 0],
      chart: [576, 3, -1100, 0.4, -18, 3],
      tag: [661, -309, -1300, 0.55, 0, 14]
    },
    wall: { w: 2800, h: 1800, rule: 440, foot: 626, swoosh: [300, 700] }, totem: [1290, 470], band: 680, type: 92
  }
};

// The man: a faceless draft mannequin of shaded boxes, 340 px tall. Dimensions are w × h × d.
const MAN = {
  color: '#CFC9BF', hip: 170,
  pelvis: [58, 34, 32], chest: [68, 86, 38], neck: [16, 14, 16], head: [36, 44, 40],
  upper: [19, 66, 19], fore: [17, 60, 17], hand: [16, 20, 11],
  thigh: [25, 82, 25], shin: [21, 76, 21], foot: [22, 12, 46]
};
// Joints and the properties the timeline turns on them (GSAP names). The root sits at the hips.
const JOINTS = {
  'm-root': ['x', 'y', 'z', 'rotationX', 'rotationY', 'rotation'],
  'm-waist': ['rotationX', 'rotationY', 'rotation'], 'm-neck': ['rotationX'], 'm-head': ['rotationX', 'rotationY'],
  'm-shL': ['rotationX', 'rotation'], 'm-elL': ['rotationX', 'rotation'], 'm-shR': ['rotationX', 'rotation'], 'm-elR': ['rotationX', 'rotation'],
  'm-hipL': ['rotationX', 'rotation'], 'm-knL': ['rotationX'], 'm-ftL': ['rotationX'],
  'm-hipR': ['rotationX', 'rotation'], 'm-knR': ['rotationX'], 'm-ftR': ['rotationX']
};
function man() {
  const m = MAN, c = m.color, j = (id, x, y, inner) => '<span class="j" id="' + id + '" style="left:' + px(x) + ';top:' + px(y) + '">' + inner + '</span>';
  const arm = s => j('m-sh' + s, (s === 'L' ? -1 : 1) * (m.chest[0] / 2 + m.upper[0] / 2), -78,
    box(m.upper, [0, 31, 0], c) + j('m-el' + s, 0, 64, box(m.fore, [0, 29, 0], c) + box(m.hand, [0, 68, 0], shade(c, -0.04))));
  const leg = s => j('m-hip' + s, (s === 'L' ? -1 : 1) * 15, 0,
    box(m.thigh, [0, 41, 0], c) + j('m-kn' + s, 0, 82, box(m.shin, [0, 38, 0], c) + j('m-ft' + s, 0, 76, box(m.foot, [0, 6, -10], shade(c, -0.18)))));
  // The tie hangs on the front of the chest (his front is −z): the one mark that makes him a man giving a talk.
  const tie = '<i class="tie" style="transform:translate3d(-9px,-80px,' + px(-m.chest[2] / 2 - 1) + ') rotateY(180deg)"></i>';
  return '<span class="j man" id="m-root">'
    + box(m.pelvis, [0, -6, 0], shade(c, -0.1))
    + leg('L') + leg('R')
    + j('m-waist', 0, -20, box(m.chest, [0, -43, 0], c) + tie
      + j('m-neck', 0, -86, box(m.neck, [0, -7, 0], c) + j('m-head', 0, -12, box(m.head, [0, -22, 0], c, { radius: 7 })))
      + arm('L') + arm('R'))
    + '</span>';
}
// Poses: joint angles in degrees (rotationX swings a limb: negative is forward, toward −z; `rotation` spreads it
// sideways). Unlisted joints return to 0. The root's position and heading are set by the choreography, not here.
const POSES = {
  stand: { 'm-shL': { rotation: 7 }, 'm-shR': { rotation: -7 }, 'm-elL': { rotationX: -8 }, 'm-elR': { rotationX: -8 } },
  ready: { 'm-waist': { rotationX: 34 }, 'm-neck': { rotationX: -24 }, 'm-hipL': { rotationX: -48 }, 'm-knL': { rotationX: 74 }, 'm-ftL': { rotationX: -20 }, 'm-hipR': { rotationX: 14 }, 'm-knR': { rotationX: 58 }, 'm-ftR': { rotationX: 20 },
    'm-shL': { rotationX: 34, rotation: 6 }, 'm-elL': { rotationX: -76 }, 'm-shR': { rotationX: -52, rotation: -6 }, 'm-elR': { rotationX: -84 } },
  set: { 'm-waist': { rotationX: 50 }, 'm-neck': { rotationX: -36 }, 'm-hipL': { rotationX: -36 }, 'm-knL': { rotationX: 50 }, 'm-ftL': { rotationX: -10 }, 'm-hipR': { rotationX: 26 }, 'm-knR': { rotationX: 30 }, 'm-ftR': { rotationX: 30 },
    'm-shL': { rotationX: 58, rotation: 8 }, 'm-elL': { rotationX: -44 }, 'm-shR': { rotationX: -76, rotation: -8 }, 'm-elR': { rotationX: -64 } },
  runA: { 'm-waist': { rotationX: 20 }, 'm-neck': { rotationX: -14 }, 'm-hipL': { rotationX: -58 }, 'm-knL': { rotationX: 30 }, 'm-ftL': { rotationX: -6 }, 'm-hipR': { rotationX: 34 }, 'm-knR': { rotationX: 100 }, 'm-ftR': { rotationX: 24 },
    'm-shL': { rotationX: 48, rotation: 8 }, 'm-elL': { rotationX: -70 }, 'm-shR': { rotationX: -56, rotation: -8 }, 'm-elR': { rotationX: -96 } },
  runB: { 'm-waist': { rotationX: 20 }, 'm-neck': { rotationX: -14 }, 'm-hipR': { rotationX: -58 }, 'm-knR': { rotationX: 30 }, 'm-ftR': { rotationX: -6 }, 'm-hipL': { rotationX: 34 }, 'm-knL': { rotationX: 100 }, 'm-ftL': { rotationX: 24 },
    'm-shR': { rotationX: 48, rotation: -8 }, 'm-elR': { rotationX: -70 }, 'm-shL': { rotationX: -56, rotation: 8 }, 'm-elL': { rotationX: -96 } },
  // Superman: arms straight ahead (overhead once the body tips forward), legs trailing.
  dive: { 'm-neck': { rotationX: -40 }, 'm-head': { rotationX: -10 }, 'm-shL': { rotationX: -168, rotation: 10 }, 'm-shR': { rotationX: -168, rotation: -10 }, 'm-elL': { rotationX: -6 }, 'm-elR': { rotationX: -6 },
    'm-hipL': { rotationX: 8, rotation: 4 }, 'm-hipR': { rotationX: 2, rotation: -4 }, 'm-knL': { rotationX: 22 }, 'm-knR': { rotationX: 8 }, 'm-ftL': { rotationX: 40 }, 'm-ftR': { rotationX: 40 } },
  flailA: { 'm-neck': { rotationX: -20 }, 'm-shL': { rotationX: -150, rotation: 60 }, 'm-shR': { rotationX: -40, rotation: -100 }, 'm-elL': { rotationX: -50 }, 'm-elR': { rotationX: -30 },
    'm-hipL': { rotationX: -50, rotation: 20 }, 'm-knL': { rotationX: 80 }, 'm-hipR': { rotationX: 20, rotation: -14 }, 'm-knR': { rotationX: 20 } },
  flailB: { 'm-neck': { rotationX: 10 }, 'm-shL': { rotationX: -40, rotation: 100 }, 'm-shR': { rotationX: -150, rotation: -60 }, 'm-elL': { rotationX: -30 }, 'm-elR': { rotationX: -50 },
    'm-hipL': { rotationX: 20, rotation: 14 }, 'm-knL': { rotationX: 20 }, 'm-hipR': { rotationX: -50, rotation: -20 }, 'm-knR': { rotationX: 80 } },
  // Flat on the wall like a dropped starfish: arms up and out, legs apart.
  splat: { 'm-neck': { rotationX: -6 }, 'm-shL': { rotation: 128 }, 'm-shR': { rotation: -128 }, 'm-elL': { rotation: -16 }, 'm-elR': { rotation: 16 },
    'm-hipL': { rotation: 22 }, 'm-hipR': { rotation: -22 }, 'm-knL': { rotationX: 6 }, 'm-knR': { rotationX: 6 }, 'm-ftL': { rotationX: 60 }, 'm-ftR': { rotationX: 60 } },
  // Lifted by the totem: limp, head down, arms hanging a little open.
  limp: { 'm-waist': { rotationX: 10 }, 'm-neck': { rotationX: 34 }, 'm-shL': { rotation: 22, rotationX: 8 }, 'm-shR': { rotation: -22, rotationX: 8 }, 'm-elL': { rotationX: -14 }, 'm-elR': { rotationX: -14 },
    'm-hipL': { rotation: 6 }, 'm-hipR': { rotation: -6 }, 'm-knL': { rotationX: 16 }, 'm-knR': { rotationX: 10 }, 'm-ftL': { rotationX: 40 }, 'm-ftR': { rotationX: 40 } },
  alive: { 'm-neck': { rotationX: -8 }, 'm-shL': { rotation: 34 }, 'm-shR': { rotation: -34 }, 'm-elL': { rotation: 20, rotationX: -20 }, 'm-elR': { rotation: -20, rotationX: -20 },
    'm-hipL': { rotation: 4 }, 'm-hipR': { rotation: -4 }, 'm-knL': { rotationX: 8 }, 'm-knR': { rotationX: 8 }, 'm-ftL': { rotationX: 20 }, 'm-ftR': { rotationX: 20 } },
  tuck: { 'm-waist': { rotationX: 40 }, 'm-neck': { rotationX: 30 }, 'm-hipL': { rotationX: -110 }, 'm-knL': { rotationX: 130 }, 'm-hipR': { rotationX: -110 }, 'm-knR': { rotationX: 130 },
    'm-shL': { rotationX: -60, rotation: 10 }, 'm-elL': { rotationX: -90 }, 'm-shR': { rotationX: -60, rotation: -10 }, 'm-elR': { rotationX: -90 } },
  // Superhero landing, read from the front: a deep crouch with the knees out, one hand down to the floor, the other arm
  // out to the side.
  landing: { 'm-waist': { rotationX: 26 }, 'm-neck': { rotationX: -34 }, 'm-hipL': { rotationX: -66, rotation: 34 }, 'm-knL': { rotationX: 118 }, 'm-ftL': { rotationX: -30 }, 'm-hipR': { rotationX: -66, rotation: -34 }, 'm-knR': { rotationX: 118 }, 'm-ftR': { rotationX: -30 },
    'm-shL': { rotationX: -36, rotation: 10 }, 'm-elL': { rotationX: -4 }, 'm-shR': { rotationX: -10, rotation: -100 }, 'm-elR': { rotation: 24 } },
  proud: { 'm-neck': { rotationX: -6 }, 'm-shL': { rotation: 40, rotationX: 4 }, 'm-elL': { rotation: -112 }, 'm-shR': { rotation: -40, rotationX: 4 }, 'm-elR': { rotation: 112 },
    'm-hipL': { rotation: 5 }, 'm-hipR': { rotation: -5 } },
  // Presenting: the right hand opens toward the slide behind him, the left stays on the hip.
  present: { 'm-waist': { rotationY: -12, rotation: 4 }, 'm-head': { rotationY: -20 }, 'm-neck': { rotationX: -10 }, 'm-shL': { rotation: 40, rotationX: 4 }, 'm-elL': { rotation: -112 },
    'm-shR': { rotation: -138, rotationX: 10 }, 'm-elR': { rotation: -8 }, 'm-hipL': { rotation: 5 }, 'm-hipR': { rotation: -7 } }
};
const poseOf = name => {
  const p = POSES[name];
  if (!p) throw new Error('Unknown pose ' + name);
  const out = {};
  for (const [id, props] of Object.entries(JOINTS)) if (id !== 'm-root') out[id] = Object.fromEntries(props.map(k => [k, p[id]?.[k] ?? 0]));
  return out;
};

// ── The slides ────────────────────────────────────────────────────────────────────────────────────────────────────
// Both slides are drawn in HTML from the same words: the old one in the colours of a 2003 deck (a blue gradient, a
// yellow serif title with a hard shadow, rainbow WordArt, clip art, bevelled buttons), the new one clean. Each is six
// pieces with a fixed place on the 1280 × 720 face; the pieces are what fly apart inside the slide and come back.
// Same-numbered pieces have the same size, so a piece can turn over from old to new.
export const PIECES = [
  { name: 'title', w: 1160, h: 118, old: [60, 34], new: [80, 84] },
  { name: 'subtitle', w: 820, h: 96, old: [230, 168], new: [80, 196] },
  { name: 'points', w: 660, h: 360, old: [56, 300], new: [80, 306] },
  { name: 'chart', w: 440, h: 330, old: [784, 300], new: [776, 306] },
  { name: 'tag', w: 210, h: 210, old: [1046, 8], new: [1046, 70] },
  { name: 'button', w: 150, h: 70, old: [1096, 628], new: [1096, 628] }
];
const SLIDE_W = 1280, SLIDE_H = 720, SLIDE = { w: SLIDE_W, h: SLIDE_H };
function slideParts(config) {
  const s = config.slide, n = s.points.length;
  const rainbow = ['#FF1F1F', '#FF8A00', '#FFE600', '#28D228', '#1FA8FF', '#3B4BFF', '#B63BFF'];
  // WordArt "arch up": each character on an arc, a rainbow hue each, a black outline and a drop shadow.
  const arch = value => {
    const chars = [...plain(value)], n = chars.length, size = Math.min(58, Math.floor(780 / (n * 1.04))), R = 640, step = size * 1.04 / R;
    return chars.map((ch, k) => {
      const a = (k - (n - 1) / 2) * step;
      const x = 410 + R * Math.sin(a) - size / 2, y = 14 + R * (1 - Math.cos(a));
      return '<b class="wa" style="left:' + px(x) + ';top:' + px(y) + ';font-size:' + size + 'px;color:' + rainbow[k % rainbow.length] + ';transform:rotate(' + round(a * 180 / Math.PI) + 'deg)">' + esc(ch) + '</b>';
    }).join('');
  };
  const oldSize = Math.min(44, Math.floor(560 / Math.max(...s.points.map(measure)))), bulletColors = ['#FFFFFF', '#FFFF66', '#7FFFFF', '#A8FF60'];
  const tagWord = s.tag || '';
  const old = {
    title: '<b class="ot" style="font-size:' + Math.min(88, Math.floor(1100 / measure(s.title))) + 'px">' + esc(plain(s.title)) + '</b>',
    subtitle: s.subtitle ? arch(s.subtitle) : '',
    points: '<b class="ol" style="font-size:' + oldSize + 'px">' + s.points.map((p, k) => '<b class="row" style="color:' + bulletColors[k % 4] + '"><b class="arrow">➢</b>' + esc(plain(p)) + '</b>').join('') + '</b>',
    chart: '<b class="clip">' + '<b class="cfloor"></b>' + [150, 214, 176, 262].map((h, k) => '<b class="bar" style="left:' + (56 + k * 88) + 'px;height:' + h + 'px;--c:' + ['#FF2A2A', '#FFD21F', '#2BC12B', '#2F6BFF'][k] + '"><b class="bcap"></b></b>').join('') + '<b class="zig"></b></b>',
    tag: tagWord ? '<b class="burst"><b class="burst2"></b><b class="bw" style="font-size:' + Math.min(46, Math.floor(150 / measure(tagWord))) + 'px">' + esc(plain(tagWord)) + '</b></b>' : '',
    button: '<b class="bevel"><b class="play"></b></b>'
  };
  const cardSize = Math.min(32, Math.floor(250 / Math.max(...s.points.map(measure))));
  const neu = {
    title: '<b class="nt" style="font-size:' + Math.min(76, Math.floor(1100 / measure(s.title))) + 'px">' + esc(plain(s.title)) + '</b>',
    subtitle: s.subtitle ? '<b class="ns">' + esc(plain(s.subtitle)) + '</b>' : '',
    points: '<b class="cards n' + n + '">' + s.points.map((p, k) => '<b class="nc"><b class="num">' + String(k + 1).padStart(2, '0') + '</b><b class="nw" style="font-size:' + cardSize + 'px">' + esc(plain(p)) + '</b></b>').join('') + '</b>',
    chart: '<b class="ncard"><b class="nlabel"></b>' + [150, 214, 176, 262].map((h, k) => '<b class="nbar" style="left:' + (52 + k * 92) + 'px;height:' + Math.round(h * 0.78) + 'px;opacity:' + [0.35, 0.55, 0.75, 1][k] + '"></b>').join('') + '<b class="naxis"></b></b>',
    tag: tagWord ? '<b class="pill"><b style="font-size:' + Math.min(30, Math.floor(130 / measure(tagWord))) + 'px">' + esc(plain(tagWord)) + '</b></b>' : '',
    button: '<b class="next"><b class="chev"></b></b>'
  };
  return { old, neu };
}
// A picture in place of a drawn slide: the whole picture in the 16:9 face (`whole`, letterboxed on the slide's own
// ground) or cropped to fill it (`crop`). Its pieces are a 3 × 2 grid of the same picture.
const picFace = (p, kind) => '<span class="pic ' + kind + '" style="background-image:url(&quot;' + esc(p.image) + '&quot;);background-size:' + (p.fit === 'whole' ? 'contain' : 'cover') + '"></span>';
const GRID = [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]];
export const TILE = { w: SLIDE_W / 3, h: SLIDE_H / 2 };
// The picture's rectangle on the 1280 × 720 face, as the face shows it: whole (contain) or crop (cover), centred.
export function placed(p) {
  const { width, height } = imageSize(p.image), k = (p.fit === 'whole' ? Math.min : Math.max)(SLIDE_W / width, SLIDE_H / height);
  return { W: width * k, H: height * k, x: (SLIDE_W - width * k) / 2, y: (SLIDE_H - height * k) / 2 };
}
// Piece k of a picture (one cell of a 3 × 2 grid over the face) in a box of bw × bh: the cell keeps its own shape,
// centred in the box, and shows exactly what that cell of the face shows (the letterbox ground included).
const tile = (p, k, kind, bw = TILE.w, bh = TILE.h) => {
  const [c, r] = GRID[k], g = placed(p), f = Math.min(bw / TILE.w, bh / TILE.h), w = TILE.w * f, h = TILE.h * f;
  return '<span class="pic ' + kind + '" style="left:' + px((bw - w) / 2) + ';top:' + px((bh - h) / 2) + ';width:' + px(w) + ';height:' + px(h)
    + ';background-image:url(&quot;' + esc(p.image) + '&quot;);background-size:' + px(g.W * f) + ' ' + px(g.H * f) + ';background-position:' + px((g.x - c * TILE.w) * f) + ' ' + px((g.y - r * TILE.h) * f) + '"></span>';
};

export function build(input = readConfig(), { write = true } = {}) {
  const config = normalizeConfig(input), steps = [], states = new Map();
  const F = FORMATS[config.format], CAMERA = F.camera, PLACES = F.places;
  // Every animated element starts from a known state (a set at 0) and each move is a fromTo from the state before it,
  // so any frame can be drawn on its own.
  const init = (sel, props) => {
    if (states.has(sel)) throw new Error(sel + ' has two start states');
    states.set(sel, { ...props }); steps.push({ sel, t: 0, to: { ...props } });
  };
  const set = (sel, t, props) => {
    const now = states.get(sel);
    if (!now) throw new Error('No start state for ' + sel);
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

  // ── Camera ──
  // A camera is a position and a point it looks at; yaw turns it toward +x, pitch tips it down.
  const aim = ([x, y, z], [tx, ty, tz]) => {
    const dx = tx - x, dy = ty - y, dz = tz - z;
    return { yaw: round(Math.atan2(dx, -dz) * 180 / Math.PI), pitch: round(Math.atan2(dy, Math.hypot(dx, dz)) * 180 / Math.PI) };
  };
  const camState = (pos, look, roll = 0) => {
    const { yaw, pitch } = aim(pos, look);
    return { pos: { x: -pos[0], y: -pos[1], z: -pos[2] }, yaw: { rotationY: yaw }, pitch: { rotationX: -pitch }, roll: { rotation: roll } };
  };
  const camInit = (pos, look) => { const s = camState(pos, look); init('#cam-pos', s.pos); init('#cam-yaw', s.yaw); init('#cam-pitch', s.pitch); init('#cam-roll', s.roll); };
  const cam = (t, d, pos, look, ease = 'none', roll = 0) => {
    const s = camState(pos, look, roll);
    if (d) { move('#cam-pos', t, d, s.pos, ease); move('#cam-yaw', t, d, s.yaw, ease); move('#cam-pitch', t, d, s.pitch, ease); move('#cam-roll', t, d, s.roll, ease); }
    else { set('#cam-pos', t, s.pos); set('#cam-yaw', t, s.yaw); set('#cam-pitch', t, s.pitch); set('#cam-roll', t, s.roll); }
  };
  // ── The man ──
  const body = (t, d, name, ease = 'none') => {
    const p = poseOf(name);
    for (const [id, props] of Object.entries(p)) d ? move('#' + id, t, d, props, ease) : set('#' + id, t, props);
  };
  const at = (t, d, props, ease = 'none') => d ? move('#m-root', t, d, props, ease) : set('#m-root', t, props);
  const shadowAt = (t, d, props, ease = 'none') => d ? move('#m-shadow', t, d, props, ease) : set('#m-shadow', t, props);

  const S = SOUND;
  const lead = pause('lead-in'), r1 = pause('rev-1'), r2 = pause('rev-2'), off = pause('throttle-off'), hit = pause('impact');
  const T = {
    rev1: land(S.rev1), rev1End: still(r1), rev2: land(S.rev2), rev2End: still(r2), go: land(S.go),
    freeze: still(off), smash: land(S.on), splat: still(hit), totem: land(S.totem),
    thumps: S.thumps.map(land), drop: land(S.drop), land: land(S.land), landed: round(frameOf(S.land)), line: land(S.line), brand: land(S.brand)
  };

  // Start states of everything that changes.
  const START = [-260, -MAN.hip, 120];
  camInit(CAMERA.start[0], CAMERA.start[1]);
  init('#m-root', { x: START[0], y: START[1], z: START[2], rotationX: 0, rotationY: 0, rotation: 0 });
  for (const [id, props] of Object.entries(poseOf('stand'))) init('#' + id, props);
  init('#m-shadow', { x: START[0], y: -1, z: START[2], rotationX: 90, scale: 1, opacity: 0.5 });
  for (const sel of ['#studio', '#sky-studio', '#sky-old', '#board-old', '#hook']) init(sel, { visibility: 'inherit' });
  for (const sel of ['#inside', '#board-new']) init(sel, { visibility: 'hidden' });
  init('#flash', { opacity: 0 });
  init('#crack', { opacity: 0 });
  init('#end', { y: 30, visibility: 'hidden' });
  init('#lockup', { y: 30, visibility: 'hidden' });
  PIECES.forEach(p => { init('#in-' + p.name, { visibility: 'inherit' }); init('#in-' + p.name + 'f', { rotationY: 0 }); });
  init('#totem', { y: 760, scale: 0.22, rotationY: -540, opacity: 0, visibility: 'hidden' });
  init('#totem-kick', { rotation: 0, scale: 1 });
  init('#totem-bob', { y: 0 });
  init('#halo', { scale: 0.2, opacity: 0 });
  init('#wall-new', { '--r': '0px' });
  init('#ring', { xPercent: -50, yPercent: -50, width: 120, height: 120, opacity: 0 });
  init('#dust', { x: 0, y: -2, z: 0, rotationX: 90, scale: 0.3, opacity: 0 });

  // ── Lead-in, frame 0 (the thumbnail) to the first burst: the studio, still. The man stands with his back to us,
  // facing the old slide at the far end of the floor. The two copied bursts: he sinks into a sprinter's "ready",
  // then "set", the camera punching in a notch on each and holding still through the silences. The third: go.
  body(T.rev1, T.rev1End - T.rev1, 'ready', 'power1.out');
  at(T.rev1, T.rev1End - T.rev1, { y: START[1] + 34 }, 'power1.out');
  cam(T.rev1, T.rev1End - T.rev1, ...CAMERA.rev1, 'power1.out');
  body(T.rev2, T.rev2End - T.rev2, 'set', 'power1.out');
  at(T.rev2, T.rev2End - T.rev2, { y: START[1] + 16, z: START[2] - 10 }, 'power1.out');
  cam(T.rev2, T.rev2End - T.rev2, ...CAMERA.rev2, 'power1.out');

  // ── The run, from the third burst to the throttle closing. He sprints down the floor at the slide, the camera
  // chasing behind him, the slide growing like the tunnel mouth in the reference; he takes off and dives at it head
  // first. On the first frame after the sound drops he freezes mid-air, hands an inch from the old slide.
  const stride = 0.15, takeoff = 2.28, runTo = [-60, -880], diveTo = [0, -300, -1100];
  let t = T.go, k = 0;
  // The launch is a hit: the first stride snaps in, then the strides alternate.
  body(t, 0.12, 'runA', 'power3.out'); t = round(t + 0.12);
  while (t + stride <= takeoff) { body(t, stride, k++ % 2 ? 'runA' : 'runB', 'sine.inOut'); t = round(t + stride); }
  const runEnd = t;
  at(T.go, runEnd - T.go, { x: runTo[0], z: runTo[1] }, 'none');
  shadowAt(T.go, runEnd - T.go, { x: runTo[0], z: runTo[1] }, 'none');
  for (let b = T.go, n = 0; b + stride <= runEnd + 1e-6; b = round(b + stride), n++) at(b, stride, { y: START[1] + (n % 2 ? 2 : -14) }, n ? 'sine.inOut' : 'power1.out');
  // Take-off: the body tips forward and flies; the motion runs at full speed into the freeze frame.
  body(runEnd, T.freeze - runEnd, 'dive', 'power2.out');
  at(runEnd, T.freeze - runEnd, { x: diveTo[0], y: diveTo[1], z: diveTo[2], rotationX: 72 }, 'none');
  shadowAt(runEnd, T.freeze - runEnd, { x: diveTo[0], z: diveTo[2], scale: 0.62, opacity: 0.3 }, 'none');
  cam(T.go, runEnd - T.go, ...CAMERA.run, 'none');
  cam(runEnd, T.freeze - runEnd, ...CAMERA.freeze, 'none');

  // ── Smash, 2.875: the engine comes back and he goes through the face of the slide. White for a frame and the studio
  // is gone: inside the slide its old pieces hang in the slide's own blue at different depths; the big title and the
  // WordArt whoosh past the camera like the tunnel's lamps, he flies on between the rest, tumbling. On the first
  // frame after the engine dies he hits the far wall flat, and the frame holds on him there through the silence.
  hide('#studio', T.smash); show('#inside', T.smash); hide('#sky-studio', T.smash); hide('#hook', T.smash);
  set('#flash', T.smash, { opacity: 0.9 }); move('#flash', over(S.on, 1), 0.1, { opacity: 0 }, 'power2.out');
  const tumble = [0.32, 0.36, 0.4, 0.36];
  let ti = T.smash;
  tumble.forEach((d, n) => { body(ti, d, n % 2 ? 'flailB' : 'flailA', n ? 'sine.inOut' : 'power2.out'); ti = round(ti + d); });
  body(ti, T.splat - ti, 'splat', 'power2.in');
  at(T.smash, T.splat - T.smash, { x: SPLAT[0], y: SPLAT[1], z: SPLAT[2], rotationX: 0, rotation: 360 }, 'none');
  cam(T.smash, 0, ...CAMERA.enter);
  cam(T.smash, T.splat - T.smash, ...CAMERA.wall, 'none');
  // The pieces the camera flies past leave the view and are put away before it reaches them.
  for (const [name, when] of Object.entries(PASSED)) hide('#in-' + name, when);
  // The face's bezel breaks: shards fly out from where he went through.
  const rnd = seeded(31);
  const shards = Array.from({ length: 14 }, (_, n) => {
    const a = (n / 14) * Math.PI * 2 + rnd() * 0.4, r = 260 + rnd() * 360;
    const x0 = Math.cos(a) * 140, y0 = Math.sin(a) * 90;
    init('#sh' + n, { x: x0, y: y0, z: 240, rotationX: 0, rotationY: 0, rotation: 0, visibility: 'hidden' });
    show('#sh' + n, T.smash);
    move('#sh' + n, T.smash, 0.6, { x: round(x0 + Math.cos(a) * r * 2.2), y: round(y0 + Math.sin(a) * r * 1.6), z: round(120 + rnd() * 120), rotationX: round(rnd() * 400 - 200), rotationY: round(rnd() * 400 - 200), rotation: round(rnd() * 300) }, 'power2.out');
    hide('#sh' + n, round(T.smash + 0.62));
    return { w: Math.round(40 + rnd() * 70), h: Math.round(30 + rnd() * 60) };
  });
  set('#crack', T.splat, { opacity: 1 });

  // ── Impact to totem: nothing moves. At 4.722 the totem's whoosh: a warm flash, and the brand mark bursts up from
  // below centre-screen, spinning, with a spray of green and gold particles. Behind it the slide is reborn: a ring
  // runs out from the mark and turns the far wall new; on the three thumps the totem wobbles, the pieces around the
  // man turn over one by one, and the man comes back (lifted off the wall, turned to face us, hands on hips).
  set('#crack', T.totem, { opacity: 0 });
  set('#flash', T.totem, { opacity: 0.85 }); move('#flash', over(S.totem, 1), 0.2, { opacity: 0 }, 'power2.out');
  show('#totem', T.totem);
  move('#totem', T.totem, 0.5, { y: 0, scale: 1, rotationY: 0, opacity: 1 }, 'back.out(1.3)');
  move('#halo', T.totem, 0.5, { scale: 1, opacity: 1 }, 'power3.out');
  // A slow bob until the thumps, then a wobble kick on each.
  move('#totem-bob', round(T.totem + 0.5), round(T.thumps[0] - T.totem - 0.5), { y: -26 }, 'sine.inOut');
  const kicks = [12, -14, 9];
  T.thumps.forEach((th, n) => {
    const next = T.thumps[n + 1] ?? T.drop, d = Math.min(0.08, round(next - th - 0.004));
    move('#totem-kick', th, d, { rotation: kicks[n], scale: 1.1 }, 'power2.out');
    move('#totem-kick', round(th + d), round(next - th - d), { rotation: n === 2 ? 0 : round(kicks[n] * 0.3), scale: 1 }, 'sine.out');
  });
  // On the last thump it pops and falls away, spinning.
  move('#totem', T.drop, 0.09, { y: -40, scale: 1.08 }, 'power2.out');
  move('#totem', round(T.drop + 0.09), 0.36, { y: 1300, scale: 0.35, rotationY: 260, opacity: 0 }, 'power2.in');
  move('#halo', T.drop, 0.3, { scale: 1.4, opacity: 0 }, 'power2.out');
  hide('#totem', round(T.drop + 0.46));
  // Particles: a burst from the mark, then a slow fall; a small puff again on each thump.
  const prnd = seeded(5), colors = ['#3CCB3C', '#7BE35A', '#C6EE3A', '#FFE14D', '#F5C431', '#2FAE4A'];
  const particles = [];
  const puff = (t0, count, spread, life) => {
    for (let n = 0; n < count; n++) {
      const id = 'pt' + particles.length, a = prnd() * Math.PI * 2, r = spread * (0.35 + prnd() * 0.65), size = Math.round(10 + prnd() * 16);
      const dx = Math.cos(a) * r, dy = Math.sin(a) * r * 0.85 - 120 * prnd();
      particles.push({ id, size, color: colors[Math.floor(prnd() * colors.length)] });
      init('#' + id, { x: 0, y: 0, scale: 0.4, rotation: 0, opacity: 0 });
      set('#' + id, t0, { opacity: 1 });
      move('#' + id, t0, 0.55, { x: round(dx), y: round(dy), scale: 1, rotation: round(prnd() * 180 - 90) }, 'power3.out');
      move('#' + id, round(t0 + 0.55), life, { y: round(dy + 220 + prnd() * 260), scale: 0.3, opacity: 0 }, 'power1.in');
    }
  };
  puff(T.totem, 72, 640, 1.1);
  T.thumps.forEach(th => puff(th, 12, 320, 0.3));
  // The far wall turns new in a ring that runs out from the totem; the sky behind it with it.
  move('#wall-new', T.totem, 0.7, { '--r': '1250px' }, 'power2.out');
  set('#ring', T.totem, { opacity: 1 });
  move('#ring', T.totem, 0.7, { width: 2900, height: 2900 }, 'power2.out');
  move('#ring', round(T.totem + 0.3), 0.4, { opacity: 0 }, 'power1.in');
  hide('#sky-old', T.totem);
  // The man: lifted off the wall at the whoosh, hanging limp; on the thumps he turns to us and comes alive.
  at(T.totem, T.thumps[0] - T.totem, { z: SPLAT[2] + 240, y: SPLAT[1] + 10 }, 'power2.out');
  body(T.totem, 0.6, 'limp', 'power2.out');
  at(T.thumps[0], T.thumps[1] - T.thumps[0], { rotationY: 180, z: SPLAT[2] + 320 }, 'power2.out');
  body(T.thumps[0], T.thumps[1] - T.thumps[0], 'alive', 'power2.out');
  body(T.thumps[1], T.thumps[2] - T.thumps[1], 'proud', 'power2.out');
  at(T.thumps[2], T.drop - T.thumps[2], { y: SPLAT[1] - 30 }, 'power2.out');
  cam(T.totem, T.drop - T.totem, ...CAMERA.totem, 'power1.out');
  // Pieces near the wall turn over on the thumps (chart, tag, points); the others turn unseen under the flash.
  const FLIPS = { chart: 0, tag: 1, points: 2 };
  PIECES.forEach(p => {
    const sel = '#in-' + p.name + 'f', n = FLIPS[p.name];
    if (n === undefined) set(sel, T.totem, { rotationY: 180 });
    else move(sel, T.thumps[n], 0.22, { rotationY: 180 }, 'power3.out');
  });

  // ── The drop, 6.404: the totem falls away and we are back in the studio. The slide on the board is the new one,
  // flying together from its pieces, while the man is thrown back out of it in a backflip and lands, superhero style,
  // on the next thump. Then he stands, presents it, and the brand line and lockup come in.
  show('#studio', T.drop); hide('#inside', T.drop); show('#sky-studio', T.drop);
  hide('#board-old', T.drop); show('#board-new', T.drop);
  cam(T.drop, 0, ...CAMERA.drop);
  cam(T.drop, T.landed - T.drop, ...CAMERA.landed, 'power2.out');
  const outFrom = [0, -560, FACE_Z + 40], apexAt = [-60, -860, -700];
  set('#m-root', T.drop, { x: outFrom[0], y: outFrom[1], z: outFrom[2], rotationY: 180, rotationX: 0, rotation: 0 });
  set('#m-shadow', T.drop, { x: outFrom[0], z: outFrom[2], scale: 0.4, opacity: 0.15 });
  body(T.drop, 0.3, 'tuck', 'power2.out');
  const apex = round(T.drop + 0.36);
  at(T.drop, apex - T.drop, { x: apexAt[0], y: apexAt[1], z: apexAt[2], rotationX: -200 }, 'power2.out');
  at(apex, T.landed - apex, { x: LANDING[0], y: LANDING[1], z: LANDING[2], rotationX: -360 }, 'power2.in');
  shadowAt(T.drop, T.landed - T.drop, { x: LANDING[0], z: LANDING[2], scale: 1.15, opacity: 0.55 }, 'none');
  body(round(T.drop + 0.3), round(T.landed - T.drop - 0.3), 'landing', 'power2.in');
  // The new slide's pieces fly in from in front of the board and settle on the landing.
  const nrnd = seeded(77);
  PIECES.forEach(p => {
    const sel = '#nb-' + p.name;
    init(sel, { x: round((nrnd() - 0.5) * 700), y: round((nrnd() - 0.5) * 560), z: round(260 + nrnd() * 360), rotationX: round((nrnd() - 0.5) * 120), rotationY: round((nrnd() - 0.5) * 140), rotation: round((nrnd() - 0.5) * 50) });
    move(sel, T.drop, T.landed - T.drop, { x: 0, y: 0, z: 0, rotationX: 0, rotationY: 0, rotation: 0 }, 'power3.out');
  });
  // Dust rings out on the floor where he lands.
  set('#dust', T.land, { x: LANDING[0], z: LANDING[2], opacity: 0.8 });
  move('#dust', T.land, 0.5, { scale: 1.6, opacity: 0 }, 'power2.out');
  // Landed: he holds the landing a beat, rises with his hands on his hips; on the line he opens a hand to the slide.
  const rise = round(T.landed + 0.36);
  body(T.landed, rise - T.landed, 'landing', 'none');
  body(rise, 0.5, 'proud', 'power2.inOut');
  at(rise, 0.5, { y: -MAN.hip }, 'power2.inOut');
  body(T.line, 0.4, 'present', 'power3.out');
  cam(T.landed, LENGTH - T.landed, ...CAMERA.end, 'sine.inOut');
  show('#end', T.line);
  move('#end', T.line, 0.3, { y: 0 }, 'power3.out');
  show('#lockup', T.brand);
  move('#lockup', T.brand, 0.3, { y: 0 }, 'power3.out');

  // ── Markup ──
  const { old, neu } = slideParts(config);
  const before = config.slide.before, after = config.slide.after;
  const pieceHTML = (p, html, [x, y], id = '', extra = '') => '<span class="pc pc-' + p.name + '"' + (id ? ' id="' + id + '"' : '') + ' style="left:' + x + 'px;top:' + y + 'px;width:' + p.w + 'px;height:' + p.h + 'px' + extra + '">' + html + '</span>';
  const oldPiece = (p, k, bw, bh) => before ? tile(before, k, 'old', bw, bh) : old[p.name];
  const newPiece = (p, k, bw, bh) => after ? tile(after, k, 'new', bw, bh) : neu[p.name];
  const oldFace = before ? picFace(before, 'old') : '<span class="bg-old"><i class="swoosh"></i><i class="rule"></i><i class="foot"><b>1</b></i></span>' + PIECES.map(p => pieceHTML(p, old[p.name], p.old)).join('');
  // The new face is built from its pieces so they can fly in; with a picture they are tiles of it.
  const tilePos = k => [GRID[k][0] * SLIDE.w / 3, GRID[k][1] * SLIDE.h / 2];
  const newFace = '<span class="bg-new" id="nb-bg">' + (after ? picFace(after, 'new') : '<i class="glow"></i><i class="kick"></i>') + '</span>'
    + PIECES.map((p, k) => after
      ? pieceHTML({ name: p.name, w: TILE.w, h: TILE.h }, tile(after, k, 'new'), tilePos(k), 'nb-' + p.name)
      : pieceHTML(p, neu[p.name], p.new, 'nb-' + p.name)).join('');
  const insidePieces = PIECES.map((p, k) => {
    // A card the size of the drawn piece; when both sides are pictures, the size of a cell, scaled to the drawn piece's area.
    const cells = before && after, [x, y, z, s0, ry, rz] = PLACES[p.name];
    const w = cells ? TILE.w : p.w, h = cells ? TILE.h : p.h, s = cells ? round(s0 * Math.sqrt(p.w * p.h / (TILE.w * TILE.h))) : s0;
    return '<span class="hang" id="in-' + p.name + '" style="transform:translate3d(' + px(x) + ',' + px(y) + ',' + px(z) + ') rotateY(' + ry + 'deg) rotate(' + rz + 'deg) scale(' + s + ')">'
      + '<span class="flip" id="in-' + p.name + 'f" style="left:' + px(-w / 2) + ';top:' + px(-h / 2) + ';width:' + px(w) + ';height:' + px(h) + '">'
      + '<i class="side oldside">' + oldPiece(p, k, w, h) + '</i><i class="side newside">' + newPiece(p, k, w, h) + '</i></span></span>';
  });
  const shardHTML = shards.map((s, n) => '<span class="shard" id="sh' + n + '" style="width:' + s.w + 'px;height:' + s.h + 'px;left:' + px(-s.w / 2) + ';top:' + px(-s.h / 2) + '"></span>').join('');
  const wallW = F.wall.w, wallH = F.wall.h;
  const wall = '<span class="wall" style="left:' + px(-wallW / 2) + ';top:' + px(-wallH / 2) + ';width:' + wallW + 'px;height:' + wallH + 'px;transform:translateZ(' + px(WALL.z - BOARD.z) + ')">'
    + '<i class="wall-old">' + (before ? picFace(before, 'old') : '<i class="rule"></i><i class="swoosh"></i><i class="foot"><b>1</b></i>') + '</i>'
    + '<i class="wall-new" id="wall-new">' + (after ? picFace(after, 'new') : '<i class="glow"></i>') + '</i>'
    + '<i class="crack" id="crack"></i></span>';

  const studio = [
    '<span class="floor" data-layout-ignore><i class="ax ax-x"></i><i class="ax ax-z"></i></span>',
    box([260, 260, 260], [-1150, -130, -900], '#BDBBB5'),
    box([180, 180, 180], [880, -90, -380], '#C4C2BC'),
    box([210, 720, 210], [1280, -360, -2300], '#B7B5AF'),
    box([140, 140, 140], [-900, -70, 240], '#C6C4BE'),
    '<span class="sh blob" style="transform:translate3d(-1150px,-1px,-900px) rotateX(90deg)"></span>',
    '<span class="sh blob" style="transform:translate3d(880px,-1px,-380px) rotateX(90deg) scale(.7)"></span>',
    '<span class="sh blob" style="transform:translate3d(1280px,-1px,-2300px) rotateX(90deg) scale(.8)"></span>',
    '<span class="sh blob" style="transform:translate3d(-900px,-1px,240px) rotateX(90deg) scale(.55)"></span>',
    '<span class="sh board-sh" style="transform:translate3d(0px,-1px,' + px(BOARD.z + 20) + ') rotateX(90deg)"></span>',
    '<span class="grp" style="transform:translate3d(' + px(BOARD.x) + ',' + px(BOARD.y) + ',' + px(BOARD.z) + ')">',
    box([BOARD.w + 40, BOARD.h + 40, BOARD.bezel], [0, 0, 0], '#3B3C40'),
    box([26, 150, 26], [-470, 445, 0], '#4A4B50'), box([26, 150, 26], [470, 445, 0], '#4A4B50'),
    box([160, 14, 70], [-470, 513, 0], '#4A4B50'), box([160, 14, 70], [470, 513, 0], '#4A4B50'),
    '<span class="face" id="board-old" data-layout-ignore style="transform:translateZ(' + px(BOARD.bezel / 2 + 1) + ')">' + oldFace + '</span>',
    '<span class="face new" id="board-new" data-layout-ignore style="transform:translateZ(' + px(BOARD.bezel / 2 + 1) + ')">' + newFace + '</span>',
    '</span>',
    '<span class="sh man-sh" id="m-shadow"></span><span class="sh dust" id="dust"></span>'
  ].join('');
  // The slides are pictures in the 3D scene, not captions: the layout check (overlap, safe band) skips them.
  const inside = '<span class="grp" id="inside" data-layout-ignore style="transform:translate3d(' + px(BOARD.x) + ',' + px(BOARD.y) + ',' + px(FACE_Z) + ')">' + wall + insidePieces.join('') + shardHTML + '</span>';

  // Captions: the hook from frame 0 to the smash, the end line and the lockup at the end; all in the clear band.
  const BAND = F.band;
  const capSize = vals => Math.min(...vals.map(l => fit(l, F.type, BAND)));
  const caption = (id, vals, size) => '<span class="cap" id="' + id + '">' + vals.map(l => '<span class="t" style="font-size:' + size + 'px">' + rich(l) + '</span>').join('') + '</span>';
  const markFile = config.logo.mark, wordFile = config.logo.wordmark;
  const svgBox = file => { const b = fs.readFileSync(path.join(root, file), 'utf8').match(/viewBox="[\d.]+ [\d.]+ ([\d.]+) ([\d.]+)"/); if (!b) throw new Error(file + ' needs a viewBox.'); return [+b[1], +b[2]]; };
  const wordmark = height => {
    if (!wordFile) return '<span class="t brandname" style="font-size:' + Math.round(height * 0.9) + 'px">' + esc(config.brand) + '</span>';
    const [w, h] = svgBox(wordFile);
    return '<span class="logo" style="width:' + Math.round(height * w / h) + 'px;height:' + height + 'px;-webkit-mask-image:url(&quot;' + esc(wordFile) + '&quot;);mask-image:url(&quot;' + esc(wordFile) + '&quot;)"></span>';
  };
  // The totem is the brand mark, extruded: a stack of thin gold layers so it has a side when it spins.
  const totemW = 520;
  const totemFace = (() => {
    if (!markFile) return '<span class="tword" style="font-size:150px">' + esc(config.brand) + '</span>';
    const [w, h] = svgBox(markFile), H = Math.round(totemW * h / w), layers = 14;
    return Array.from({ length: layers }, (_, n) => '<i class="tl" style="width:' + totemW + 'px;height:' + H + 'px;left:' + px(-totemW / 2) + ';top:' + px(-H / 2) + ';transform:translateZ(' + px((n - layers + 1) * 2.4) + ');background:' + (n === layers - 1 ? 'linear-gradient(160deg,#FFF6C2 0%,#FFD54A 38%,#F0A81E 70%,#FFE27A 100%)' : shade('#B97A10', -0.1 + n * 0.012)) + ';-webkit-mask-image:url(&quot;' + esc(markFile) + '&quot;);mask-image:url(&quot;' + esc(markFile) + '&quot;)"></i>').join('');
  })();
  const fx = '<span class="fx">'
    + '<span class="halo" id="halo"></span><span class="ring" id="ring"></span>'
    + '<span class="pts">' + particles.map(p => '<i class="pt" id="' + p.id + '" style="width:' + p.size + 'px;height:' + p.size + 'px;left:' + px(-p.size / 2) + ';top:' + px(-p.size / 2) + ';background:' + p.color + '"></i>').join('') + '</span>'
    + '<span class="tstage"><span id="totem-bob" class="t3"><span id="totem-kick" class="t3"><span id="totem" class="t3">' + totemFace + '</span></span></span></span>'
    + '<span class="flash" id="flash"></span></span>';
  const type = caption('hook', config.hook, capSize(config.hook))
    + '<span class="cap end" id="end">' + config.end.map(l => '<span class="t" style="font-size:' + capSize(config.end) + 'px">' + rich(l) + '</span>').join('') + '</span>'
    + '<span class="cap lock" id="lockup"><span class="sig">' + wordmark(64) + (config.url ? '<small>' + esc(config.url) + '</small>' : '') + '</span></span>';
  const sky = '<span class="sky new"></span><span class="sky old" id="sky-old"></span><span class="sky studio" id="sky-studio"></span>';
  const world = '<span class="view"><span class="eye"><span class="rig" id="cam-roll"><span class="rig" id="cam-pitch"><span class="rig" id="cam-yaw"><span class="rig" id="cam-pos">'
    + '<span class="grp" id="studio">' + studio + '</span>' + inside + man()
    + '</span></span></span></span></span></span>';
  const scene = '<div id="s0" class="clip scene" data-start="0" data-duration="' + fixed(LENGTH) + '" data-track-index="1">' + sky + world + fx + type + '</div>';

  const audio = config.music.file ? '<audio id="music" class="clip" src="' + esc(config.music.file) + '" data-start="0" data-duration="' + fixed(LENGTH) + '" data-track-index="5" data-volume="' + config.music.volume + '" preload="auto"></audio>' : '';
  const tc = traditional(config.language), sans = tc ? 'noto-sans-tc' : 'noto-sans-sc', serif = tc ? 'noto-serif-tc' : 'noto-serif-sc';
  // A Japanese film puts Japanese faces ahead of the SC ones, whose kanji are drawn the Chinese way: Noto Sans JP
  // (HyperFrames fetches it from Google Fonts when it renders) and the system's Hiragino Mincho for the old slide.
  const ja = /^ja\b/i.test(config.language);
  const tokens = { LANG: esc(config.language), SANS_CSS: 'assets/vendor/' + sans + '/' + sans + '.css', SERIF_CSS: 'assets/vendor/' + serif + '/' + serif + '.css',
    SANS: (ja ? "'Noto Sans JP', 'Hiragino Sans', " : '') + (tc ? "'Noto Sans TC'" : "'Noto Sans SC'"), SERIF: (ja ? "'Hiragino Mincho ProN', 'Noto Serif JP', " : '') + (tc ? "'Noto Serif TC'" : "'Noto Serif SC'"), DURATION: fixed(LENGTH), LENS: F.lens, WIDTH: F.width, HEIGHT: F.height, EYE_X: F.width / 2, EYE_Y: F.height / 2, FORMAT_CSS: formatCSS(config, F),
    GROUND: config.colors.ground, INK: config.colors.ink, ACCENT: config.colors.accent, SCENES: scene, AUDIO: audio,
    PLAN: JSON.stringify({ duration: LENGTH, steps: steps.sort((a, b) => a.t - b.t) }) };
  const page = fs.readFileSync(path.join(root, 'scripts/totem-save.html'), 'utf8').replace(/\{\{([A-Z0-9_]+)\}\}/g, (_, name) => {
    if (!(name in tokens)) throw new Error('Unknown template field ' + name); return String(tokens[name]);
  });
  const metadata = { duration: LENGTH, width: F.width, height: F.height, moments: T, music: config.music.file || null };
  if (!write) return { config, metadata, steps, html: page };
  vendor(sans, [400, 500, 700, 900]); vendor(serif, [700, 900]);
  fs.writeFileSync(path.join(root, 'index.html.tmp'), page);
  fs.renameSync(path.join(root, 'index.html.tmp'), path.join(root, 'index.html'));
  console.log('Built totem-save: ' + LENGTH.toFixed(2) + 's, ' + steps.length + ' steps' + (config.music.file ? '' : '. No music: set music.file.'));
  return { config, metadata, steps, html: page };
}

// What the landscape frame changes on the page; the portrait frame adds nothing. The totem's effects move to its place
// on the wide frame, the ring that turns the far wall new starts behind it (the wall point the totem camera sees
// there), the wall's own furniture is laid out for its wide shape, and the captions sit left-aligned in the left third.
function formatCSS(config, F) {
  if (config.format === 'portrait') return '';
  const [tx, ty] = F.totem, [pos] = F.camera.totem, k = (BOARD.z - pos[2] + (WALL.z - BOARD.z)) / -F.lens;
  // The wall is centred on the board's centre; the camera looks straight down −z inside the slide.
  const mx = round(F.wall.w / 2 + pos[0] - BOARD.x + (tx - F.width / 2) * k), my = round(F.wall.h / 2 + pos[1] - BOARD.y + (ty - F.height / 2) * k);
  const cx = round(F.wall.w / 2 + SPLAT[0] - BOARD.x - 450), cy = round(F.wall.h / 2 + SPLAT[1] - BOARD.y - 450);
  const lock = Math.round(150 + config.end.length * Math.min(...config.end.map(l => fit(l, F.type, F.band))) * 1.14 + 44);
  return `
    /* Landscape frame. */
    .halo { left: ${tx - 430}px; top: ${ty - 430}px; }
    .ring, .pts, .tstage { left: ${tx}px; top: ${ty}px; }
    .wall-new { -webkit-mask-image: radial-gradient(circle at ${mx}px ${my}px, #000 calc(var(--r, 0px) - 90px), transparent var(--r, 0px)); mask-image: radial-gradient(circle at ${mx}px ${my}px, #000 calc(var(--r, 0px) - 90px), transparent var(--r, 0px)); }
    .wall-old .rule { top: ${F.wall.rule}px; left: 520px; right: 520px; }
    .wall-old .swoosh { left: ${F.wall.swoosh[0]}px; top: ${F.wall.swoosh[1]}px; }
    .wall-old .foot { bottom: ${F.wall.foot}px; }
    .wall-old .foot b { right: 760px; }
    .wall-new .glow { right: 300px; top: 200px; }
    .crack { left: ${cx}px; top: ${cy}px; }
    .cap { left: 96px; right: auto; top: 150px; text-align: left; }
    .cap.lock { top: ${lock}px; }
    .logo { margin: 0; }`;
}

// GSAP and the Chinese faces (sans and serif, Simplified or Traditional) come from node_modules, so none is committed.
function vendor(face, weights) {
  fs.mkdirSync(path.join(root, 'assets/vendor'), { recursive: true });
  fs.copyFileSync(require.resolve('gsap/dist/gsap.min.js'), path.join(root, 'assets/vendor/gsap.min.js'));
  const from = path.dirname(require.resolve('@fontsource/' + face + '/package.json')), to = path.join(root, 'assets/vendor/' + face);
  if (fs.existsSync(path.join(to, face + '.css'))) return;
  fs.mkdirSync(path.join(to, 'files'), { recursive: true });
  const css = weights.map(weight => fs.readFileSync(path.join(from, weight + '.css'), 'utf8').replace(/, url\([^)]*\.woff\) format\('woff'\)/g, '').replaceAll('url(./files/', 'url(files/')).join('\n');
  for (const [, file] of css.matchAll(/url\(files\/([^)]+)\)/g)) fs.copyFileSync(path.join(from, 'files', file), path.join(to, 'files', file));
  fs.writeFileSync(path.join(to, face + '.css'), css);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values } = parseArgs({ allowPositionals: true, options: { config: { type: 'string' } } });
    build(readConfig(values.config ? path.resolve(values.config) : undefined));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
