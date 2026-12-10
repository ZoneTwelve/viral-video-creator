#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import stage from './stage.cjs';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const rate = 48000;
const paperFps = 10;
const frame = time => Math.round(time * paperFps);
const second = frames => frames / paperFps;
const cleanTime = time => Number(time.toFixed(4));
const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

export function fileAt(relative) {
  if (typeof relative !== 'string' || !relative || path.isAbsolute(relative)) {
    throw new Error('Asset paths must be relative to the template: ' + relative);
  }
  const file = fs.realpathSync(path.resolve(root, relative));
  if (!file.startsWith(root + path.sep)) throw new Error('The asset leaves the template: ' + relative);
  if (!fs.statSync(file).isFile()) throw new Error('The asset is not a file: ' + relative);
  return file;
}

export function command(name, args, options = {}) {
  const result = spawnSync(name, args, { maxBuffer: 48 * 1024 * 1024, ...options });
  if (result.error || result.status !== 0) {
    throw new Error(name + ' failed. ' + (result.stderr?.toString().trim() || result.error?.message || result.signal || result.status));
  }
  return result;
}

function probeVideo(file) {
  const { stdout } = command('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries',
    'stream=width,height,duration:format=duration', '-of', 'json', file], { encoding: 'utf8' });
  const info = JSON.parse(stdout);
  const stream = info.streams[0];
  if (!stream?.width) throw new Error('A product shot needs a screen recording: ' + file);
  return { ...stream, seconds: Number(stream.duration ?? info.format.duration) };
}

function level(samples, start, length) {
  let sum = 0;
  let count = 0;
  for (let i = Math.max(0, start); i < Math.min(samples.length, start + length); i += 4) {
    sum += samples[i] * samples[i];
    count++;
  }
  return count ? Math.sqrt(sum / count) : 0;
}

export function prepareVoice(voice) {
  const { stdout } = command('ffmpeg', ['-nostdin', '-v', 'error', '-i', fileAt(voice.src), '-map', '0:a:0',
    '-af', 'highpass=f=90', '-ar', String(rate), '-ac', '1', '-f', 'f32le', 'pipe:1']);
  const all = new Float32Array(stdout.buffer, stdout.byteOffset, stdout.length / 4);
  const window = Math.round(rate * 0.01);
  const energy = Array.from({ length: Math.ceil(all.length / window) }, (_, i) => level(all, i * window, window));
  const peak = Math.max(...energy);
  if (peak < 0.001) throw new Error('The voice line is silent: ' + voice.src);
  const gate = Math.max(0.002, peak * 0.045);
  const first = energy.findIndex(value => value > gate);
  const last = energy.findLastIndex(value => value > gate);
  const firstSample = voice.in === undefined ? Math.max(0, first - 6) * window : Math.round(voice.in * rate);
  const lastSample = voice.out === undefined ? Math.min(all.length, (last + 10) * window) : Math.round(voice.out * rate);
  if (firstSample < 0 || lastSample <= firstSample || lastSample > all.length) throw new Error('Invalid voice trim: ' + voice.src);
  const samples = all.slice(firstSample, lastSample);
  const active = energy.slice(Math.floor(firstSample / window), Math.ceil(lastSample / window)).filter(value => value > gate);
  active.sort((a, b) => a - b);
  const reference = active[Math.floor(active.length * 0.73)];
  if (!reference) throw new Error('The selected voice trim is silent: ' + voice.src);
  const gain = Math.min(3, 0.127 / reference) * (voice.gain ?? 1);
  const fade = Math.min(500, Math.floor(samples.length / 2));
  for (let i = 0; i < samples.length; i++) {
    samples[i] *= gain * Math.min(1, i / fade, (samples.length - 1 - i) / fade);
  }
  return {
    samples, delay: voice.delay ?? 0.12, seconds: samples.length / rate,
    in: firstSample / rate, out: lastSample / rate, reference: reference * gain,
  };
}

