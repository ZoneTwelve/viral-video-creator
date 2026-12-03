#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const require = createRequire(path.join(root, 'package.json'));
// clip: the Japanese stream-clip look (outlined captions on a navy band). clean: the US phone-video look.
export const styles = ['clip', 'clean'];
export const layouts = ['split', 'clip', 'page'], panelKinds = ['quote', 'post', 'art', 'mascot', 'plate', 'menu', 'page'];
const imageTypes = ['.jpg', '.jpeg', '.png', '.webp'], videoTypes = ['.mp4', '.mov', '.m4v', '.webm'], audioTypes = ['.wav', '.mp3', '.m4a'];
// Where the panel sits in each layout, and the camera box that goes with it (px in the 1080×1920 frame).
const boxes = { split: { panel: 'box-panel', cam: 'box-cam', height: 860, camSize: '1080×860' }, clip: { panel: 'box-footage', cam: 'box-cam-clip', height: 1290, camSize: '1080×630' }, page: { panel: 'box-page', cam: 'box-cam-page', height: 1700, camSize: '340×360' } };
// A take with no `file` picks up assets/inputs/[<inputs>/]person/<take id>.mp4; a mascot pose with no `media` picks up
// …/mascot/<pose>.png. Empty slots show a placeholder, so a script can be built before anything is generated.
export const slotFolder = (config, kind) => `assets/inputs/${config.inputs ? config.inputs + '/' : ''}${kind}`;
const defaults = {
  language: 'ja', style: 'clip', punch: null, character: '', inputs: '', badge: '', faceFocus: 28, menu: null,
  colors: { yellow: '#FFE81A', red: '#FF2D2D', band: '#0B1535', cream: '#F7E7A6' },
  end: { seconds: 2.8, title: 'FOLLOW ME', name: '' },
  takes: [], scenes: []
};
export const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const fixed = value => Number(value).toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
const hex = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
const id = value => typeof value === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(value);

export function asset(relative) {
  if (typeof relative !== 'string' || !relative || path.isAbsolute(relative)) throw new Error('Media paths must be relative to templates/stream-clip: ' + relative);
  const resolved = fs.realpathSync(path.resolve(root, relative));
  if (!resolved.startsWith(root + path.sep)) throw new Error('Media path leaves the template folder: ' + relative);
  return resolved;
}
export function probe(file) {
  const result = spawnSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file], { encoding: 'utf8' });
  if (result.error || result.status !== 0) throw new Error('ffprobe could not read ' + path.basename(file) + '.');
  const data = JSON.parse(result.stdout), video = data.streams.find(s => s.codec_type === 'video');
  return { seconds: Number(video?.duration || data.format.duration), hasVideo: Boolean(video), hasAudio: data.streams.some(s => s.codec_type === 'audio') };
}

// A caption is one phrase: {…} is yellow (the point), […] is red (the claim), and a line break makes two lines.
export function parseCaption(text) {
  const lines = text.split('\n').map(line => line.split(/(\{[^}]+\}|\[[^\]]+\])/).filter(Boolean).map(part =>
    part[0] === '{' ? { text: part.slice(1, -1), tone: 'y' } : part[0] === '[' ? { text: part.slice(1, -1), tone: 'r' } : { text: part, tone: '' }));
  return { lines, text: lines.map(runs => runs.map(r => r.text).join('')).join('') };
}
// Captions share the scene by length unless they carry `at` (seconds from the scene start), as they do once the
// take exists and its speech has been timed.
export function timeCaptions(captions, start, seconds) {
  const total = captions.reduce((n, c) => n + c.text.length + 2, 0);
  let cursor = 0;
  const starts = captions.map(c => { const at = c.at ?? cursor; cursor += seconds * (c.text.length + 2) / total; return at; });
  return captions.map((c, i) => ({ ...c, start: start + starts[i], end: start + (starts[i + 1] ?? seconds) }));
}

