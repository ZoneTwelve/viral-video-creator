// Voice-over engine shared by the voice-driven templates (swap-list, feature-drop, prompt-anthem, notes-diff; keep the copies identical).
// Every spoken line becomes a cached text-to-speech clip (macOS say, or Qwen3-TTS through tools/tts) or the user's own
// recording. Lines are laid end to end, captions reveal word by word in step with them, and voice, sound effects and
// optional music are mixed into one track.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const imageTypes = ['.jpg', '.jpeg', '.png', '.webp', '.svg'], videoTypes = ['.mp4', '.mov', '.m4v', '.webm'], audioTypes = ['.mp3', '.m4a', '.wav', '.aac', '.aiff'];
export const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
export const fixed = value => Number(value).toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
const hash = value => createHash('sha1').update(JSON.stringify(value)).digest('hex').slice(0, 16);

export function asset(root, relative) {
  if (typeof relative !== 'string' || !relative || path.isAbsolute(relative)) throw new Error('Media paths must be relative to templates/' + path.basename(root) + ': ' + relative);
  const resolved = fs.realpathSync(path.resolve(root, relative));
  if (!resolved.startsWith(root + path.sep)) throw new Error('Media path leaves the template folder: ' + relative);
  return resolved;
}
export function probe(file) {
  const result = spawnSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file], { encoding: 'utf8' });
  if (result.error || result.status !== 0) throw new Error('ffprobe could not read ' + path.basename(file) + '.');
  const data = JSON.parse(result.stdout), video = data.streams.find(s => s.codec_type === 'video');
  return { seconds: Number(video?.duration || data.format.duration), hasVideo: Boolean(video), width: video?.width, height: video?.height };
}

// voice.engine "say" (default) speaks with the macOS voice voice.speaker. "tts" runs tools/tts with either
// voice.instruct (a description of the voice) or voice.refAudio (a recording to clone, transcript in voice.refText or
// a .txt beside it), in voice.language (default auto) with voice.seed (default 1).
export function normalizeVoice(voice) {
  const engine = voice.engine || 'say';
  if (!['say', 'tts'].includes(engine)) throw new Error('voice.engine must be say (macOS) or tts (tools/tts).');
  if (engine === 'tts') {
    if (Boolean(voice.instruct) === Boolean(voice.refAudio)) throw new Error('voice.engine tts needs voice.instruct (a voice description) or voice.refAudio (a recording to clone), not both.');
    if (voice.instruct !== undefined && (typeof voice.instruct !== 'string' || voice.instruct.length > 300)) throw new Error('voice.instruct must be text up to 300 characters.');
    if (voice.refAudio !== undefined && !audioTypes.includes(path.extname(String(voice.refAudio)).toLowerCase())) throw new Error('voice.refAudio must be an audio file.');
    if (voice.refText !== undefined && typeof voice.refText !== 'string') throw new Error('voice.refText must be the transcript of voice.refAudio.');
    if (voice.language !== undefined && !/^[a-z]{2,12}$/.test(voice.language)) throw new Error('voice.language must be auto, chinese, english, japanese, …');
    if (voice.seed !== undefined && !Number.isInteger(voice.seed)) throw new Error('voice.seed must be an integer.');
  } else if (typeof voice.speaker !== 'string' || !/^[\w ().-]{1,40}$/.test(voice.speaker)) throw new Error('voice.speaker must be a macOS voice name, e.g. Samantha, Daniel or Meijia.');
  if (!Number.isInteger(voice.rate) || voice.rate < 90 || voice.rate > 320) throw new Error('voice.rate must be 90–320 words per minute.');
  if (!Number.isFinite(voice.gap) || voice.gap < 0 || voice.gap > 2) throw new Error('voice.gap must be 0–2 seconds.');
  if (!Number.isFinite(voice.volume) || voice.volume < 0 || voice.volume > 3) throw new Error('voice.volume must be 0–3.');
  if (voice.tempo !== undefined && (!Number.isFinite(voice.tempo) || voice.tempo < 0.8 || voice.tempo > 1.3)) throw new Error('voice.tempo must be 0.8–1.3.');
}

