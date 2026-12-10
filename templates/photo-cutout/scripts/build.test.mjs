import assert from 'node:assert/strict';
import test from 'node:test';
import { build, normalizeConfig, parseLine, timeBeats, when } from './build.mjs';

const scene = extra => ({ id: 'a', seconds: 2, captions: 'one|*two*', ...extra });

test('captions split on | and mark *…*', () => {
  const beats = parseLine('我要抱怨 *YouMind*|第二句');
  assert.equal(beats.length, 2);
  assert.deepEqual(beats[0].runs.map(r => r.highlight), [false, true]);
  const timed = timeBeats(beats, 10, 2);
  assert.ok(timed[0].start >= 10 && Math.abs(timed[1].end - 12) < 1e-9);
});

test('prop times accept seconds and scene anchors', () => {
  const scenes = [{ id: 's1', at: 0, seconds: 2 }, { id: 's2', at: 2, seconds: 3 }];
  assert.equal(when(1.5, scenes), 1.5);
  assert.equal(when('s2+0.4', scenes), 2.4);
  assert.equal(when('s2.end-0.5', scenes), 4.5);
  assert.throws(() => when('nope+1', scenes));
});

test('unknown moves, gags and takes are rejected', () => {
  assert.throws(() => normalizeConfig({ scenes: [scene({ puppet: { moves: ['dance'] } })] }), /moves/);
  assert.throws(() => normalizeConfig({ scenes: [scene({ screen: { gags: [{ kind: 'explode' }] } })] }), /gags/);
  assert.throws(() => normalizeConfig({ scenes: [scene({ take: 't9' })] }), /takes/);
});

test('a config without files builds with placeholders', () => {
  const { metadata, html } = build({ inputs: 'does-not-exist', takes: { t1: { audio: 'audio/t1.m4a', puppet: 'puppet/t1.webm' } },
    scenes: [scene({ take: 't1', screen: { media: 'screen/a.mp4', gags: [{ kind: 'flash', at: 0.5 }] } }), { id: 'b', seconds: 1, puppet: null }],
    props: [{ kind: 'card', text: 'Name', from: 'a+0.2', to: 'b.end', x: 100, y: 200 }] }, { write: false });
  assert.equal(metadata.duration, 2 + 1 + 2.4);
  assert.deepEqual(metadata.missing.sort(), ['audio/t1.m4a', 'puppet/t1.webm', 'screen/a.mp4']);
  assert.match(html, /PUPPET/); assert.match(html, /prop-0/);
});

test('format: landscape lays the same scenes out on a 1920×1080 stage; portrait stays as it was', () => {
  const scenes = [scene({ take: 't1', screen: { media: 'screen/a.mp4' } }), { id: 'b', seconds: 1, captions: 'x', captionX: 300 }];
  const base = { inputs: 'does-not-exist', takes: { t1: { audio: 'audio/t1.m4a', puppet: 'puppet/t1.webm' } }, scenes };
  const tall = build(base, { write: false }), wide = build({ ...base, format: 'landscape' }, { write: false });
  assert.deepEqual([tall.metadata.width, tall.metadata.height, wide.metadata.width, wide.metadata.height], [1080, 1920, 1920, 1080]);
  assert.match(tall.html, /data-width="1080" data-height="1920"/); assert.match(tall.html, /from\(id, \{ y: 900 \}/); assert.match(tall.html, /id="puppet-0"[^>]*top:800px/);
  assert.match(wide.html, /data-width="1920" data-height="1080"/); assert.match(wide.html, /id="puppet-0"[^>]*top:-40px/); assert.match(wide.html, /id="screen-0"[^>]*left:770px/);
  assert.match(wide.html, /style="top:930px;left:300px"/);
  assert.deepEqual(wide.metadata.scenes, tall.metadata.scenes);
  assert.doesNotMatch(wide.html, /\{\{[A-Z_]+\}\}/);
  assert.throws(() => normalizeConfig({ ...base, format: 'square' }), /format/);
});