export function readConfig(file = path.join(root, 'template.json')) { return normalizeConfig(JSON.parse(fs.readFileSync(file, 'utf8'))); }
export function normalizeConfig(input) {
  if (!input || typeof input !== 'object') throw new Error('template.json must be an object.');
  const c = { ...defaults, ...input, colors: { ...defaults.colors, ...input.colors }, end: input.end === null ? null : { ...defaults.end, ...input.end } };
  if (typeof c.language !== 'string' || !c.language) throw new Error('language must be a BCP 47 tag such as ja or en.');
  // Every other scene of a take is punched in, the way a jump-cut edit hides its cuts. On by default in the clean style.
  if (c.punch === null) c.punch = c.style === 'clean';
  if (typeof c.punch !== 'boolean') throw new Error('punch must be true or false.');
  if (!styles.includes(c.style)) throw new Error('style must be one of ' + styles.join(', ') + '.');
  if (typeof c.inputs !== 'string' || !/^[a-z0-9-]*$/.test(c.inputs)) throw new Error('inputs must be a folder name: lowercase letters, digits and hyphens.');
  if (typeof c.badge !== 'string' || c.badge.length > 16) throw new Error('badge must be text of 16 characters or fewer.');
  if (!Number.isFinite(c.faceFocus) || c.faceFocus < 0 || c.faceFocus > 100) throw new Error('faceFocus must be 0–100.');
  for (const [name, value] of Object.entries(c.colors)) if (!hex(value)) throw new Error('colors.' + name + ' must be #RRGGBB.');
  if (c.end && (!Number.isFinite(c.end.seconds) || c.end.seconds < 1 || c.end.seconds > 15)) throw new Error('end.seconds must be 1–15.');
  if (!Array.isArray(c.takes) || !c.takes.length) throw new Error('takes must list at least one camera take.');
  const takeIds = new Set();
  c.takes = c.takes.map((input, i) => {
    const t = { file: '', voice: '', start: 0, say: '', direction: '', ...input }, where = `takes[${i}]`;
    if (!id(t.id) || takeIds.has(t.id)) throw new Error(where + '.id must be unique: lowercase letters, digits and hyphens.');
    takeIds.add(t.id);
    if (t.file && !videoTypes.includes(path.extname(t.file).toLowerCase())) throw new Error(where + '.file must be a video or empty.');
    if (!Number.isFinite(t.start) || t.start < 0) throw new Error(where + '.start must be ≥ 0.');
    for (const key of ['say', 'direction']) if (typeof t[key] !== 'string') throw new Error(`${where}.${key} must be text.`);
    return t;
  });
  if (!Array.isArray(c.scenes) || !c.scenes.length) throw new Error('scenes must list at least one scene.');
  const sceneIds = new Set(), order = [];
  c.scenes = c.scenes.map((input, i) => {
    const s = { layout: 'split', captions: [], silent: false, cut: 0, ...input, panel: { ...input.panel } }, where = `scenes[${i}]`;
    if (!id(s.id) || sceneIds.has(s.id)) throw new Error(where + '.id must be unique: lowercase letters, digits and hyphens.');
    sceneIds.add(s.id);
    if (!layouts.includes(s.layout)) throw new Error(where + '.layout must be split, clip or page.');
    if (!takeIds.has(s.take)) throw new Error(where + '.take must name one of takes.');
    // A take is one continuous clip, so its scenes have to sit together.
    if (order.at(-1) !== s.take) { if (order.includes(s.take)) throw new Error(`${where}: the scenes of take "${s.take}" must be next to each other.`); order.push(s.take); }
    if (!Number.isFinite(s.seconds) || s.seconds < 0.5 || s.seconds > 15) throw new Error(where + '.seconds must be 0.5–15.');
    if (!Number.isFinite(s.cut) || s.cut < 0 || s.cut > 5) throw new Error(where + '.cut must be 0–5 seconds.');
    if (!panelKinds.includes(s.panel.kind)) throw new Error(`${where}.panel.kind must be one of ${panelKinds.join(', ')}.`);
    if (s.layout === 'page' && s.panel.kind !== 'page') throw new Error(where + ': the page layout takes a page panel.');
    if (s.panel.kind === 'menu' && !c.menu?.models?.length) throw new Error(where + ': a menu panel needs menu.models.');
    if (!Array.isArray(s.captions)) throw new Error(where + '.captions must be a list.');
    if (s.layout === 'clip' && s.captions.length) throw new Error(where + ': the clip layout has no caption band; put its subtitles in panel.steps.');
    s.captions = s.captions.map((caption, k) => {
      const entry = typeof caption === 'string' ? { text: caption } : caption;
      if (!entry || typeof entry.text !== 'string' || !entry.text.trim()) throw new Error(`${where}.captions[${k}] must be text.`);
      if (entry.at !== undefined && (!Number.isFinite(entry.at) || entry.at < 0 || entry.at >= s.seconds)) throw new Error(`${where}.captions[${k}].at must be inside the scene.`);
      // `source` keeps the marked-up text, so a config that has been normalized once can be normalized again.
      const source = entry.source ?? entry.text, parsed = parseCaption(source);
      if (parsed.lines.length > 2) throw new Error(`${where}.captions[${k}] has more than two lines.`);
      return { ...parsed, source, at: entry.at };
    });
    if (s.captions.some(caption => caption.at !== undefined) && s.captions.some(caption => caption.at === undefined)) throw new Error(where + ': give every caption an `at`, or none.');
    return s;
  });
  if (order.length !== c.takes.length) throw new Error('Every take needs at least one scene: ' + c.takes.filter(t => !order.includes(t.id)).map(t => t.id).join(', '));
  return c;
}

