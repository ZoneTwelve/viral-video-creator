#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const require = createRequire(path.join(root, 'package.json'));
// Flat ways for a shot to take the frame; a shot without `in` takes the next one in this order.
export const transitions = ['push', 'iris', 'rise', 'split', 'punch', 'wipe', 'drop'];
const imageTypes = ['.jpg', '.jpeg', '.png', '.webp'], audioTypes = ['.mp3', '.m4a', '.wav', '.aac'];
const fontWeights = [400, 700, 900];
// The sample track, measured. Everything sits on one grid of ticks (hats); `drop` is tick 0 and the first kick, and a
// kick follows on every second tick. Before the drop a voice speaks on the same grid, then the sound stops for one tick.
export const track = {
  length: 9.4, drop: 4.086, period: 0.2325,
  calls: [-17, -15, -13],            // three slow words: the hook's lines
  run: [-10, -9, -8, -7, -6, -5],    // six quick syllables: the pile
  tail: [-3, -2],                    // the last two words: the pile lurches
  hush: -1,                          // silence until the drop
  kicks: 12                          // kicks from the drop to the end: 1 title, 8 for shots, 3 for the sign-off
};
// A change shows on the first frame that starts at least `lag` after its tick (10–43 ms after it at 30 fps), so the
// eye gets it with the hit and never ahead of it. Its step starts on the tick, or just after the frame before that one
// if the tick comes earlier: the frame before has none of it, and a move is well under way on its first frame (a move
// started a hair before its first frame barely shows there, and the eye takes the next frame for the hit).
const lag = 0.01, fps = 30, shotKicks = 8;
// A config is checked once: build() accepts a raw or an already checked one.
const checked = Symbol('checked');

