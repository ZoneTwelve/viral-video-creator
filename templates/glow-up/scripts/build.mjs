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
// Small drawn tiles (a colour and a glyph) for sources, platforms and file formats; no third-party logo files are shipped.
// A third entry is the glyph used when the film is not in Chinese.
export const icons = {
  web: ['www', '#2F6BFF'], podcast: ['◉', '#8E44EC'], note: ['✎', '#F2A900'], pdf: ['PDF', '#E5352B'], word: ['W', '#2B5FC7'], md: ['M↓', '#2A2B30'], ppt: ['P', '#E0572B'],
  video: ['▶', '#7B5CF0'], html: ['&lt;/&gt;', '#F08A1D'], image: ['▣', '#D6477A'], srt: ['SRT', '#3A8F6B'], card: ['▤', '#0FA3B1'], wechat: ['微', '#07C160', 'We'], youtube: ['▶', '#E62117'], tiktok: ['♪', '#111318'], douyin: ['♪', '#161823'],
  instagram: ['◎', '#D6307A'], x: ['𝕏', '#111318'], reddit: ['r/', '#FF4500'], bilibili: ['bili', '#FB7299'], xiaohongshu: ['小红书', '#FF2442', 'RED'], threads: ['@', '#101010'], linkedin: ['in', '#0A66C2']
};
const round = value => Math.round(value * 1000) / 1000;
const fixed = value => Number(value).toFixed(3).replace(/0+$/, '').replace(/\.$/, '');

// The sample track, measured from its audio (BREAKDOWN.md has the method and the full table). The film is cut to it:
// every picture change hangs on one of its ticks and shows on the frame after it. A config swaps words and pictures,
// not these.
export const track = Object.freeze({
  file: 'assets/sample/music.m4a',
  length: 17.855,   // seconds of audio in the file; the film is exactly this long
  period: 0.3337,   // one beat, 179.8 BPM, four to a bar (fitted: the period and phase with the most onset strength on the ticks)
  first: 0.1,       // tick 0; tick k sounds at first + k × period
  lag: 0.01,        // a change shows on the first frame that starts at least this long after its tick
  // What the track does, by tick.
  pickup: 0,        // one soft low note out of silence
  stops: [1, 7],    // a riff of seven notes, each cut dead about 0.19 s after it starts: the rest of the beat is silence
  phrase: [8, 15],  // the riff doubles with bass and the gaps close; it rings out over ticks 14–15
  groove: [16, 21], // quieter, one tick on every beat
  pause: [22, 27],  // the beat stops; a held pad is all that sounds
  rise: [28, 31],   // hits come back on 28, 29 and 30 (the loudest); after 31 the sound sinks before the drop
  drop: 32,         // bass and claps; the strongest hits fall on every even tick
  last: 52,         // the last full hit
  stop: 17.801,     // the track cuts dead here, on tick 53, and is silent to the end
  // Measured silence (under -45 dBFS) and the dips before a hit: [start, end] in seconds.
  silences: [[0, 0.103], [0.268, 0.426], [0.621, 0.761], [0.954, 1.096], [1.296, 1.429], [1.624, 1.764], [1.974, 2.097], [2.3, 2.43], [2.623, 2.76], [17.801, 17.855]],
  breaths: [[9.6, 9.72], [9.98, 10.06], [10.54, 10.75]]
});
export const fps = 30;
export const tick = k => track.first + k * track.period;
// The frame a change on tick k shows on: the first that starts at least `lag` after the tick, so 10–43 ms after it at
// 30 fps, with the hit and never ahead of it. k + 0.5 is the half beat, where a cut-off note falls silent.
export const frameOf = k => Math.ceil((tick(k) + track.lag) * fps - 1e-9) / fps;
// The moment the change's step starts: on the tick, or 2 ms after the frame before its frame if the tick comes earlier.
// The renderer draws frame n at exactly n / 30, so the frame before has none of the change, and a move is already
// 11–31 ms under way on its own frame (a move started a hair before its frame barely shows there and reads a frame late).
export const cue = k => Math.ceil(Math.max(tick(k), frameOf(k) - 1 / fps + 0.002) * 1000 - 1e-6) / 1000;