// A line is "text with {highlights}" or { text, speak, audio, mood }:
// speak overrides the pronunciation (captions keep text) and audio points at the user's own recording of the line.
export function lines(value, where, moods = []) {
  const list = value === undefined || value === '' ? [] : Array.isArray(value) ? value : [value];
  return list.map((item, i) => {
    const line = typeof item === 'string' ? { text: item } : { ...item };
    const label = where + (list.length > 1 ? '[' + i + ']' : '');
    if (typeof line.text !== 'string' || !line.text.trim() || line.text.length > 220) throw new Error(label + ' needs text up to 220 characters.');
    if (line.speak !== undefined && (typeof line.speak !== 'string' || !line.speak.trim())) throw new Error(label + '.speak must be text.');
    if (line.audio !== undefined && !audioTypes.concat(videoTypes).includes(path.extname(String(line.audio)).toLowerCase())) throw new Error(label + '.audio must be an audio file.');
    if (line.mood !== undefined && !moods.includes(line.mood)) throw new Error(label + '.mood must be one of ' + moods.join(', ') + '.');
    return line;
  });
}
export const spoken = line => (line.speak || line.text).replace(/[{}]/g, '').trim();

// One line of speech: the recording when given, otherwise text-to-speech cached under assets/voice/ (gitignored).
// A tools/tts clip that is not cached yet comes back pending, with a placeholder length, for synthesize() to make.
export function speech(root, line, voice) {
  if (line.audio) return { file: line.audio, seconds: probe(asset(root, line.audio)).seconds };
  const text = spoken(line), tts = voice.engine === 'tts';
  const key = tts ? ['tts', voice.instruct || voice.refAudio, voice.refAudio ? fs.statSync(asset(root, voice.refAudio)).mtimeMs : 0, voice.refText || '', voice.language || 'auto', voice.seed ?? 1, text] : [voice.speaker, voice.rate, text];
  const relative = 'assets/voice/' + hash(key) + '.m4a', target = path.join(root, relative);
  if (!fs.existsSync(target)) {
    if (tts) return { file: relative, seconds: 1, pending: text };
    const work = fs.mkdtempSync(path.join(os.tmpdir(), 'voiceover-')), aiff = path.join(work, 'line.aiff');
    try {
      const say = spawnSync('say', ['-v', voice.speaker, '-r', String(voice.rate), '-o', aiff, text], { encoding: 'utf8' });
      if (say.error || say.status !== 0) throw new Error('macOS text-to-speech failed (voice "' + voice.speaker + '"). Give the line an audio recording instead. ' + (say.stderr || say.error?.message || ''));
      encode(aiff, target, text);
    } finally { fs.rmSync(work, { recursive: true, force: true }); }
  }
  return { file: relative, seconds: probe(target).seconds };
}
// Silence at both ends is trimmed so captions and cuts can be timed from the clip length.
function encode(input, target, text) {
  const trim = 'silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.03';
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const result = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', input, '-af', trim + ',areverse,' + trim + ',areverse,loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '160k', target + '.tmp.m4a']);
  if (result.error || result.status !== 0) throw new Error('ffmpeg could not encode the voice line: ' + text);
  fs.renameSync(target + '.tmp.m4a', target);
}
// tools/tts loads a 3.8 GB model, so every pending line of a build is generated in one batch; the caller then builds
// again with every clip cached and timed.
export function synthesize(root, voice, pending) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'voiceover-')), jobs = path.join(work, 'jobs.json');
  try {
    fs.writeFileSync(jobs, JSON.stringify(pending.map((p, i) => ({ text: p.text, output: i + '.wav' }))));
    const args = [path.join(root, '../../scripts/tts.mjs'), '--jobs', jobs, '--language', voice.language || 'auto', '--seed', String(voice.seed ?? 1)];
    if (voice.instruct) args.push('--instruct', voice.instruct);
    else args.push('--ref-audio', asset(root, voice.refAudio), ...(voice.refText ? ['--ref-text', voice.refText] : []));
    console.log('Generating ' + pending.length + ' voice lines with tools/tts…');
    const result = spawnSync(process.execPath, args, { stdio: 'inherit' });
    if (result.error || result.status !== 0) throw new Error('tools/tts could not generate the voice lines (pnpm setup:aligner installs its environment).');
    pending.forEach((p, i) => encode(path.join(work, i + '.wav'), path.join(root, p.file), p.text));
  } finally { fs.rmSync(work, { recursive: true, force: true }); }
}

