import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { root, kinds, glyphs, normalizeConfig, build, hopPath } from './build.mjs';

// The sample narrates with tools/tts; the tests use the macOS voice so they run without the model.
const sample = () => { const c = JSON.parse(fs.readFileSync(path.join(root, 'template.json'), 'utf8')); return { ...c, voice: { ...c.voice, engine: 'say' } }; };
const sceneBodies = html => [...html.matchAll(/<div id="s\d+" class="scene[^"]*clip"[^>]*>([\s\S]*?)<\/div>\n/g)].map(m => m[1]);

test('the bundled sample builds every scene in order with one caption per voice line', () => {
  const { metadata, html } = build(sample(), { write: false });
  assert.deepEqual(metadata.scenes.map(s => s.kind), ['question', 'choice', 'term', 'lanes', 'steps', 'show', 'end']);
  metadata.scenes.forEach((s, i) => assert.ok(i === 0 || Math.abs(s.start - metadata.scenes[i - 1].end) < 1e-9, 'scenes are back to back'));
  assert.equal(metadata.duration, metadata.scenes.at(-1).end);
  assert.equal((html.match(/class="cap clip/g) || []).length, metadata.lines);
  assert.ok(fs.existsSync(path.join(root, metadata.soundtrack)), 'voice, sound effects and music are mixed into one file');
  assert.doesNotMatch(html, /\{\{[A-Z_]+\}\}/);
  assert.match(html, /<span id="s6-brand" class="box brand glow"[^>]*>Gingiris<\/span>/);
  assert.match(html, /class="scene lanes tinted clip" style="background:#8E1B2B"/);
});

test('scenes hold plain spans only, so HyperFrames keeps one timeline row per scene', () => {
  const bodies = sceneBodies(build(sample(), { write: false }).html);
  assert.equal(bodies.length, 7);
  for (const body of bodies) assert.doesNotMatch(body, /<(div|svg|img|video)\b/);
});

test('every scene kind is covered by the sample, and scenes can be reordered, repeated or left silent', () => {
  const base = sample();
  assert.deepEqual([...new Set(base.scenes.map(s => s.kind))].sort(), [...kinds].sort());
  const [question, choice, term, lanes, steps, show, end] = base.scenes;
  const compare = { ...choice, answer: undefined, say: '' };
  const { metadata, html } = build({ ...base, scenes: [show, lanes, compare, steps, term, { ...end, say: '' }] }, { write: false });
  assert.deepEqual(metadata.scenes.map(s => s.kind), ['show', 'lanes', 'choice', 'steps', 'term', 'end']);
  assert.doesNotMatch(html, /class="box tick/, 'a choice without an answer only compares');
  assert.ok(metadata.scenes.every(s => s.end - s.start >= 1.5), 'silent scenes still get time to play');
  assert.ok(question);
});

test('a lane trace and its ball share the same hops', () => {
  const { d, parts } = hopPath([1, 0.25, 0], 840, 180, 150);
  assert.ok(Math.abs(parts.reduce((sum, p) => sum + p.w, 0) - 1) < 1e-3, 'hop widths fill the track');
  assert.deepEqual(parts.map(p => p.h), [150, 38, 0]);
  assert.ok(parts[0].w > parts[1].w && parts[1].w > parts[2].w, 'higher hops travel further');
  assert.match(d, /^M0,180Q[\d.]+,-120 [\d.]+,180Q[\d.]+,105 [\d.]+,180L840,180$/);
});

test('an end card can carry a logo, and every icon name is drawable', () => {
  const base = sample(), end = base.scenes.at(-1);
  const logo = 'assets/fonts/Poppins-OFL.txt';
  assert.throws(() => normalizeConfig({ ...base, scenes: [...base.scenes.slice(0, -1), { ...end, logo }] }), /logo must be an image/);
  for (const inner of Object.values(glyphs)) assert.match(inner, /^(<(path|circle|rect) [^>]+\/>)+$/);
});

test('invalid settings are rejected before building', () => {
  const base = sample(), swap = (i, patch) => ({ ...base, scenes: base.scenes.map((s, k) => k === i ? { ...s, ...patch } : s) });
  assert.throws(() => normalizeConfig({ ...base, scenes: base.scenes.slice(0, -1) }), /last scene.*end card/);
  assert.throws(() => normalizeConfig({ ...base, scenes: [...base.scenes, base.scenes.at(-1)] }), /only the last/);
  assert.throws(() => normalizeConfig(swap(0, { kind: 'intro' })), /kind must be one of/);
  assert.throws(() => normalizeConfig(swap(0, { glyph: 'unicorn' })), /glyph must be one of/);
  assert.throws(() => normalizeConfig(swap(1, { answer: 2 })), /answer must be 0 or 1/);
  assert.throws(() => normalizeConfig(swap(1, { options: [base.scenes[1].options[0]] })), /exactly two options/);
  assert.throws(() => normalizeConfig(swap(3, { lanes: [{ label: 'One', hops: [0.5, 1.4] }, base.scenes[3].lanes[1]] })), /numbers from 0 to 1/);
  assert.throws(() => normalizeConfig(swap(3, { background: 'red' })), /background must be #RRGGBB/);
  assert.throws(() => normalizeConfig(swap(4, { items: [base.scenes[4].items[0]] })), /2–5 steps/);
  assert.throws(() => normalizeConfig(swap(5, { visual: { type: 'pie' } })), /type must be curve, bars, glyph or text/);
  assert.throws(() => normalizeConfig(swap(6, { contact: [] })), /contact must list 1–3 lines/);
});
