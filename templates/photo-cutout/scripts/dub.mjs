#!/usr/bin/env node
// Builds one narration track in another language for a finished cut, without touching the picture. Each line is a
// recorded or synthesised file that has to fit a slot of scenes: it starts where the slot's first scene starts and may
// not run past the slot's last scene. The track is levelled to −16 LUFS and written into the inputs folder; point the
// config's `narration` at it (build.mjs then plays it instead of the scenes' own voices).
// Usage: node scripts/dub.mjs --config <config.json> --lines <lines.json> --output narration/en.wav [--tempo 1.08]
//        … --flow [--limit s20] [--lag 1.2]   lines may start late (after the line before) and run through the pauses;
//        --tighten 0.15 caps the pauses inside each line at that many seconds before fitting.
//        one tempo for the whole track, at most 1.05× unless --tempo says otherwise; speech must end by the end of --limit.
// lines.json: [{ "from": "s02", "to": "s04", "file": "/abs/or/relative/to/lines.json/02.wav" }, …]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { readConfig, root } from './build.mjs';

function run(command, args) {
  const result = spawnSync(command, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (result.error || result.status !== 0) throw new Error(`${command} failed: ${(result.stderr || result.stdout || result.error?.message || '').trim().slice(-800)}`);
  return result.stdout + result.stderr;
}
// Where the voice starts and stops inside a file, so leading and trailing silence does not count against the slot.
function speech(file) {
  const total = Number(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).trim());
  const log = run('ffmpeg', ['-hide_banner', '-i', file, '-af', 'silencedetect=n=-40dB:d=0.08', '-f', 'null', '-']);
  const starts = [...log.matchAll(/silence_start: ([\d.]+)/g)].map(m => Number(m[1])), ends = [...log.matchAll(/silence_end: ([\d.]+)/g)].map(m => Number(m[1]));
  const head = starts[0] !== undefined && starts[0] < 0.02 && ends[0] !== undefined ? ends[0] : 0;
  const tail = starts.length && (ends.length < starts.length || ends.at(-1) >= total - 0.02) ? starts.at(-1) : total;
  return { from: Math.max(0, head - 0.02), to: Math.min(total, tail + 0.06) };
}