function mouthTrack(voice, frames) {
  if (!voice) return [];
  const lookAhead = Math.round(rate * 0.012);
  const window = Math.round(rate * 0.078);
  return Array.from({ length: frames }, (_, i) => {
    if (voice.words) {
      // An aligned instant is on the original WAV clock. The cut uses trimmed audio.
      const time = second(i) + 0.033 - voice.delay + voice.in;
      if (time < voice.in || time >= voice.out) return 0;
      const span = voice.words.find(word => time >= word.start && time < word.end);
      if (!span) return 0;
      const duration = span.end - span.start;
      const phase = (time - span.start) / duration;
      if (duration >= 0.12 && (phase < 0.19 || phase > 0.87)) return 1;
      return /^[我有後不過做說著出幕目故戶助足路圖途度住獨書輸服幅個喔哦]$|[ou][^a-z]*$/iu.test(span.text) ? 3 : 2;
    }
    const offset = Math.round((second(i) - voice.delay) * rate) + lookAhead;
    const energy = level(voice.samples, offset, window) / voice.reference;
    return energy > 0.79 ? 3 : energy > 0.45 ? 2 : energy > 0.16 ? 1 : 0;
  });
}

// gag.spread (optional, default 1) scales the pile: the offsets between the papers and the size of their numbers.
export function fallingFiles(gag) {
  const layout = [[-126, 18, -14], [53, 12, 10], [132, 5, -13], [-35, -34, 8], [-155, -62, 10],
    [128, -59, 16], [19, -77, -15], [-76, -104, 12], [129, -107, -5], [34, -144, 17], [-72, -153, -13]];
  const drop = gag.drop ?? 820;
  const spread = gag.spread ?? 1;
  if (!Number.isFinite(spread) || spread <= 0) throw new Error('fallingFiles.spread must be a positive number.');
  return Array.from({ length: gag.count }, (_, i) => {
    const [x, y, rotation] = layout[i % layout.length].map((n, axis) => axis < 2 ? n * spread : n);
    const fall = 0.42 + (i % 3) * 0.035;
    return {
      art: gag.art[i % gag.art.length],
      w: gag.w ?? 231,
      x: gag.x + x, y: gag.y + y, rotation,
      ...(gag.numbered && { text: String(i + 1), textPosition: [0.30, -0.23], fontSize: Math.round(38 * spread) }),
      from: (gag.from ?? 0.7) + i * (gag.gap ?? 0.10),
      motion: [
        { at: 0, x: 170 - (i % 4) * 90, y: -drop - (i % 3) * 50, rotation: 58 - i * 11 },
        { at: fall * 0.65, y: -Math.round(drop * 370 / 820), x: 70 - (i % 4) * 34, rotation: 26 - i * 4 },
        { at: fall, x: 0, y: 12, rotation: 0 },
        { at: fall + 0.10, y: -18 },
        { at: fall + 0.21, y: 0 }
      ],
    };
  });
}

// Optional: "format": "landscape" builds a 1920x1080 stage (geometry in scripts/stage.cjs `formats`). Without it,
// or with "portrait", the plan carries no format key and everything is what it always was.
export function stageFormat({ format }) {
  if (format === undefined || format === 'portrait') return {};
  if (format !== 'landscape') throw new Error('format must be "portrait" or "landscape".');
  return { format };
}

// Where a product shot's recording goes on the canvas: the whole canvas, or (landscape only) the framed window
// media.window [x, y, width, height] in canvas pixels. Returns the box and the crop ratio the recording must have.
export function mediaBox(format, window) {
  const { width, height } = stage.geometry({ format });
  if (window === undefined) return { x: 0, y: 0, w: width, h: height, ratio: width / height };
  if (format !== 'landscape') throw new Error('media.window needs "format": "landscape".');
  const [x, y, w, h] = Array.isArray(window) ? window : [];
  if (window.length !== 4 || window.some(n => !Number.isInteger(n) || n < 0 || n % 2) || w < 40 || h < 40 ||
      x + w > width || y + h > height) {
    throw new Error('media.window must be [x, y, width, height] in even whole pixels inside the canvas.');
  }
  return { x, y, w, h, ratio: w / h, window: [x, y, w, h] };
}

function assertArt(art, name, where) {
  if (!Object.hasOwn(art, name)) throw new Error(where + ' references missing artwork: ' + name);
}