const fileIn = (config, kind, name, types) => types.map(ext => `${slotFolder(config, kind)}/${name}${ext}`).find(file => fs.existsSync(path.join(root, file))) || '';
// Each take with its place on the timeline: its scenes back to back, and how long she speaks before any silent tail.
function timeline(config) {
  let cursor = 0;
  // `cut` drops that much of the take before a scene (a jump cut over a pause), so `mediaAt` is where the scene
  // begins inside its take's clip.
  const used = {};
  const scenes = config.scenes.map(scene => {
    used[scene.take] = (used[scene.take] ?? config.takes.find(take => take.id === scene.take).start) + scene.cut;
    const timed = { ...scene, start: cursor, end: cursor + scene.seconds, mediaAt: used[scene.take] };
    used[scene.take] += scene.seconds; cursor = timed.end; return timed;
  });
  const takes = config.takes.map(take => {
    const own = scenes.filter(scene => scene.take === take.id), quiet = scene => scene.silent || scene.layout === 'clip';
    let tail = 0;
    for (const scene of [...own].reverse()) { if (!quiet(scene)) break; tail += scene.seconds; }
    return { ...take, at: own[0].start, seconds: own.reduce((n, scene) => n + scene.seconds, 0), mediaEnd: own.at(-1).mediaAt + own.at(-1).seconds, cuts: own.some(scene => scene.cut > 0), tail, smallest: own.some(scene => scene.layout === 'clip') ? 'clip' : 'split' };
  });
  return { scenes, takes, duration: cursor };
}

// The list a person generator has to fill: one clip per take, saved to `file`.
export function slots(input = readConfig(), { useSlots = true } = {}) {
  const config = normalizeConfig(input);
  return timeline(config).takes.map(take => {
    const speak = take.seconds - take.tail;
    return { id: take.id, file: `${slotFolder(config, 'person')}/${take.id}.mp4`, filled: Boolean(take.file || (useSlots && fileIn(config, 'person', take.id, videoTypes))),
      voice: `${slotFolder(config, 'voice')}/${take.id}.wav`, seconds: Number(take.seconds.toFixed(2)), speakBy: Number(speak.toFixed(2)), layout: 'camera', aspect: '4:3 landscape',
      visible: '1080×860 (a 4:3 clip, cropped a little at the sides)' + (take.smallest === 'clip' ? '; for part of the take only a 1080×630 band around her face' : ''),
      character: config.character, language: config.language, say: take.say,
      direction: [take.direction, take.tail ? `She finishes the line by ${fixed(speak)} s, then stops talking and watches a second monitor down-left for the last ${fixed(take.tail)} s, mouth closed, unimpressed.` : ''].filter(Boolean).join(' ') };
  });
}

const tabColors = ['#FFD84A', '#8FD3FF', '#FF9C8F', '#B9E88C', '#D3B5FF', '#FFC27A'];