export function dub(config, lines, base, output, { maxTempo = 1.08, lead = 0.04, flow = false, maxLag = 1.2, gap = 0.12, limit, tighten = 0 } = {}) {
  const work = tighten ? fs.mkdtempSync(path.join(os.tmpdir(), 'photo-cutout-dub-')) : '';
  let cursor = 0;
  const scenes = config.scenes.map(scene => { const timed = { id: scene.id, at: cursor, end: cursor + scene.seconds }; cursor += scene.seconds; return timed; });
  const total = cursor + (config.end ? config.end.seconds : 0);
  const items = lines.map((line, n) => {
    const first = scenes.find(s => s.id === line.from), last = scenes.find(s => s.id === (line.to || line.from));
    if (!first || !last) throw new Error(`lines[${n}]: unknown scene ${line.from} / ${line.to}.`);
    let file = path.resolve(base, line.file);
    // Tightening shortens the pauses inside a line to `tighten` seconds, the way the picture's own edit drops pauses.
    if (tighten) { const tight = path.join(work, n + '.wav'); run('ffmpeg', ['-v', 'error', '-y', '-i', file, '-af', `silenceremove=stop_periods=-1:stop_duration=${tighten + 0.06}:stop_threshold=-40dB:stop_silence=${tighten}`, tight]); file = tight; }
    const voice = speech(file);
    return { line, file, voice, length: voice.to - voice.from, slotStart: first.at + lead, slotEnd: last.end };
  });
  // Slot mode: every line starts at its slot and must end inside it. Flow mode: a line starts at its slot or as soon as
  // the one before it has finished, runs through the pauses, and the whole narration shares one small tempo change.
  let tempo = 1, placed;
  const stop = limit ? scenes.find(s => s.id === limit)?.end : items.at(-1).slotEnd;
  if (limit && stop === undefined) throw new Error(`limit: unknown scene ${limit}.`);
  const place = t => { let free = 0; return items.map(item => { const start = flow ? Math.max(item.slotStart, free) : item.slotStart, length = item.length / (flow ? t : Math.max(1, item.length / (item.slotEnd - item.slotStart))); free = start + length + gap; return { ...item, start, end: start + length, tempo: item.length / length, lag: start - item.slotStart }; }); };
  const fits = rows => flow ? rows.every(r => r.lag <= maxLag + 1e-6) && rows.at(-1).end <= stop + 1e-6 : rows.every(r => r.tempo <= maxTempo + 1e-6);
  for (tempo = 1; ; tempo = Number((tempo + 0.01).toFixed(2))) { placed = place(tempo); if (fits(placed) || !flow || tempo >= maxTempo - 1e-6) break; }
  const report = placed.map(r => ({ from: r.line.from, to: r.line.to || r.line.from, slot: Number((r.slotEnd - r.slotStart).toFixed(2)), voice: Number(r.length.toFixed(2)), tempo: Number(r.tempo.toFixed(3)), start: Number(r.start.toFixed(2)), end: Number(r.end.toFixed(2)), lag: Number(r.lag.toFixed(2)) }));
  if (!fits(placed)) {
    const worst = flow ? placed.filter(r => r.lag > maxLag).map(r => `${r.line.from} starts ${r.lag.toFixed(2)} s late`).concat(placed.at(-1).end > stop ? [`the last line ends ${(placed.at(-1).end - stop).toFixed(2)} s after ${limit || 'its slot'}`] : [])
      : placed.filter(r => r.tempo > maxTempo).map(r => `${r.line.from}: ${r.length.toFixed(2)} s for a ${(r.slotEnd - r.slotStart).toFixed(2)} s slot`);
    const error = new Error(`The narration does not fit at ${maxTempo}×: ${worst.join('; ')}. Say less in those lines; do not speed them up further.`);
    error.report = report; throw error;
  }
  const inputs = [], filters = [], labels = [];
  placed.forEach((r, n) => {
    inputs.push('-i', r.file);
    filters.push(`[${n}:a]atrim=start=${r.voice.from.toFixed(3)}:end=${r.voice.to.toFixed(3)},asetpts=PTS-STARTPTS${r.tempo > 1.001 ? `,atempo=${r.tempo.toFixed(4)}` : ''},aresample=48000,aformat=channel_layouts=mono,afade=t=out:st=${Math.max(0, r.end - r.start - 0.03).toFixed(3)}:d=0.03,adelay=${Math.round(r.start * 1000)}[a${n}]`);
    labels.push(`[a${n}]`);
  });
  const target = path.join(root, 'assets/inputs', config.inputs, output);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  run('ffmpeg', ['-v', 'error', '-y', ...inputs, '-filter_complex', `${filters.join(';')};${labels.join('')}amix=inputs=${labels.length}:normalize=0,highpass=f=90,apad=whole_dur=${total},loudnorm=I=-16:TP=-1.5:LRA=11[out]`, '-map', '[out]', '-t', String(total), '-ar', '48000', target]);
  if (work) fs.rmSync(work, { recursive: true, force: true });
  return { target, total, report };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values } = parseArgs({ options: { config: { type: 'string' }, lines: { type: 'string' }, output: { type: 'string' }, tempo: { type: 'string' }, flow: { type: 'boolean' }, limit: { type: 'string' }, lag: { type: 'string' }, tighten: { type: 'string' }, gap: { type: 'string' } } });
    if (!values.lines || !values.output) throw new Error('Usage: node scripts/dub.mjs --config <config.json> --lines <lines.json> --output narration/<name>.wav [--tempo 1.08]');
    const config = readConfig(values.config ? path.resolve(values.config) : undefined), file = path.resolve(values.lines);
    const made = dub(config, JSON.parse(fs.readFileSync(file, 'utf8')), path.dirname(file), values.output, { maxTempo: values.tempo ? Number(values.tempo) : (values.flow ? 1.05 : 1.08), flow: Boolean(values.flow), limit: values.limit, maxLag: values.lag ? Number(values.lag) : 1.2, tighten: values.tighten ? Number(values.tighten) : 0, gap: values.gap ? Number(values.gap) : 0.12 });
    for (const row of made.report) console.log(`${row.from}${row.to !== row.from ? '–' + row.to : ''}: ${row.voice.toFixed(2)} s in ${row.slot.toFixed(2)} s${row.tempo > 1 ? ` (×${row.tempo})` : ''}, ${row.start}–${row.end}${row.lag > 0.005 ? `, starts ${row.lag} s late` : ''}`);
    console.log(`${path.relative(root, made.target)}: ${made.total.toFixed(2)} s. Set "narration": "${values.output}" in the config.`);
  } catch (error) { for (const row of error.report || []) console.error(`${row.from}: ${row.voice.toFixed(2)} s, ${row.start}–${row.end}, lag ${row.lag}`); console.error(error.message); process.exitCode = 1; }
}