// Lays lines end to end. Each spoken line records where it starts and how long it lasts.
export class Narration {
  constructor(root, voice) { this.root = root; this.voice = voice; this.t = 0; this.spoken = []; this.effects = []; this.pending = []; }
  wait(seconds) { this.t += seconds; return this.t; }
  say(line, extra = {}) {
    // voice.tempo speeds every line up (or down) in the mix, so cached clips are reused and timing follows the new length.
    const { file, seconds: raw, pending } = speech(this.root, line, this.voice), seconds = raw / (this.voice.tempo || 1);
    if (pending) this.pending.push({ text: pending, file });
    const entry = { ...line, ...extra, file, start: this.t, seconds, end: this.t + seconds };
    this.spoken.push(entry);
    this.t = entry.end + this.voice.gap;
    return entry;
  }
  sound(name, at, volume = 1) { if (!(name in effects)) throw new Error('Unknown sound ' + name); this.effects.push({ name, at, volume }); }
}

// Synthesised interface sounds (no samples to license), generated once into assets/voice/.
const effects = {
  pop: "aevalsrc='0.5*sin(2*PI*(1250-800*t/0.09)*t)*exp(-t*36)':s=48000:d=0.11",
  whoosh: 'anoisesrc=d=0.34:c=pink:a=0.32:r=48000,highpass=f=700,lowpass=f=5200,afade=t=in:d=0.14,afade=t=out:st=0.14:d=0.2',
  type: "aevalsrc='0.2*sin(2*PI*2500*t)*exp(-mod(t,0.065)*130)':s=48000:d=0.45",
  thud: "aevalsrc='0.95*sin(2*PI*(170-90*t/0.24)*t)*exp(-t*15)':s=48000:d=0.26",
  ding: "aevalsrc='0.32*(sin(2*PI*1320*t)+0.5*sin(2*PI*1980*t))*exp(-t*6)':s=48000:d=0.6",
  tick: "aevalsrc='0.22*sin(2*PI*1900*t)*exp(-t*90)':s=48000:d=0.05",
  // A crisp mouse click: a bright transient plus a very short noise snap.
  click: "aevalsrc='0.5*sin(2*PI*3800*t)*exp(-t*380)+0.32*(2*random(0)-1)*exp(-t*900)':s=48000:d=0.04",
  // A quick mouth inhale between lines: pink noise through the formants of a whispered "ah", swelling then cut short.
  breath: 'anoisesrc=d=0.34:c=pink:a=0.6:r=48000,highpass=f=380,lowpass=f=4200,equalizer=f=820:t=q:w=2:g=7,equalizer=f=1250:t=q:w=2.5:g=6,equalizer=f=2600:t=q:w=3:g=4,afade=t=in:curve=qsin:d=0.22,afade=t=out:curve=exp:st=0.24:d=0.1'
};
function effect(root, name) {
  const relative = 'assets/voice/sfx-' + name + '-' + hash(effects[name]).slice(0, 8) + '.wav', target = path.join(root, relative);
  if (!fs.existsSync(target)) {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const result = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', effects[name], '-ac', '1', target]);
    if (result.error || result.status !== 0) throw new Error('ffmpeg could not generate the ' + name + ' sound.');
  }
  return relative;
}

