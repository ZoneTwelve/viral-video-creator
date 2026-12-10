import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { root, kinds, normalizeConfig, build, chunks, timedWords } from './build.mjs';

// The sample narrates with tools/tts and times its captions with tools/forced-aligner; the tests use the macOS voice
// and spread the words over each clip, so they run without either model.
const sample = () => { const c = JSON.parse(fs.readFileSync(path.join(root, 'template.json'), 'utf8')); return { ...c, voice: { ...c.voice, engine: 'say', speaker: 'Alex' } }; };
const quick = config => build(config, { write: false, align: false });
const sceneBodies = html => [...html.matchAll(/<div id="s\d+" class="scene[^"]*clip"[^>]*>([\s\S]*?)<\/div>\n/g)].map(m => m[1]);

test('the bundled sample builds every scene kind in the reference order', () => {
  const { metadata, html } = quick(sample());
  assert.deepEqual(metadata.scenes.map(s => s.kind), kinds);
  metadata.scenes.forEach((s, i) => assert.ok(i === 0 || Math.abs(s.start - metadata.scenes[i - 1].end) < 1e-9, 'scenes are back to back'));
  assert.equal(metadata.duration, metadata.scenes.at(-1).end);
  assert.doesNotMatch(html, /\{\{[A-Z_]+\}\}/);
  assert.ok(fs.existsSync(path.join(root, metadata.soundtrack)), 'voice, sound effects and music are mixed into one file');
  // The hook and the full-frame terminal carry no captions (the terminal is the caption there).
  const lines = sample().scenes.reduce((n, s) => n + s.say.length, 0) - 3;
  assert.equal(metadata.captions, lines);
  assert.match(html, /id="s0-tm0"/, 'the hook terminal is on screen from the first frame');
});

test('scenes hold plain spans only, so HyperFrames keeps one timeline row per scene', () => {
  const bodies = sceneBodies(quick(sample()).html);
  assert.equal(bodies.length, kinds.length);
  for (const body of bodies) assert.doesNotMatch(body, /<(div|svg|img|video)\b/);
});

test('captions come in chunks of 1–3 words that break after a comma or full stop', () => {
  const entry = { text: 'They do the same job as the real ones, and they are {even better}.', start: 10, seconds: 3, words: null };
  const out = chunks(entry);
  assert.ok(out.every(c => c.words.length >= 1 && c.words.length <= 3));
  assert.deepEqual(out.map(c => c.words.map(w => w.text).join(' ')), ['They do the', 'same job as', 'the real ones,', 'and they are', 'even better.']);
  assert.ok(out.at(-1).words.every(w => w.hl), 'braced words stay highlighted');
  assert.ok(out.every((c, i) => !i || c.t > out[i - 1].t), 'chunks follow one another');
});

test('aligned words are matched to the script by their letters', () => {
  const words = [['What', 0.0], ['every', 0.4], ['big', 0.7], ['AI', 0.9], ['lab', 1.1], ['launches', 1.3], ['an', 1.7], ['always', 1.8], ['on', 2.1], ['agent', 2.3]]
    .map(([text, start]) => ({ text, start, end: start + 0.2 }));
  const timed = timedWords({ text: 'What every big {AI lab} launches an always-on agent?', start: 5, seconds: 2.6, words });
  assert.deepEqual(timed.map(w => w.t), [5, 5.4, 5.7, 5.9, 6.1, 6.3, 6.7, 6.8, 7.3]);
  assert.deepEqual(timed.filter(w => w.hl).map(w => w.text), ['AI', 'lab']);
  assert.equal(chunks({ text: 'What every big {AI lab} launches an always-on agent?', start: 5, seconds: 2.6, words })[1].t, 5.9);
});

test('a scene can be silent, and cues name a line or a word in it', () => {
  const base = sample(), [clones, connect, , steps] = base.scenes;
  const { metadata } = quick({ ...base, scenes: [{ ...steps, say: [] }, connect] });
  assert.deepEqual(metadata.scenes.map(s => s.kind), ['steps', 'connect']);
  assert.ok(metadata.scenes[0].end - metadata.scenes[0].start >= 1.6);
  assert.throws(() => quick({ ...base, scenes: [{ ...clones, cues: { ...clones.cues, free: '1:pizza' } }] }), /cue word "pizza" is not in say\[1\]/);
});

test('invalid settings are rejected before building', () => {
  const base = sample(), swap = (i, patch) => ({ ...base, scenes: base.scenes.map((s, k) => k === i ? { ...s, ...patch } : s) });
  assert.throws(() => normalizeConfig(swap(0, { kind: 'intro' })), /kind must be one of/);
  assert.throws(() => normalizeConfig(swap(1, { pick: 9 })), /pick must be the index/);
  assert.throws(() => normalizeConfig(swap(1, { cues: { card: 'soon' } })), /must be a cue/);
  assert.throws(() => normalizeConfig(swap(7, { orbs: ['blue', '#ffffff'] })), /orbs\[0\] must be #RRGGBB/);
  assert.throws(() => normalizeConfig(swap(3, { steps: [{ label: 'Copy', at: '0', widget: { type: 'video' } }, base.scenes[3].steps[1]] })), /widget.type must be one of/);
  assert.throws(() => normalizeConfig(swap(12, { count: 0 })), /count must be a whole number/);
  assert.throws(() => normalizeConfig(swap(2, { phones: [base.scenes[2].phones[0]] })), /phones must list 2–2/);
  assert.throws(() => normalizeConfig(swap(9, { logo: 'assets/fonts/Nunito-OFL.txt' })), /logo must be an image/);
  assert.throws(() => normalizeConfig({ ...base, voice: { file: 'assets/fonts/Nunito.ttf', volume: 1 } }), /voice.file must be an audio file/);
});

test('the person slot follows the reference layouts and lists what to deliver', async () => {
  const { slots, layouts } = await import('./build.mjs');
  const list = slots(sample(), { align: false });
  assert.equal(list.filled, false);
  assert.equal(list.file, 'assets/inputs/person.mp4');
  assert.deepEqual(list.layouts.map(l => l.layout), ['wide', 'inset', 'zoom', 'none', 'wide', 'inset', 'wide', 'none', 'wide', 'inset', 'full', 'wide', 'inset', 'wide']);
  assert.ok(list.layouts.every((l, i) => !i || Math.abs(l.from - list.layouts[i - 1].to) < 1e-6), 'layouts cover the film back to back');
  assert.deepEqual(list.layouts.filter(l => l.glide).map(l => l.layout), ['inset', 'inset', 'wide', 'inset', 'inset', 'wide'], 'changes inside a scene glide');
  assert.equal(list.hints.length, 5);
  assert.equal(list.layouts[0].visible, layouts.wide.area);
  const { html } = quick(sample());
  assert.match(html, /<div id="person" class="clip slot"/);
  assert.match(html, /<span class="slot-tag">PERSON<\/span>/);
  assert.match(html, /↑ Point up at the phones/);
  assert.throws(() => normalizeConfig({ ...sample(), scenes: [{ ...sample().scenes[0], person: 'split' }] }), /layout must be one of/);
});

test('person.video fills the slot in every layout and its audio becomes the voice', () => {
  const clip = 'assets/inputs/.test-person.mp4', file = path.join(root, clip);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const made = spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=1080x1920:rate=30:duration=12', '-f', 'lavfi', '-i', 'sine=frequency=220:duration=12',
    '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', file]);
  assert.equal(made.status, 0, 'ffmpeg made the synthetic clip');
  try {
    const base = sample(), [, connect, , , , , , , , , terminal] = base.scenes;
    const config = { ...base, person: { video: clip, faceFocus: 0.42 }, voice: { volume: 1 }, music: { file: '', volume: 0, bed: false }, scenes: [connect, terminal] };
    const { html, metadata } = quick(config);
    assert.match(html, new RegExp('<video id="person" class="clip person-media" src="' + clip.replace(/\./g, '\\.') + '" data-start="0"[^>]*muted'));
    assert.doesNotMatch(html, /<div id="person" class="clip slot"|class="slot-tag">PERSON/, 'no placeholder once the clip is in');
    assert.ok(metadata.person.filled);
    assert.deepEqual(metadata.voice, [clip], 'every say line is spoken by the clip');
    assert.ok(metadata.duration <= 12 + 1e-6, 'the film ends with the clip at the latest');
    assert.deepEqual(metadata.person.layouts.map(l => l.layout), ['wide', 'inset', 'full']);
    const plan = JSON.parse(html.match(/var plan = (\{.*\});/)[1]);
    const moves = plan.anims.filter(a => a.sel === '#person');
    assert.ok(moves.some(a => a.d === 0.8 && /^inset\(/.test(a.props.clipPath)), 'the clip glides into the inset window');
    assert.ok(fs.existsSync(path.join(root, metadata.soundtrack)));
  } finally { fs.rmSync(file, { force: true }); }
});
