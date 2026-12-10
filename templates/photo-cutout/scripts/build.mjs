#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const require = createRequire(path.join(root, 'package.json'));
const imageTypes = ['.jpg', '.jpeg', '.png', '.webp'], videoTypes = ['.mp4', '.mov', '.m4v', '.webm'], audioTypes = ['.wav', '.mp3', '.m4a', '.mp4'];
export const enters = ['none', 'pop', 'left', 'right', 'drop', 'flip'], exits = ['none', 'sink', 'flick', 'fall'];
export const puppetMoves = ['bob', 'hop', 'shake', 'lean', 'lunge', 'punch'], screenGags = ['flash', 'shove', 'jolt', 'mark'], propKinds = ['card', 'pile'];
const defaults = {
  language: 'zh-TW', inputs: '', label: '人物為 AI 生成', captionY: 1650,
  colors: { paper: '#EAE3D2', ink: '#1B1B1F', accent: '#F6C833', card: '#FFFFFF', mark: '#E5352B' },
  // Where the puppet and the screen card sit unless a scene says otherwise (pixels of the 1080×1920 frame).
  puppet: { height: 1180, aspect: 0.5625, x: -30, bottom: -60, tilt: 0, fps: 8 },
  screen: { x: 60, y: 120, width: 960, aspect: 1.125, tilt: -1.5 },
  end: { seconds: 2.4, name: 'YouMind', url: 'youmind.com', line: '' },
  narration: '', takes: {}, scenes: [], props: [], sfx: [], format: 'portrait'
};
// `format`: 'portrait' (1080×1920, the default) or 'landscape' (1920×1080). Landscape lays the stage out side by side: the puppet stays on
// the left edge (its left side is the edge of the photograph), the screen card sits to its right and the caption strip under the card.
// `stage` holds everything the page needs to know about the frame: sizes, the caption box, the end card and how far paper flies in and out.
export const formats = {
  portrait: { stage: { W: 1080, H: 1920, CAP_X: 40, CAP_W: 1000, CAP_FIT: 990, CAP_SIZE: 74, END_X: 110, END_Y: 720, POP_Y: 900, SIDE_X: 900, DROP_Y: 1500, SINK_Y: 1400, FALL_Y: 1700, FLICK_X: 1300 }, flickFrom: 500 },
  landscape: { stage: { W: 1920, H: 1080, CAP_X: 754, CAP_W: 1000, CAP_FIT: 990, CAP_SIZE: 70, END_X: 530, END_Y: 350, POP_Y: 600, SIDE_X: 1600, DROP_Y: 1100, SINK_Y: 900, FALL_Y: 1100, FLICK_X: 2300 }, flickFrom: 890,
    defaults: { captionY: 930, puppet: { height: 1180, aspect: 0.5625, x: -30, bottom: -60, tilt: 0, fps: 8 }, screen: { x: 770, y: 34, width: 940, aspect: 1.125, tilt: -1.5 } } }
};
export const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const fixed = value => Number(value).toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
const hex = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
const kind = file => { const ext = path.extname(file).toLowerCase(); return imageTypes.includes(ext) ? 'image' : videoTypes.includes(ext) ? 'video' : audioTypes.includes(ext) ? 'audio' : ''; };