export function build(input = readConfig(), { write = true, useSlots = true } = {}) {
  const config = normalizeConfig(input), { scenes, takes, duration: body } = timeline(config);
  const plan = { duration: 0, anims: [] }, anim = (kind, sel, t, extra = {}) => plan.anims.push({ kind, sel, t: Number(t.toFixed(3)), ...extra });
  const clip = (s, d) => ` data-start="${fixed(s)}" data-duration="${fixed(d)}"`;
  const html = [], captions = [], audio = [], emptyMascots = new Set();
  const files = Object.fromEntries(takes.map(take => [take.id, take.file || (useSlots ? fileIn(config, 'person', take.id, videoTypes) : '')]));
  const voices = Object.fromEntries(takes.map(take => [take.id, take.voice || (useSlots ? fileIn(config, 'voice', take.id, audioTypes) : '')]));
  const sounds = Object.fromEntries(takes.map(take => [take.id, Boolean(files[take.id]) && probe(asset(files[take.id])).hasAudio]));
  const chip = text => text ? `<span class="chip">${esc(text)}</span>` : '';
  const media = (src, cls) => !src ? '' : videoTypes.includes(path.extname(src).toLowerCase()) ? `<video class="${cls}" src="${esc(src)}" muted playsinline preload="auto"></video>` : `<img class="${cls}" src="${esc(src)}" alt="">`;

  // A big line that lands on the word: small type first, then the cream line slams in at `bigAt`.
  const slam = (p, i, s) => {
    if (!p.big && !p.small) return '';
    if (p.big) anim('slam', `#big-${i}`, s + (p.bigAt ?? 0.12));
    return `<span class="slam${p.dark ? ' dark' : ''}">${p.small ? `<span class="slam-s">${esc(p.small)}</span>` : ''}${p.big ? `<span id="big-${i}" class="slam-b" style="opacity:0">${esc(p.big)}</span>` : ''}</span>`;
  };
  const panels = {
    // A post someone could have written: name, handle, the line (==…== underlined), three blank action icons. No counts.
    post: p => `<span class="post"><span class="post-head"><span class="post-av"></span><span><span class="post-name">${esc(p.name || '')}</span><span class="post-handle">${esc(p.handle || '')}</span></span></span><span class="post-text">${String(p.text || '').split(/==(.+?)==/).map((part, k) => k % 2 ? `<span>${esc(part)}</span>` : esc(part).replaceAll('\n', '<br>')).join('')}</span><span class="post-foot"><i></i><i></i><i></i></span></span>`,
    quote: p => `<span class="q-face">${p.media ? media(p.media, '') : '<i></i><b></b>'}</span><span class="q-lines">${(p.lines || []).map((line, k) => `<span class="q-line${k ? ' b' : ''}">${esc(line)}</span>`).join('')}</span>${p.credit ? `<span class="q-credit">${esc(p.credit)}</span>` : ''}`,
    art: (p, i, s, d) => {
      if (p.media) return media(p.media, '') + slam(p, i, s);
      const tabs = p.tabs || [];
      tabs.forEach((_, k) => { if (p.pop) anim('pop', `#tab-${i}-${k}`, s + 0.1 + (d * 0.86 - 0.1) * k / Math.max(1, tabs.length - 1)); });
      return `<span class="tabs-win"><span class="tabs-bar"><i style="left:22px;background:#FF5F57"></i><i style="left:54px;background:#FEBC2E"></i><i style="left:86px;background:#28C840"></i></span><span class="tabs-grid">${tabs.map((tab, k) =>
        `<span id="tab-${i}-${k}" class="tab${p.compact ? ' chip2' : ''}" style="background:${tabColors[k % tabColors.length]}${p.pop ? '' : ';opacity:1'}"><i></i>${esc(tab)}${p.compact ? '' : '<b>×</b>'}</span>`).join('')}</span>${p.compact ? '' : '<span class="tabs-page"><i style="top:30px;width:52%"></i><i style="top:70px;width:74%"></i><i style="top:110px;width:38%"></i><b></b></span>'}</span>` + slam(p, i, s);
    },
    mascot: (p, i, s) => {
      const src = p.media || (useSlots && p.pose ? fileIn(config, 'mascot', p.pose, imageTypes) : '');
      if (!src) emptyMascots.add(p.pose || 'mascot');
      return (src ? `<img class="mascot${p.big || p.small ? ' side' : ''}" src="${esc(src)}" alt="">` : `<span class="mascot-slot">MASCOT · ${esc(p.pose || '')}</span>`) + (p.quote ? `<span class="m-quote">${esc(p.quote)}</span>` : '') + slam(p, i, s);
    },
    plate: p => `${p.media ? media(p.media, 'plate-media') : '<span class="plate-mark"></span>'}<span class="plate-lower">${p.role ? `<span class="plate-role">${esc(p.role)}</span>` : ''}${p.name ? `<span class="plate-name">${esc(p.name)}</span>` : ''}</span>`,
    // The model menu, 520 px wide and scaled 1.9×: it can scroll through, be stepped row by row, or switch Auto mode on.
    menu: (p, i, s, d, box) => {
      const m = config.menu, rowTop = k => 160 + 64 * k, height = rowTop(m.models.length) + (m.more ? 56 : 0) + 10, view = (box.height - 96) / 1.9, most = Math.max(0, height - view);
      const scrollTo = k => -Math.min(most, Math.max(0, rowTop(k) + 32 - view / 2)) * 1.9;
      if (p.scroll) anim('y', `#menu-${i}`, s + 0.15, { y: -most * 1.9, d: d - 0.3, ease: 'none' });
      const steps = p.steps || [];
      steps.forEach((step, k) => {
        const t = s + d * k / steps.length, row = step.row ?? step;
        if (!k) { anim('show', `#cursor-${i}`, s); anim('y', `#cursor-${i}`, s, { y: rowTop(row) + 30 }); anim('y', `#menu-${i}`, s, { y: scrollTo(row) }); }
        else { anim('y', `#cursor-${i}`, t - 0.18, { y: rowTop(row) + 30, d: 0.18 }); anim('y', `#menu-${i}`, t - 0.18, { y: scrollTo(row), d: 0.18 }); }
        anim('show', `#hov-${i}-${row}`, t); anim('show', `#sub-${i}-${k}`, t);
        if (k < steps.length - 1) { anim('hide', `#hov-${i}-${row}`, s + d * (k + 1) / steps.length); anim('hide', `#sub-${i}-${k}`, s + d * (k + 1) / steps.length); }
      });
      if (p.auto) { const t = s + (p.autoAt ?? d * 0.3); anim('knob', `#knob-${i}`, t); anim('track', `#toggle-${i}`, t); if (m.autoNote) anim('rise', `#note-${i}`, t + 0.12); }
      const subs = steps.map((step, k) => { const model = m.models[step.row ?? step]; return `<span id="sub-${i}-${k}" class="clipsub">${esc(step.text || [model.tag, model.credits].filter(Boolean).join(' · ') || model.name)}</span>`; }).join('');
      return `<span id="menu-${i}" style="position:absolute;left:0;top:0;width:1080px"><span class="menu"><span class="mn-title">${esc(m.title || 'Model')}</span><span class="mn-auto">${esc(m.auto || 'Auto mode')}<span id="toggle-${i}" class="mn-toggle"><span id="knob-${i}" class="mn-knob"></span></span></span>` +
        `<span class="mn-sec">${esc(m.section || 'Recommended')}</span>${m.models.map((model, k) => `<span class="mn-row"><span id="hov-${i}-${k}" class="mn-hov"></span><i class="mn-dot by-${esc(/^(openai|anthropic|google|deepseek)$/.test(model.by) ? model.by : 'other')}"></i><span class="mn-name${model.tag || model.credits ? '' : ' solo'}">${esc(model.name)}</span>${model.tag || model.credits ? `<span class="mn-sub">${esc([model.tag, model.credits].filter(Boolean).join(' · '))}</span>` : ''}</span>`).join('')}` +
        `${m.more ? `<span class="mn-more">${esc(m.more)}${m.moreModels?.length ? `<b>+${m.moreModels.length}</b>` : ''}</span>` : ''}${m.autoNote ? `<span id="note-${i}" class="mn-note">${esc(m.autoNote)}</span>` : ''}<span id="cursor-${i}" class="mn-cursor"></span></span></span>${subs}`;
    },
    // A document read aloud: ==…== is swept by the marker, one stretch after another.
    page: (p, i, s, d) => {
      const parts = String(p.text || '').split(/==(.+?)==/), marks = (parts.length - 1) / 2, from = p.markAt ?? d * 0.25, span = (p.markEnd ?? d * 0.8) - from;
      const body = parts.map((part, k) => { if (k % 2 === 0) return esc(part); const n = (k - 1) / 2; anim('sweep', `#mark-${i}-${n}`, s + from + span * n / marks, { d: Math.max(0.2, span / marks - 0.05) }); return `<span id="mark-${i}-${n}" class="mark">${esc(part)}</span>`; }).join('');
      return `<span class="doc">${p.source ? `<span class="doc-src">${esc(p.source)}</span>` : ''}${p.heading ? `<span class="doc-h">${esc(p.heading)}</span>` : ''}<span class="doc-p">${body}</span>${p.list?.length ? `<span class="doc-list">${p.listLabel ? `<span class="doc-label">${esc(p.listLabel)}</span>` : ''}${p.list.map(item => `<span class="doc-li"><i class="mn-dot by-${esc(/^(openai|anthropic|google|deepseek)$/.test(item.by) ? item.by : 'other')}"></i>${esc(item.name ?? item)}</span>`).join('')}</span>` : ''}</span>`;
    }
  };

  // Every element is a top-level timed clip: HyperFrames resolves a video's frames from its own data-start.
  scenes.forEach((scene, i) => {
    const s = scene.start, d = scene.seconds, timing = clip(s, d), box = boxes[scene.layout], p = scene.panel, take = takes.find(t => t.id === scene.take), file = files[take.id];
    if (p.media) asset(p.media);
    html.push(`<div id="panel-${i}" class="clip panel ${box.panel} p-${p.kind}${p.bg === 'cream' ? ' cream' : ''}"${timing} data-track-index="1">${chip(p.chip)}${panels[p.kind](p, i, s, d, box)}</div>`);
    const punched = config.punch && scene.layout === 'split' && scenes.filter(other => other.take === scene.take).indexOf(scene) % 2 === 1;
    if (file) html.push(`<video id="cam-${i}" class="clip cam ${box.cam}${punched ? ' punch' : ''}" src="${esc(file)}"${timing} data-media-start="${fixed(scene.mediaAt)}" data-track-index="2" muted playsinline preload="auto"></video>`);
    // A take's own speech plays scene by scene, so a jump cut drops the same stretch of sound and picture.
    if (file && !voices[take.id] && sounds[take.id]) audio.push(`<audio id="voice-${i}" class="clip" src="${esc(file)}"${timing} data-media-start="${fixed(scene.mediaAt)}" data-track-index="${10 + i % 2}" data-volume="1" preload="auto"></audio>`);
    else html.push(`<div id="cam-${i}" class="clip slot ${box.cam}"${timing} data-track-index="2"><span class="slot-text"><span class="slot-tag">CAMERA</span><span class="slot-id">${esc(take.id)}</span><span class="slot-meta">${fixed(take.seconds)} s take · ${box.camSize}${config.character ? ' · ' + esc(config.character) : ''}</span>${take.direction ? `<span class="slot-note">${esc(take.direction)}</span>` : ''}</span></div>`);
    if (scene.layout !== 'clip') html.push(`<div id="band-${i}" class="clip band band-${scene.layout}"${timing} data-track-index="3"></div>`);
    for (const caption of timeCaptions(scene.captions, s, d)) {
      captions.push(`<div id="cap-${captions.length}" class="clip cap cap-${scene.layout}"${clip(caption.start, caption.end - caption.start)} data-track-index="8"><span>${caption.lines.map(runs =>
        `<span class="cap-line${caption.lines.length > 1 ? ' two' : ''}">${runs.map(r => r.tone ? `<span class="${r.tone}">${esc(r.text)}</span>` : esc(r.text)).join('')}</span>`).join('')}</span></div>`);
    }
  });
  takes.forEach((take, k) => {
    const file = files[take.id], voice = voices[take.id];
    // A voice line is the take's sound; a camera clip made to it stays muted.
    if (voice) {
      const seconds = probe(asset(voice)).seconds;
      if (seconds > take.seconds + 0.05) throw new Error(`${take.id}: the voice line is ${seconds.toFixed(2)}s, longer than the ${fixed(take.seconds)}s its scenes last.`);
      audio.push(`<audio id="line-${k}" class="clip" src="${esc(voice)}"${clip(take.at, seconds)} data-track-index="${10 + k % 2}" data-volume="1" preload="auto"></audio>`);
    }
    if (!file) return;
    const info = probe(asset(file));
    if (!info.hasVideo) throw new Error(`${take.id}: ${file} has no video.`);
    if (info.seconds < take.mediaEnd - 0.05) throw new Error(`${take.id}: ${file} is ${info.seconds.toFixed(2)}s, but its scenes (with start and cuts) run to ${take.mediaEnd.toFixed(2)}s.`);
  });
  if (config.badge) html.push(`<div id="badge" class="clip badge"${clip(0, body)} data-track-index="9">${esc(config.badge)}</div>`);

  let duration = body;
  if (config.end) {
    const e = config.end;
    html.push(`<div id="end" class="clip end"${clip(body, e.seconds)} data-track-index="1"><span id="pill" class="pill"><span id="pill-light" class="pill-light"></span><span class="pill-in"><span class="pill-t">${esc(e.title)}</span>${e.name ? `<span class="pill-n">${esc(e.name)}</span>` : '<span class="pill-logo"></span>'}</span></span></div>`);
    anim('spin', '#pill-light', body, { d: e.seconds, turns: e.seconds / 2.4 }); anim('glow', '#pill', body, { d: e.seconds });
    duration += e.seconds;
  }
  plan.duration = duration;

  const tokens = { LANG: esc(config.language), STYLE: config.style, DURATION: fixed(duration), YELLOW: config.colors.yellow, RED: config.colors.red, BAND: config.colors.band, CREAM: config.colors.cream, FOCUS: config.faceFocus,
    SCENES: html.join('\n'), CAPTIONS: captions.join('\n'), AUDIO: audio.join('\n'), PLAN: JSON.stringify(plan) };
  const page = fs.readFileSync(path.join(root, 'scripts/stream-clip.html'), 'utf8').replace(/\{\{([A-Z_]+)\}\}/g, (_, name) => {
    if (!(name in tokens)) throw new Error('Unknown template field ' + name); return String(tokens[name]);
  });
  const emptyTakes = takes.filter(take => !files[take.id]).map(take => take.id);
  const metadata = { duration, width: 1080, height: 1920, scenes: scenes.map(scene => ({ id: scene.id, take: scene.take, layout: scene.layout, panel: scene.panel.kind, start: scene.start, end: scene.end })),
    takes: takes.map(take => ({ id: take.id, start: take.at, seconds: take.seconds, file: files[take.id] || null, voice: voices[take.id] || null })), captions: captions.length, emptyTakes, emptyMascots: [...emptyMascots] };
  if (!write) return { config, metadata, plan, html: page };
  fs.mkdirSync(path.join(root, 'assets/vendor'), { recursive: true });
  fs.copyFileSync(require.resolve('gsap/dist/gsap.min.js'), path.join(root, 'assets/vendor/gsap.min.js'));
  fs.writeFileSync(path.join(root, 'index.html.tmp'), page);
  fs.renameSync(path.join(root, 'index.html.tmp'), path.join(root, 'index.html'));
  console.log(`Built stream-clip: ${duration.toFixed(2)}s, ${scenes.length} scenes (${scenes.map(scene => scene.panel.kind + (scene.layout === 'split' ? '' : '/' + scene.layout)).join(' → ')}), ${takes.length} takes, ${captions.length} captions.`);
  if (emptyTakes.length) console.log(`Empty camera takes (${emptyTakes.length}/${takes.length}): ${emptyTakes.join(', ')}. Drop clips into ${slotFolder(config, 'person')}/<take>.mp4.`);
  if (emptyMascots.size) console.log(`Empty mascot poses: ${[...emptyMascots].join(', ')}. Drop images into ${slotFolder(config, 'mascot')}/<pose>.png.`);
  return { config, metadata, plan, html: page };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values, positionals } = parseArgs({ allowPositionals: true, options: { config: { type: 'string' } } });
    const command = positionals[0] || 'build', config = readConfig(values.config ? path.resolve(values.config) : undefined);
    if (command === 'build') build(config);
    else if (command === 'slots') console.log(JSON.stringify(slots(config), null, 2));
    else throw new Error('Usage: node scripts/build.mjs [build | slots] [--config file.json]');
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
