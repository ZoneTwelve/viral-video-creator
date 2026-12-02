import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { root, readConfig, normalizeConfig, build, slots, parseCaption, timeCaptions } from './build.mjs';

const sample = () => JSON.parse(fs.readFileSync(path.join(root, 'template.json'), 'utf8'));

test('the sample builds with empty slots: scenes back to back, then the end pill', () => {
  const { html, metadata } = build(readConfig(), { write: false, useSlots: false });
  metadata.scenes.forEach((scene, i) => { if (i) assert.ok(Math.abs(scene.start - metadata.scenes[i - 1].end) < 0.002); });
  assert.ok(Math.abs(metadata.duration - metadata.scenes.at(-1).end - sample().end.seconds) < 0.002);
  assert.deepEqual(metadata.emptyTakes, sample().takes.map(take => take.id));
  assert.match(html, /id="end"/);
  assert.doesNotMatch(html, /\{\{[A-Z0-9_]+\}\}/);
});

test('captions mark the point yellow and the claim red, and survive a second normalize', () => {
  assert.deepEqual(parseCaption('で{ここ}が[本番]').lines[0].map(run => run.tone), ['', 'y', '', 'r']);
  const { html } = build(normalizeConfig(readConfig()), { write: false, useSlots: false });
  assert.match(html, /<span class="y">タブだらけ<\/span>/);
  assert.match(html, /<span class="r">21個あるんだよ<\/span>/);
});

test('captions share a scene by length, or follow their own times', () => {
  const even = timeCaptions([{ text: 'ab' }, { text: 'abcdef' }], 10, 6);
  assert.deepEqual(even.map(c => [c.start, c.end]), [[10, 12], [12, 16]]);
  const timed = timeCaptions([{ text: 'ab', at: 0.5 }, { text: 'cd', at: 4 }], 10, 6);
  assert.deepEqual(timed.map(c => [c.start, c.end]), [[10.5, 14], [14, 16]]);
});

test('one slot per take: its length is the sum of its scenes, and a clip scene at the end is a silent tail', () => {
  const list = slots(readConfig(), { useSlots: false }), menu = list.find(slot => slot.id === 'c-menu');
  assert.equal(list.length, sample().takes.length);
  assert.equal(menu.seconds, 8.8);
  assert.equal(menu.speakBy, 5.8);
  assert.match(menu.direction, /last 3 s/);
  assert.equal(menu.aspect, '4:3 landscape');
});

test('the sample menu shows model names only: no labels, no credit costs', () => {
  const { html } = build(readConfig(), { write: false, useSlots: false });
  assert.doesNotMatch(html.slice(html.indexOf('<body>')), /credits?\b|mn-sub/i);
  assert.match(html, /<span class="mn-name solo">Claude Opus 5\.5<\/span>/);
});

test('bad scripts are refused', () => {
  const broken = change => () => { const config = sample(); change(config); normalizeConfig(config); };
  assert.throws(broken(c => { c.scenes[0].take = 'nobody'; }), /take must name/);
  assert.throws(broken(c => { c.scenes[5].take = 'a-tabs'; }), /next to each other/);
  assert.throws(broken(c => { c.scenes[7].captions = ['x']; }), /no caption band/);
  assert.throws(broken(c => { c.scenes[0].panel.kind = 'poster'; }), /panel.kind/);
  assert.throws(broken(c => { c.menu = null; }), /menu.models/);
});
