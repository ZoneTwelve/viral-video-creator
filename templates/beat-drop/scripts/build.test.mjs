import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { root, track, transitions, holds, readConfig, normalizeConfig, build } from './build.mjs';

const sample = () => JSON.parse(fs.readFileSync(path.join(root, 'template.json'), 'utf8'));
const dry = { write: false };
// The sample without its pictures and music: what a config made of text alone builds.
const textOnly = () => {
  const config = sample();
  config.music = { volume: 1 };
  config.shots = config.shots.map(({ title, caption }) => ({ title, caption }));
  return config;
};
// The tick a moment sits on, and how far past it (seconds).
const onGrid = t => { const k = Math.round((t - track.drop) / track.period); return [k, Math.round((t - track.drop - k * track.period) * 1000) / 1000]; };
// Where a moment shows in a 30 fps render, which draws frame n at n / 30 s: the first frame at or after it.
const frameOf = t => Math.ceil(t * 30 - 1e-6) / 30;

test('a config of text alone builds the length of the track with placeholder cards', () => {
  const { metadata, html, steps } = build(textOnly(), dry);
  assert.equal(metadata.duration, 9.4);
  assert.deepEqual(metadata.scenes.map(s => s.kind), ['before', 'title', 'shot', 'shot', 'shot', 'shot', 'shot', 'shot', 'sign']);
  metadata.scenes.forEach((s, i) => assert.ok(i === 0 || s.start === metadata.scenes[i - 1].end));
  assert.equal((html.match(/class="skel"/g) || []).length, 6);
  assert.doesNotMatch(html, /\{\{[A-Z0-9_]+\}\}/);
  assert.doesNotMatch(html, /<(audio|video|img)/);
  for (const { sel } of steps) assert.ok(html.includes('id="' + sel.slice(1).split(' ')[0] + '"'), sel);
  for (const step of steps) assert.ok(step.t >= 0 && step.t + (step.d || 0) <= metadata.duration + 1e-9, step.sel);
});

test('another grid moves every change with it and keeps the sign-off inside the film', () => {
  for (const [period, drop] of [[0.15, 4.086], [0.3, 5.2], [0.5, 8.6]]) {
    const config = textOnly();
    config.music = { volume: 1, period, drop };
    const { metadata, steps } = build(config, dry), last = steps.find(s => s.sel === '#sign-dot');
    assert.equal(Math.round((last.t - drop) / period), 22, 'period ' + period);
    for (const step of steps) assert.ok(step.t + (step.d || 0) <= metadata.duration + 1e-9, step.sel + ' with period ' + period);
    assert.ok(metadata.duration - (last.t + last.d) < 0.5, 'no dead tail with period ' + period);
  }
});

test('the bundled sample plays the track and cuts to the title on the first frame after the drop', () => {
  const { metadata, html } = build(readConfig(), dry);
  assert.equal(metadata.music, 'assets/sample/music.m4a');
  assert.match(html, /<audio id="music"/);
  assert.equal((html.match(/assets\/sample\/card-\d+\.jpg/g) || []).length, 6);
  // The drop is at 4.086 s; its first frame is 4.1 s.
  assert.match(html, /id="before" class="clip scene dark" data-start="0" data-duration="4\.086"/);
  assert.match(html, /id="after" class="clip scene accent" data-start="4\.086" data-duration="5\.314"/);
  assert.equal(frameOf(metadata.scenes[1].start), 4.1);
});

test('every change shows on the first frame at least 10 ms after a tick, never before it, and is under way there', () => {
  const { steps } = build(readConfig(), dry);
  // Two steps are not hits: the square that is left when the sound stops, and a covered layer being put away.
  const hits = steps.filter(s => s.sel !== '#dot' && !(s.to.opacity === 0 && !s.d));
  for (const s of hits) {
    const tick = track.drop + onGrid(s.t)[0] * track.period, frame = frameOf(s.t), at = s.sel + ' at ' + s.t;
    assert.ok(s.t >= tick - 1e-9, at + ' starts before its tick');
    assert.ok(frame - tick >= 0.01 - 1e-9 && frame - tick < 0.01 + 1 / 30, at + ' first shows ' + Math.round((frame - tick) * 1000) + ' ms after its tick');
    assert.ok(s.t - (frame - 1 / 30) >= 0.002 - 1e-9, at + ' is too close to the frame before');
    assert.ok(frame - s.t >= 0.008, at + ' barely shows on its first frame');
  }
  const tick = sel => onGrid(steps.find(s => s.sel === sel).t)[0];
  assert.deepEqual(['#hook0', '#hook1', '#hook-dot'].map(tick), track.calls);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(k => tick('#pain' + k)), track.run);
  assert.deepEqual(steps.filter(s => s.sel === '#mess').map(s => onGrid(s.t)[0]), [...track.tail, track.hush]);
});

