#!/usr/bin/env node
// The timing step: lays every scene's voice on one track, then runs the repository's forced aligner on it with one
// transcript line per caption. The result (timing/captions.srt and captions.words.json in the inputs folder) is what
// build.mjs uses to start each caption on its first spoken character and to flap a still pose's mouth per syllable.
// Usage: node scripts/timing.mjs [--config file.json] [--language Chinese]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { parseLine, readConfig, root } from './build.mjs';

const repository = path.dirname(path.dirname(root)), languages = { zh: 'Chinese', en: 'English', ja: 'Japanese', ko: 'Korean', fr: 'French', de: 'German', es: 'Spanish' };
function run(command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...options });
  if (result.error || result.status !== 0) throw new Error(`${command} failed: ${(result.stderr || result.stdout || result.error?.message || '').trim().slice(-800)}`);
  return result.stdout;
}

// One mono 48 kHz file with each scene's stretch of voice at the scene's place in the video.
export function narration(config, output) {
  const folder = path.join(root, 'assets/inputs', config.inputs), inputs = [], filters = [], labels = [];
  let cursor = 0;
  for (const scene of config.scenes) {
    const sound = scene.mute ? '' : scene.audio || (scene.take ? config.takes[scene.take].audio : '');
    if (sound && fs.existsSync(path.join(folder, sound))) {
      const n = inputs.length / 2;
      inputs.push('-i', path.join(folder, sound));
      filters.push(`[${n}:a]atrim=start=${scene.audioStart ?? scene.start}:duration=${scene.seconds},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=mono,adelay=${Math.round(cursor * 1000)}[a${n}]`);
      labels.push(`[a${n}]`);
    }
    cursor += scene.seconds;
  }
  if (!labels.length) throw new Error('No scene has a voice file to align.');
  fs.mkdirSync(path.dirname(output), { recursive: true });
  run('ffmpeg', ['-v', 'error', '-y', ...inputs, '-filter_complex', `${filters.join(';')};${labels.join('')}amix=inputs=${labels.length}:normalize=0,apad=whole_dur=${cursor}[out]`, '-map', '[out]', '-t', String(cursor), output]);
  return cursor;
}

export function timing(config, language) {
  const folder = path.join(root, 'assets/inputs', config.inputs, 'timing'), wav = path.join(folder, 'narration.wav'), text = path.join(folder, 'captions.txt'), srt = path.join(folder, 'captions.srt');
  const seconds = narration(config, wav);
  const lines = config.scenes.flatMap(scene => parseLine(scene.captions).map(beat => beat.text.replace(/^[…\s]+/, '') || beat.text));
  fs.writeFileSync(text, lines.join('\n') + '\n');
  const result = spawnSync(process.execPath, [path.join(repository, 'scripts/align-subtitles.mjs'), '--media', wav, '--transcript', text, '--output', srt, '--language', language], { stdio: 'inherit', cwd: repository });
  if (result.status !== 0) throw new Error('The aligner failed; captions stay on the estimated timing. Check `pnpm setup:aligner --check` and `pnpm download:aligner --check`.');
  return { seconds, lines: lines.length, srt };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values } = parseArgs({ options: { config: { type: 'string' }, language: { type: 'string' } } });
    const config = readConfig(values.config ? path.resolve(values.config) : undefined);
    const made = timing(config, values.language || languages[config.language.slice(0, 2).toLowerCase()] || 'Chinese');
    console.log(`Aligned ${made.lines} captions over ${made.seconds.toFixed(2)} s → ${path.relative(root, made.srt)} (+ captions.words.json). Rebuild to use them.`);
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
