#!/usr/bin/env node
// Screen-share build: a config (spoken lines + word timings, rebuilt screens, clips, camera bubble, timeline)
// becomes index.html, one mixed narration track and the prepared media under assets/inputs/<id>/.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { svg } from './icons.mjs';
import { place, puppetLayer, resolveSeg } from './puppet.mjs';

export const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const repo = path.resolve(root, '../..');
const W = 1920, H = 1080;

const { values: args } = parseArgs({ options: { config: { type: 'string' }, quiet: { type: 'boolean' } } });
const log = (...m) => { if (!args.quiet) console.log(...m); };
const cfgFile = path.resolve(args.config || path.resolve(root, JSON.parse(fs.readFileSync(path.join(root, 'template.json'), 'utf8')).config));
const cfgDir = path.dirname(cfgFile);
const cfg = JSON.parse(fs.readFileSync(cfgFile, 'utf8'));
const FPS = cfg.fps || 30;
if (!/^[\w.-]+$/.test(cfg.id || '')) throw new Error('config.id must be a folder name such as 22-slop-miami.');
const inputs = path.join(root, 'assets/inputs', cfg.id);
fs.mkdirSync(inputs, { recursive: true });

// ---------- helpers ----------
const fixed = n => String(Math.round(n * 1000) / 1000);
const hash = v => createHash('sha256').update(typeof v === 'string' ? v : JSON.stringify(v)).digest('hex');
const rel = p => path.relative(root, p).split(path.sep).join('/');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function src(p) {
  if (p.startsWith('~/')) p = path.join(os.homedir(), p.slice(2));
  return path.isAbsolute(p) ? p : path.resolve(cfgDir, p);
}
function run(cmd, list, what) {
  const r = spawnSync(cmd, list, { encoding: 'buffer', maxBuffer: 1 << 30 });
  if (r.error || r.status !== 0) throw new Error((what || cmd) + ' failed: ' + (r.stderr ? r.stderr.toString().slice(-1500) : r.error));
  return r;
}
const ff = (list, what) => run('ffmpeg', ['-nostdin', '-v', 'error', '-y', ...list], what);
function duration(file) {
  return Number(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).stdout.toString().trim());
}
function stamp(file) { const s = fs.statSync(file); return [file, s.size, Math.round(s.mtimeMs)]; }
function lufs(file, filter = '') {
  const r = spawnSync('ffmpeg', ['-nostdin', '-v', 'info', '-i', file, '-af', (filter ? filter + ',' : '') + 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 28 });
  const tail = r.stderr.slice(r.stderr.lastIndexOf('Summary:'));
  const i = /I:\s+(-?[\d.]+) LUFS/.exec(tail), p = /Peak:\s+(-?[\d.]+|-inf) dBFS/.exec(tail);
  return { i: i ? Number(i[1]) : -70, tp: p ? Number(p[1]) : -70 };
}

// ---------- 1. spoken lines ----------
const voice = cfg.voice;
const lineTexts = JSON.parse(fs.readFileSync(src(voice.text), 'utf8'));
const tokenRe = /[A-Za-z0-9]+|[\u3400-\u9fff\uf900-\ufaff]/g;
function speechBounds(file) {
  const pcm = run('ffmpeg', ['-v', 'error', '-i', file, '-f', 'f32le', '-ac', '1', '-ar', '24000', '-']).stdout;
  const a = new Float32Array(pcm.buffer, pcm.byteOffset, pcm.byteLength / 4), win = 240;
  let first = -1, last = -1;
  const env = [];
  for (let w = 0; w * win < a.length; w++) {
    let e = 0, n = 0;
    for (let k = w * win; k < Math.min(a.length, (w + 1) * win); k++) { e += a[k] * a[k]; n++; }
    const db = 10 * Math.log10(e / n + 1e-12);
    env.push(db);
    if (db > (voice.gateDb ?? -42)) { if (first < 0) first = w; last = w; }
  }
  return { on: first * 0.01, off: (last + 1) * 0.01, length: a.length / 24000, env };
}
const lines = [];
let clock = voice.lead ?? 0.35;
for (const [i, l] of cfg.lines.entries()) {
  const file = src(voice.audio.replace('{id}', l.id));
  const words = JSON.parse(fs.readFileSync(src(voice.words.replace('{id}', l.id)), 'utf8'));
  const text = l.text ?? lineTexts[l.id];
  if (!text) throw new Error('No text for line ' + l.id);
  const tokens = text.match(tokenRe) || [];
  if (tokens.length !== words.length) throw new Error(l.id + ': ' + tokens.length + ' caption tokens but ' + words.length + ' aligned words.');
  const b = speechBounds(file);
  const cut = { in: Math.max(0, b.on - (voice.padIn ?? 0.05)), out: Math.min(b.length, b.off + (voice.padOut ?? 0.09)) };
  if (i > 0) clock += l.gap ?? voice.gap ?? 0.3;
  const start = clock, len = cut.out - cut.in;
  lines.push({ id: l.id, text, file, cut, start, end: start + len, len, gainDb: l.gainDb, env: b.env,
    tokens: tokens.map((t, k) => ({ text: t, t0: start + Math.max(0, words[k].start - cut.in), t1: start + Math.max(0, words[k].end - cut.in) })) });
  clock = start + len;
}
const byId = Object.fromEntries(lines.map(l => [l.id, l]));
const lastLine = lines[lines.length - 1];

