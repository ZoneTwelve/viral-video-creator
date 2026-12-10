#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { parseArgs } from 'node:util';
import { createRequire } from 'node:module';
import { build, command, fileAt, root } from './build.mjs';
import stage from './stage.cjs';

const require = createRequire(import.meta.url);
const canvasModule = process.env.PAPER_STAGE_CANVAS || '@napi-rs/canvas';
let canvas;
try {
  canvas = require(canvasModule);
} catch (error) {
  throw new Error('Install this template’s @napi-rs/canvas dependency for the local renderer.', { cause: error });
}
const { createCanvas, GlobalFonts, loadImage } = canvas;
let width = stage.width;
let height = stage.height;

// The recording fills the canvas, or (landscape, media.window) is scaled to the window and padded to the canvas;
// the paper frame around the window is drawn by the stage on top of it.
function videoFilter(media, fps = 30) {
  const [x, y, w, h] = media.crop;
  if (media.window) {
    const [left, top, boxW, boxH] = media.window;
    return `crop=${w}:${h}:${x}:${y}:exact=1,scale=${boxW}:${boxH}:flags=lanczos,setsar=1,fps=${fps},pad=${width}:${height}:${left}:${top}:color=white`;
  }
  return `crop=${w}:${h}:${x}:${y}:exact=1,scale=${width}:${height}:flags=lanczos,setsar=1,fps=${fps}`;
}

async function writeFrames(scene, plan, images, target, context) {
  const { media, frames, seconds } = scene;
  const args = ['-hide_banner', '-v', 'error', '-y', '-filter_threads', '3', '-filter_complex_threads', '3',
    '-f', 'rawvideo', '-pix_fmt', 'rgba', '-video_size', `${width}x${height}`, '-framerate', String(plan.paperFps), '-i', 'pipe:0'];
  if (media) {
    args.push('-ss', String(media.at), '-i', fileAt(media.src), '-filter_complex',
      `[1:v]${videoFilter(media, plan.fps)}[screen];[0:v]fps=${plan.fps}[paper];[screen][paper]overlay=shortest=0:repeatlast=1:format=yuv444,format=yuv420p[out]`,
      '-map', '[out]');
  } else {
    args.push('-map', '0:v:0', '-vf', `fps=${plan.fps},scale=out_color_matrix=bt709,format=yuv420p,setsar=1`);
  }
  args.push('-t', String(seconds), '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17',
    '-threads', '5', '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
    '-g', String(plan.fps * 2), '-fps_mode', 'cfr', target);

  const encoder = spawn('ffmpeg', args, { stdio: ['pipe', 'ignore', 'pipe'] });
  let diagnostic = '';
  encoder.stderr.setEncoding('utf8');
  encoder.stderr.on('data', chunk => { diagnostic += chunk; });
  encoder.stdin.on('error', () => {});
  const done = once(encoder, 'close');
  try {
    for (let i = 0; i < frames; i++) {
      stage.draw(context, scene, i / plan.paperFps, plan, images);
      const pixels = context.getImageData(0, 0, width, height).data;
      if (!encoder.stdin.write(Buffer.from(pixels.buffer, pixels.byteOffset, pixels.byteLength))) {
        await once(encoder.stdin, 'drain');
      }
    }
    encoder.stdin.end();
    const [code] = await done;
    if (code !== 0) throw new Error('ffmpeg exited with code ' + code);
  } catch (error) {
    encoder.stdin.destroy();
    encoder.kill();
    await done.catch(() => {});
    throw new Error(`${scene.id}: ${diagnostic.trim() || error.message}`);
  }
}

async function writeStill(plan, images, at, output, surface, context) {
  if (!Number.isFinite(at) || at < 0 || at >= plan.duration) throw new Error('Still time must be inside the cut.');
  const scene = plan.scenes.findLast(shot => shot.start <= at + 0.00001);
  if (scene.media) {
    const m = scene.media;
    const { stdout } = command('ffmpeg', ['-nostdin', '-v', 'error', '-ss', String(m.at + at - scene.start),
      '-i', fileAt(m.src), '-vf', videoFilter(m, plan.fps), '-frames:v', '1', '-f', 'image2pipe', '-c:v', 'png', 'pipe:1']);
    const base = await loadImage(stdout);
    const bottom = createCanvas(width, height);
    bottom.getContext('2d').drawImage(base, 0, 0);
    stage.draw(context, scene, at - scene.start, plan, images);
    bottom.getContext('2d').drawImage(surface, 0, 0);
    fs.writeFileSync(output, bottom.toBuffer('image/png'));
  } else {
    stage.draw(context, scene, at - scene.start, plan, images);
    fs.writeFileSync(output, surface.toBuffer('image/png'));
  }
}

async function render(plan, images, output, context, temporary) {
  const partial = path.join(temporary, 'combined.mp4');
  const segments = [];
  for (const [i, scene] of plan.scenes.entries()) {
    const name = String(i).padStart(3, '0') + '.mp4';
    await writeFrames(scene, plan, images, path.join(temporary, name), context);
    segments.push("file '" + name + "'");
    console.log(`  ${i + 1}/${plan.scenes.length} ${scene.id} · ${scene.seconds}s`);
  }
  const list = path.join(temporary, 'segments.txt');
  fs.writeFileSync(list, segments.join('\n') + '\n');
  command('ffmpeg', ['-nostdin', '-v', 'error', '-n', '-f', 'concat', '-safe', '1', '-i', list,
    '-i', path.join(temporary, 'mix.wav'), '-map', '0:v:0', '-map', '1:a:0',
    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
    '-t', String(plan.duration), '-movflags', '+faststart', partial]);
  fs.linkSync(partial, output);
  console.log(output);
}

let temporary;
try {
  const { values } = parseArgs({ options: { config: { type: 'string' }, output: { type: 'string' }, still: { type: 'string' }, 'stills-dir': { type: 'string' } } });
  const output = path.resolve(values.output ?? (values.still ? 'paper-stage.png' : path.join(root, 'renders/paper-stage.mp4')));
  if (!values['stills-dir']) fs.mkdirSync(path.dirname(output), { recursive: true });
  if (!values.still && !values['stills-dir']) {
    if (fs.existsSync(output)) throw new Error('Choose a new output path: ' + output);
    temporary = fs.mkdtempSync(path.join(path.dirname(output), '.paper-stage-'));
  }
  const plan = build(values.config ? path.resolve(values.config) : undefined, {
    renderMix: temporary ? path.join(temporary, 'mix.wav') : undefined,
  });
  ({ width, height } = plan);
  if (!GlobalFonts.registerFromPath(fileAt(plan.font), 'Paper Sans')) throw new Error('Unable to register the caption font.');
  const images = Object.fromEntries(await Promise.all(Object.entries(plan.art).map(async ([name, file]) => [name, await loadImage(fileAt(file))])));
  const surface = createCanvas(width, height);
  const context = surface.getContext('2d');
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  if (values['stills-dir']) {
    const folder = path.resolve(values['stills-dir']);
    fs.mkdirSync(folder, { recursive: true });
    for (const scene of plan.scenes) {
      const at = scene.start + Math.min(scene.previewAt ?? scene.seconds * 0.52, scene.seconds - 0.04);
      await writeStill(plan, images, at, path.join(folder, scene.id + '.png'), surface, context);
    }
  } else {
    if (values.still) await writeStill(plan, images, Number(values.still), output, surface, context);
    else await render(plan, images, output, context, temporary);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  if (temporary) fs.rmSync(temporary, { recursive: true, force: true });
}
