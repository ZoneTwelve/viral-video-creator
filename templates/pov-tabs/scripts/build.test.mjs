import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { root, sceneTypes, readConfig, normalizeConfig, build, BROWSER, tabWidth } from './build.mjs';

const sample = () => JSON.parse(fs.readFileSync(path.join(root, 'template.json'), 'utf8'));
const clipBodies = html => [...html.matchAll(/<div id="[^"]+" class="[^"]*clip"[^>]*>([\s\S]*?)<\/div>\n/g)].map(m => m[1]);
const clipTimes = html => [...html.matchAll(/<div id="(cap\d+)" class="cap clip" data-start="([\d.]+)" data-duration="([\d.]+)"/g)].map(m => ({ id: m[1], start: Number(m[2]), end: Number(m[2]) + Number(m[3]) }));

test('the sample builds with one caption per voice line, captions that never overlap, and a soundtrack', () => {
  const { metadata, html } = build(readConfig(), { write: false });
  const caps = clipTimes(html);
  assert.equal(caps.length, metadata.lines);
  caps.forEach((c, i) => { assert.ok(c.end > c.start); if (i) assert.ok(c.start >= caps[i - 1].end - 1e-6, c.id + ' starts after the caption before it ends'); });
  assert.ok(fs.existsSync(path.join(root, metadata.soundtrack)));
  assert.ok(metadata.cut < metadata.duration, 'the end card follows the browser');
  assert.doesNotMatch(html, /\{\{[A-Z0-9_]+\}\}/);
});

test('clips hold plain spans only, so HyperFrames keeps one timeline row per clip', () => {
  for (const body of clipBodies(build(readConfig(), { write: false }).html)) assert.doesNotMatch(body, /<(div|svg|img|video)\b/);
});

test('tabs always fit the strip, and every tab click lands on a visible tab', () => {
  const { plan, metadata } = build(readConfig(), { write: false });
  for (let n = 1; n <= metadata.tabs; n++) assert.ok(BROWSER.x0 + n * tabWidth(n) <= BROWSER.x0 + BROWSER.strip + 1e-9);
  const clicks = plan.anims.filter(a => a.sel === '#tring');
  assert.ok(clicks.length >= 3);
  for (const c of clicks) {
    assert.equal(c.y, 28);
    assert.ok(c.x > BROWSER.x0 && c.x < BROWSER.x0 + BROWSER.strip, 'click at x=' + c.x + ' is on the strip');
    const tab = plan.anims.filter(a => a.kind === 'tab' && a.t <= c.t && /^#tb\d+$/.test(a.sel)).reduce((map, a) => map.set(a.sel, a), new Map());
    assert.ok([...tab.values()].some(a => a.left <= c.x && c.x <= a.left + a.width), 'a tab sits under the click at ' + c.t + 's');
  }
});

test('the model rows light up in menu order, and More models opens after the last one', () => {
  const { plan, config } = build(readConfig(), { write: false });
  const lit = plan.anims.filter(a => a.kind === 'on' && /^#mr\d+-h$/.test(a.sel));
  assert.deepEqual(lit.map(a => a.sel), config.scenes[1].menu.models.map((_, k) => '#mr' + k + '-h'));
  const sub = plan.anims.find(a => a.sel === '#sub' && a.kind === 'open'), open = plan.anims.find(a => a.sel === '#menuA' && a.kind === 'open');
  assert.ok(open.t < lit[0].t && lit.at(-1).t < sub.t);
});

test('bad configs fail before any speech is generated', () => {
  const base = sample();
  const scene = (i, patch) => ({ ...base, scenes: base.scenes.map((s, k) => k === i ? { ...s, ...patch } : s) });
  assert.throws(() => normalizeConfig({ ...base, scenes: [base.scenes[1], base.scenes[0], base.scenes[2]] }), new RegExp(sceneTypes.join(', ')));
  assert.throws(() => normalizeConfig(scene(0, { tabs: base.scenes[0].tabs.slice(0, 2) })), /scenes\[0\]\.tabs/);
  assert.throws(() => normalizeConfig(scene(0, { tabs: [{ ...base.scenes[0].tabs[0], color: 'green' }, ...base.scenes[0].tabs.slice(1)] })), /color must be #RRGGBB/);
  assert.throws(() => normalizeConfig(scene(1, { menu: { ...base.scenes[1].menu, moreModels: [] } })), /moreModels/);
  assert.throws(() => normalizeConfig({ ...base, pov: '' }), /pov/);
});