// The film's fixed run of scenes, each from one tick to another: one scene a bar, as the reference cuts, except where a
// section of the track runs longer. The last runs to the end of the track.
export const plan = Object.freeze([
  { kind: 'hook', from: 0, to: 4, ground: 'light' },
  { kind: 'mess', from: 4, to: 8, ground: 'light' },
  { kind: 'pile', from: 8, to: 12, ground: 'light' },
  { kind: 'say', from: 12, to: 16, ground: 'light' },
  { kind: 'search', from: 16, to: 24, ground: 'light' },
  { kind: 'pause', from: 24, to: 28, ground: 'light' },
  { kind: 'rise', from: 28, to: 32, ground: 'light' },
  { kind: 'reveal', from: 32, to: 36, ground: 'dark' },
  { kind: 'feature', from: 36, to: 40, ground: 'dark', index: 0 },
  { kind: 'feature', from: 40, to: 44, ground: 'dark', index: 1 },
  { kind: 'feature', from: 44, to: 48, ground: 'dark', index: 2 },
  { kind: 'sign', from: 48, to: null, ground: 'blue' }
]);
// Stretches where nothing on screen may move: the silences, the stopped beat, the breath before the drop and, after the
// drop, the second half of every bar (moving for two beats, frozen for two, as the reference does).
export const holds = Object.freeze([
  ...track.silences,
  [cue(track.pause[0]), cue(track.rise[0])],
  [cue(track.rise[1]), cue(track.drop)],
  ...[34, 38, 42, 46].map(k => [cue(k), cue(k + 2)]),
  [cue(50), track.length]
]);

const checked = Symbol('checked');
const defaults = {
  language: 'zh-CN',
  // YouMind's own dark and light interface backgrounds, with one blue accent.
  colors: { dark: '#141414', light: '#F7F7F7', accent: '#214FFD' },
  brand: 'YouMind',
  // SVG files used in place of the brand name: the wordmark (the drop and the sign-off) and the mark (the "after" label).
  logo: { wordmark: 'assets/brand/youmind-logo.svg', mark: 'assets/brand/youmind-mark.svg' },
  music: { file: track.file, volume: 1 },
  labels: { before: 'BEFORE', after: 'AFTER' }
};

export const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

