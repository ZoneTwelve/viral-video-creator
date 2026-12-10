import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { root, track, fps, tick, frameOf, cue, plan, holds, readConfig, normalizeConfig, build } from './build.mjs';

const sample = () => JSON.parse(fs.readFileSync(path.join(root, 'template.json'), 'utf8'));
const dry = { write: false };
// The sample without its pictures and music: what a config made of text alone builds.
const textOnly = () => {
  const config = sample();
  config.music = { file: '' };
  config.reveal = { line: config.reveal.line };
  config.features = config.features.map(f => ({ title: f.title }));
  return config;
};
const tweens = steps => steps.filter(s => s.d);
// The frame a step first shows on: the renderer draws frame n at exactly n / fps.
const shownOn = t => Math.ceil(t * fps - 1e-9) / fps;
// The tick (or half tick) a step hangs on: the one whose moment it is.
const anchors = new Map(Array.from({ length: 2 * 54 }, (_, h) => [cue(h / 2), h / 2]));

test('the timing map is the measured track: 179.8 BPM from tick 0 at 0.1 s, the drop on tick 32', () => {
  assert.equal(track.length, 17.855);
  assert.ok(Math.abs(60 / track.period - 179.8) < 0.05);
  assert.equal(cue(track.drop), 10.779);
  // The drop's tick is 10.778 s: its picture is frame 324 (10.800 s), 22 ms later.
  assert.equal(Math.round(frameOf(track.drop) * fps), 324);
  // Every tick and half tick: the step never starts before the tick, it shows on the first frame that starts at least
  // 10 ms after it (so 10–43 ms after it), the frame before has none of it, and a move is 9 ms or more under way on its frame.
  for (let h = 0; h <= 2 * track.last; h++) {
    const k = h / 2, t = cue(k), frame = shownOn(t);
    assert.ok(t >= tick(k) - 1e-9, 'tick ' + k + ' starts early');
    assert.ok(frame >= tick(k) + track.lag - 1e-9 && frame - 1 / fps < tick(k) + track.lag, 'tick ' + k + ' shows on frame ' + frame * fps);
    assert.equal(frame, frameOf(k));
    assert.ok(frame - t >= 0.009 && frame - t < 1 / fps, 'tick ' + k + ' is ' + (frame - t) + ' s under way');
  }
  // Each cut-off note of the riff falls silent close to the half beat, which is where its accent goes out.
  for (let k = track.stops[0]; k <= track.stops[1]; k++) assert.ok(Math.abs(track.silences[k + 1][0] - (tick(k) + track.period / 2)) < 0.045, 'tick ' + k);
});

test('the sample cuts once a bar, drops on tick 32 and lasts exactly as long as its music', () => {
  const { metadata, html } = build(readConfig(), dry);
  assert.equal(metadata.duration, 17.855);
  assert.deepEqual(metadata.scenes.map(s => s.start), [0, 1.436, 2.77, 4.105, 5.44, 8.109, 9.444, 10.779, 12.114, 13.448, 14.783, 16.118]);
  // Each cut shows on the first frame at least 10 ms after its bar's tick: frames 44, 84 … 484.
  assert.deepEqual(metadata.scenes.slice(1).map(s => Math.round(shownOn(s.start) * fps)), [44, 84, 124, 164, 244, 284, 324, 364, 404, 444, 484]);
  assert.deepEqual(metadata.scenes.map(s => s.kind), plan.map(s => s.kind));
  metadata.scenes.forEach((s, i) => assert.ok(i === 0 || s.start === metadata.scenes[i - 1].end));
  assert.equal(metadata.scenes.at(-1).end, 17.855);
  assert.match(html, /<audio id="music" class="clip" src="assets\/sample\/music\.m4a" data-start="0" data-duration="17\.855"/);
  assert.equal((html.match(/assets\/sample\/card-\d+\.jpg/g) || []).length, 4);
  assert.equal((html.match(/class="clip scene light"/g) || []).length, 7);
  assert.equal((html.match(/class="clip scene dark"/g) || []).length, 4);
  assert.doesNotMatch(html, /\{\{[A-Z0-9_]+\}\}/);
  assert.doesNotMatch(html, /<(video|img)/);
});

test('every change shows on the frame after a tick, or after a half tick while the riff cuts off', () => {
  const { steps } = build(readConfig(), dry);
  for (const step of steps) {
    const k = anchors.get(step.t), frame = shownOn(step.t);
    assert.ok(k !== undefined, step.sel + ' at ' + step.t + ' hangs on no tick');
    if (k % 1) assert.ok(step.t < cue(track.phrase[0]), step.sel + ' changes on a half beat outside the riff');
    // Not before the tick; on the first frame at least 10 ms after it; the frame before shows none of it.
    assert.ok(step.t >= tick(k) - 1e-9, step.sel + ' starts before tick ' + k);
    assert.ok(frame - tick(k) >= track.lag - 1e-9 && frame - tick(k) < track.lag + 1 / fps, step.sel + ' shows ' + (frame - tick(k)) + ' s after tick ' + k);
    // A move is under way on that frame, and nothing eases in (an ease-in hides a hit for frames).
    if (step.d) { assert.ok((frame - step.t) / step.d > 0.01, step.sel + ' barely moves on its frame'); assert.ok(['power2.out', 'power3.out', 'none'].includes(step.ease ?? 'power3.out'), step.sel + ' eases ' + step.ease); }
  }
});