export function readConfig(file = path.join(root, 'template.json')) { return normalizeConfig(JSON.parse(fs.readFileSync(file, 'utf8'))); }
export function normalizeConfig(input) {
  if (!input || typeof input !== 'object') throw new Error('The config must be an object.');
  if (input.format !== undefined && !formats[input.format]) throw new Error('format must be portrait or landscape.');
  const base = { ...defaults, ...formats[input.format || 'portrait'].defaults };
  const c = { ...base, ...input, colors: { ...defaults.colors, ...input.colors }, puppet: { ...base.puppet, ...input.puppet }, screen: { ...base.screen, ...input.screen },
    end: input.end === null ? null : { ...defaults.end, ...input.end } };
  if (typeof c.inputs !== 'string' || !/^[a-z0-9-]*$/.test(c.inputs)) throw new Error('inputs must be a folder name: lowercase letters, digits and hyphens.');
  for (const [name, value] of Object.entries(c.colors)) if (!hex(value)) throw new Error('colors.' + name + ' must be #RRGGBB.');
  if (!Number.isFinite(c.puppet.fps) || c.puppet.fps < 4 || c.puppet.fps > 15) throw new Error('puppet.fps must be 4–15: that is what makes the puppet choppy.');
  if (c.end && (!Number.isFinite(c.end.seconds) || c.end.seconds < 1 || c.end.seconds > 10)) throw new Error('end.seconds must be 1–10.');
  if (!Array.isArray(c.scenes) || !c.scenes.length) throw new Error('scenes must list at least one scene.');
  const ids = new Set();
  c.scenes = c.scenes.map((input, i) => {
    const s = { start: 0, captions: '', ...input }, where = `scenes[${i}]`;
    if (typeof s.id !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(s.id) || ids.has(s.id)) throw new Error(where + '.id must be unique: lowercase letters, digits and hyphens.');
    ids.add(s.id);
    if (!Number.isFinite(s.seconds) || s.seconds < 0.3 || s.seconds > 20) throw new Error(where + '.seconds must be 0.3–20.');
    if (s.take !== undefined && !c.takes[s.take]) throw new Error(`${where}.take "${s.take}" is not in takes.`);
    if (typeof s.captions !== 'string') throw new Error(where + '.captions must be text.');
    s.puppet = s.puppet === null ? null : { enter: 'none', exit: 'none', moves: ['hop'], ...s.puppet };
    if (s.puppet) {
      if (!enters.includes(s.puppet.enter)) throw new Error(`${where}.puppet.enter must be one of ${enters.join(', ')}.`);
      if (!exits.includes(s.puppet.exit)) throw new Error(`${where}.puppet.exit must be one of ${exits.join(', ')}.`);
      s.puppet.moves = s.puppet.moves.map(m => typeof m === 'string' ? { kind: m } : m);
      for (const m of s.puppet.moves) if (!puppetMoves.includes(m.kind)) throw new Error(`${where}.puppet.moves: "${m.kind}" is not one of ${puppetMoves.join(', ')}.`);
    }
    if (s.screen) {
      s.screen = { start: 0, enter: 'none', gags: [], ...s.screen };
      if (!enters.includes(s.screen.enter)) throw new Error(`${where}.screen.enter must be one of ${enters.join(', ')}.`);
      for (const g of s.screen.gags) if (!screenGags.includes(g.kind)) throw new Error(`${where}.screen.gags: "${g.kind}" is not one of ${screenGags.join(', ')}.`);
    }
    return s;
  });
  c.props = c.props.map((input, i) => {
    const p = { enter: 'drop', exit: 'flick', tilt: 0, ...input };
    if (!propKinds.includes(p.kind)) throw new Error(`props[${i}].kind must be one of ${propKinds.join(', ')}.`);
    return p;
  });
  return c;
}

// `|` starts a new caption and `*…*` puts the marker stroke under that part.
export function parseLine(line) {
  return line.split('|').map(part => part.trim()).filter(Boolean).map(part => {
    const runs = part.split(/\*([^*]+)\*/).map((text, i) => ({ text, highlight: i % 2 === 1 })).filter(r => r.text);
    return { runs, text: runs.map(r => r.text).join('') };
  });
}
// Captions share the scene by length; a scene is cut at phrase boundaries, so this stays close to the voice.
export function timeBeats(beats, start, seconds) {
  const lead = Math.min(0.05, seconds / 10), total = beats.reduce((n, b) => n + b.text.length + 2, 0);
  let cursor = start + lead;
  return beats.map(beat => { const d = (seconds - lead) * (beat.text.length + 2) / total, timed = { ...beat, start: cursor, end: cursor + d }; cursor += d; return timed; });
}
export function parseSrt(text) {
  const clock = value => { const [h, m, rest] = value.trim().split(':'); return Number(h) * 3600 + Number(m) * 60 + Number(rest.replace(',', '.')); };
  return [...text.matchAll(/(\d\d:\d\d:\d\d[,.]\d+)\s*-->\s*(\d\d:\d\d:\d\d[,.]\d+)/g)].map(match => ({ start: clock(match[1]), end: clock(match[2]) }));
}
// "s14+0.4" is 0.4 s into scene s14; "s14" its start; "s14.end" its end; a number is seconds from the start of the video.
export function when(value, scenes) {
  if (Number.isFinite(value)) return value;
  const match = /^([a-z0-9][a-z0-9-]*?)(\.end)?([+-]\d+(\.\d+)?)?$/.exec(String(value)), scene = match && scenes.find(s => s.id === match[1]);
  if (!scene) throw new Error(`"${value}" is not a time: use seconds, or a scene id with an offset such as s14+0.4 or s14.end-0.2.`);
  return (match[2] ? scene.at + scene.seconds : scene.at) + Number(match[3] || 0);
}