function text(value, max, label, optional = false) {
  if (optional && (value === undefined || value === '')) return '';
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error(label + ' must be text up to ' + max + ' characters.');
  return value;
}
// Every list is as long as the beats it fills: the counts are the music's, not a style choice.
function exactly(value, count, label, why) {
  if (!Array.isArray(value) || value.length !== count) throw new Error(label + ' must list exactly ' + count + ' items: ' + why + '.');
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
// A line of display type. A closing full stop becomes the accent square (about a fifth of an em), and is measured as one.
const stopAt = /[。.]$/;
export const fitLine = (value, base, max, square = stopAt.test(value)) =>
  Math.max(24, Math.min(base, Math.floor(max / (measure(value.replace(stopAt, '')) + (square ? 0.22 : 0)))));
const line = (value, size, { id, cls = '' } = {}) =>
  '<span' + (id ? ' id="' + id + '"' : '') + ' class="t' + (cls ? ' ' + cls : '') + '" style="font-size:' + size + 'px">' + esc(value.replace(stopAt, '')) + (stopAt.test(value) ? '<i class="sq"></i>' : '') + '</span>';

export function readConfig(file = path.join(root, 'template.json')) {
  return normalizeConfig(JSON.parse(fs.readFileSync(file, 'utf8')));
}

// A window or picture: a file, or a title drawn as a placeholder window.
function picture(value, max, label) {
  const v = typeof value === 'string' ? { title: value } : value ?? {};
  const image = v.image ? asset(v.image, imageTypes, label + '.image') : '';
  return { title: text(v.title, max, label + '.title', Boolean(image)), image };
}

export function normalizeConfig(input) {
  if (!input || typeof input !== 'object') throw new Error('template.json must be an object.');
  if (input[checked]) return input;
  const c = { ...defaults, ...input, colors: { ...defaults.colors, ...input.colors }, logo: input.logo === null ? {} : { ...defaults.logo, ...input.logo },
    music: { ...defaults.music, ...input.music }, labels: { ...defaults.labels, ...input.labels } };
  if (typeof c.language !== 'string' || !c.language) throw new Error('language must be a BCP 47 tag such as zh-CN or en.');
  for (const name of ['dark', 'light', 'accent']) if (!/^#[0-9a-fA-F]{6}$/.test(c.colors[name] ?? '')) throw new Error('colors.' + name + ' must be a colour such as #214FFD.');
  c.brand = text(c.brand, 16, 'brand');
  for (const name of ['wordmark', 'mark']) if (c.logo[name]) asset(c.logo[name], ['.svg'], 'logo.' + name);
  if (c.music.file) asset(c.music.file, audioTypes, 'music.file');
  if (!Number.isFinite(c.music.volume) || c.music.volume < 0 || c.music.volume > 2) throw new Error('music.volume must be 0–2.');
  c.labels = { before: text(c.labels.before, 10, 'labels.before'), after: text(c.labels.after, 10, 'labels.after') };
  c.hook = exactly(c.hook, 3, 'hook', 'one line for each cut-off note on ticks 1–3').map((l, k) => text(l, 8, 'hook[' + k + ']'));
  c.mess = exactly(c.mess, 4, 'mess', 'one tile for each cut-off note on ticks 4–7').map((value, k) => {
    const at = 'mess[' + k + ']', v = typeof value === 'string' ? { name: value } : value;
    if (v?.icon !== undefined && !(v.icon in icons)) throw new Error(at + '.icon must be one of ' + Object.keys(icons).join(', ') + '.');
    return { name: text(v?.name, 10, at + '.name'), icon: v.icon ?? '' };
  });
  c.pile = exactly(c.pile, 4, 'pile', 'one window for each hit on ticks 8–11').map((value, k) => picture(value, 16, 'pile[' + k + ']'));
  c.say = exactly(c.say, 2, 'say', 'one line on tick 12 and one on tick 13').map((l, k) => text(l, 10, 'say[' + k + ']'));
  if (!c.search || typeof c.search !== 'object') throw new Error('search needs a query and results.');
  c.search = { query: text(c.search.query, 20, 'search.query'),
    results: exactly(c.search.results, 6, 'search.results', 'one result for each tick from 16 to 21').map((r, k) => text(r, 20, 'search.results[' + k + ']')) };
  c.pause = text(c.pause, 16, 'pause');
  c.rise = exactly(c.rise, 3, 'rise', 'one word for each hit on ticks 28–30').map((w, k) => text(w, 6, 'rise[' + k + ']'));
  c.reveal = { image: c.reveal?.image ? asset(c.reveal.image, imageTypes, 'reveal.image') : '', line: text(c.reveal?.line, 20, 'reveal.line', true) };
  c.features = exactly(c.features, 3, 'features', 'one for each bar after the drop').map((value, k) => {
    const at = 'features[' + k + ']', v = typeof value === 'string' ? { title: value } : value ?? {};
    return { title: text(v.title, 14, at + '.title'), image: v.image ? asset(v.image, imageTypes, at + '.image') : '' };
  });
  const sign = c.sign ?? {};
  c.sign = { name: text(sign.name ?? c.brand, 12, 'sign.name'), tagline: text(sign.tagline, 24, 'sign.tagline', true), url: text(sign.url, 30, 'sign.url', true) };
  Object.defineProperty(c, checked, { value: true });
  return c;
}

export function build(input = readConfig(), { write = true } = {}) {
  const config = normalizeConfig(input), steps = [], html = [];
  const at = (sel, t, to, d = 0, from, ease) => steps.push({ sel, t: round(t), to, ...(d ? { d: round(d) } : {}), ...(from ? { from } : {}), ...(ease ? { ease } : {}) });
  const show = (sel, t) => at(sel, t, { opacity: 1 }), hide = (sel, t) => at(sel, t, { opacity: 0 });
  // A hit: the element is there whole on the frame after the tick and settles from a little larger, well before the
  // note ends, so the gap after it is a still frame.
  const land = (sel, t, scale = 1.14, d = 0.08) => { show(sel, t); at(sel, t, { scale: 1 }, d, { scale }, 'power2.out'); };
  const slide = (sel, t, y, d = 0.1) => { show(sel, t); at(sel, t, { y: 0 }, d, { y }, 'power3.out'); };
  // The moving half of a bar after the drop: an even drift that stops dead on the freeze.
  const drift = (sel, a, b, from, to) => at(sel, a, to, b - a, from, 'none');
  const chinese = /^zh\b/i.test(config.language);
  const ink = { light: config.colors.dark, dark: config.colors.light, blue: '#FFFFFF' };
  const icon = (item, size) => {
    const [native, color, latin] = icons[item.icon] ?? [esc([...item.name].slice(0, chinese ? 1 : 2).join('')), '#2A2B30'];
    const glyph = !chinese && latin ? latin : native, long = glyph.replace(/&[a-z]+;/g, 'x').length;
    return '<i class="ico" style="width:' + size + 'px;height:' + size + 'px;font-size:' + Math.round(size * (long > 2 ? 0.26 : long > 1 ? 0.36 : 0.5)) + 'px;background:' + color + '">' + glyph + '</i>';
  };
  // Pictures are backgrounds, not <img>: HyperFrames reads an element nested in a clip as a timeline row.
  const pic = file => '<span class="pic" style="background-image:url(&quot;' + esc(file) + '&quot;)"></span>';
  const skel = (title, rows) => '<span class="skel">' + (title ? '<b>' + esc(title) + '</b>' : '') + '<i></i>'.repeat(rows) + '</span>';
  // A brand file is drawn as a mask, so it takes the colour of the text around it. Its shape comes from the file's viewBox.
  const brandFile = (name, height, attrs = '') => {
    const file = config.logo[name], box = fs.readFileSync(path.join(root, file), 'utf8').match(/viewBox="[\d.]+ [\d.]+ ([\d.]+) ([\d.]+)"/);
    if (!box) throw new Error('logo.' + name + ' needs a viewBox.');
    const width = Math.round(height * box[1] / box[2]);
    return '<span class="logo"' + attrs + ' style="width:' + width + 'px;height:' + height + 'px;-webkit-mask-image:url(&quot;' + esc(file) + '&quot;);mask-image:url(&quot;' + esc(file) + '&quot;)"></span>';
  };
  const wordmark = (height, id) => config.logo.wordmark ? brandFile('wordmark', height, ' id="' + id + '"')
    : '<span class="t name" id="' + id + '" style="font-size:' + fit(config.sign.name, Math.round(height * 1.1), 640) + 'px">' + esc(config.sign.name) + '</span>';
  const tag = (id, after, cls = '', count = '') => '<span class="tag' + cls + '" id="' + id + '-tag">' + (after && config.logo.mark ? brandFile('mark', 24) : '<i class="sq"></i>')
    + '<span>' + esc(after ? config.labels.after : config.labels.before) + '</span>' + (count ? '<small>' + count + '</small>' : '') + '</span>';
  // A product picture after the drop, with the keyline that marks the freeze.
  const shot = (id, image, title) => '<span class="shot" id="' + id + '-shot">' + (image ? pic(image) : skel(title, 9)) + '<span class="key" id="' + id + '-key"></span></span>';
  // Outlined type scrolling behind the picture: texture, so the layout checks leave it out.
  const ghost = (id, value) => '<span class="ghost" id="' + id + '-ghost" data-layout-ignore aria-hidden="true">' + esc((value + '   ').repeat(3)) + '</span>';
  // A caption that is on screen from the cut; its full stop (the accent square) lands on the freeze.
  const caption = (id, value, size) => '<span class="t" style="font-size:' + size + 'px">' + esc(value.replace(stopAt, '')) + '<i class="sq" id="' + id + '-dot"></i></span>';

  const scenes = {
    hook(id, s) {
      // The pickup shows the label; each cut-off note lands one line, lit in the accent while it sounds and back to ink
      // the frame its sound stops. The silence after it is a still frame.
      show('#' + id + '-tag', cue(track.pickup));
      const size = Math.min(...config.hook.map(l => fitLine(l, 210, 640)));
      return tag(id, false, ' wait') + '<span class="hook">' + config.hook.map((l, k) => {
        const sel = '#' + id + '-l' + k, n = track.stops[0] + k;
        land(sel, cue(n)); at(sel, cue(n), { color: config.colors.accent }); at(sel, cue(n + 0.5), { color: ink[s.ground] });
        return line(l, size, { id: id + '-l' + k });
      }).join('') + '</span>';
    },
    mess(id, s) {
      // Four tiles fall into a pile, one per note, each ringed in the accent until its note stops.
      const spots = [[130, 420, -7], [480, 490, 6], [150, 850, 5], [470, 910, -4]];
      return tag(id, false) + config.mess.map((m, k) => {
        const [x, y, r] = spots[k], sel = '#' + id + '-m' + k, n = s.from + k;
        land(sel, cue(n), 1.25); show(sel + 'r', cue(n)); hide(sel + 'r', cue(n + 0.5));
        return '<span class="drop" style="left:' + x + 'px;top:' + y + 'px;transform:rotate(' + r + 'deg)"><span class="tile" id="' + id + '-m' + k + '"><span class="ring" id="' + id + '-m' + k + 'r"></span>'
          + icon(m, 240) + '<b>' + esc(m.name) + '</b></span></span>';
      }).join('');
    },
    pile(id, s) {
      // The riff doubles and stops leaving gaps: a window lands on every hit, stacking down the frame.
      return tag(id, false) + config.pile.map((w, k) => {
        const sel = '#' + id + '-w' + k;
        slide(sel, cue(s.from + k), 90);
        return '<span class="win" id="' + id + '-w' + k + '" style="left:' + (120 + 50 * k) + 'px;top:' + (390 + 125 * k) + 'px"><span class="bar"><i></i><i></i><i></i>'
          + (w.title ? '<b>' + esc(w.title) + '</b>' : '') + '</span><span class="body">' + (w.image ? pic(w.image) : skel('', 8)) + '</span></span>';
      }).join('');
    },
    say(id, s) {
      // Two lines on two hits, then the frame holds while the riff rings out.
      const size = Math.min(...config.say.map(l => fitLine(l, 180, 640)));
      return tag(id, false) + '<span class="say">' + config.say.map((l, k) => { slide('#' + id + '-l' + k, cue(s.from + k), 40); return line(l, size, { id: id + '-l' + k }); }).join('') + '</span>';
    },
    search(id, s) {
      // One result a beat while the ticks run; when the beat stops (tick 22) the frame freezes and dims.
      const n = config.search.results.length;
      const results = config.search.results.map((r, k) => {
        const sel = '#' + id + '-r' + k;
        land(sel, cue(s.from + k), 0.96, 0.06);
        if (k < n - 1) hide(sel, cue(s.from + k + 1));
        return '<span class="res" id="' + id + '-r' + k + '"><small>' + String(k + 1).padStart(2, '0') + ' / ' + String(n).padStart(2, '0') + '</small>'
          + '<b style="font-size:' + fit(r, 60, 640) + 'px">' + esc(r) + '</b>' + '<i></i>'.repeat(8) + '</span>';
      }).join('');
      at('#' + id + '-dim', cue(track.pause[0]), { opacity: 0.62 });
      return tag(id, false) + '<span class="field"><i class="mag"></i><span class="q" style="font-size:' + fit(config.search.query, 48, 560) + 'px">' + esc(config.search.query) + '</span></span>'
        + results + '<span class="dim" id="' + id + '-dim"></span>';
    },
    pause(id) {
      // The beat is still stopped: an empty ground and one line, nothing moving.
      return '<span class="ask">' + line(config.pause, fitLine(config.pause, 72, 640)) + '</span>';
    },
    rise(id, s) {
      // The hits come back: a word on each. On tick 31 the frame empties for the breath before the drop.
      const size = Math.min(...config.rise.map(w => fitLine(w, 260, 560)));
      const words = config.rise.map((w, k) => { land('#' + id + '-w' + k, cue(s.from + k), 1.2, 0.06); return line(w, size, { id: id + '-w' + k }); }).join('');
      hide('#' + id + '-rise', cue(track.rise[1])); hide('#' + id + '-tag', cue(track.rise[1]));
      return tag(id, false) + '<span class="rise" id="' + id + '-rise">' + words + '</span>';
    },
    reveal(id, s) {
      // The drop: a hard cut to the other ground. The product drifts for two beats and freezes on the clap, where the
      // keyline and the line's full stop land.
      const a = cue(s.from), b = cue(s.from + 2);
      drift('#' + id + '-shot', a, b, { scale: 1.08 }, { scale: 1 });
      drift('#' + id + '-ghost', a, b, { x: 0 }, { x: -340 });
      show('#' + id + '-key', b);
      if (config.reveal.line) show('#' + id + '-dot', b);
      return tag(id, true) + '<span class="mark">' + wordmark(92, id + '-wm') + '</span>' + ghost(id, config.brand) + shot(id, config.reveal.image, config.brand)
        + (config.reveal.line ? '<span class="stamp">' + caption(id, config.reveal.line, fitLine(config.reveal.line, 56, 640, true)) + '</span>' : '');
    },
    feature(id, s) {
      // Each bar after the drop: the title with the cut, two beats of movement (a different one each time), then a freeze
      // where the keyline and the title's full stop land. Every move ends in the picture's resting place, so the frozen
      // frame shows it whole.
      const f = config.features[s.index], a = cue(s.from), b = cue(s.from + 2);
      const moves = [[{ scale: 0.88 }, { scale: 1 }], [{ x: 200 }, { x: 0 }], [{ y: 170 }, { y: 0 }]];
      drift('#' + id + '-shot', a, b, ...moves[s.index % moves.length]);
      drift('#' + id + '-ghost', a, b, { x: -40 }, { x: -380 });
      show('#' + id + '-key', b); show('#' + id + '-dot', b);
      const count = String(s.index + 1).padStart(2, '0') + ' / ' + String(config.features.length).padStart(2, '0');
      return tag(id, true, '', count) + '<span class="title">' + caption(id, f.title, fitLine(f.title, 96, 740, true)) + '</span>' + ghost(id, f.title) + shot(id, f.image, f.title);
    },
    sign(id, s) {
      // The brand and the tagline push in for two beats and freeze; the address lands on the freeze, and the frame holds
      // through the last hit and the track's dead stop.
      const a = cue(s.from), b = cue(s.from + 2);
      drift('#' + id + '-lock', a, b, { scale: 0.88 }, { scale: 1 });
      drift('#' + id + '-ghost', a, b, { x: 0 }, { x: -340 });
      if (config.sign.url) show('#' + id + '-url', b);
      return ghost(id, config.sign.name) + '<span class="lock" id="' + id + '-lock"><span class="sign">' + wordmark(110, id + '-wm') + '</span>'
        + (config.sign.tagline ? '<span class="sign-line">' + esc(config.sign.tagline) + '</span>' : '') + '</span>'
        + (config.sign.url ? '<span class="sign-url" id="' + id + '-url">' + esc(config.sign.url) + '</span>' : '');
    }
  };

  const duration = track.length;
  const out = plan.map((s, i) => {
    const id = 's' + i, start = s.from === 0 ? 0 : cue(s.from), end = s.to === null ? duration : cue(s.to), d = round(end - start);
    // Inside a clip everything is a <span>: HyperFrames reads a nested <div> as a timeline element of its own.
    html.push('<div id="' + id + '" class="clip scene ' + s.ground + '" data-start="' + fixed(start) + '" data-duration="' + fixed(d) + '" data-track-index="1">' + scenes[s.kind](id, s) + '</div>');
    return { id, kind: s.kind, start, end };
  });
  const audio = config.music.file ? '<audio id="music" class="clip" src="' + esc(config.music.file) + '" data-start="0" data-duration="' + fixed(duration) + '" data-track-index="5" data-volume="' + config.music.volume + '" preload="auto"></audio>' : '';
  const tokens = { LANG: esc(config.language), DURATION: fixed(duration), DARK: config.colors.dark, LIGHT: config.colors.light, BLUE: config.colors.accent,
    SCENES: html.join('\n'), AUDIO: audio, PLAN: JSON.stringify({ duration, steps }) };
  const page = fs.readFileSync(path.join(root, 'scripts/glow-up.html'), 'utf8').replace(/\{\{([A-Z0-9_]+)\}\}/g, (_, name) => {
    if (!(name in tokens)) throw new Error('Unknown template field ' + name); return String(tokens[name]);
  });
  const metadata = { duration, width: 1080, height: 1920, scenes: out, music: config.music.file || null };
  if (!write) return { config, metadata, steps, html: page };
  vendor();
  fs.writeFileSync(path.join(root, 'index.html.tmp'), page);
  fs.renameSync(path.join(root, 'index.html.tmp'), path.join(root, 'index.html'));
  console.log('Built glow-up: ' + duration.toFixed(2) + 's, ' + out.length + ' scenes, drop at ' + cue(track.drop).toFixed(3) + 's'
    + (config.music.file ? (config.music.file === track.file ? '' : '. The timing is measured from ' + track.file + ': another track has to match it beat for beat.') : '. No music: set music.file.'));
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