test('nothing moves while the music pauses or the picture is frozen', () => {
  const { steps, metadata } = build(readConfig(), dry);
  for (const [a, b] of holds) for (const s of tweens(steps)) assert.ok(!(s.t < b - 1e-9 && s.t + s.d > a + 1e-9), s.sel + ' moves inside ' + a + '–' + b);
  // The stopped beat: the search freezes and dims on tick 22, the empty ground cuts in on tick 24, and that is all.
  assert.deepEqual(steps.filter(s => s.t >= cue(track.pause[0]) && s.t < cue(track.rise[0])).map(s => [s.sel, s.t]), [['#s4-dim', cue(22)]]);
  assert.ok(metadata.scenes.some(s => s.kind === 'pause' && s.start === cue(24)));
  // The breath before the drop is an empty frame.
  assert.deepEqual(steps.filter(s => s.t >= cue(track.rise[1]) && s.t < cue(track.drop)).map(s => s.sel).sort(), ['#s6-rise', '#s6-tag']);
});

test('after the drop each bar moves for two beats and freezes on the third', () => {
  const { steps } = build(readConfig(), dry);
  for (const k of [32, 36, 40, 44, 48]) {
    const moving = tweens(steps).filter(s => s.t === cue(k));
    assert.ok(moving.length >= 2, 'bar from tick ' + k);
    for (const s of moving) { assert.equal(s.ease, 'none'); assert.ok(Math.abs(s.t + s.d - cue(k + 2)) < 2e-3, s.sel); }
    assert.ok(steps.some(s => s.t === cue(k + 2) && s.to.opacity === 1), 'a freeze mark on tick ' + (k + 2));
  }
  // Titles are on screen from the cut; the freeze lands the keyline and the title's full stop.
  assert.deepEqual(steps.filter(s => s.t === cue(38)).map(s => s.sel).sort(), ['#s8-dot', '#s8-key']);
  // The sign-off freezes on tick 50 with the address and holds through the last hit and the track's dead stop.
  assert.deepEqual(steps.filter(s => s.t >= cue(50)).map(s => [s.sel, s.t]), [['#s11-url', cue(50)]]);
});

test('a config of text alone builds, with drawn windows in place of pictures', () => {
  const { metadata, html, steps } = build(textOnly(), dry);
  assert.equal(metadata.duration, 17.855);
  assert.equal(metadata.music, null);
  assert.doesNotMatch(html, /<(audio|video|img)/);
  assert.doesNotMatch(html, /background-image/);
  assert.equal((html.match(/class="skel"/g) || []).length, 4 + 1 + 3);
  for (const { sel } of steps) assert.ok(html.includes('id="' + sel.slice(1).split(' ')[0] + '"'), sel);
  for (const step of steps) assert.ok(step.t >= 0 && step.t + (step.d || 0) <= metadata.duration + 1e-9, step.sel);
});

test('cut-off notes light the new line in the accent until the note stops', () => {
  const { html, steps } = build(readConfig(), dry);
  // The longest line sets the size, measured with its full stop drawn as the square: 找不到 fits 640 px at 204 px.
  assert.match(html, /id="s0-l0" class="t" style="font-size:204px">存了<i class="sq"><\/i>/);
  const colours = steps.filter(s => s.sel === '#s0-l1' && s.to.color).map(s => [s.t, s.to.color]);
  assert.deepEqual(colours, [[cue(2), '#214FFD'], [cue(2.5), '#141414']]);
  assert.deepEqual(steps.filter(s => /^#s1-m\dr$/.test(s.sel)).map(s => s.t), [4, 5, 6, 7].flatMap(k => [cue(k), cue(k + 0.5)]));
});

test('a film not in Chinese draws Latin glyphs', () => {
  const config = sample();
  config.language = 'en';
  config.mess = [{ name: 'RED', icon: 'xiaohongshu' }, { name: 'WeChat', icon: 'wechat' }, 'Notes', { name: 'PDF', icon: 'pdf' }];
  const { html } = build(config, dry);
  assert.match(html, /background:#FF2442">RED</);
  assert.match(html, /background:#07C160">We</);
  assert.match(html, /background:#2A2B30">No</);
});

test('a checked config is returned as it is', () => {
  const config = normalizeConfig(sample());
  assert.equal(normalizeConfig(config), config);
});

test('lists are as long as the beats they fill, and bad input names its field', () => {
  const broken = change => { const config = sample(); change(config); return () => normalizeConfig(config); };
  assert.throws(broken(c => { c.hook = ['存了。', '找不到。']; }), /hook must list exactly 3 items: one line for each cut-off note on ticks 1–3/);
  assert.throws(broken(c => { c.mess.pop(); }), /mess must list exactly 4/);
  assert.throws(broken(c => { c.search.results.push('one more'); }), /search\.results must list exactly 6/);
  assert.throws(broken(c => { c.rise = ['存。']; }), /rise must list exactly 3/);
  assert.throws(broken(c => { c.features = c.features.slice(0, 2); }), /features must list exactly 3/);
  assert.throws(broken(c => { c.mess[0] = { name: 'PDF', icon: 'floppy' }; }), /mess\[0\]\.icon must be one of/);
  assert.throws(broken(c => { c.features[1].image = 'assets/inputs/missing.jpg'; }), /features\[1\]\.image was not found/);
  assert.throws(broken(c => { c.pile[2] = { image: 'assets/sample/card-01.jpg', title: 'x'.repeat(17) }; }), /pile\[2\]\.title must be text up to 16/);
  assert.throws(broken(c => { c.hook[0] = '这一行实在是太长了啊'; }), /hook\[0\] must be text up to 8/);
  assert.throws(broken(c => { c.colors.accent = 'blue'; }), /colors\.accent/);
  assert.throws(broken(c => { c.music.volume = 3; }), /music\.volume/);
});