// ---------- 2. time expressions ----------
// 12.5 | "s05" (line start) | "s05>" (line end) | "s05:形象照" (phrase start) | "s05:形象照>" (phrase end)
// | "s21:擋路#2" (second occurrence) | "@name" (cfg.marks) | "end" — each may end in +0.2 / -0.35.
const marks = {};
export function at(expr) {
  if (typeof expr === 'number') return expr;
  if (typeof expr !== 'string') throw new Error('Bad time: ' + JSON.stringify(expr));
  const m = /^(.*?)\s*([+-]\s*\d*\.?\d+)?$/.exec(expr.trim());
  let base = m[1], off = m[2] ? Number(m[2].replace(/\s/g, '')) : 0, t;
  if (base === '' && m[2]) return off;
  if (base === 'end') t = film.end;
  else if (base.startsWith('@')) { if (!(base.slice(1) in marks)) throw new Error('Unknown mark ' + base); t = marks[base.slice(1)]; }
  else if (/^\d*\.?\d+$/.test(base)) t = Number(base);
  else {
    const p = /^(s\d+)(?::([^>#]+?))?(?:#(\d+))?(>)?$/.exec(base);
    if (!p || !byId[p[1]]) throw new Error('Bad time: ' + expr);
    const line = byId[p[1]];
    if (!p[2]) t = p[4] ? line.end : line.start;
    else {
      const want = p[2].match(tokenRe) || [];
      let hits = 0, found = -1;
      for (let k = 0; k + want.length <= line.tokens.length; k++) {
        if (want.every((w, j) => line.tokens[k + j].text === w)) { hits++; if (hits === Number(p[3] || 1)) { found = k; break; } }
      }
      if (found < 0) throw new Error('Phrase "' + p[2] + '" not in ' + line.id + ' (' + line.text + ')');
      t = p[4] ? line.tokens[found + want.length - 1].t1 : line.tokens[found].t0;
    }
  }
  return t + off;
}
const film = { end: 0 };
for (const [k, v] of Object.entries(cfg.marks || {})) marks[k] = at(v);
film.end = at(cfg.end?.until ?? (lastLine.id + '>+2.4'));
const DURATION = Math.round(film.end * FPS) / FPS;

// ---------- 3. captions ----------
const captions = [];
for (const line of lines) {
  const parts = [];
  let buf = '', count = 0;
  for (const ch of Array.from(line.text)) {
    buf += ch;
    if (/[，。！？；,!?]/.test(ch)) { parts.push(buf); buf = ''; }
  }
  if (buf.trim()) parts.push(buf);
  // token ranges per part
  let k = 0;
  const chunks = parts.map(p => { const n = (p.match(tokenRe) || []).length; const c = { raw: p, from: k, to: k + n - 1 }; k += n; return c; }).filter(c => c.to >= c.from);
  // merge very short chunks (欸 / 哇 / 你看) into the next one
  const merged = [];
  for (let c = 0; c < chunks.length; c++) {
    const cur = chunks[c];
    if (cur.to - cur.from + 1 <= (cfg.captions?.mergeShort ?? 2) && c + 1 < chunks.length) { chunks[c + 1] = { raw: cur.raw + chunks[c + 1].raw, from: cur.from, to: chunks[c + 1].to }; continue; }
    merged.push(cur);
  }
  merged.forEach((c, j) => {
    let shown = c.raw.trim().replace(/[，。、；,]+$/, '').replace(/！+/g, '！').replace(/？+/g, '？').trim();
    const t0 = line.tokens[c.from].t0 - 0.05;
    const next = merged[j + 1];
    const t1 = next ? line.tokens[next.from].t0 - 0.05 : line.end + 0.18;
    captions.push({ line: line.id, text: shown, t0: Math.max(0, t0), t1 });
  });
}
captions.forEach((c, i) => { const n = captions[i + 1]; if (n && c.t1 > n.t0 - 0.02) c.t1 = n.t0 - 0.02; if (c.t1 - c.t0 < 0.5) c.t1 = c.t0 + 0.5; if (n && c.t1 > n.t0) c.t1 = n.t0; });

// ---------- 4. media ----------
function prepClip(id, m, slot) {
  const file = src(m.src);
  // speed "fit": play the source range exactly over the longest slot that uses it
  const speed = m.speed === 'fit' ? Math.round(((m.to - m.from) / Math.max(0.1, slot)) * 1e4) / 1e4 : (m.speed || 1);
  const length = (m.to - m.from) / speed, pad = Math.max(0.4, slot - length + 0.4);
  m.used = { speed, slot: Math.round(slot * 1000) / 1000 };
  const spec = { stamp: stamp(file), from: m.from, to: m.to, speed, crop: m.crop, overlay: m.overlay ? stamp(src(m.overlay)) : null, ox: m.ox, oy: m.oy, pad: Math.round(pad * 10) / 10, fps: FPS, v: 3 };
  const out = path.join(inputs, 'clips', id + '-' + hash(spec).slice(0, 10) + '.mp4');
  if (!fs.existsSync(out)) {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    let chain = '[0:v]setpts=(PTS-STARTPTS)/' + speed + ',fps=' + FPS + (m.crop ? ',crop=' + m.crop.join(':') : '');
    const list = ['-ss', String(m.from), '-t', String(m.to - m.from), '-i', file];
    if (m.overlay) { list.push('-loop', '1', '-i', src(m.overlay)); chain += '[b];[b][1:v]overlay=' + (m.ox || 0) + ':' + (m.oy || 0) + ':shortest=1'; }
    chain += ',tpad=stop_mode=clone:stop_duration=' + spec.pad + ',format=yuv420p[v]';
    ff([...list, '-filter_complex', chain, '-map', '[v]', '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '12', '-r', String(FPS), '-movflags', '+faststart', out], 'clip ' + id);
    log('clip', id, rel(out));
  }
  return { file: out, length: duration(out) };
}
function prepImage(id, m) {
  const file = src(m.src);
  const spec = { stamp: stamp(file), at: m.at, crop: m.crop, size: m.size, v: 2 };
  const ext = m.jpg ? '.jpg' : '.png';
  const out = path.join(inputs, 'img', id + '-' + hash(spec).slice(0, 10) + ext);
  if (!fs.existsSync(out)) {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    const vf = [m.crop ? 'crop=' + m.crop.join(':') : null, m.size ? 'scale=' + m.size + ':' + m.size + ':flags=lanczos' : null].filter(Boolean).join(',');
    ff([...(m.at !== undefined ? ['-ss', String(m.at)] : []), '-i', file, '-frames:v', '1', ...(vf ? ['-vf', vf] : []), ...(m.jpg ? ['-q:v', '2'] : []), out], 'image ' + id);
    log('image', id, rel(out));
  }
  return out;
}
const images = {};
for (const [id, m] of Object.entries(cfg.images || {})) images[id] = prepImage(id, m);
const bubbleImages = {};
for (const [id, m] of Object.entries(cfg.bubble?.images || {})) bubbleImages[id] = prepImage('bubble-' + id, { jpg: true, ...m });
const clipSlots = (cfg.clips || []).map(c => ({ ...c, t0: at(c.at), t1: at(c.until) }));
const media = {};
for (const [id, m] of Object.entries(cfg.media || {})) {
  const slot = Math.max(0, ...clipSlots.filter(c => c.media === id).map(c => c.t1 - c.t0));
  media[id] = prepClip(id, m, slot);
}

// ---------- 5. timeline → GSAP steps ----------
const steps = [];
const dyn = {};   // selector -> { init, segs }
const sfx = [];
const put = s => steps.push(s);
const fx = {
  fade: [{ opacity: 0 }, { opacity: 1 }],
  pop: [{ opacity: 0, scale: 0.94, y: 10 }, { opacity: 1, scale: 1, y: 0 }],
  up: [{ opacity: 0, y: 18 }, { opacity: 1, y: 0 }],
  down: [{ opacity: 0, y: -14 }, { opacity: 1, y: 0 }],
  left: [{ opacity: 0, x: 40 }, { opacity: 1, x: 0 }],
  right: [{ opacity: 0, x: -40 }, { opacity: 1, x: 0 }],
  zoom: [{ opacity: 0, scale: 0.86 }, { opacity: 1, scale: 1 }]
};
const list = v => Array.isArray(v) ? v : [v];
function camXY([cx, cy, s]) {
  let x = W / 2 - cx * s, y = H / 2 - cy * s;
  if (s >= 1) { x = Math.min(0, Math.max(W - W * s, x)); y = Math.min(0, Math.max(H - H * s, y)); }
  return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, scale: s };
}
let cursorAt = null;
const bubD = cfg.bubble?.size ?? 250;
const report = { events: [] };
for (const ev of cfg.timeline || []) {
  const t = at(ev.at);
  const d = ev.d ?? 0.3;
  report.events.push({ t: Math.round(t * 1000) / 1000, ev });
  if (ev.screen) {
    put({ k: 'to', t, s: '.scr:not(#' + ev.screen + ')', v: { opacity: 0 }, d: ev.d ?? 0.22, e: 'power1.inOut' });
    put({ k: 'to', t, s: '#' + ev.screen, v: { opacity: 1 }, d: ev.d ?? 0.22, e: 'power1.inOut' });
  }
  if (ev.show) for (const s of list(ev.show)) {
    if ((ev.fx || 'fade') === 'cut') put({ k: 'set', t, s, v: { opacity: 1 } });
    else { const [f, v] = fx[ev.fx || 'fade']; put({ k: 'ft', t, s, f, v, d: ev.d ?? 0.32, e: ev.e || 'power2.out' }); }
  }
  if (ev.hide) for (const s of list(ev.hide)) {
    if ((ev.fx || 'fade') === 'cut') put({ k: 'set', t, s, v: { opacity: 0 } });
    else put({ k: 'to', t, s, v: { opacity: 0 }, d: ev.d ?? 0.2, e: 'power1.in' });
  }
  if (ev.to) put({ k: 'to', t, s: ev.to, v: ev.v, d, e: ev.e });
  if (ev.from) put({ k: 'ft', t, s: ev.from, f: ev.f, v: ev.v, d, e: ev.e });
  if (ev.set) put({ k: 'set', t, s: ev.set, v: ev.v });
  if (ev.text) { (dyn[ev.text] ??= { segs: [] }).segs.push({ type: 'text', t0: t, t1: t, value: ev.value }); }
  if (ev.type) { (dyn[ev.type] ??= { segs: [] }).segs.push({ type: 'type', t0: t, t1: ev.until !== undefined ? at(ev.until) : t + [...ev.value].length / (ev.cps || 24), value: ev.value }); }
  if (ev.clock) { (dyn[ev.clock] ??= { segs: [] }).segs.push({ type: 'clock', t0: t, t1: at(ev.until), a: ev.a, b: ev.b, fmt: ev.fmt || '{t}' }); }
  if (ev.cam) put({ k: 'to', t, s: '#cam', v: camXY(ev.cam), d: ev.d ?? 0.9, e: ev.e || 'power2.inOut' });
  if (ev.cur) {
    const [x, y] = ev.cur;
    if (cursorAt === null || ev.jump) put({ k: 'set', t, s: '#cursor', v: { x, y } });
    else put({ k: 'to', t: t - (ev.d ?? 0.45), s: '#cursor', v: { x, y }, d: ev.d ?? 0.45, e: ev.e || 'power2.inOut' });
    cursorAt = [x, y];
  }
  if (ev.cursor === 'show') put({ k: 'to', t, s: '#cursor', v: { opacity: 1 }, d: 0.15 });
  if (ev.cursor === 'hide') put({ k: 'to', t, s: '#cursor', v: { opacity: 0 }, d: 0.15 });
  if (ev.click) {
    const [x, y] = Array.isArray(ev.click) ? ev.click : cursorAt;
    if (Array.isArray(ev.click)) {
      if (cursorAt === null) put({ k: 'set', t: t - 0.5, s: '#cursor', v: { x, y } });
      else put({ k: 'to', t: t - (ev.d ?? 0.42), s: '#cursor', v: { x, y }, d: ev.d ?? 0.42, e: 'power2.inOut' });
      cursorAt = [x, y];
    }
    put({ k: 'set', t, s: '#ripple', v: { x, y } });
    put({ k: 'ft', t, s: '#ripple', f: { opacity: 0.95, scale: 0.4 }, v: { opacity: 0, scale: 1.5 }, d: 0.42, e: 'power2.out' });
    put({ k: 'ft', t: t - 0.06, s: '#cursor', f: { scale: 1 }, v: { scale: 0.86 }, d: 0.06, e: 'none' });
    put({ k: 'to', t: t + 0.02, s: '#cursor', v: { scale: 1 }, d: 0.12, e: 'power2.out' });
    if (ev.sound !== false) sfx.push({ name: 'click', t, vol: ev.vol ?? 1 });
  }
  if (ev.sfx) sfx.push({ name: ev.sfx, t, vol: ev.vol ?? 1 });
  if (ev.shake) {
    const a = ev.shake, n = 6, step = (ev.d ?? 0.36) / n;
    for (let k = 0; k < n; k++) put({ k: 'to', t: t + k * step, s: '#shake', v: { x: (k % 2 ? -1 : 1) * a * (1 - k / n), y: (k % 3 - 1) * a * 0.5 * (1 - k / n) }, d: step, e: 'sine.inOut' });
    put({ k: 'to', t: t + n * step, s: '#shake', v: { x: 0, y: 0 }, d: step, e: 'sine.out' });
  }
  if (ev.flash) put({ k: 'ft', t, s: '#fx-flash', f: { opacity: ev.flash }, v: { opacity: 0 }, d: ev.d ?? 0.35, e: 'power2.out' });
  if (ev.bubble && cfg.bubble) put({ k: 'to', t, s: '#bubble', v: { x: ev.bubble[0] - (cfg.bubble.x ?? 1640), y: ev.bubble[1] - (cfg.bubble.y ?? 805) }, d: ev.d ?? 0.7, e: ev.e || 'power3.inOut' });
}
for (const [s, a] of Object.entries(dyn)) {
  a.segs.sort((p, q) => p.t0 - q.t0);
  const t0 = a.segs[0].t0 - 0.001, t1 = Math.max(...a.segs.map(g => g.t1)) + 0.001;
  put({ k: 'dyn', s, t0, t1, init: null, segs: a.segs });
}

// camera bubble: stills cut between, each with a slow move so it reads as a live camera
const bubbleTags = [];
(cfg.bubble?.schedule || []).forEach((b, i) => {
  const t0 = at(b.from), t1 = at(b.to), id = 'bub-' + i;
  if (!bubbleImages[b.image]) throw new Error('bubble.schedule[' + i + '].image ' + b.image + ' is not in bubble.images');
  bubbleTags.push('      <img id="' + id + '" class="bub-img" src="' + rel(bubbleImages[b.image]) + '" alt="">');
  const fade = i === 0 ? 0.001 : (b.fade ?? 0.14), span = t1 - t0;
  const m = b.motion || 'push', amp = b.amp ?? 1;
  const from = { opacity: 1 }, to = {};
  if (m === 'push') { from.scale = 1.04; to.scale = 1.04 + 0.07 * amp; from.y = 0; to.y = -4 * amp; }
  else if (m === 'pull') { from.scale = 1.11; to.scale = 1.05; }
  else if (m === 'drift-l') { from.scale = 1.1; to.scale = 1.1; from.x = 7 * amp; to.x = -7 * amp; }
  else if (m === 'drift-r') { from.scale = 1.1; to.scale = 1.1; from.x = -7 * amp; to.x = 7 * amp; }
  else if (m === 'rise') { from.scale = 1.08; to.scale = 1.1; from.y = 6 * amp; to.y = -6 * amp; }
  else from.scale = 1.06;
  put({ k: 'set', t: t0 - fade, s: '#' + id, v: { ...from, opacity: 0, zIndex: i + 1 } });
  put({ k: 'to', t: t0 - fade, s: '#' + id, v: { opacity: 1 }, d: fade, e: 'none' });
  put({ k: 'to', t: t0 - fade, s: '#' + id, v: { ...to, x: to.x ?? 0 }, d: span + fade, e: 'sine.inOut' });
  // a small breathing bob on top of the move
  const bob = b.bob ?? 2.2, period = 1.6, n = Math.max(1, Math.floor(span / period));
  for (let k = 0; k < n; k++) put({ k: 'to', t: t0 + k * period, s: '#' + id + '-w', v: { y: k % 2 ? 0 : -bob }, d: period, e: 'sine.inOut' });
});
// wrap each still so the bob does not fight the move tween
for (let i = 0; i < bubbleTags.length; i++) bubbleTags[i] = bubbleTags[i].replace('<img id="bub-' + i + '"', '<div id="bub-' + i + '-w" style="position:absolute;inset:0"><img id="bub-' + i + '"') + '</div>';

// paper puppet presenter (optional): cut-out poses on a schedule, with a lip flap while a line is spoken
let puppet = null;
const puppetFiles = [];
if (cfg.puppet) {
  const pc = cfg.puppet, dir = src(pc.dir);
  const poses = pc.poses ? JSON.parse(fs.readFileSync(src(pc.poses), 'utf8')) : {};
  Object.assign(poses, pc.poseData || {});
  const segs = pc.schedule.map(b => ({ ...b, t0: at(b.from), t1: at(b.to) }));
  const sizes = {};
  const sizeOf = name => {
    if (name in sizes) return sizes[name];
    // puppet.files: this film's own picture for a name (path relative to the config), instead of the one in `dir`
    const file = pc.files?.[name] ? src(pc.files[name]) : path.join(dir, name + '.png');
    if (!fs.existsSync(file)) return (sizes[name] = null);
    const [w, h] = run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file]).stdout.toString().trim().split(',').map(Number);
    return (sizes[name] = { file, w, h });
  };
  // each pose is scaled once, to twice the largest size it is shown at
  const tallest = {};
  for (const raw of segs) {
    const seg = resolveSeg(pc, raw), size = sizeOf(seg.pose);
    if (!size) throw new Error('puppet pose ' + seg.pose + ' not found in ' + dir);
    tallest[seg.pose] = Math.max(tallest[seg.pose] || 0, place(seg, poses[seg.pose], size).h);
  }
  const prepared = {};
  const art = name => {
    if (name in prepared) return prepared[name];
    const size = sizeOf(name);
    if (!size) return (prepared[name] = null);
    const pose = name.replace(/-talk$/, ''), target = tallest[pose] ? Math.min(size.h, Math.ceil(tallest[pose] * 2)) : size.h;
    const tw = Math.round(size.w * target / size.h);
    const out = path.join(inputs, 'img', 'pup-' + name + '-' + hash({ stamp: stamp(size.file), tw, target, v: 1 }).slice(0, 10) + '.png');
    if (!fs.existsSync(out)) {
      fs.mkdirSync(path.dirname(out), { recursive: true });
      // scale on premultiplied colour so the transparent surround does not bleed into the paper edge
      ff(['-i', size.file, '-frames:v', '1', '-vf', 'format=rgba,premultiply=inplace=1,scale=' + tw + ':' + target + ':flags=lanczos,unpremultiply=inplace=1', out], 'puppet ' + name);
      log('puppet', name, rel(out));
    }
    puppetFiles.push(out);
    return (prepared[name] = { src: rel(out), w: size.w, h: size.h });
  };
  const tokens = lines.flatMap(l => l.tokens);
  // audible = the line's own audio is within `talkDb` of that line's peak at that moment
  const peaks = lines.map(l => Math.max(...l.env));
  const voiced = t => lines.some((l, i) => {
    if (t < l.start || t >= l.end) return false;
    const db = l.env[Math.floor((t - l.start + l.cut.in) / 0.01)];
    return db !== undefined && db > peaks[i] - (pc.talkDb ?? 28);
  });
  puppet = puppetLayer({ ...pc, schedule: segs }, { poses, art, tokens, voiced, W, H, duration: DURATION });
  for (const s of puppet.steps) put(s);
}

// end card
const endAt = at(cfg.end?.at ?? (lastLine.id + '>+0.25'));
put({ k: 'ft', t: endAt, s: '#endcard', f: { opacity: 0 }, v: { opacity: 1 }, d: 0.45, e: 'power2.out' });
put({ k: 'ft', t: endAt + 0.1, s: '.end-logo', f: { opacity: 0, y: 16, scale: 0.97 }, v: { opacity: 1, y: 0, scale: 1 }, d: 0.6, e: 'power3.out' });
put({ k: 'ft', t: endAt + 0.35, s: '.end-url', f: { opacity: 0, y: 10 }, v: { opacity: 1, y: 0 }, d: 0.5, e: 'power3.out' });
if (cfg.end?.sub) put({ k: 'ft', t: endAt + 0.5, s: '.end-sub', f: { opacity: 0, y: 10 }, v: { opacity: 1, y: 0 }, d: 0.5, e: 'power3.out' });
if (cfg.end?.sound) sfx.push({ name: cfg.end.sound, t: endAt + 0.1, vol: 0.8 });
steps.sort((p, q) => (p.t ?? p.t0) - (q.t ?? q.t0));

// ---------- 6. sound ----------
const effects = {
  click: "aevalsrc='0.5*sin(2*PI*3800*t)*exp(-t*380)+0.32*(2*random(0)-1)*exp(-t*900)':s=48000:d=0.04",
  pop: "aevalsrc='0.5*sin(2*PI*(1250-800*t/0.09)*t)*exp(-t*36)':s=48000:d=0.11",
  whoosh: 'anoisesrc=d=0.34:c=pink:a=0.32:r=48000,highpass=f=700,lowpass=f=5200,afade=t=in:d=0.14,afade=t=out:st=0.14:d=0.2',
  thud: "aevalsrc='0.95*sin(2*PI*(170-90*t/0.24)*t)*exp(-t*15)':s=48000:d=0.26",
  ding: "aevalsrc='0.32*(sin(2*PI*1320*t)+0.5*sin(2*PI*1980*t))*exp(-t*6)':s=48000:d=0.6",
  tick: "aevalsrc='0.22*sin(2*PI*1900*t)*exp(-t*90)':s=48000:d=0.05"
};
function effectFile(name) {
  const out = path.join(inputs, 'sfx', name + '-' + hash(effects[name]).slice(0, 8) + '.wav');
  if (!fs.existsSync(out)) { fs.mkdirSync(path.dirname(out), { recursive: true }); ff(['-f', 'lavfi', '-i', effects[name], '-ac', '1', out], 'sfx ' + name); }
  return out;
}
function mix() {
  const target = cfg.audio?.lufs ?? -16;
  // per-line levelling: move each line part of the way toward the median loudness (Wilson picked the takes; this only evens levels)
  const loud = lines.map(l => lufs(l.file, 'atrim=' + l.cut.in + ':' + l.cut.out).i);
  const median = [...loud].sort((a, b) => a - b)[Math.floor(loud.length / 2)];
  const level = cfg.audio?.level ?? 0.5, cap = cfg.audio?.levelCap ?? 4;
  lines.forEach((l, i) => { l.lufs = loud[i]; l.gain = l.gainDb ?? Math.max(-cap, Math.min(cap, (median - loud[i]) * level)); });
  const parts = lines.map(l => ({ file: l.file, at: l.start, trim: l.cut, gain: l.gain, fade: true }));
  for (const e of sfx) parts.push({ file: effectFile(e.name), at: e.t, gain: (cfg.audio?.sfxDb ?? -14) + 20 * Math.log10(e.vol || 1) });
  const key = hash({ parts: parts.map(p => [stamp(p.file), p.at.toFixed(3), p.trim, p.gain.toFixed(2)]), music: cfg.audio?.music ? [stamp(src(cfg.audio.music.file)), cfg.audio.music] : null, DURATION, target, v: 5 });
  const out = path.join(inputs, 'audio', 'mix-' + key.slice(0, 12) + '.wav');
  report.audio = { lines: lines.map(l => ({ id: l.id, lufs: Math.round(l.lufs * 10) / 10, gainDb: Math.round(l.gain * 10) / 10 })), median };
  if (fs.existsSync(out)) { report.audio.file = rel(out); return out; }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const voiceBus = path.join(inputs, 'audio', 'voice-' + key.slice(0, 12) + '.wav');
  const graph = [], labels = [], argv = [];
  parts.forEach((p, i) => {
    argv.push('-i', p.file);
    let c = '[' + i + ':a]aresample=48000,aformat=channel_layouts=mono';
    if (p.trim) c += ',atrim=' + p.trim.in.toFixed(3) + ':' + p.trim.out.toFixed(3) + ',asetpts=PTS-STARTPTS,afade=t=in:d=0.012,afade=t=out:st=' + Math.max(0, p.trim.out - p.trim.in - 0.03).toFixed(3) + ':d=0.03';
    // no atrim after adelay: with ffmpeg 8 it re-reads the delayed timestamps and can drop the delay entirely
    c += ',volume=' + p.gain.toFixed(2) + 'dB,adelay=' + Math.round(p.at * 1000) + ',apad=whole_dur=' + DURATION.toFixed(3) + '[p' + i + ']';
    graph.push(c); labels.push('[p' + i + ']');
  });
  graph.push(labels.join('') + 'amix=inputs=' + labels.length + ':normalize=0:dropout_transition=0[m]');
  ff([...argv, '-filter_complex', graph.join(';'), '-map', '[m]', '-t', DURATION.toFixed(3), '-ac', '1', '-ar', '48000', '-c:a', 'pcm_s24le', voiceBus], 'voice mix');
  // gain the voice bus to the target loudness (a single gain, no compression); music sits `under` dB below it
  const vb = lufs(voiceBus);
  const mu = cfg.audio?.music, ml = mu ? lufs(src(mu.file), 'atrim=' + (mu.start ?? 0) + ':' + ((mu.start ?? 0) + DURATION).toFixed(3)) : null;
  function finalMix(trim) {
    const g = target - vb.i + trim;
    const layers = ['[0:a]volume=' + g.toFixed(2) + 'dB,aformat=channel_layouts=mono[v]'];
    const ins = ['-i', voiceBus];
    if (mu) {
      const mg = (target - (mu.under ?? 18)) - ml.i + trim;
      ins.push('-i', src(mu.file));
      layers.push('[1:a]aresample=48000,aformat=channel_layouts=mono,atrim=' + (mu.start ?? 0) + ':' + ((mu.start ?? 0) + DURATION).toFixed(3) + ',asetpts=PTS-STARTPTS,volume=' + mg.toFixed(2) + 'dB,afade=t=in:d=' + (mu.fadeIn ?? 1.2) + ',afade=t=out:st=' + (DURATION - (mu.fadeOut ?? 2.5)).toFixed(3) + ':d=' + (mu.fadeOut ?? 2.5) + ',apad=whole_dur=' + DURATION.toFixed(3) + '[mu]');
      layers.push('[v][mu]amix=inputs=2:normalize=0:dropout_transition=0[pre]');
      report.audio.music = { file: mu.file, lufs: ml.i, gainDb: Math.round(mg * 10) / 10, under: mu.under ?? 18 };
    } else layers.push('[v]anull[pre]');
    // mono to both channels at full level, then a safety limiter at -1.5 dBFS
    layers.push('[pre]pan=stereo|c0=c0|c1=c0,alimiter=limit=0.84:attack=2:release=60:level=false[out]');
    ff([...ins, '-filter_complex', layers.join(';'), '-map', '[out]', '-t', DURATION.toFixed(3), '-ar', '48000', '-c:a', 'pcm_s16le', out], 'final mix');
    report.audio.voiceGainDb = Math.round(g * 100) / 100;
    return lufs(out);
  }
  let trim = 0, fin = finalMix(0);
  for (let k = 0; k < 4 && Math.abs(target - fin.i) > 0.1; k++) { trim += target - fin.i; fin = finalMix(trim); }
  fs.rmSync(voiceBus, { force: true });
  report.audio.final = fin; report.audio.file = rel(out);
  log('mix', rel(out), 'I', fin.i, 'LUFS, peak', fin.tp, 'dBFS');
  return out;
}
const mixFile = mix();

// ---------- 7. HTML ----------
function expand(html) {
  return html
    .replace(/<i class="ic([^"]*)" data-i="([\w-]+)"([^>]*)><\/i>/g, (_, cls, name, rest) => svg(name, cls.trim(), rest))
    .replace(/\{\{img:([\w-]+)\}\}/g, (_, id) => { if (!images[id]) throw new Error('Unknown image ' + id); return rel(images[id]); })
    .replace(/\{\{mark\}\}/g, fs.readFileSync(path.join(root, 'assets/brand/youmind-mark.svg'), 'utf8').replace(/<\?xml[^>]*>/, '').trim())
    .replace(/\{\{clips:([\w-]+)\}\}/g, (_, box) => clipSlots.filter(c => c.in === box).map(c => {
      const m = media[c.media];
      if (!m) throw new Error('Unknown media ' + c.media);
      if (m.length + 0.01 < c.t1 - c.t0) throw new Error('Clip ' + c.media + ' is ' + m.length.toFixed(2) + ' s, slot needs ' + (c.t1 - c.t0).toFixed(2) + ' s');
      return '<video id="v-' + esc(c.id || c.media) + '" class="clip vid" src="' + rel(m.file) + '" style="' + (c.style || '') + '" data-start="' + fixed(c.t0) + '" data-duration="' + fixed(c.t1 - c.t0) + '" data-media-start="0" data-track-index="2" muted playsinline preload="auto"></video>';
    }).join('\n'));
}
const markPath = /<path d="([^"]+)"/.exec(fs.readFileSync(path.join(root, 'assets/brand/youmind-mark.svg'), 'utf8'))[1];
const symbols = '<svg width="0" height="0" style="position:absolute"><defs><symbol id="ym-mark" viewBox="0 0 33.334 20"><path d="' + markPath + '"/></symbol></defs></svg>';
const screens = symbols + '\n' + (cfg.screens || []).map(f => expand(fs.readFileSync(src(f), 'utf8'))).join('\n');
const appCss = (cfg.css || []).map(f => fs.readFileSync(f.startsWith('template:') ? path.join(root, f.slice(9)) : src(f), 'utf8')).join('\n');
const over = k => (cfg.overlays?.[k] || []).map(f => expand(fs.readFileSync(src(f), 'utf8'))).join('\n');
const capTags = captions.map((c, i) => '    <div id="cap-' + i + '" class="cap clip" data-start="' + fixed(c.t0) + '" data-duration="' + fixed(c.t1 - c.t0) + '" data-track-index="4"><span>' + esc(c.text) + '</span></div>').join('\n');
const audioTag = '    <audio id="mix" class="clip" src="' + rel(mixFile) + '" data-start="0" data-duration="' + fixed(DURATION) + '" data-track-index="5" data-volume="1" preload="auto"></audio>';
const capCfg = { left: 0, width: W, bottom: 22, max: 1180, size: 38, ...(cfg.captions || {}) };
const logo = fs.readFileSync(path.join(root, 'assets/brand/youmind-logo.svg'), 'utf8').replace(/<\?xml[^>]*>/, '').trim().replace(/fill="[^"]*"/g, 'fill="currentColor"');
let html = fs.readFileSync(path.join(root, 'scripts/shell.html'), 'utf8');
const fill = {
  LANG: cfg.lang || 'zh-TW', TITLE: esc(cfg.title || cfg.id), URL: esc(cfg.url || 'youmind.com'), DURATION: fixed(DURATION),
  BUB_X: String(cfg.bubble?.x ?? 1640), BUB_Y: String(cfg.bubble?.y ?? 805), BUB_D: String(bubD),
  CAP_L: String(capCfg.left), CAP_W: String(capCfg.width), CAP_B: String(capCfg.bottom), CAP_MAX: String(capCfg.max), CAP_SIZE: String(capCfg.size),
  APP_CSS: appCss + (puppet ? puppet.css : '') + (cfg.bubble ? '' : '\n    #bubble { display: none; }\n'), PUPPET: puppet ? '\n' + puppet.tags.join('\n') : '', SCREENS: screens, OVER_WIN: over('window'), OVER_FRAME: over('frame'),
  LOGO: logo, END_URL: esc(cfg.end?.url || 'youmind.com'),
  END_SUB: cfg.end?.sub ? '      <div class="end-sub">' + (cfg.end.subIcon ? '<img src="' + rel(images[cfg.end.subIcon]) + '" alt="">' : svg('skills')) + '<span>' + esc(cfg.end.sub) + '</span></div>' : '',
  BUBBLE: bubbleTags.join('\n'), CAPTIONS: capTags, AUDIO: audioTag,
  PLAN: JSON.stringify({ duration: DURATION, steps: steps.map(s => s.k === 'dyn' ? { ...s, init: '' } : s) })
};
html = html.replace(/\{\{IC:([\w-]+)\}\}/g, (_, n) => svg(n));
html = html.replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => (k in fill ? fill[k] : m));
// dyn elements start from the text written in the markup
html = html.replace('var plan = ', 'var plan = ');
fs.writeFileSync(path.join(root, 'index.html'), html);

