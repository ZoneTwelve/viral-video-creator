import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { root, readConfig, normalizeConfig, parseLine, spoken, timeBeats, slots, build } from './build.mjs';

const sample = () => JSON.parse(fs.readFileSync(path.join(root, 'template.json'), 'utf8'));
// Ignore whatever is in assets/inputs/ so the result is the same on a clean checkout.
const clean = { write: false, useSlots: false };

test('the bundled sample builds with every person slot empty and an end card', () => {
  const { metadata, html } = build(readConfig(), clean);
  assert.equal(metadata.shots.length, 8);
  assert.deepEqual(metadata.emptyPersonSlots, metadata.shots.map(s => s.id));
  assert.deepEqual(metadata.emptyScreenSlots, ['04-attach', '05-deck', '06-edit', '07-next-client']);
  metadata.shots.forEach((s, i) => assert.ok(i === 0 || Math.abs(s.start - metadata.shots[i - 1].end) < 1e-9));
  assert.ok(Math.abs(metadata.duration - 28.07) < 1e-9);
  assert.equal((html.match(/class="clip cap"/g) || []).length, metadata.captions);
  assert.equal((html.match(/class="clip title"/g) || []).length, 3); // Only the full-screen shots before the first split.
  assert.match(html, /id="end" class="clip end"/);
  assert.doesNotMatch(html, /\{\{[A-Z_]+\}\}/);
  assert.doesNotMatch(html, /<video/);
});

test('a line splits into captions with highlights, and the spoken text drops the markup', () => {
  const beats = parseLine('而家用 *YouMind*|我淨係 *check 下啲數*');
  assert.deepEqual(beats.map(b => b.text), ['而家用 YouMind', '我淨係 check 下啲數']);
  assert.deepEqual(beats[1].runs, [{ text: '我淨係 ', highlight: false }, { text: 'check 下啲數', highlight: true }]);
  assert.equal(spoken('OK，我*唔再用*|*ChatGPT* 喇'), 'OK，我唔再用 ChatGPT 喇');
  const timed = timeBeats(beats, 10, 4);
  assert.ok(timed[0].start >= 10 && Math.abs(timed[1].end - 14) < 1e-9 && Math.abs(timed[0].end - timed[1].start) < 1e-9);
});

test('slots lists what each person clip has to deliver', () => {
  const list = slots({ ...sample(), character: 'hk-insurance-adviser', split: 'person-bottom', splitAt: 900 }, { useSlots: false });
  assert.equal(list[0].file, 'assets/inputs/person/01-hook.mp4');
  assert.equal(slots({ ...sample(), inputs: 'ja' }, { useSlots: false })[0].voice, 'assets/inputs/ja/voice/01-hook.wav');
  assert.equal(list[0].visible, '1080×1920');
  assert.match(list[3].visible, /^1080×1020 \(bottom/);
  assert.equal(list[3].say, '而家用 YouMind 見客啲 notes 同產品資料、掟晒入去');
  assert.equal(slots({ ...sample(), shots: [{ ...sample().shots[0], say: 'OK… 我真係唔再用 ChatGPT 喇。' }] }, { useSlots: false })[0].say, 'OK… 我真係唔再用 ChatGPT 喇。');
  assert.ok(list.every(s => s.filled === false && s.character === 'hk-insurance-adviser'));
});

test('a person clip fills its slot, brings its own sound and must cover the shot', () => {
  const file = 'assets/inputs/test-person.mp4';
  fs.mkdirSync(path.join(root, 'assets/inputs'), { recursive: true });
  spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=gray:s=270x480:d=3', '-f', 'lavfi', '-i', 'sine=d=3', '-shortest', '-pix_fmt', 'yuv420p', path.join(root, file)]);
  try {
    const shots = sample().shots.map((s, i) => i === 0 || i === 3 ? { ...s, person: file } : s);
    assert.throws(() => build({ ...sample(), shots }, clean), /04-attach: .* shorter than the 4\.2s shot/);
    shots[3].seconds = 2.5;
    const { metadata, html } = build({ ...sample(), split: 'person-bottom', shots }, clean);
    assert.deepEqual(metadata.emptyPersonSlots.length, 6);
    assert.match(html, /<video id="person-0" class="clip fill face"/);
    assert.match(html, /<video id="person-3" class="clip half-b face"/);
    assert.match(html, /<div id="media-3" class="clip half-a slot slot-screen"/);
    assert.equal((html.match(/<audio id="voice-/g) || []).length, 2);
    // A separate voice line replaces the clip's own sound and has to fit inside the shot.
    const wav = 'assets/inputs/test-voice.wav';
    spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=d=1.5', path.join(root, wav)]);
    try {
      shots[0].voice = wav;
      const voiced = build({ ...sample(), shots }, clean);
      assert.match(voiced.html, /<audio id="voice-0" class="clip" src="assets\/inputs\/test-voice\.wav" data-start="0" data-duration="1\.5"/);
      assert.equal((voiced.html.match(/<audio id="voice-/g) || []).length, 2);
      shots[7].voice = wav; shots[7].seconds = 1;
      assert.throws(() => build({ ...sample(), shots }, clean), /08-payoff: the voice line is 1\.50s, longer/);
    } finally { fs.rmSync(path.join(root, wav), { force: true }); }
  } finally { fs.rmSync(path.join(root, file), { force: true }); }
});

test('invalid configs are rejected', () => {
  const base = sample();
  assert.throws(() => normalizeConfig({ ...base, split: 'left' }), /split must be/);
  assert.throws(() => normalizeConfig({ ...base, shots: [] }), /at least one shot/);
  assert.throws(() => normalizeConfig({ ...base, shots: [{ id: 'A', seconds: 2 }] }), /id must be unique/);
  assert.throws(() => normalizeConfig({ ...base, shots: [base.shots[0], base.shots[0]] }), /id must be unique/);
  assert.throws(() => normalizeConfig({ ...base, shots: [{ id: 'a', seconds: 2, layout: 'phone' }] }), /layout must be/);
  assert.throws(() => normalizeConfig({ ...base, shots: [{ id: 'a', seconds: 2, person: 'a.png' }] }), /person must be a video/);
  assert.throws(() => normalizeConfig({ ...base, title: ['a', 'b', 'c'] }), /one or two lines/);
});