// Voice, sound effects and looping background music in one file, cached by its inputs.
export function mixdown(narration, duration, { sfx = true, music = {} } = {}) {
  if (narration.pending.length) throw new Error('Voice lines are waiting for tools/tts: synthesize() them and build again.');
  const root = narration.root;
  const parts = narration.spoken.map(s => ({ file: s.file, at: s.start, volume: narration.voice.volume, tempo: narration.voice.tempo || 1 }));
  if (sfx) for (const e of narration.effects) parts.push({ file: effect(root, e.name), at: e.at, volume: 0.55 * e.volume });
  if (!parts.length) return null;
  const stamp = file => fs.statSync(asset(root, file)).mtimeMs;
  const relative = 'assets/voice/mix-' + hash([parts.map(p => [p.file, stamp(p.file), p.at.toFixed(3), p.volume, ...(p.tempo && p.tempo !== 1 ? [p.tempo] : [])]), duration.toFixed(3), music.file ? [music.file, stamp(music.file), music.volume] : null]) + '.m4a';
  const target = path.join(root, relative);
  if (fs.existsSync(target)) return relative;
  // Every input and the padding are bounded (-t, apad=whole_dur): with an endless stream in the graph, ffmpeg 8
  // can keep spinning after the mix is written and ignore SIGTERM.
  const args = ['-nostdin', '-v', 'error', '-y'], chains = [], labels = [];
  parts.forEach((p, i) => {
    args.push('-i', asset(root, p.file));
    const ms = Math.max(0, Math.round(p.at * 1000));
    chains.push(`[${i}:a]aresample=48000,aformat=channel_layouts=stereo,${p.tempo && p.tempo !== 1 ? 'atempo=' + p.tempo + ',' : ''}volume=${p.volume.toFixed(3)},adelay=${ms}|${ms}[a${i}]`);
    labels.push(`[a${i}]`);
  });
  if (music.file) {
    // Cap the endless loop at the mix length: an unbounded looped input can keep ffmpeg spinning after the mix is done.
    args.push('-stream_loop', '-1', '-t', duration.toFixed(3), '-i', asset(root, music.file));
    const fade = Math.max(0, duration - 1.2).toFixed(3);
    chains.push(`[${parts.length}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:${duration.toFixed(3)},volume=${music.volume},afade=t=out:st=${fade}:d=1.2[m]`);
    labels.push('[m]');
  }
  chains.push(`${labels.join('')}amix=inputs=${labels.length}:normalize=0:dropout_transition=0,alimiter=limit=0.95,apad=whole_dur=${duration.toFixed(3)},atrim=0:${duration.toFixed(3)}[out]`);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const result = spawnSync('ffmpeg', [...args, '-filter_complex', chains.join(';'), '-map', '[out]', '-t', duration.toFixed(3), '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', target + '.tmp.m4a'], { encoding: 'utf8' });
  if (result.error || result.status !== 0) throw new Error('ffmpeg could not mix the soundtrack. ' + (result.stderr || ''));
  fs.renameSync(target + '.tmp.m4a', target);
  return relative;
}