// vendor GSAP (gitignored, copied from the workspace install)
const gsapCandidates = [path.join(root, 'node_modules/gsap/dist/gsap.min.js'), path.join(repo, 'node_modules/.pnpm/gsap@3.14.2/node_modules/gsap/dist/gsap.min.js')];
const gsapFile = gsapCandidates.find(f => fs.existsSync(f));
if (!gsapFile) throw new Error('gsap.min.js not found; run pnpm install at the repo root.');
fs.mkdirSync(path.join(root, 'assets/vendor'), { recursive: true });
fs.copyFileSync(gsapFile, path.join(root, 'assets/vendor/gsap.min.js'));

// drop prepared files that this build no longer uses (older hashes)
const used = new Set([...Object.values(images), ...Object.values(bubbleImages), ...Object.values(media).map(m => m.file), mixFile, ...puppetFiles].map(f => path.resolve(f)));
for (const dir of ['clips', 'img', 'audio']) {
  const d = path.join(inputs, dir);
  if (!fs.existsSync(d)) continue;
  for (const f of fs.readdirSync(d)) if (!used.has(path.resolve(d, f))) fs.rmSync(path.join(d, f), { force: true });
}

// ---------- 8. report ----------
report.duration = DURATION;
report.lines = lines.map(l => ({ id: l.id, start: +l.start.toFixed(3), end: +l.end.toFixed(3), text: l.text, cut: { in: +l.cut.in.toFixed(3), out: +l.cut.out.toFixed(3) } }));
report.captions = captions.map(c => ({ ...c, t0: +c.t0.toFixed(3), t1: +c.t1.toFixed(3) }));
report.clips = clipSlots.map(c => ({ media: c.media, in: c.in, t0: +c.t0.toFixed(3), t1: +c.t1.toFixed(3), file: rel(media[c.media].file), source: cfg.media[c.media] }));
report.bubble = (cfg.bubble?.schedule || []).map(b => ({ from: +at(b.from).toFixed(3), to: +at(b.to).toFixed(3), image: b.image, motion: b.motion }));
if (puppet) report.puppet = { fps: puppet.fps, schedule: puppet.report, mouth: puppet.track.join('') };
report.marks = marks; report.endAt = endAt;
const reportDir = path.join(cfgDir, 'checks');
fs.mkdirSync(reportDir, { recursive: true });
fs.writeFileSync(path.join(reportDir, 'build-report.json'), JSON.stringify(report, null, 1));
log('index.html written:', fixed(DURATION), 's,', lines.length, 'lines,', captions.length, 'captions,', steps.length, 'steps');