function prepareShot(shot, startFrame, config, videos) {
  if (!['plain', 'product'].includes(shot.mode)) throw new Error(shot.id + ' mode must be plain or product.');
  const voice = shot.voice ? prepareVoice(shot.voice) : null;
  if (voice && shot.voice.words) {
    const marks = JSON.parse(fs.readFileSync(fileAt(shot.voice.words), 'utf8'));
    const transcript = text => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
    if (!Array.isArray(marks) || !marks.length || marks.some(item => typeof item.text !== 'string' ||
        !Number.isFinite(item.start) || !Number.isFinite(item.end) || item.end < item.start || item.start < 0)) {
      throw new Error(shot.id + ' needs forced-alignment entries with text, start and end.');
    }
    if (shot.say && transcript(marks.map(item => item.text).join('')) !== transcript(shot.say)) {
      throw new Error(shot.id + ' forced alignment is for a different line.');
    }
    voice.words = marks.filter(item => item.end > item.start);
  }
  const audioEnd = voice ? voice.delay + voice.seconds : 0;
  const needed = audioEnd + (shot.tail ?? 0.12);
  const frames = Math.ceil((shot.seconds ?? needed) * paperFps - 1e-7);
  if (!Number.isInteger(frames) || frames <= 0 || second(frames) + 0.0001 < audioEnd) {
    throw new Error(shot.id + ' is shorter than its voice or missing a duration.');
  }
  if (shot.background) assertArt(config.art, shot.background, shot.id);
  for (const pose of [shot.figure?.pose, ...(shot.figure?.frames ?? []).map(cel => cel.pose)].filter(Boolean)) {
    if (!Object.hasOwn(config.poses, pose)) throw new Error(shot.id + ' references a missing pose: ' + pose);
  }
  if (shot.figure && (!Number.isFinite(shot.figure.h) || shot.figure.h <= 0 ||
      !Number.isFinite(shot.figure.x) || !Number.isFinite(shot.figure.y))) {
    throw new Error(shot.id + ' figure needs x, y and positive h.');
  }
  const props = [...(shot.props ?? [])];
  if (shot.fallingFiles) {
    const gag = shot.fallingFiles;
    if (!Number.isInteger(gag.count) || gag.count < 1 || gag.count > 30 || !gag.art?.length) {
      throw new Error(shot.id + ' fallingFiles needs 1–30 files and at least one artwork key.');
    }
    props.push(...fallingFiles(gag));
  }
  for (const item of props) {
    assertArt(config.art, item.art, shot.id);
    if (!Number.isFinite(item.w) || item.w <= 0 || !Number.isFinite(item.x) || !Number.isFinite(item.y)) {
      throw new Error(shot.id + ' props need x, y and positive w.');
    }
  }
  const defaultCues = shot.say ? [{ at: voice?.delay ?? 0, text: shot.say }] : [];
  const cues = shot.captions ?? defaultCues;
  const captions = cues.map((cue, i) => {
    const until = cue.until ?? cues[i + 1]?.at ?? second(frames);
    if (!(cue.at >= 0 && cue.at < until && until <= second(frames) + 0.001) ||
        (i && cue.at <= cues[i - 1].at) || !cue.text?.trim() || cue.text.split('\n').length > 2) {
      throw new Error(shot.id + ' captions must be timed, ordered and at most two lines each.');
    }
    return { ...cue, until };
  });

  let media;
  if (shot.mode === 'product') {
    const recording = shot.media;
    if (!recording?.src) throw new Error(shot.id + ' needs media.src.');
    const file = fileAt(recording.src);
    if (!videos.has(file)) videos.set(file, probeVideo(file));
    const meta = videos.get(file);
    const box = mediaBox(config.format, recording.window);
    const canvasRatio = box.ratio;
    const fullHeight = Math.min(meta.height, Math.floor(meta.width / canvasRatio));
    const autoWidth = Math.floor(fullHeight * canvasRatio);
    const autoCrop = [Math.floor((meta.width - autoWidth) / 2), Math.floor((meta.height - fullHeight) / 2), autoWidth, fullHeight];
    const crop = recording.crop ?? autoCrop;
    const [x, y, w, h] = crop;
    if (crop.length !== 4 || crop.some(n => !Number.isInteger(n) || n < 0) || w < 20 || h < 20 ||
        x + w > meta.width || y + h > meta.height || Math.abs(w / h - canvasRatio) > 0.004) {
      throw new Error(shot.id + (config.format === 'landscape'
        ? ' needs a crop [x, y, width, height] inside the recording, in the shape of the canvas or of media.window.'
        : ' needs a 9:16 crop [x, y, width, height] inside the recording.'));
    }
    const at = recording.at ?? 0;
    if (at < 0 || at + second(frames) > meta.seconds + 0.035) {
      throw new Error(shot.id + ' needs enough recording after media.at (' + meta.seconds + 's available).');
    }
    media = { src: recording.src, at, crop, width: meta.width, height: meta.height, ...(box.window && { window: box.window }) };
  }
  const geometry = stage.geometry(config);
  return {
    scene: {
      ...shot, frames, start: second(startFrame), seconds: second(frames),
      media, props, captions, mouth: mouthTrack(voice, frames),
      captionX: shot.captionX ?? geometry.captionX, captionY: shot.captionY ?? geometry.captionY, captionSize: shot.captionSize ?? 68,
    },
    voice,
  };
}