// Caption text → tokens. {Highlights} stay whole; CJK characters reveal one at a time; other text reveals word by word.
// CJK tokens carry a phrase number `g` (a word plus the kana, particle, punctuation or counter after it) so lines wrap
// between phrases, never inside one.
const cjk = '\\u2e80-\\u2fff\\u3000-\\u303f\\u3040-\\u30ff\\u3400-\\u9fff\\uf900-\\ufaff\\uff00-\\uffef';
const pieces = new RegExp(`[${cjk}]|[^\\s${cjk}]+|\\s+`, 'g'), isCjk = new RegExp(`[${cjk}]`);
const words = new Intl.Segmenter('ja', { granularity: 'word' }), kana = /^[\u3040-\u309f]+$/, number = /^[0-9０-９][0-9０-９.,]*$/, mark = /^\p{P}+$/u, opening = /^[\p{Ps}\p{Pi}]+$/u;
const particle = /^[的了吗呢吧啊着过地得么]$/;
const plain = (text, out) => { for (const [piece] of text.matchAll(pieces)) out.push(/^\s+$/.test(piece) ? { space: true } : { text: piece }); };
export function tokens(text) {
  const out = [];
  let g = 0;
  for (const part of text.split(/(\{[^{}]*\})/)) {
    if (!part) continue;
    if (part.startsWith('{') && part.endsWith('}')) { out.push({ text: part.slice(1, -1), hl: true }); continue; }
    if (!isCjk.test(part)) { plain(part, out); continue; }
    // Latin runs inside CJK text keep the word-by-word path; CJK segments join into phrases.
    let size = 0, started = false, closed = true, hold = false, afterNumber = false, latin = '';
    for (const { segment } of words.segment(part)) {
      // Punctuation here belongs to the CJK text, including the curly quotes Chinese uses (“”).
      const num = number.test(segment), n = [...segment].length, punct = mark.test(segment), opens = opening.test(segment);
      if (!num && !punct && !isCjk.test(segment)) { latin += segment; continue; }
      if (latin) { plain(latin, out); latin = ''; closed = true; hold = false; afterNumber = false; }
      // An opening bracket starts the next phrase; other punctuation ends the one before it.
      const attach = hold || (started && punct && !opens) || (!closed && (afterNumber || particle.test(segment) || (kana.test(segment) && size < 8)));
      if (!attach) { g++; size = 0; started = true; }
      for (const [piece] of segment.matchAll(pieces)) out.push({ text: piece, g });
      size += n; hold = opens; closed = punct && !opens; afterNumber = num;
    }
    if (latin) plain(latin, out);
  }
  return out;
}
// When each token appears: its share of the line's characters (CJK characters weigh more), across most of the clip.
export function revealTimes(list, start, seconds) {
  const weight = t => t.space ? 0 : [...t.text].reduce((sum, ch) => sum + (isCjk.test(ch) ? 2.6 : 1), 0) + 0.6;
  const total = list.reduce((sum, t) => sum + weight(t), 0) || 1;
  let before = 0;
  return list.map(t => { const at = start + seconds * 0.9 * before / total; before += weight(t); return at; });
}
// Caption HTML for one spoken line, plus the reveal events for the timeline.
export function caption(id, line, className) {
  const list = tokens(line.text), times = revealTimes(list, line.start, line.seconds), reveals = [];
  let html = '', n = 0, open = false, group;
  const punctuation = /^\p{P}+$/u, close = () => { if (open) html += '</span>'; open = false; group = undefined; };
  list.forEach((t, i) => {
    if (t.space) { close(); html += ' '; return; }
    // Punctuation right after a highlight stays on its line ("{prototype}," never wraps before the comma); so does CJK
    // punctuation right after a Latin word inside CJK text ("Reddit、" never wraps before the 、).
    const glue = (t.hl || t.g === undefined) && list[i + 1] && !list[i + 1].space && punctuation.test(list[i + 1].text);
    if (glue) { close(); html += '<span class="nw">'; open = 'glue'; }
    else if (open !== 'glue' && t.g !== group) { close(); if (t.g !== undefined) { html += '<span class="nw">'; open = 'phrase'; group = t.g; } }
    const wid = id + '-' + n++;
    html += '<span id="' + wid + '" class="w' + (t.hl ? ' hl' : '') + '">' + esc(t.text) + '</span>';
    if (open === 'glue' && !glue) close();
    reveals.push({ id: wid, t: Number(times[i].toFixed(3)), hl: Boolean(t.hl) });
  });
  close();
  return { html: '<span class="cap-text">' + html + '</span>', reveals, className };
}
// "Every one is {free}" → HTML with the braced words wrapped in a marker span.
export function marked(text, cls = 'mark') {
  return esc(text).replace(/\{([^{}]+)\}/g, '<span class="' + cls + '">$1</span>');
}
