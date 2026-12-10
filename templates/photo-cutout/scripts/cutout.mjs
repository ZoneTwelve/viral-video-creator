#!/usr/bin/env node
// Turns a take or a photo into paper cut-outs of the person in it.
//   clip: a transparent WebM that replays the take at a low frame rate (the choppy "paper puppet" look), one cut-out
//         per frame, each with a white paper edge. Its timeline is the take's own, so a scene can start anywhere in it.
//   pose: one transparent PNG, from an image or from one moment of a video.
// The cutting is macOS Vision subject lifting (scripts/lift.swift): local, free, no model download.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const help = [
  'Usage: node scripts/cutout.mjs clip <take.mp4> <out.webm> [--fps 8] [--start s] [--end s] [--edge 9] [--height 1280]',
  '       node scripts/cutout.mjs pose <image | video> <out.png> [--at s] [--edge 9] [--height 1280]',
  'clip keeps the take\'s clock: second 3.2 of the WebM is second 3.2 of the take, also with --start / --end (the rest is empty).',
  '--edge is the paper edge in pixels of the cut-out (0 for none); --height scales the frames before cutting.'
].join('\n');

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...options });
  if (result.error || result.status !== 0) throw new Error(`${command} failed: ${(result.stderr || result.stdout || result.error?.message || '').trim().slice(-600)}`);
  return result.stdout;
}
// The Swift script is compiled once; running it as a script would recompile it for every call.
function lifter() {
  if (process.platform !== 'darwin') throw new Error('Cut-outs use macOS Vision subject lifting; on another system, provide transparent PNGs or WebMs yourself.');
  const source = path.join(root, 'scripts/lift.swift'), binary = path.join(root, '.cache/lift');
  if (!fs.existsSync(binary) || fs.statSync(binary).mtimeMs < fs.statSync(source).mtimeMs) {
    fs.mkdirSync(path.dirname(binary), { recursive: true });
    run('swiftc', ['-O', source, '-o', binary]);
  }
  return binary;
}
const seconds = file => Number(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).trim());

export function clip(input, output, { fps = 8, start = 0, end, edge = 9, height = 1280 } = {}) {
  const total = seconds(input), to = Math.min(end ?? total, total), work = fs.mkdtempSync(path.join(os.tmpdir(), 'photo-cutout-'));
  try {
    const frames = path.join(work, 'frames'), cut = path.join(work, 'cut');
    fs.mkdirSync(frames);
    // Frame n shows the take at n / fps, so the WebM and the take share one clock.
    run('ffmpeg', ['-v', 'error', '-y', '-i', input, '-vf', `fps=${fps},scale=-2:${height}`, '-start_number', '0', path.join(frames, '%05d.png')]);
    const first = Math.floor(start * fps), last = Math.ceil(to * fps);
    for (const name of fs.readdirSync(frames)) { const n = Number(name.slice(0, 5)); if (n < first || n > last) fs.rmSync(path.join(frames, name)); }
    run(lifter(), ['--edge', String(edge), '--folder', frames, cut]);
    // Frames outside the range are empty, so the numbering stays continuous.
    const names = fs.readdirSync(cut).sort(), blank = path.join(work, 'blank.png');
    const size = run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0:s=x', path.join(cut, names[0])]).trim();
    run('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=c=black@0:s=${size},format=rgba`, '-frames:v', '1', blank]);
    for (let n = 0; n < first; n++) fs.copyFileSync(blank, path.join(cut, String(n).padStart(5, '0') + '.png'));
    fs.mkdirSync(path.dirname(path.resolve(output)), { recursive: true });
    run('ffmpeg', ['-v', 'error', '-y', '-framerate', String(fps), '-start_number', '0', '-i', path.join(cut, '%05d.png'),
      '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-b:v', '0', '-crf', '24', '-g', '1', '-auto-alt-ref', '0', '-an', output]);
    return { frames: names.length, fps, from: first / fps, to: last / fps };
  } finally { fs.rmSync(work, { recursive: true, force: true }); }
}

export function pose(input, output, { at = 0, edge = 9, height = 1280 } = {}) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'photo-cutout-'));
  try {
    const frame = path.join(work, 'frame.png'), video = ['.mp4', '.mov', '.m4v', '.webm'].includes(path.extname(input).toLowerCase());
    run('ffmpeg', ['-v', 'error', '-y', ...(video ? ['-ss', String(at)] : []), '-i', input, '-frames:v', '1', '-vf', `scale=-2:${height}`, frame]);
    fs.mkdirSync(path.dirname(path.resolve(output)), { recursive: true });
    run(lifter(), ['--edge', String(edge), frame, output]);
  } finally { fs.rmSync(work, { recursive: true, force: true }); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values, positionals } = parseArgs({ allowPositionals: true, options: { fps: { type: 'string' }, start: { type: 'string' }, end: { type: 'string' }, at: { type: 'string' }, edge: { type: 'string' }, height: { type: 'string' } } });
    const [command, input, output] = positionals, number = key => values[key] === undefined ? undefined : Number(values[key]);
    if (!input || !output || !fs.existsSync(input)) throw new Error(help);
    const options = Object.fromEntries(['fps', 'start', 'end', 'at', 'edge', 'height'].map(key => [key, number(key)]).filter(([, value]) => value !== undefined));
    if (command === 'clip') { const made = clip(input, output, options); console.log(`${output}: ${made.frames} cut-outs at ${made.fps} fps, ${made.from.toFixed(2)}–${made.to.toFixed(2)} s of the take.`); }
    else if (command === 'pose') { pose(input, output, options); console.log(`${output}: one cut-out.`); }
    else throw new Error(help);
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