function sound(mix, time, kind, gain) {
  const settings = { flick: [0.22, 0.06], tap: [0.12, 0.08], thump: [0.21, 0.12] };
  if (!Object.hasOwn(settings, kind)) throw new Error('Unknown sound: ' + kind);
  const [duration, volume] = settings[kind];
  const start = Math.round(time * rate);
  let seed = 91 + start;
  let slow = 0;
  for (let i = 0; i < duration * rate && start + i < mix.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = seed / 4294967296 * 2 - 1;
    slow += (noise - slow) * 0.16;
    const t = i / rate;
    const progress = t / duration;
    const flutter = (noise * 0.22 + slow * 0.78) * Math.sin(progress * Math.PI) ** 2;
    const knock = (Math.sin(2 * Math.PI * (132 * t - 150 * t * t)) * 0.75 + noise * 0.25) *
      (1 - Math.exp(-1700 * t)) * Math.exp(-28 * t);
    mix[start + i] += volume * gain * (kind === 'flick' ? flutter : kind === 'thump' ? knock : knock * 0.48 + flutter * 0.45);
  }
}

function mixShot(mix, { scene, voice }, gain = 1) {
  if (voice) {
    const at = Math.round((scene.start + voice.delay) * rate);
    voice.samples.forEach((sample, i) => { mix[at + i] += sample * gain; });
  }
  for (const effect of scene.sound ?? []) {
    if (effect.at < 0 || effect.at >= scene.seconds) throw new Error(scene.id + ' has a sound outside its scene.');
    sound(mix, scene.start + effect.at, effect.kind, (effect.gain ?? 1) * gain);
  }
}

