#!/usr/bin/env node
// Render index.html with HyperFrames, then lay the build's own narration mix on top (AAC 192 kb/s) and move the
// index to the front of the file (+faststart). Usage: node scripts/render.mjs [--output file.mp4] [--quality draft|standard|high] [--fps 30]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const repo = path.resolve(root, '../..');
const { values: args } = parseArgs({ options: { output: { type: 'string' }, quality: { type: 'string' }, start: { type: 'string' }, end: { type: 'string' }, fps: { type: 'string' } } });
const fps = Number(args.fps || 30);
if (!Number.isFinite(fps) || fps <= 0) throw new Error('--fps must be a positive number.');
const out = path.resolve(args.output || path.join(root, 'renders/screen-share.mp4'));
fs.mkdirSync(path.dirname(out), { recursive: true });
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const mix = /<audio id="mix"[^>]*src="([^"]+)"/.exec(html)?.[1];
const duration = Number(/data-composition-id="screen-share"[^>]*data-duration="([\d.]+)"/.exec(html)?.[1]);
if (!mix || !duration) throw new Error('index.html has no mix or duration; run scripts/build.mjs first.');
const bin = [path.join(root, 'node_modules/.bin/hyperframes'), path.join(repo, 'node_modules/.bin/hyperframes')].find(f => fs.existsSync(f));
const raw = out.replace(/\.mp4$/, '') + '.video-only.mp4';
const list = ['render', root, '--output', raw, '--fps', String(fps), '--quality', args.quality || 'high', '--video-frame-format', 'png'];
if (args.start) list.push('--start', args.start);
if (args.end) list.push('--end', args.end);
console.log('hyperframes', list.join(' '));
let r = spawnSync(bin, list, { stdio: 'inherit', cwd: root });
if (r.status !== 0) process.exit(r.status || 1);
const start = Number(args.start || 0), end = Number(args.end || duration);
r = spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-i', raw, '-ss', String(start), '-t', String(end - start), '-i', path.join(root, mix),
  '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2', '-shortest', '-movflags', '+faststart', out], { stdio: 'inherit' });
if (r.status !== 0) process.exit(r.status || 1);
fs.rmSync(raw, { force: true });
console.log('wrote', out);