test('the silence before the drop is a still frame: nothing moves between the collapse and the cut', () => {
  const { steps, metadata } = build(readConfig(), dry);
  const cut = metadata.scenes[0].end, collapse = steps.find(s => s.sel === '#mess' && s.to.scale === 0);
  const still = collapse.t + collapse.d;
  assert.ok(cut - still > 0.1);
  assert.deepEqual(steps.filter(s => s.t > still - 1e-9 && s.t < cut).map(s => s.sel), ['#dot']);
});

test('shots share the eight kicks after the title, the earlier ones holding longer', () => {
  assert.deepEqual(holds(3), [3, 3, 2]);
  assert.deepEqual(holds(6), [2, 2, 1, 1, 1, 1]);
  assert.deepEqual(holds(8), [1, 1, 1, 1, 1, 1, 1, 1]);
  const { metadata, steps } = build(readConfig(), dry);
  const kicks = metadata.scenes.filter(s => s.kind !== 'before').map(s => onGrid(s.start)[0] / 2);
  assert.deepEqual(kicks, [0, 1, 3, 5, 6, 7, 8, 9]);
  // A shot that holds two kicks punches its card on the second; its caption lands on the hat between.
  assert.deepEqual(steps.filter(s => s.sel === '#shot0 .card').map(s => onGrid(s.t)[0]), [4]);
  assert.equal(onGrid(steps.find(s => s.sel === '#shot0-cap').t)[0], 3);
});

test('shots cycle through the flat transitions unless one is named', () => {
  const config = sample();
  config.shots[1].in = 'wipe';
  const { metadata, steps } = build(config, dry);
  assert.deepEqual(metadata.scenes.filter(s => s.kind === 'shot').map(s => s.in), ['push', 'wipe', 'rise', 'split', 'punch', 'wipe']);
  assert.ok(transitions.every(name => typeof name === 'string'));
  // A push moves the layer before it out of the way.
  assert.deepEqual(steps.find(s => s.sel === '#title' && s.d).to, { x: -1080 });
  assert.match(steps.find(s => s.sel === '#shot1' && s.from).from.clipPath, /^inset\(0% 100%/);
});

test('without a logo file the brand is set in type', () => {
  const { html } = build({ ...sample(), logo: null }, dry);
  assert.match(html, /id="title-mark" class="t name"[^>]*>YouMind</);
  assert.match(html, /id="sign-mark" class="t name"[^>]*>YouMind</);
  assert.doesNotMatch(html, /class="logo"/);
  // A name with descenders reaches below its line box: the drop line and the tagline move down to clear it.
  const tall = build({ ...sample(), logo: null, brand: 'Spotify' }, dry).html;
  assert.ok(Number(tall.match(/id="title-line" style="top:(\d+)px"/)[1]) > 1010);
  assert.ok(Number(tall.match(/id="sign-tag" style="top:(\d+)px"/)[1]) > 990);
  assert.doesNotMatch(build(readConfig(), dry).html, /id="(title-line|sign-tag)" style/);
});

test('a checked config is returned as it is', () => {
  const config = normalizeConfig(sample());
  assert.equal(normalizeConfig(config), config);
});

test('bad input is refused with the field named', () => {
  const broken = change => { const config = sample(); change(config); return () => normalizeConfig(config); };
  assert.throws(broken(c => { c.shots = c.shots.slice(0, 2); }), /shots must list 3–8/);
  assert.throws(broken(c => { c.shots[0].in = 'spin'; }), /shots\[0\]\.in must be one of/);
  assert.throws(broken(c => { c.shots[0].image = 'assets/inputs/missing.jpg'; }), /was not found/);
  assert.throws(broken(c => { c.before.pains = ['一', '二']; }), /before\.pains must list 3–6/);
  assert.throws(broken(c => { c.before.hook = []; }), /before\.hook/);
  assert.throws(broken(c => { c.music.drop = 2; }), /music\.drop/);
  assert.throws(broken(c => { c.colors.accent = 'blue'; }), /colors\.accent/);
});
