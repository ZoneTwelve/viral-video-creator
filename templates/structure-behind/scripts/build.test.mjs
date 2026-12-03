import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { root, strip, glyphNames, readConfig, normalizeConfig, timeline, build } from './build.mjs';

const sample = () => JSON.parse(fs.readFileSync(path.join(root, 'template.json'), 'utf8'));
const sceneBodies = html => [...html.matchAll(/<div id="sc-\d+" class="scene clip[^"]*"[^>]*>([\s\S]*?)<\/div>\n/g)].map(m => m[1]);
const stage = (name, extra = {}) => ({ name, line: 'One short line about ' + name + '.', ...extra });

test('the bundled sample builds a hook, one scene per stage and the end card, back to back', () => {
  const { metadata, html } = build(readConfig(), { write: false });
  assert.deepEqual(metadata.scenes.map(s => s.kind), ['hook', 'stage', 'stage', 'stage', 'stage', 'stage', 'stage', 'end']);
  metadata.scenes.forEach((s, i) => assert.ok(i === 0 || Math.abs(s.start - metadata.scenes[i - 1].end) < 1e-9, 'scenes are back to back'));
  assert.equal(metadata.duration, metadata.scenes.at(-1).end);
  assert.match(html, /data-composition-id="structure-behind" data-start="0" data-duration="[\d.]+" data-width="1080" data-height="1920"/);
  assert.doesNotMatch(html, /\{\{[A-Z_]+\}\}/);
  assert.doesNotMatch(html, /\{subject\}|%n/);
  assert.match(html, /<span class="h-note" id="hn-0">6 stages · the Gingiris playbook<\/span>/);
  assert.match(html, /<span id="eb-7-0" class="w">Gingiris<\/span>/);
  assert.match(html, />https:\/\/gingiris\.com<\/span>/);
  assert.match(metadata.soundtrack, /^assets\/audio\/mix-[0-9a-f]{16}\.m4a$/);
  assert.equal(build({ ...sample(), sfx: false }, { write: false }).metadata.soundtrack, null, 'no music and no sound effects means no audio');
});

test('scenes hold plain spans only, so HyperFrames keeps one timeline row per scene', () => {
  const bodies = sceneBodies(build(readConfig(), { write: false }).html);
  assert.equal(bodies.length, 8);
  for (const body of bodies) assert.doesNotMatch(body, /<(div|svg|img|video)\b/);
});

test('blocks fill the strip in proportion to each stage\'s seconds', () => {
  const stages = build(readConfig(), { write: false }).metadata.scenes.filter(s => s.kind === 'stage');
  assert.ok(Math.abs(stages[0].left - strip.left) < 1e-9);
  assert.ok(Math.abs(stages.at(-1).left + stages.at(-1).width - strip.left - strip.width) < 1e-6);
  stages.forEach((s, i) => { if (i) assert.ok(Math.abs(s.left - stages[i - 1].left - stages[i - 1].width - strip.gap) < 1e-6); });
  const [a, b] = stages;
  assert.ok(Math.abs(a.width / b.width - (a.end - a.start) / (b.end - b.start)) < 1e-6);
});

test('3 and 8 stages both build, for any subject, with or without the optional fields', () => {
  const base = sample();
  const three = build({ ...base, subject: 'start-up', stages: ['Problem', 'Product', 'Distribution'].map(n => stage(n)) }, { write: false });
  assert.equal(three.metadata.scenes.length, 5);
  assert.equal(three.metadata.labels.vertical, false, 'wide blocks keep their labels upright');
  assert.match(three.html, /<span id="hs-0-0" class="w">start-up<\/span>/);
  assert.match(three.html, /<span class="s-digit">1<\/span>/); // no icon: the tile shows the number
  const eight = build({ ...base, subject: 'company', hook: { title: 'What every great {subject} is built on' },
    stages: glyphNames.slice(0, 8).map((icon, i) => stage('Contributor ' + (i + 1), { icon, when: 'Year ' + (i + 1), example: 'An example', tone: i % 2 ? 'dark' : 'light' })) }, { write: false });
  assert.equal(eight.metadata.scenes.length, 10);
  assert.equal(eight.metadata.labels.vertical, true, 'narrow blocks turn their labels on their side');
  assert.ok(eight.metadata.labels.size >= 18);
  assert.match(eight.html, /<b>company<\/b> is built on/);
  assert.doesNotMatch(eight.html, /class="h-note"/);
  for (const body of sceneBodies(eight.html)) assert.doesNotMatch(body, /<(div|svg|img|video)\b/);
});

test('stage length follows the text unless seconds is given', () => {
  const base = sample(), { scenes } = timeline(normalizeConfig({ ...base, stages: [stage('A', { seconds: 2 }), stage('B'), stage('C', { line: 'x'.repeat(90), example: 'y'.repeat(44) })] }));
  assert.deepEqual(scenes.filter(s => s.kind === 'stage').map(s => s.duration), [2, 3, 5.7]);
});

test('invalid configs are rejected with the field name', () => {
  const base = sample(), with0 = patch => ({ ...base, stages: [{ ...base.stages[0], ...patch }, ...base.stages.slice(1)] });
  assert.throws(() => normalizeConfig({ ...base, subject: '' }), /subject must be text/);
  assert.throws(() => normalizeConfig({ ...base, hook: { title: 'The structure behind every great repo' } }), /hook\.title must contain \{subject\} once/);
  assert.throws(() => normalizeConfig({ ...base, stages: base.stages.slice(0, 2) }), /3–8 stages/);
  assert.throws(() => normalizeConfig({ ...base, stages: Array.from({ length: 9 }, (_, i) => stage('S' + i)) }), /3–8 stages/);
  assert.throws(() => normalizeConfig(with0({ name: 'A stage name that is far too long' })), /stages\[0\]\.name must be text up to 20/);
  assert.throws(() => normalizeConfig(with0({ line: '' })), /stages\[0\]\.line/);
  assert.throws(() => normalizeConfig(with0({ icon: 'unicorn' })), new RegExp('icon must be one of ' + glyphNames[0]));
  assert.throws(() => normalizeConfig(with0({ tone: 'neon' })), /tone must be one of light, dark/);
  assert.throws(() => normalizeConfig(with0({ seconds: 30 })), /stages\[0\]\.seconds/);
  assert.throws(() => normalizeConfig({ ...base, end: { ...base.end, brand: '' } }), /end\.brand/);
  assert.throws(() => normalizeConfig({ ...base, end: { ...base.end, contact: [] } }), /end\.contact must be a list of 1–3/);
  assert.throws(() => normalizeConfig({ ...base, end: { ...base.end, logo: 'logo.gif' } }), /end\.logo/);
  assert.throws(() => normalizeConfig({ ...base, colors: { accent: 'peach' } }), /colors\.accent must be #RRGGBB/);
  assert.throws(() => normalizeConfig({ ...base, music: { file: 'song.txt' } }), /music\.file/);
  assert.throws(() => build({ ...base, stages: [stage('A', { seconds: 2 }), ...Array.from({ length: 7 }, (_, i) => stage('S' + i, { seconds: 10 }))] }, { write: false }), /too short next to the others/);
  assert.throws(() => build({ ...base, end: { ...base.end, logo: '../swap-list/assets/brand/youmind-app-icon.png' } }, { write: false }), /leaves the template/);
});