const defaults = {
  language: 'zh-CN',
  colors: { dark: '#141414', light: '#F7F7F7', accent: '#214FFD' },
  brand: 'YouMind',
  logo: { wordmark: 'assets/brand/youmind-logo.svg' },
  // drop and period place the grid; change them only for another track cut to the same shape.
  music: { file: '', volume: 1, drop: track.drop, period: track.period },
  before: { hook: [], pains: [] },
  drop: { line: '' },
  shots: [],
  sign: { tagline: '', url: '' }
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
const wide = ch => /[⺀-鿿豈-﫿＀-￯　-〿]/.test(ch);
export function measure(value) {
  let em = 0;
  for (const ch of value) em += wide(ch) ? 0.97 : ch === ' ' ? 0.24 : /[·.,:;!|'’、il1]/.test(ch) ? 0.28 : /[A-Z0-9+]/.test(ch) ? 0.64 : 0.54;
  return em;
}
export const fit = (value, base, max) => Math.max(24, Math.min(base, Math.floor(max / measure(value))));

// How many kicks each of n shots holds: the eight are shared out, the earlier shots taking the spare ones, so the
// run speeds up.
export const holds = n => Array.from({ length: n }, (_, k) => Math.floor(shotKicks / n) + (k < shotKicks % n ? 1 : 0));

export function readConfig(file = path.join(root, 'template.json')) {
  return normalizeConfig(JSON.parse(fs.readFileSync(file, 'utf8')));
}

export function normalizeConfig(input) {
  if (!input || typeof input !== 'object') throw new Error('template.json must be an object.');
  if (input[checked]) return input;
  const c = { ...defaults, ...input, colors: { ...defaults.colors, ...input.colors }, logo: input.logo === null ? {} : { ...defaults.logo, ...input.logo }, music: { ...defaults.music, ...input.music },
    before: { ...defaults.before, ...input.before }, drop: { ...defaults.drop, ...input.drop }, sign: { ...defaults.sign, ...input.sign } };
  if (typeof c.language !== 'string' || !c.language) throw new Error('language must be a BCP 47 tag such as zh-CN or en.');
  for (const name of ['dark', 'light', 'accent']) if (!/^#[0-9a-fA-F]{6}$/.test(c.colors[name] ?? '')) throw new Error('colors.' + name + ' must be a colour such as #214FFD.');
  c.brand = text(c.brand, 16, 'brand');
  if (c.logo.wordmark) asset(c.logo.wordmark, ['.svg'], 'logo.wordmark');
  if (c.music.file) asset(c.music.file, audioTypes, 'music.file');
  if (!Number.isFinite(c.music.volume) || c.music.volume < 0 || c.music.volume > 2) throw new Error('music.volume must be 0–2.');
  if (!Number.isFinite(c.music.period) || c.music.period < 0.15 || c.music.period > 0.5) throw new Error('music.period must be 0.15–0.5 seconds.');
  // The voice's first word is seventeen ticks before the drop.
  if (!Number.isFinite(c.music.drop) || c.music.drop + track.calls[0] * c.music.period < 0) throw new Error('music.drop must leave room for ' + -track.calls[0] + ' ticks before it.');
  c.before.hook = list(c.before.hook, 1, 3, 'before.hook').map((l, k) => text(l, 12, 'before.hook[' + k + ']'));
  c.before.pains = list(c.before.pains, 3, 6, 'before.pains').map((l, k) => text(l, 10, 'before.pains[' + k + ']'));
  c.drop.line = text(c.drop.line, 20, 'drop.line', true);
  c.shots = list(c.shots, 3, shotKicks, 'shots').map((input, i) => {
    const label = 'shots[' + i + ']', s = typeof input === 'string' ? { title: input } : { ...input };
    s.title = text(s.title, 12, label + '.title');
    s.caption = text(s.caption, 20, label + '.caption', true);
    s.image = s.image ? asset(s.image, imageTypes, label + '.image') : '';
    s.in ??= transitions[i % transitions.length];
    if (!transitions.includes(s.in)) throw new Error(label + '.in must be one of ' + transitions.join(', ') + '.');
    return s;
  });
  c.sign.tagline = text(c.sign.tagline, 30, 'sign.tagline', true);
  c.sign.url = text(c.sign.url, 30, 'sign.url', true);
  Object.defineProperty(c, checked, { value: true });
  return c;
}

export function build(input = readConfig(), { write = true } = {}) {
  const config = normalizeConfig(input), steps = [];
  const round = value => Math.round(value * 1000) / 1000;
  const { drop, period } = config.music;
  // The moment a change on tick k shows; kick k is tick 2k.
  const T = k => {
    const tick = drop + k * period, frame = Math.ceil((tick + lag) * fps) / fps;
    return Math.ceil(Math.max(tick, frame - 1 / fps + 0.002) * 1000 - 1e-6) / 1000;
  }, K = k => T(k * 2);
  const at = (sel, t, to, d = 0, from, ease) => steps.push({ sel, t: round(t), to, ...(d ? { d: round(d) } : {}), ...(from ? { from } : {}), ...(ease ? { ease } : {}) });
  const show = (sel, t) => at(sel, t, { opacity: 1 }), hide = (sel, t) => at(sel, t, { opacity: 0 });
  const rise = (sel, t, y = 24) => at(sel, t, { opacity: 1, y: 0 }, 0.16, { opacity: 0, y });
  const pic = file => '<span class="pic" style="background-image:url(&quot;' + esc(file) + '&quot;)"></span>';
  // The brand file is drawn as a mask, so it takes the colour of the text around it. Its shape comes from the viewBox.
  // `height` is how far down it reaches: a name set in type reaches past its line box with its descenders (g, p, y).
  const wordmark = (width, id) => {
    if (!config.logo.wordmark) {
      const size = fit(config.brand, Math.round(width / 3), width);
      return { height: Math.round(size * 1.16), html: '<span id="' + id + '" class="t name" style="font-size:' + size + 'px">' + esc(config.brand) + '</span>' };
    }
    const file = config.logo.wordmark, box = fs.readFileSync(path.join(root, file), 'utf8').match(/viewBox="[\d.]+ [\d.]+ ([\d.]+) ([\d.]+)"/);
    if (!box) throw new Error('logo.wordmark needs a viewBox.');
    const height = Math.round(width * box[2] / box[1]);
    return { height, html: '<span id="' + id + '" class="logo" style="width:' + width + 'px;height:' + height + 'px;-webkit-mask-image:url(&quot;' + esc(file) + '&quot;);mask-image:url(&quot;' + esc(file) + '&quot;)"></span>' };
  };
  // The line under the brand keeps its place in the stylesheet (`at`) unless the brand, set from `top`, reaches it.
  const under = (mark, top, at) => top + mark.height + 16 > at ? ' style="top:' + (top + mark.height + 16) + 'px"' : '';

  // Before the drop: the hook lands a line per slow word, the pains pile up one per quick syllable, the pile lurches
  // on the last two words, and with the silence everything is gone but one accent square, which holds still.
  const { hook, pains } = config.before, hookSize = Math.min(...hook.map(l => fit(l, 150, 840)));
  const slots = [[120, 900, -4], [470, 1010, 3], [170, 1130, 2], [500, 1245, -3], [130, 1360, -2], [440, 1475, 4]];
  hook.forEach((_, k) => at('#hook' + k, T(track.calls[k]), { opacity: 1, scale: 1, filter: 'blur(0px)' }, 0.2, { opacity: 0, scale: 0.86, filter: 'blur(14px)' }));
  if (hook.length < track.calls.length) show('#hook-dot', T(track.calls[hook.length]));
  const pile = pains.map((p, k) => {
    const slot = pains.length === track.run.length ? k : Math.round(k * (track.run.length - 1) / (pains.length - 1)), [x, y, r] = slots[slot];
    at('#pain' + k, T(track.run[slot]), { opacity: 1, scale: 1, rotation: r }, 0.14, { opacity: 0, scale: 1.5, rotation: r * 3 }, 'back.out(2)');
    return '<span class="tag g' + slot % 3 + '" id="pain' + k + '" style="left:' + x + 'px;top:' + y + 'px;font-size:' + fit(p, 64, 400) + 'px">' + esc(p) + '</span>';
  }).join('');
  at('#mess', T(track.tail[0]), { rotation: -2, scale: 0.96 }, 0.12);
  at('#mess', T(track.tail[1]), { rotation: 2.5, scale: 0.9 }, 0.12);
  // It snaps shut rather than easing in, so the first frame of the silence already shows it.
  at('#mess', T(track.hush), { scale: 0, opacity: 0 }, 0.1);
  show('#dot', round(T(track.hush) + 0.1));
  const before = '<span id="mess"><span class="hook">' + hook.map((l, k) => '<span class="t" id="hook' + k + '" style="font-size:' + hookSize + 'px">' + esc(l)
    + (k === hook.length - 1 && hook.length < track.calls.length ? '<i class="sq" id="hook-dot"></i>' : '') + '</span>').join('') + '</span>' + pile + '</span><span id="dot"></span>';

  // After it, every layer is a full frame with its own ground, and each takes the frame from the one before on a kick.
  const cut = K(0), layers = [], plan = [{ id: 'before', kind: 'before', start: 0, end: cut }];
  const enter = (sel, prev, t, how) => {
    const d = 0.16;
    show(sel, t);
    if (how === 'push') { at(sel, t, { x: 0 }, d, { x: 1080 }); at(prev, t, { x: -1080 }, d); }
    else if (how === 'rise') at(sel, t, { y: 0 }, d, { y: 1920 });
    else if (how === 'drop') at(sel, t, { y: 0 }, d, { y: -1920 });
    else if (how === 'iris') at(sel, t, { clipPath: 'circle(75% at 50% 50%)' }, d + 0.04, { clipPath: 'circle(0% at 50% 50%)' }, 'power2.out');
    else if (how === 'split') at(sel, t, { clipPath: 'inset(0% 0% 0% 0%)' }, d, { clipPath: 'inset(50% 0% 50% 0%)' });
    else if (how === 'wipe') at(sel, t, { clipPath: 'inset(0% 0% 0% 0%)' }, d, { clipPath: 'inset(0% 100% 0% 0%)' });
    else at(sel + ' .card', t, { scale: 1 }, 0.18, { scale: 1.18 });
    hide(prev, round(t + 0.22));
  };

  // The drop: a white flash, the name settling out of a blur, and its line on the hat.
  at('#flash', cut, { opacity: 0 }, 0.22, { opacity: 1 }, 'power1.out');
  at('#title-mark', cut, { scale: 1, filter: 'blur(0px)' }, 0.3, { scale: 2.6, filter: 'blur(30px)' });
  if (config.drop.line) rise('#title-line', T(1), 16);
  // Tops from the stylesheet: .title-mark 800, .title-line 1010.
  const titleMark = wordmark(760, 'title-mark');
  layers.push('<span class="layer accent" id="title"><span class="title-mark">' + titleMark.html + '</span>'
    + (config.drop.line ? '<span class="title-line" id="title-line"' + under(titleMark, 800, 1010) + '>' + esc(config.drop.line) + '</span>' : '') + '<span id="flash"></span></span>');
  plan.push({ id: 'title', kind: 'title', start: cut, end: K(1) });

  const n = config.shots.length, each = holds(n);
  let kick = 1, prev = '#title';
  config.shots.forEach((s, i) => {
    const id = 'shot' + i, sel = '#' + id, t = K(kick);
    enter(sel, prev, t, s.in);
    if (s.caption) rise(sel + '-cap', T(kick * 2 + 1), 16);
    // A shot that holds for more kicks answers each of them.
    for (let k = 1; k < each[i]; k++) at(sel + ' .card', K(kick + k), { scale: 1 }, 0.18, { scale: 1.06 });
    layers.push('<span class="layer ' + (i % 2 ? 'dark' : 'light') + '" id="' + id + '"><span class="no"><b>' + String(i + 1).padStart(2, '0') + '</b> / ' + String(n).padStart(2, '0') + '</span>'
      + '<span class="t head" style="font-size:' + fit(s.title, 150, 840) + 'px">' + esc(s.title.replace(/[。.]$/, '')) + '<i class="sq"></i></span>'
      + '<span class="card">' + (s.image ? pic(s.image) : '<span class="skel"><b>' + esc(s.title) + '</b>' + '<i></i>'.repeat(9) + '</span>') + '</span>'
      + (s.caption ? '<span class="cap" id="' + id + '-cap">' + esc(s.caption) + '</span>' : '')
      + '<span class="steps">' + Array.from({ length: n }, (_, k) => '<i' + (k === i ? ' class="on"' : '') + '></i>').join('') + '</span></span>');
    plan.push({ id, kind: 'shot', in: s.in, start: t, end: K(kick + each[i]) });
    kick += each[i];
    prev = sel;
  });

  // The sign-off takes the last three kicks: the name, the tagline and address, and the accent square from the pause.
  // The track runs on for 22.86 ticks after the drop; another period stretches that with it, and the square always
  // gets the time it takes to land.
  const end = Math.max(drop + (track.length - track.drop) * period / track.period, K(kick + 2) + 0.15);
  enter('#sign', prev, K(kick), 'iris');
  if (config.sign.tagline || config.sign.url) rise('#sign-tag', K(kick + 1), 16);
  at('#sign-dot', K(kick + 2), { opacity: 1, scale: 1 }, 0.14, { opacity: 0, scale: 0 }, 'back.out(3)');
  // Tops from the stylesheet: .sign 820, .sign-tag 990.
  const signMark = wordmark(640, 'sign-mark');
  layers.push('<span class="layer dark" id="sign"><span class="sign">' + signMark.html + '<span id="sign-dot"></span></span>'
    + (config.sign.tagline || config.sign.url ? '<span class="sign-tag" id="sign-tag"' + under(signMark, 820, 990) + '>' + esc(config.sign.tagline) + (config.sign.url ? '<small>' + esc(config.sign.url) + '</small>' : '') + '</span>' : '') + '</span>');
  plan.push({ id: 'sign', kind: 'sign', start: K(kick), end: round(end) });

  const duration = round(end), clip = (id, cls, a, b, inner) => '<div id="' + id + '" class="clip scene ' + cls + '" data-start="' + fixed(a) + '" data-duration="' + fixed(b - a) + '" data-track-index="1">' + inner + '</div>';
  // Inside a clip everything is a <span>: HyperFrames reads a nested <div> as a timeline element of its own.
  const scenes = clip('before', 'dark', 0, cut, before) + '\n' + clip('after', 'accent', cut, duration, layers.join(''));
  const audio = config.music.file ? '<audio id="music" class="clip" src="' + esc(config.music.file) + '" data-start="0" data-duration="' + fixed(duration) + '" data-track-index="5" data-volume="' + config.music.volume + '" preload="auto"></audio>' : '';
  const tokens = { LANG: esc(config.language), DURATION: fixed(duration), DARK: config.colors.dark, LIGHT: config.colors.light, BLUE: config.colors.accent, SCENES: scenes, AUDIO: audio, PLAN: JSON.stringify({ duration, steps }) };
  const page = fs.readFileSync(path.join(root, 'scripts/beat-drop.html'), 'utf8').replace(/\{\{([A-Z0-9_]+)\}\}/g, (_, name) => {
    if (!(name in tokens)) throw new Error('Unknown template field ' + name); return String(tokens[name]);
  });
  const metadata = { duration, width: 1080, height: 1920, drop, period, scenes: plan, music: config.music.file || null };
  if (!write) return { config, metadata, steps, html: page };
  vendor();
  fs.writeFileSync(path.join(root, 'index.html.tmp'), page);
  fs.renameSync(path.join(root, 'index.html.tmp'), path.join(root, 'index.html'));
  console.log('Built beat-drop: ' + duration.toFixed(2) + 's, drop at ' + drop + 's, ' + n + ' shots (' + config.shots.map(s => s.in).join(' → ') + ')' + (config.music.file ? '' : '. No music: set music.file.'));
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
    const { values } = parseArgs({ allowPositionals: true, options: { config: { type: 'string' } } });
    build(readConfig(values.config ? path.resolve(values.config) : undefined));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
