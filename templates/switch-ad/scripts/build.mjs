#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const require = createRequire(path.join(root, 'package.json'));
export const layouts = ['full', 'split'];
const imageTypes = ['.jpg', '.jpeg', '.png', '.webp'], videoTypes = ['.mp4', '.mov', '.m4v', '.webm'], audioTypes = ['.wav', '.mp3', '.m4a'];
const slotTypes = { person: videoTypes, media: [...videoTypes, ...imageTypes], voice: audioTypes };
// A shot with no `person` / `media` / `voice` picks up a file dropped here under the shot id; an empty person or
// screen slot shows a placeholder. `inputs` gives each version of a video (one per language, say) its own folders.
export const slotFolder = (config, kind) => `assets/inputs/${config.inputs ? config.inputs + '/' : ''}${kind === 'media' ? 'screen' : kind}`;
const defaults = {
  language: 'zh-HK', character: '', inputs: '', split: 'person-top', splitAt: 960, faceFocus: 30, title: null, music: '', musicVolume: 0.12,
  endCard: { seconds: 4, name: 'YouMind', url: 'youmind.com', button: 'Try YouMind →' },
  colors: { accent: '#3BE03F', stroke: '#000000', pill: '#3C3C3C', card: '#F1F1F1', ink: '#16171D' },
  shots: []
};
export const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const fixed = value => Number(value).toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
const hex = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);