export function build(input = readConfig(), { write = true } = {}) {
  const config = normalizeConfig(input), folder = 'assets/inputs/' + (config.inputs ? config.inputs + '/' : ''), frame = formats[config.format], H = frame.stage.H;
  const exists = file => Boolean(file) && fs.existsSync(path.join(root, folder, file));
  const src = file => esc(folder + file);
  const clip = (s, d) => ` data-start="${fixed(s)}" data-duration="${fixed(d)}"`;
  const plan = { duration: 0, fps: config.puppet.fps, moves: [], beats: [] }, stage = [], captions = [], audio = [], missing = [];
  let cursor = 0;
  const scenes = config.scenes.map(s => { const timed = { ...s, at: cursor }; cursor += s.seconds; return timed; });
  // The timing step (scripts/timing.mjs) leaves one SRT cue per caption and one entry per spoken character.
  const timingFolder = path.join(root, folder, 'timing'), total = scenes.reduce((n, scene) => n + parseLine(scene.captions).length, 0);
  let cues = fs.existsSync(path.join(timingFolder, 'captions.srt')) ? parseSrt(fs.readFileSync(path.join(timingFolder, 'captions.srt'), 'utf8')) : [];
  const words = fs.existsSync(path.join(timingFolder, 'captions.words.json')) ? JSON.parse(fs.readFileSync(path.join(timingFolder, 'captions.words.json'), 'utf8')) : [];
  const stale = cues.length > 0 && cues.length !== total;
  if (stale) cues = [];
  let cue = 0;
  // `narration` swaps the voice for one finished track (another language, say) and leaves the picture alone.
  const dubbed = Boolean(config.narration) && exists(config.narration);
  if (config.narration && !dubbed) missing.push(config.narration);

  scenes.forEach((scene, i) => {
    const s = scene.at, d = scene.seconds, take = scene.take ? config.takes[scene.take] : null;
    // The product footage, in its paper card.
    if (scene.screen) {
      const box = { ...config.screen, ...scene.screen }, w = box.width, h = Math.round(w / box.aspect), id = `screen-${i}`;
      // The card is the media element itself (border and shadow in CSS): HyperFrames wants a timed video at the top level.
      const box_ = `style="left:${box.x}px;top:${box.y}px;width:${w + 28}px;height:${h + 28}px"${clip(s, d)} data-track-index="2"`;
      if (!exists(box.media)) { if (box.media) missing.push(box.media); stage.push(`<div id="${id}" class="clip screen slot" ${box_}>SCREEN<br>${esc(box.media || scene.id)}</div>`); }
      else if (kind(box.media) === 'image') stage.push(`<img id="${id}" class="clip screen" src="${src(box.media)}" ${box_} alt="">`);
      else stage.push(`<video id="${id}" class="clip screen" src="${src(box.media)}" ${box_} data-media-start="${fixed(box.start)}" muted playsinline preload="auto"></video>`);
      if (box.gags.some(g => g.kind === 'flash')) stage.push(`<div id="${id}-f" class="clip screen-flash" style="left:${box.x + 14}px;top:${box.y + 14}px;width:${w}px;height:${h}px"${clip(s, d)} data-track-index="5"></div>`);
      plan.moves.push({ id, kind: 'set', t: s, vars: { rotation: box.tilt } });
      if (box.enter !== 'none') plan.moves.push({ id, kind: 'enter-' + box.enter, t: s });
      box.gags.forEach((g, k) => {
        const t = s + (g.at || 0);
        if (g.kind === 'flash') plan.moves.push({ id: id + '-f', kind: 'flash', t });
        else if (g.kind === 'shove') plan.moves.push({ id, kind: 'shove', t, dx: g.dx, r: g.r });
        else if (g.kind === 'jolt') plan.moves.push({ id, kind: 'jolt', t, r0: box.tilt });
        else if (g.kind === 'mark') {
          // rect is [x, y, width, height] as fractions of the footage, so a mark survives a different card size.
          const [rx, ry, rw, rh] = g.rect || [0.3, 0.3, 0.4, 0.2], mark = `mark-${i}-${k}`;
          stage.push(`<div id="${mark}" class="clip mark" style="left:${Math.round(box.x + 14 + rx * w)}px;top:${Math.round(box.y + 14 + ry * h)}px;width:${Math.round(rw * w)}px;height:${Math.round(rh * h)}px"${clip(t, s + d - t)} data-track-index="${30 + k}"></div>`);
          plan.moves.push({ id: mark, kind: 'mark', t });
        }
      });
    }
    // The puppet: a low-frame-rate cut-out clip of the take, or one still pose.
    if (scene.puppet) {
      const p = { ...config.puppet, ...scene.puppet }, h = p.height, w = Math.round(h * p.aspect), id = `puppet-${i}`;
      const file = scene.pose || take?.puppet || '', top = H - h - p.bottom;
      const box_ = `style="left:${p.x}px;top:${top}px;width:${w}px;height:${h}px"${clip(s, d)} data-track-index="6"`;
      if (!exists(file)) { missing.push(file || scene.id + ' (no take or pose)'); stage.push(`<div id="${id}" class="clip puppet slot" ${box_}>PUPPET<br>${esc(file || scene.id)}</div>`); }
      else if (kind(file) === 'image') stage.push(`<img id="${id}" class="clip puppet" src="${src(file)}" ${box_} alt="">`);
      else stage.push(`<video id="${id}" class="clip puppet" src="${src(file)}" ${box_} data-media-start="${fixed(scene.start)}" muted playsinline preload="auto"></video>`);
      // A still pose talks by flipping to its mouth-open twin on every spoken character.
      const flap = kind(file) === 'image' && exists(scene.poseOpen);
      if (flap) {
        stage.push(`<img id="${id}-o" class="clip puppet" src="${src(scene.poseOpen)}" ${box_.replace('data-track-index="6"', 'data-track-index="7"')} alt="">`);
        plan.moves.push({ id: id + '-o', kind: 'set', t: s, vars: { opacity: 0 } });
        for (const word of words) if (word.end > word.start && word.start >= s && word.start < s + d) plan.moves.push({ id: id + '-o', kind: 'set', t: word.start, vars: { opacity: 1 } }, { id: id + '-o', kind: 'set', t: Math.min(word.end, word.start + 0.19, s + d), vars: { opacity: 0 } });
      }
      for (const id of (exists(file) && kind(file) === 'image' && exists(scene.poseOpen) ? [`puppet-${i}`, `puppet-${i}-o`] : [`puppet-${i}`])) {
        plan.moves.push({ id, kind: 'set', t: s, vars: { rotation: p.tilt, scaleX: p.flip ? -1 : 1 } });
        if (p.enter !== 'none') plan.moves.push({ id, kind: 'enter-' + p.enter, t: s });
        for (const m of p.moves) plan.moves.push({ ...m, id, t: s + (m.at ?? (m.kind === 'hop' && p.enter === 'none' ? 0 : 0.4)), d: d - (m.at || 0), r0: p.tilt });
        if (p.exit !== 'none') plan.moves.push({ id, kind: 'exit-' + p.exit, t: s + d - 0.4 });
      }
    }
    // The voice is the take's own sound.
    const sound = scene.mute ? '' : scene.audio || take?.audio;
    if (dubbed) { /* one narration track replaces every scene's voice */ }
    else if (exists(sound)) audio.push(`<audio id="voice-${i}" class="clip" src="${src(sound)}"${clip(s, d)} data-media-start="${fixed(scene.audioStart ?? scene.start)}" data-track-index="${10 + i % 2}" data-volume="1" preload="auto"></audio>`);
    else if (sound) missing.push(sound);
    const y = scene.captionY ?? config.captionY;
    const estimated = timeBeats(parseLine(scene.captions), s, d);
    // Aligned: a caption comes up on its first spoken character and stays until the next one, or the end of the scene.
    const starts = estimated.map(beat => cues.length ? Math.min(Math.max(cues[cue++].start - 0.03, s), s + d - 0.2) : beat.start);
    estimated.map((beat, k) => ({ ...beat, start: starts[k], end: cues.length ? (starts[k + 1] ?? s + d) : beat.end })).filter(beat => beat.end - beat.start > 0.05).forEach(beat => {
      const id = `cap-${captions.length}`;
      captions.push(`<div id="${id}" class="clip cap"${clip(beat.start, beat.end - beat.start)} data-track-index="20" style="top:${y}px${Number.isFinite(scene.captionX) ? `;left:${scene.captionX}px` : ''}"><span class="cap-line">${beat.runs.map(r => r.highlight ? `<span class="hl">${esc(r.text)}</span>` : esc(r.text)).join('')}</span></div>`);
      plan.beats.push({ id, t: beat.start, r: captions.length % 2 ? 1 : -1 });
    });
  });

  // Props live on their own clock, so a name card can stay up across several scenes.
  let track = 40;
  config.props.forEach((p, i) => {
    const t0 = when(p.from, scenes), t1 = when(p.to, scenes);
    if (!(t1 > t0)) throw new Error(`props[${i}] ends before it starts.`);
    const items = p.kind === 'card' ? [{ ...p, id: `prop-${i}` }] : Array.from({ length: p.count || 8 }, (_, n) => {
      // A fixed pseudo-random scatter: the same config always gives the same pile.
      const a = Math.sin((n + 1) * 12.9898 + i * 4.1) * 43758.5453, r = a - Math.floor(a), b = Math.sin((n + 1) * 78.233 + i) * 12543.21, q = b - Math.floor(b);
      return { id: `prop-${i}-${n}`, text: String(p.label || '{n}').replace('{n}', String(n + 1).padStart(2, '0')), x: Math.round((p.x || 40) + r * ((p.width || 700) - 300)),
        y: Math.round((p.y || 900) + q * (p.height || 500)), tilt: Math.round(r * 24 - 12), at: n * (p.every || 0.12), enter: p.enter, exit: p.exit, chip: true };
    });
    for (const item of items) {
      const start = t0 + (item.at || 0);
      stage.push(`<div id="${item.id}" class="clip prop ${item.chip ? 'chip' : 'card' + (p.note ? ' note' : '')}" style="left:${item.x}px;top:${item.y}px"${clip(start, t1 - start)} data-track-index="${track++}">${esc(item.text)}</div>`);
      plan.moves.push({ id: item.id, kind: 'set', t: start, vars: { rotation: item.tilt } });
      if (item.enter !== 'none') plan.moves.push({ id: item.id, kind: 'enter-' + item.enter, t: start });
      for (const m of p.moves || []) plan.moves.push({ ...m, id: item.id, t: when(m.at, scenes), r0: item.tilt });
      if (item.exit !== 'none') plan.moves.push({ id: item.id, kind: 'exit-' + item.exit, t: t1 - 0.4 - (item.chip ? (items.length - 1) * 0.01 : 0), dx: item.x > frame.flickFrom ? frame.stage.FLICK_X : -frame.stage.FLICK_X, r: item.tilt * 4 });
    }
  });

  if (config.end) {
    const e = config.end, s = cursor;
    stage.push(`<div id="end" class="clip end"${clip(s, e.seconds)} data-track-index="25"><div id="end-card" class="end-card"><span class="end-brand"><img class="end-mark" src="assets/brand/youmind-mark.png" alt=""><span class="end-name">${esc(e.name)}</span></span>${e.line ? `<span class="end-line">${esc(e.line)}</span>` : ''}${e.url ? `<span class="end-url">${esc(e.url)}</span>` : ''}</div></div>`);
    plan.moves.push({ id: 'end-card', kind: 'enter-drop', t: s + 0.05 }, { id: 'end-card', kind: 'jolt', t: s + 0.5, r0: -2 });
    cursor += e.seconds;
  }
  const duration = plan.duration = cursor;
  // Sound effects sit on their own clock, like props: { file, at, gain }.
  (config.sfx || []).forEach((effect, k) => {
    if (!exists(effect.file)) { missing.push(effect.file); return; }
    const at = when(effect.at, scenes.concat(config.end ? [{ id: 'end', at: duration - config.end.seconds, seconds: config.end.seconds }] : []));
    const probe = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path.join(root, folder, effect.file)], { encoding: 'utf8' });
    const length = Math.min(Number(probe.stdout) || 1, duration - at);
    if (length > 0.05) audio.push(`<audio id="sfx-${k}" class="clip" src="${src(effect.file)}"${clip(at, length)} data-media-start="0" data-track-index="${14 + k}" data-volume="${effect.gain ?? 1}" data-fade-out="0.25" preload="auto"></audio>`);
  });
  if (dubbed) audio.push(`<audio id="narration" class="clip" src="${src(config.narration)}"${clip(0, duration)} data-media-start="0" data-track-index="10" data-volume="1" preload="auto"></audio>`);
  if (config.label) stage.push(`<div id="label" class="clip label"${clip(0, duration)} data-track-index="60">${esc(config.label)}</div>`);
  plan.moves.sort((a, b) => a.t - b.t);

  const tokens = { ...frame.stage, LANG: esc(config.language), DURATION: fixed(duration), PAPER: config.colors.paper, INK: config.colors.ink, ACCENT: config.colors.accent, CARD: config.colors.card, MARK: config.colors.mark,
    STAGE: stage.join('\n'), CAPTIONS: captions.join('\n'), AUDIO: audio.join('\n'), PLAN: JSON.stringify(plan) };
  const page = fs.readFileSync(path.join(root, 'scripts/photo-cutout.html'), 'utf8').replace(/\{\{([A-Z_]+)\}\}/g, (_, name) => {
    if (!(name in tokens)) throw new Error('Unknown template field ' + name); return String(tokens[name]);
  });
  const metadata = { duration, width: frame.stage.W, height: H, scenes: scenes.map(s => ({ id: s.id, start: s.at, end: s.at + s.seconds })), captions: captions.length, captionTiming: cues.length ? 'aligned' : stale ? 'estimated (timing is stale)' : 'estimated', missing: [...new Set(missing)] };
  if (!write) return { config, metadata, html: page };
  fs.mkdirSync(path.join(root, 'assets/vendor'), { recursive: true });
  fs.copyFileSync(require.resolve('gsap/dist/gsap.min.js'), path.join(root, 'assets/vendor/gsap.min.js'));
  fs.writeFileSync(path.join(root, 'index.html.tmp'), page);
  fs.renameSync(path.join(root, 'index.html.tmp'), path.join(root, 'index.html'));
  console.log(`Built photo-cutout: ${duration.toFixed(2)}s, ${scenes.length} scenes, ${captions.length} captions, ${config.props.length} props.`);
  console.log(cues.length ? 'Captions follow timing/captions.srt (forced aligner).' : stale ? 'timing/captions.srt has a different number of captions: run scripts/timing.mjs again. Captions are on estimated timing.' : 'No timing/captions.srt: captions are on estimated timing. Run scripts/timing.mjs once the voice is final.');
  if (metadata.missing.length) console.log(`Missing in ${folder} (shown as placeholders): ${metadata.missing.join(', ')}.`);
  return { config, metadata, html: page };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values, positionals } = parseArgs({ allowPositionals: true, options: { config: { type: 'string' } } });
    const command = positionals[0] || 'build', config = readConfig(values.config ? path.resolve(values.config) : undefined);
    if (command === 'build') build(config);
    else if (command === 'scenes') console.log(JSON.stringify(build(config, { write: false }).metadata, null, 2));
    else throw new Error('Usage: node scripts/build.mjs [build | scenes] [--config file.json]');
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
