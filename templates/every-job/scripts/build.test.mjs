import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { root, readConfig, normalizeConfig, build, sayName } from './build.mjs';
import { esc } from './voiceover.mjs';

const sample = () => JSON.parse(fs.readFileSync(path.join(root, 'template.json'), 'utf8'));
const clips = html => [...html.matchAll(/<div id="cap\d+" class="cap (\w+) clip" data-start="([\d.]+)" data-duration="([\d.]+)"[^>]*>([\s\S]*?)<\/div>/g)]
  .map(m => ({ kind: m[1], start: Number(m[2]), end: Number(m[2]) + Number(m[3]), html: m[4] }));

test('the sample builds with a hook, an ask and an answer per beat, and an outro, back to back', () => {
  const { html, metadata } = build(readConfig(), { write: false });
  const caps = clips(html);
  assert.deepEqual(caps.map(c => c.kind), ['hookcap', ...sample().beats.flatMap(() => ['askcap', 'anscap']), 'outcap']);
  caps.forEach((c, i) => { if (i) assert.ok(Math.abs(c.start - caps[i - 1].end) < 0.002, 'caption ' + i + ' starts where the last one ends'); });
  assert.ok(Math.abs(caps.at(-1).end - metadata.duration) < 0.002);
  assert.ok(fs.existsSync(path.join(root, metadata.soundtrack)));
  assert.doesNotMatch(html, /\{\{[A-Z0-9_]+\}\}/);
});

test('each answer shows the model’s own label and credits from the menu, and the cursor lands on its row', () => {
  const config = readConfig(), { html, plan } = build(config, { write: false });
  const answers = clips(html).filter(c => c.kind === 'anscap');
  config.beats.forEach((b, i) => {
    if (b.model === undefined) return;
    const k = config.menu.models.findIndex(v => v.name === b.model), model = config.menu.models[k];
    assert.match(answers[i].html, new RegExp('>' + model.name.replace(/[.]/g, '\\.') + '<'));
    assert.ok(answers[i].html.includes(esc(model.tag + ' · ' + model.credits)), 'the chip carries the menu’s label and credits');
    const lit = plan.anims.find(a => a.kind === 'on' && a.sel === '#mr' + k + '-h');
    assert.ok(lit && Math.abs(lit.t - answers[i].start) < 0.002, 'the row lights up as its name is said');
    const cursor = plan.anims.filter(a => a.kind === 'cur' && a.target === '#mr' + k);
    assert.ok(cursor.length === 1 && cursor[0].t + cursor[0].d <= lit.t + 0.001, 'the cursor is on the row before it lights up');
  });
});

test('the menu opens before the first beat, and Auto mode swaps the list for its description', () => {
  const { plan } = build(readConfig(), { write: false });
  const first = plan.anims.find(a => a.kind === 'scroll' || (a.kind === 'cur' && a.target?.startsWith('#mr')));
  const open = plan.anims.find(a => a.kind === 'open' && a.sel === '#menuA');
  assert.ok(open.t < first.t);
  const knob = plan.anims.find(a => a.kind === 'knob'), swap = plan.anims.find(a => a.kind === 'show' && a.sel === '#menuB');
  assert.ok(knob && swap && swap.t > knob.t);
});

test('the stage holds spans only, so HyperFrames keeps one timeline row for it', () => {
  const { html } = build(readConfig(), { write: false });
  const stage = /<div id="stage"[^>]*>([\s\S]*?)<\/div>\n/.exec(html)[1];
  assert.doesNotMatch(stage, /<(div|svg|img|video)\b/);
});

test('model names are said as words, not as a minus sign', () => {
  assert.equal(sayName('GPT-6.2 Astra'), 'GPT 6.2 Astra');
  assert.equal(sayName('DeepSeek V4.1 Flash'), 'DeepSeek V 4.1 Flash');
  assert.equal(sayName('Claude Sonnet 5.5'), 'Claude Sonnet 5.5');
});

test('bad configs fail before any speech is generated', () => {
  const base = sample(), beats = patch => ({ ...base, beats: patch });
  assert.throws(() => normalizeConfig(beats([{ ask: 'a?', model: 'Nope 1' }, base.beats[1]])), /must be one of menu\.models/);
  assert.throws(() => normalizeConfig(beats([{ ask: 'a?', model: 'Claude Sonnet 5.5', auto: true }, base.beats[1]])), /exactly one of/);
  assert.throws(() => normalizeConfig(beats([{ ask: 'a?', auto: true }, base.beats[0]])), /last beat/);
  assert.throws(() => normalizeConfig({ ...base, menu: { ...base.menu, moreModels: [] } }), /more needs menu\.moreModels/);
  assert.throws(() => normalizeConfig({ ...base, menu: { ...base.menu, models: [{ ...base.menu.models[0], by: 'acme' }, ...base.menu.models.slice(1)] } }), /by must be one of/);
  assert.throws(() => normalizeConfig({ ...base, ui: { ...base.ui, cards: [{ title: 'x', kind: 'Image', art: 'photo', label: 'x' }] } }), /art must be one of/);
});