export function asset(relative) {
  if (typeof relative !== 'string' || !relative || path.isAbsolute(relative)) throw new Error('Media paths must be relative to templates/switch-ad: ' + relative);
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

export function readConfig(file = path.join(root, 'template.json')) { return normalizeConfig(JSON.parse(fs.readFileSync(file, 'utf8'))); }
export function normalizeConfig(input) {
  if (!input || typeof input !== 'object') throw new Error('template.json must be an object.');
  const c = { ...defaults, ...input, colors: { ...defaults.colors, ...input.colors }, endCard: input.endCard === null ? null : { ...defaults.endCard, ...input.endCard } };
  if (typeof c.language !== 'string' || !c.language) throw new Error('language must be a BCP 47 tag such as zh-HK or en.');
  if (typeof c.inputs !== 'string' || !/^[a-z0-9-]*$/.test(c.inputs)) throw new Error('inputs must be a folder name: lowercase letters, digits and hyphens.');
  if (!['person-top', 'person-bottom'].includes(c.split)) throw new Error('split must be person-top or person-bottom.');
  for (const [key, min, max] of [['splitAt', 600, 1320], ['faceFocus', 0, 100], ['musicVolume', 0, 2]]) {
    if (!Number.isFinite(c[key]) || c[key] < min || c[key] > max) throw new Error(key + ' must be between ' + min + ' and ' + max + '.');
  }
  for (const [name, value] of Object.entries(c.colors)) if (!hex(value)) throw new Error('colors.' + name + ' must be #RRGGBB.');
  if (c.title !== null && (!Array.isArray(c.title) || !c.title.length || c.title.length > 2 || c.title.some(l => typeof l !== 'string' || !l))) throw new Error('title must be null or one or two lines of text.');
  if (c.endCard && (!Number.isFinite(c.endCard.seconds) || c.endCard.seconds < 1 || c.endCard.seconds > 10)) throw new Error('endCard.seconds must be 1–10.');
  if (!Array.isArray(c.shots) || !c.shots.length) throw new Error('shots must list at least one shot.');
  const ids = new Set();
  c.shots = c.shots.map((input, i) => {
    const s = { layout: 'full', person: '', personStart: 0, media: '', mediaStart: 0, voice: '', say: '', direction: '', screen: '', line: '', ...input }, where = `shots[${i}]`;
    if (typeof s.id !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(s.id) || ids.has(s.id)) throw new Error(where + '.id must be unique: lowercase letters, digits and hyphens.');
    ids.add(s.id);
    if (!layouts.includes(s.layout)) throw new Error(where + '.layout must be full or split.');
    if (!Number.isFinite(s.seconds) || s.seconds < 0.5 || s.seconds > 15) throw new Error(where + '.seconds must be 0.5–15.');
    if (s.person && !videoTypes.includes(path.extname(s.person).toLowerCase())) throw new Error(where + '.person must be a video or empty.');
    if (s.voice && !audioTypes.includes(path.extname(s.voice).toLowerCase())) throw new Error(where + '.voice must be a .wav, .mp3 or .m4a file or empty.');
    if (s.media && ![...imageTypes, ...videoTypes].includes(path.extname(s.media).toLowerCase())) throw new Error(where + '.media must be an image, a video or empty.');
    for (const key of ['personStart', 'mediaStart']) if (!Number.isFinite(s[key]) || s[key] < 0) throw new Error(`${where}.${key} must be ≥ 0.`);
    for (const key of ['direction', 'screen', 'line', 'say']) if (typeof s[key] !== 'string') throw new Error(`${where}.${key} must be text.`);
    if (s.captionY !== undefined && (!Number.isFinite(s.captionY) || s.captionY < 0 || s.captionY > 1800)) throw new Error(where + '.captionY must be 0–1800.');
    if (s.title !== undefined && typeof s.title !== 'boolean') throw new Error(where + '.title must be true or false.');
    return s;
  });
  return c;
}

// `line` is the caption text, and what the person says unless `say` gives the spoken wording (fillers, restarts).
// `|` starts a new caption and `*…*` turns that part green.
export function parseLine(line) {
  return line.split('|').map(part => part.trim()).filter(Boolean).map(part => {
    const runs = part.split(/\*([^*]+)\*/).map((text, i) => ({ text, highlight: i % 2 === 1 })).filter(r => r.text);
    return { runs, text: runs.map(r => r.text).join('') };
  });
}
// Captions that meet without punctuation get a comma between kana or Han characters (a pause when spoken) and a space otherwise.
const cjk = /[\u3040-\u30ff\u3400-\u9fff]/;
export const spoken = line => parseLine(line).map(b => b.text).reduce((all, text) => all + (cjk.test(all.at(-1)) && cjk.test(text[0]) ? '、' : ' ') + text);
// Captions share the shot by length: there are no word timings until the person clip exists.
export function timeBeats(beats, start, seconds) {
  const lead = Math.min(0.05, seconds / 10), total = beats.reduce((n, b) => n + b.text.length + 2, 0);
  let cursor = start + lead;
  return beats.map(beat => {
    const d = (seconds - lead) * (beat.text.length + 2) / total, timed = { ...beat, start: cursor, end: cursor + d };
    cursor += d; return timed;
  });
}

function slot(kind, shot, config, useSlots) {
  if (shot[kind]) return shot[kind];
  if (!useSlots) return '';
  return slotTypes[kind].map(ext => `${slotFolder(config, kind)}/${shot.id}${ext}`).find(file => fs.existsSync(path.join(root, file))) || '';
}

// The shot list a person generator has to fill: one clip per row, saved to `file`.
export function slots(input = readConfig(), { useSlots = true } = {}) {
  const config = normalizeConfig(input);
  return config.shots.map(shot => {
    const half = config.split === 'person-top' ? config.splitAt : 1920 - config.splitAt;
    return { id: shot.id, file: `${slotFolder(config, 'person')}/${shot.id}.mp4`, filled: Boolean(slot('person', shot, config, useSlots)),
      voice: `${slotFolder(config, 'voice')}/${shot.id}.wav`, voiced: Boolean(slot('voice', shot, config, useSlots)), seconds: shot.seconds,
      layout: shot.layout, visible: shot.layout === 'full' ? '1080×1920' : `1080×${half} (${config.split === 'person-top' ? 'top' : 'bottom'} of a 1080×1920 clip)`,
      character: config.character, language: config.language, say: shot.say || spoken(shot.line), direction: shot.direction };
  });
}

export function build(input = readConfig(), { write = true, useSlots = true } = {}) {
  const config = normalizeConfig(input), split = config.splitAt, personTop = config.split === 'person-top';
  const plan = { duration: 0, beats: [], pops: [], end: null };
  const clip = (s, d) => ` data-start="${fixed(s)}" data-duration="${fixed(d)}"`;
  const html = [], captions = [], audio = [], shots = [];
  const firstSplit = config.shots.findIndex(s => s.layout === 'split');
  let cursor = 0;

  // Every element is a top-level timed clip: HyperFrames resolves a video's frames from its own data-start.
  config.shots.forEach((shot, i) => {
    const s = cursor, d = shot.seconds, timing = clip(s, d), full = shot.layout === 'full';
    const person = slot('person', shot, config, useSlots), media = full ? '' : slot('media', shot, config, useSlots), voice = slot('voice', shot, config, useSlots);
    const personBox = full ? 'fill' : personTop ? 'half-a' : 'half-b', mediaBox = personTop ? 'half-b' : 'half-a';
    const personHeight = full ? 1920 : personTop ? split : 1920 - split;
    if (person) {
      const info = probe(asset(person));
      if (!info.hasVideo) throw new Error(`${shot.id}: ${person} has no video.`);
      if (info.seconds - shot.personStart < d - 0.05) throw new Error(`${shot.id}: ${person} is ${info.seconds.toFixed(2)}s, shorter than the ${d}s shot.`);
      html.push(`<video id="person-${i}" class="clip ${personBox} face" src="${esc(person)}"${timing} data-media-start="${fixed(shot.personStart)}" data-track-index="1" muted playsinline preload="auto"></video>`);
      if (info.hasAudio && !voice) audio.push(`<audio id="voice-${i}" class="clip" src="${esc(person)}"${timing} data-media-start="${fixed(shot.personStart)}" data-track-index="${10 + i % 2}" data-volume="1" preload="auto"></audio>`);
    } else {
      html.push(`<div id="person-${i}" class="clip ${personBox} slot"${timing} data-track-index="1"><span class="slot-figure"></span><span class="slot-frame"></span><span class="slot-text"><span class="slot-tag">PERSON</span><span class="slot-id">${esc(shot.id)}</span><span class="slot-meta">${fixed(d)} s · 1080×${personHeight}${config.character ? ' · ' + esc(config.character) : ''}</span>${shot.direction ? `<span class="slot-note">${esc(shot.direction)}</span>` : ''}</span></div>`);
    }
    // A voice line is the shot's sound; a person clip lip-synced to it stays muted.
    if (voice) {
      const seconds = probe(asset(voice)).seconds;
      if (seconds > d + 0.05) throw new Error(`${shot.id}: the voice line is ${seconds.toFixed(2)}s, longer than the ${d}s shot.`);
      audio.push(`<audio id="voice-${i}" class="clip" src="${esc(voice)}"${clip(s, seconds)} data-track-index="${10 + i % 2}" data-volume="1" preload="auto"></audio>`);
    }
    if (!full) {
      if (media && imageTypes.includes(path.extname(media).toLowerCase())) { asset(media); html.push(`<img id="media-${i}" class="clip ${mediaBox} screen" src="${esc(media)}"${timing} data-track-index="2" alt="">`); }
      else if (media) {
        const info = probe(asset(media));
        if (shot.mediaStart >= info.seconds) throw new Error(`${shot.id}: mediaStart is after ${media} ends (${info.seconds.toFixed(2)}s).`);
        html.push(`<video id="media-${i}" class="clip ${mediaBox} screen" src="${esc(media)}"${timing} data-media-start="${fixed(shot.mediaStart)}" data-track-index="2" muted playsinline preload="auto"></video>`);
      } else html.push(`<div id="media-${i}" class="clip ${mediaBox} slot slot-screen"${timing} data-track-index="2"><span class="slot-window"></span><span class="slot-text"><span class="slot-tag">SCREEN</span><span class="slot-id">${esc(shot.id)}</span><span class="slot-meta">${fixed(d)} s · 1080×${1920 - personHeight}</span>${shot.screen ? `<span class="slot-note">${esc(shot.screen)}</span>` : ''}</span></div>`);
    }
    if (config.title && (shot.title ?? (full && (firstSplit < 0 || i < firstSplit)))) {
      html.push(`<div id="title-${i}" class="clip title"${timing} data-track-index="3"><span class="title-line">${esc(config.title[0])}</span>${config.title[1] ? `<span class="title-line hl">${esc(config.title[1])}</span>` : ''}</div>`);
      if (i === 0) plan.pops.push({ id: 'title-0', t: 0.05 });
    }
    const y = shot.captionY ?? (full ? 1150 : split - 52);
    for (const beat of timeBeats(parseLine(shot.line), s, d)) {
      const id = `cap-${captions.length}`;
      captions.push(`<div id="${id}" class="clip cap"${clip(beat.start, beat.end - beat.start)} data-track-index="8" style="top:${y}px"><span class="cap-line">${beat.runs.map(r => r.highlight ? `<span class="hl">${esc(r.text)}</span>` : esc(r.text)).join('')}</span></div>`);
      plan.beats.push({ id, t: beat.start });
    }
    shots.push({ id: shot.id, layout: shot.layout, start: s, end: s + d, person: person || null, media: full ? null : media || null, voice: voice || null });
    cursor += d;
  });

  if (config.endCard) {
    const e = config.endCard, s = cursor;
    html.push(`<div id="end" class="clip end"${clip(s, e.seconds)} data-track-index="1"><span class="end-brand"><img id="end-mark" class="end-mark" src="assets/brand/youmind-mark.png" alt=""><span id="end-name" class="end-name">${esc(e.name)}</span></span><span class="end-row">${e.url ? `<span id="end-url" class="end-url">${esc(e.url)}</span>` : ''}${e.button ? `<span id="end-button" class="end-button">${esc(e.button)}</span>` : ''}</span></div>`);
    plan.end = { t: s, url: Boolean(e.url), button: Boolean(e.button) };
    cursor += e.seconds;
  }
  const duration = plan.duration = cursor;
  if (config.music) { asset(config.music); audio.push(`<audio id="music" class="clip" src="${esc(config.music)}"${clip(0, duration)} data-track-index="12" data-volume="${config.musicVolume}" data-fade-out="1" preload="auto"></audio>`); }

  const tokens = {
    LANG: esc(config.language), DURATION: fixed(duration), ACCENT: config.colors.accent, STROKE: config.colors.stroke, PILL: config.colors.pill,
    CARD: config.colors.card, INK: config.colors.ink, FOCUS: config.faceFocus, SPLIT_AT: split, SPLIT_REST: 1920 - split,
    SHOTS: html.join('\n'), CAPTIONS: captions.join('\n'), AUDIO: audio.join('\n'), PLAN: JSON.stringify(plan)
  };
  const page = fs.readFileSync(path.join(root, 'scripts/switch-ad.html'), 'utf8').replace(/\{\{([A-Z_]+)\}\}/g, (_, name) => {
    if (!(name in tokens)) throw new Error('Unknown template field ' + name); return String(tokens[name]);
  });
  const empty = shots.filter(s => !s.person).map(s => s.id);
  const metadata = { duration, width: 1080, height: 1920, shots, captions: captions.length, emptyPersonSlots: empty, emptyScreenSlots: shots.filter(s => s.layout === 'split' && !s.media).map(s => s.id) };
  if (!write) return { config, metadata, html: page };
  fs.mkdirSync(path.join(root, 'assets/vendor'), { recursive: true });
  fs.copyFileSync(require.resolve('gsap/dist/gsap.min.js'), path.join(root, 'assets/vendor/gsap.min.js'));
  fs.writeFileSync(path.join(root, 'index.html.tmp'), page);
  fs.renameSync(path.join(root, 'index.html.tmp'), path.join(root, 'index.html'));
  console.log(`Built switch-ad: ${duration.toFixed(2)}s, ${shots.length} shots (${shots.map(s => s.layout).join(' → ')}), ${captions.length} captions.`);
  if (empty.length) console.log(`Empty person slots (${empty.length}/${shots.length}): ${empty.join(', ')}. Drop clips into ${slotFolder(config, 'person')}/<id>.mp4.`);
  if (metadata.emptyScreenSlots.length) console.log(`Empty screen slots: ${metadata.emptyScreenSlots.join(', ')}. Drop recordings into ${slotFolder(config, 'media')}/<id>.mp4.`);
  return { config, metadata, html: page };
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