function writeNarrationMix(parts, duration, output) {
  const folder = path.dirname(output);
  fs.mkdirSync(folder, { recursive: true });
  const mix = new Float32Array(Math.round(duration * rate));
  parts.forEach(part => mixShot(mix, part));
  const audible = parts.some(({ scene, voice }) => voice || scene.sound?.length);
  const work = fs.mkdtempSync(path.join(folder, 'audio-'));
  const raw = path.join(work, 'mix.f32');
  fs.writeFileSync(raw, Buffer.from(mix.buffer));
  const input = ['-nostdin', '-y', '-f', 'f32le', '-ar', String(rate), '-ac', '1', '-i', raw];
  const target = 'loudnorm=I=-16:TP=-1.5:LRA=11';
  try {
    let filter = '';
    if (audible) {
      const { stderr } = command('ffmpeg', ['-hide_banner', '-nostats', ...input,
        '-af', target + ':print_format=json', '-f', 'null', '-']);
      const match = stderr.toString().match(/\{\s*"input_i"\s*:[\s\S]+?\}/);
      if (!match) throw new Error('FFmpeg did not return loudness measurements.');
      const measured = JSON.parse(match[0]);
      if (Number.isFinite(Number(measured.input_i))) {
        filter = [target, 'linear=true', `measured_I=${measured.input_i}`, `measured_TP=${measured.input_tp}`,
          `measured_LRA=${measured.input_lra}`, `measured_thresh=${measured.input_thresh}`, `offset=${measured.target_offset}`].join(':');
      }
    }
    const wav = path.join(work, 'mix.wav');
    command('ffmpeg', ['-v', 'error', ...input, ...(filter ? ['-af', filter] : []),
      '-ar', String(rate), '-ac', '1', '-c:a', 'pcm_s16le', wav]);
    fs.renameSync(wav, output);
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

function readMixSamples(file) {
  const { stdout } = command('ffmpeg', ['-nostdin', '-v', 'error', '-i', file,
    '-map', '0:a:0', '-ar', String(rate), '-ac', '1', '-f', 'f32le', 'pipe:1']);
  return new Float32Array(stdout.buffer, stdout.byteOffset, stdout.length / 4);
}

function placeMasteredAudio(mix, { file, slices, headroomDb = 0 }) {
  if (!Array.isArray(slices) || !slices.length) throw new Error('masteredAudio needs a slices array.');
  if (!Number.isFinite(headroomDb) || headroomDb < 0) throw new Error('masteredAudio.headroomDb must be a non-negative number.');
  const gain = 10 ** (-headroomDb / 20);
  const source = readMixSamples(fileAt(file));
  let usedUntil = 0;
  for (const slice of slices) {
    const [from, to, at] = [slice.from, slice.to, slice.time].map(seconds => Math.round(seconds * rate));
    if (!Number.isFinite(from) || !Number.isFinite(to) || !Number.isFinite(at) ||
        from < 0 || to <= from || to > source.length || at < usedUntil || at + to - from > mix.length) {
      throw new Error('masteredAudio slices must be in order, non-overlapping and inside the audio and cut.');
    }
    const samples = source.subarray(from, to);
    mix.set(headroomDb ? samples.map(sample => sample * gain) : samples, at);
    usedUntil = at + to - from;
  }
}

function replaceMasteredShots(mix, parts, { replacements = [], headroomDb = 0 }) {
  if (!Array.isArray(replacements)) throw new Error('masteredAudio.replacements must be an array.');
  const edited = new Set();
  for (const { id, gain = 1, peakDb } of replacements) {
    const part = parts.find(({ scene }) => scene.id === id);
    if (!part?.voice || edited.has(id) || !Number.isFinite(gain) || gain < 0) {
      throw new Error('Each replacement needs a unique spoken shot and a non-negative gain: ' + id);
    }
    edited.add(id);
    const start = Math.round(part.scene.start * rate);
    const end = start + Math.round(part.scene.seconds * rate);
    const samples = mix.subarray(start, end);
    samples.fill(0);
    mixShot(mix.subarray(0, end), part, gain * 10 ** (-headroomDb / 20));
    if (peakDb !== undefined) {
      if (!Number.isFinite(peakDb) || peakDb > 0 || peakDb < -24) throw new Error('Invalid replacement peakDb: ' + id);
      const ceiling = 10 ** (peakDb / 20);
      const filter = `aresample=192000,alimiter=limit=${ceiling}:attack=5:release=45:level=false:latency=true,aresample=${rate}`;
      const { stdout } = command('ffmpeg', ['-nostdin', '-v', 'error', '-f', 'f32le', '-ar', String(rate),
        '-ac', '1', '-i', 'pipe:0', '-af', filter, '-f', 'f32le', 'pipe:1'],
      { input: Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength) });
      if (stdout.byteLength !== samples.byteLength) throw new Error('Replacement peak processing changed the duration: ' + id);
      samples.set(new Float32Array(stdout.buffer, stdout.byteOffset, stdout.length / 4));
    }
  }
}

function writeMix(parts, duration, output, { masteredAudio, sfx = [] }) {
  if (!Array.isArray(sfx)) throw new Error('sfx must be an array of file, time and gain entries.');
  if (!masteredAudio && !sfx.length) return writeNarrationMix(parts, duration, output);
  const folder = path.dirname(output);
  fs.mkdirSync(folder, { recursive: true });
  const work = fs.mkdtempSync(path.join(folder, 'sound-'));
  try {
    const mix = new Float32Array(Math.round(duration * rate));
    if (masteredAudio) {
      placeMasteredAudio(mix, masteredAudio);
      replaceMasteredShots(mix, parts, masteredAudio);
    } else {
      const voiceMix = path.join(work, 'narration.wav');
      writeNarrationMix(parts, duration, voiceMix);
      mix.set(readMixSamples(voiceMix).subarray(0, mix.length));
    }
    // Layer sound effects after setting the narration level.
    for (const { file, time, gain = 1 } of sfx) {
      if (!Number.isFinite(time) || time < 0 || time >= duration || !Number.isFinite(gain) || gain < 0) {
        throw new Error('Each sfx entry needs a time inside the cut and a non-negative gain: ' + file);
      }
      const samples = readMixSamples(fileAt(file));
      const at = Math.round(time * rate);
      const count = Math.min(samples.length, mix.length - at);
      for (let i = 0; i < count; i++) mix[at + i] += samples[i] * gain;
    }
    if (mix.some(sample => Math.abs(sample) > 1)) {
      throw new Error('The final PCM mix clips. Lower the sound effect gains.');
    }
    const wav = path.join(work, 'mix.wav');
    command('ffmpeg', ['-nostdin', '-v', 'error', '-f', 'f32le', '-ar', String(rate), '-ac', '1',
      '-i', 'pipe:0', '-c:a', 'pcm_s16le', wav], { input: Buffer.from(mix.buffer) });
    fs.renameSync(wav, output);
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

// Optional: "mouthFit": "contain" draws each mouth cel in its own proportions inside the pose's mouth box instead of
// stretching it to the box; "mouthScale": [small, open, round] sizes them relative to that fit. Without mouthFit the
// plan carries neither key and the drawing is what it always was.
export function mouthFit({ mouthFit: fit, mouthScale: scale }) {
  if (fit === undefined && scale === undefined) return {};
  if (fit !== 'stretch' && fit !== 'contain') throw new Error('mouthFit must be "stretch" or "contain".');
  if (scale !== undefined && (fit !== 'contain' || !Array.isArray(scale) || scale.length !== 3 ||
      scale.some(n => !Number.isFinite(n) || n <= 0))) {
    throw new Error('mouthScale needs mouthFit "contain" and three positive numbers (small, open, round).');
  }
  return { mouthFit: fit, ...(scale && { mouthScale: scale }) };
}

function vendorGsap() {
  return createRequire(import.meta.url).resolve('gsap/dist/gsap.min.js');
}

function writeProject(plan) {
  const script = name => fs.readFileSync(path.join(root, 'scripts', name), 'utf8');
  const videos = plan.scenes.filter(scene => scene.media).map(scene => {
    const m = scene.media;
    const [x, y, w, h] = m.crop;
    const [boxX, boxY, boxW, boxH] = m.window ?? [0, 0, plan.width, plan.height];
    const scX = boxW / w;
    const scY = boxH / h;
    const style = `left:${cleanTime(boxX - x * scX)}px;top:${cleanTime(boxY - y * scY)}px;width:${cleanTime(m.width * scX)}px;height:${cleanTime(m.height * scY)}px`;
    return `  <video id="media-${scene.id}" class="screen clip" src="${esc(m.src)}" style="${style}" data-start="${scene.start}" data-duration="${scene.seconds}" data-media-start="${m.at}" data-track-index="1" preload="auto" muted playsinline data-layout-allow-overflow></video>`;
  });
  const tokens = {
    LANG: esc(plan.language), VIDEOS: videos.join('\n'),
    DURATION: plan.duration, PAPER: plan.theme.paper, FONT: esc(plan.font), WIDTH: plan.width, HEIGHT: plan.height,
    PRELOAD: Object.values(plan.art).map(src => `<link rel="preload" as="image" href="${esc(src)}">`).join('\n'),
  };
  const html = script('paper-stage.html').replace(/\{\{([A-Z]+)\}\}/g, (_, key) => tokens[key]);
  const target = path.join(root, 'assets/build');
  fs.mkdirSync(path.join(root, 'assets/vendor'), { recursive: true });
  fs.copyFileSync(vendorGsap(), path.join(root, 'assets/vendor/gsap.min.js'));
  fs.copyFileSync(path.join(root, 'scripts/stage.cjs'), path.join(root, 'assets/vendor/stage.js'));
  fs.writeFileSync(path.join(target, 'plan.json'), JSON.stringify(plan, null, 2) + '\n');
  fs.writeFileSync(path.join(target, 'plan.js'), 'window.paperStagePlan = ' + JSON.stringify(plan) + ';\n');
  fs.writeFileSync(path.join(root, 'index.html'), html);
}

export function build(configPath = path.join(root, 'template.json'), { renderMix } = {}) {
  const input = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  if (!input.shots?.length) throw new Error('List at least one shot in template.json.');
  const config = { art: {}, poses: {}, mouthCels: [], ...input };
  const format = stageFormat(config);
  const { width, height } = stage.geometry(format);
  for (const file of [config.font, ...Object.values(config.art)]) fileAt(file);
  Object.entries(config.poses).forEach(([name, pose]) => {
    for (const key of ['art', 'talk', 'blink']) {
      if (pose[key]) assertArt(config.art, pose[key], name);
    }
    if (!pose.art) throw new Error(name + ' needs pose.art.');
    if (pose.mouthFrames !== undefined) {
      if (!Array.isArray(pose.mouthFrames) || pose.mouthFrames.length !== 3) {
        throw new Error(name + ' mouthFrames must list the small, open and round registered images.');
      }
      pose.mouthFrames.forEach(frame => assertArt(config.art, frame, name));
    }
  });
  config.mouthCels.forEach(name => assertArt(config.art, name, 'mouthCels'));
  const ids = new Set();
  const parts = [];
  const videos = new Map();
  let frames = 0;
  for (const shot of config.shots) {
    if (!/^[a-z0-9-]+$/.test(shot.id ?? '') || ids.has(shot.id) || shot.id === 'end-card') {
      throw new Error('Shot ids must be unique lowercase letters, digits or hyphens: ' + shot.id);
    }
    ids.add(shot.id);
    const part = prepareShot(shot, frames, config, videos);
    parts.push(part);
    frames += part.scene.frames;
  }
  if (config.endCard) {
    const end = config.endCard;
    if (!end.name || !(end.seconds >= 1)) throw new Error('The end card needs a name and at least one second.');
    for (const name of [end.logo, end.background].filter(Boolean)) assertArt(config.art, name, 'endCard');
    const count = frame(end.seconds);
    parts.push({ scene: { ...end, id: 'end-card', mode: 'end-card', start: second(frames), frames: count, seconds: second(count) } });
    frames += count;
  }
  const theme = { paper: '#fbf7ec', captionPaper: '#fffaf0', ink: '#182b2c', accent: '#f2cf65',
    label: '人物為 AI 生成', ...config.theme };
  if (![theme.paper, theme.captionPaper, theme.ink, theme.accent].every(color => /^#[0-9a-f]{6}$/i.test(color))) {
    throw new Error('Theme colors must be six-digit hex values.');
  }
  // Output frame rate of the local MP4 export: 30 (default) or 60. Paper cels always change at paperFps.
  const fps = config.fps ?? 30;
  if (![30, 60].includes(fps)) throw new Error('fps must be 30 or 60.');
  const plan = {
    width, height, ...format, fps, paperFps, duration: second(frames), frames,
    language: config.language ?? 'zh-TW', font: config.font, theme, art: config.art,
    mouthCels: config.mouthCels, poses: config.poses, ...mouthFit(config),
    scenes: parts.map(({ scene, voice }) => ({
      ...scene, spoken: voice && {
        start: cleanTime(voice.delay), seconds: cleanTime(voice.seconds), in: voice.in, out: voice.out,
        mouthTiming: voice.words ? 'alignment' : 'envelope',
      },
    })),
  };
  writeMix(parts, plan.duration, renderMix ?? path.join(root, 'assets/build/mix.wav'), config);
  if (!renderMix) writeProject(plan);
  console.log(`Paper Stage · ${plan.duration}s · ${parts.length} shots`);
  return plan;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values } = parseArgs({ options: { config: { type: 'string' } } });
    build(values.config ? path.resolve(values.config) : undefined);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
