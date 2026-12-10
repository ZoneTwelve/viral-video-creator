import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { root, kinds, platforms, readConfig, normalizeConfig, measure, fit, build } from './build.mjs';

const sample = () => JSON.parse(fs.readFileSync(path.join(root, 'template.json'), 'utf8'));
const dry = { write: false };

test('the bundled sample builds 53 seconds of back-to-back scenes and uses every scene kind', () => {
  const { metadata, html, steps } = build(readConfig(), dry);
  assert.equal(metadata.duration, 53);
  assert.equal(metadata.scenes.length, 31);
  metadata.scenes.forEach((s, i) => assert.ok(i === 0 || Math.abs(s.start - metadata.scenes[i - 1].end) < 1e-9));
  assert.deepEqual([...new Set(metadata.scenes.map(s => s.kind.split('/')[0]))].sort(), [...kinds].sort());
  assert.equal((html.match(/class="clip scene/g) || []).length, 31);
  assert.doesNotMatch(html, /\{\{[A-Z0-9_]+\}\}/);
  assert.doesNotMatch(html, /<audio/);
  // Every animated selector exists on the page.
  for (const { sel } of steps) assert.ok(html.includes('id="' + sel.slice(1).split(' ')[0] + '"'), sel);
  for (const step of steps) assert.ok(step.t >= 0 && step.t <= metadata.duration, step.sel);
});

test('a checked config can be built again without losing headings or list items', () => {
  const config = normalizeConfig(sample());
  assert.equal(normalizeConfig(config), config);
  assert.match(build(config, dry).html, /<span data-tag="h2" id="s6-b3"/);
});

test('display lines are sized to fit the frame, and all-caps Latin uses the tall face', () => {
  assert.equal(measure('一切'), 2);
  assert.deepEqual(fit('一切', 470, 1540), { tall: false, size: 470 });
  assert.ok(fit('为学习和创作而生的', 300, 1640).size <= 1640 / 9);
  assert.equal(fit('YOUTUBE · PDF', 260).tall, true);
  assert.equal(fit('AI 工作室', 470).tall, false);
});

test('a build scene with one part keeps the line and lands the verdict under it', () => {
  const config = sample();
  config.scenes = [{ kind: 'build', seconds: 1, parts: ['3 份报告'], big: '进。' }];
  const { html, steps } = build(config, dry);
  assert.match(html, /class="final left"/);
  assert.doesNotMatch(html, /class="phrase"/);
  assert.deepEqual(steps.filter(s => s.from).map(s => s.t), [0, 0.42]);
  assert.deepEqual(steps.find(s => s.sel === '#glow'), { sel: '#glow', t: 0, to: { opacity: 0 } });
});

test('the flat theme marks light scenes and ends a claim on the accent, and chrome keeps the glow', () => {
  const flat = build(readConfig(), dry);
  assert.match(flat.html, /class="theme-flat"/);
  assert.equal((flat.html.match(/class="clip scene light"/g) || []).length, 6);
  assert.match(flat.html, /AI 工作室<i class="sq"><\/i>/);
  assert.match(flat.html, /进<i class="dot-c">。<\/i>/);
  assert.ok(flat.steps.filter(s => s.sel === '#glow').every(s => s.to.opacity === 0));
  const chrome = build({ ...sample(), theme: 'chrome' }, dry);
  assert.doesNotMatch(chrome.html, /class="clip scene light"/);
  assert.ok(chrome.steps.some(s => s.sel === '#glow' && s.to.opacity === 1));
  assert.throws(() => normalizeConfig({ ...sample(), theme: 'neon' }), /theme must be/);
});

test('the orbit takes every platform, and a film not in Chinese gets Latin glyphs and a hub label that fits', () => {
  const config = sample();
  config.language = 'en';
  config.scenes = [{ kind: 'orbit', seconds: 2, label: 'Social Media', platforms: Object.keys(platforms) }];
  const { html } = build(config, dry);
  assert.equal((html.match(/class="sat/g) || []).length, Object.keys(platforms).length);
  assert.match(html, /background:#FF2442">RED</);
  assert.match(html, /background:#07C160">We</);
  const size = Number(html.match(/<span style="font-size:(\d+)px">Social Media</)[1]);
  assert.ok(size < 44 && size * measure('Social Media', false) <= 270);
  assert.doesNotMatch(html.replace(/<link[^>]*>/g, ''), /[　-〿一-鿿]/);
  // The Chinese sample keeps its glyphs and its label size.
  const zh = build(readConfig(), dry).html;
  assert.match(zh, />小红书</);
  assert.match(zh, /<span>社交媒体<\/span>/);
});

test('a Japanese film puts a Japanese face ahead of Noto Sans SC, and other languages build as before', () => {
  const zh = build(readConfig(), dry).html;
  assert.doesNotMatch(zh, /Film JP/);
  assert.match(zh, /--display: 'Film Wide', 'Noto Sans SC', sans-serif;/);
  const config = sample();
  config.language = 'ja';
  const ja = build(config, dry).html;
  assert.match(ja, /<html lang="ja">/);
  assert.equal((ja.match(/@font-face \{ font-family: 'Film JP'; src: local\('HiraginoSans-W[369]'\)/g) || []).length, 3);
  assert.match(ja, /--display: 'Film Wide', 'Film JP', 'Noto Sans SC', sans-serif;/);
  assert.doesNotMatch(ja, /\{\{[A-Z0-9_]+\}\}/);
  // Nothing else in the page's styles differs from the Chinese build.
  const head = page => page.slice(0, page.indexOf('</head>'));
  assert.equal(head(ja).replace(/\n    @font-face \{ font-family: 'Film JP'[^\n]*/g, '').replaceAll("'Film JP', ", '').replace('lang="ja"', 'lang="zh-CN"'), head(zh));
});

test('cjkFont puts the named face ahead of Noto Sans SC and changes nothing else', () => {
  const plain = build(sample(), dry).html, config = sample();
  config.cjkFont = 'Noto Sans TC';
  const tc = build(config, dry).html;
  assert.match(tc, /--display: 'Film Wide', 'Noto Sans TC', 'Noto Sans SC', sans-serif;/);
  assert.equal(tc.replaceAll("'Noto Sans TC', ", ''), plain);
  config.cjkFont = "x'; }";
  assert.throws(() => build(config, dry), /cjkFont/);
});

test('a video window plays as its own clip over a still panel that carries the rim and halo', t => {
  const file = 'assets/inputs/build-test-clip.mp4', full = path.join(root, file);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, '');
  t.after(() => fs.rmSync(full, { force: true }));
  const config = sample();
  config.scenes = [{ kind: 'screen', seconds: 2, screen: { type: 'media', file } }];
  const { html, steps } = build(config, dry);
  assert.match(html, /<span class="win-back" id="s0-back"><\/span>/);
  assert.match(html, /<video id="s0-video" class="clip win-video" src="assets\/inputs\/build-test-clip\.mp4" data-start="0" data-duration="2"/);
  // The panel stays still so its edges stay under the clip's.
  assert.ok(!steps.some(s => s.sel.startsWith('#s0-')));
});

test('a full-frame picture fills the frame with no window, panel or tilt', t => {
  const clip = 'assets/inputs/build-test-full.mp4', still = 'assets/inputs/build-test-full.png';
  for (const file of [clip, still]) { fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true }); fs.writeFileSync(path.join(root, file), ''); }
  t.after(() => { for (const file of [clip, still]) fs.rmSync(path.join(root, file), { force: true }); });
  const config = sample();
  config.scenes = [{ kind: 'screen', seconds: 2, screen: { type: 'media', file: clip, full: true } }, { kind: 'screen', seconds: 1, screen: { type: 'media', file: still, full: true } }];
  const { html, steps } = build(config, dry);
  assert.match(html, /<video id="s0-video" class="clip win-video full" src="assets\/inputs\/build-test-full\.mp4" data-start="0" data-duration="2"/);
  assert.doesNotMatch(html, /class="win-back"/);
  assert.match(html, /<span class="win full" id="s1-win"><img src="assets\/inputs\/build-test-full\.png"/);
  assert.ok(!steps.some(s => s.sel.startsWith('#s0-') || s.sel.startsWith('#s1-')));
  config.scenes[0].screen.full = 'yes';
  assert.throws(() => normalizeConfig(config), /scenes\[0\]\.screen\.full must be true or false/);
});

test('typing steps carry the text and stay inside their scene', () => {
  const config = sample();
  config.scenes = [{ kind: 'screen', seconds: 4, screen: { type: 'prompt', text: '把这 3 份报告做成 PPT' } }];
  const typing = build(config, dry).steps.find(s => s.text !== undefined);
  assert.equal(typing.text, '把这 3 份报告做成 PPT');
  assert.ok(typing.t + typing.d < 4);
});

test('bad input is refused with the field named', () => {
  const broken = change => { const config = sample(); change(config); return () => normalizeConfig(config); };
  assert.throws(broken(c => { c.scenes[0].kind = 'intro'; }), /scenes\[0\]\.kind/);
  assert.throws(broken(c => { c.scenes[1].seconds = 0; }), /scenes\[1\]\.seconds/);
  assert.throws(broken(c => { c.scenes.find(s => s.kind === 'orbit').platforms[0] = 'myspace'; }), /platforms must use/);
  assert.throws(broken(c => { c.scenes.find(s => s.kind === 'inline').lines[0] = '再来{9}'; }), /uses \{9\}/);
  assert.throws(broken(c => { c.slides.length = 2; }), /at least three/);
  assert.throws(broken(c => { c.music.file = 'assets/inputs/missing.mp3'; }), /music\.file was not found/);
  assert.throws(broken(c => { c.scenes.find(s => s.screen?.mode === 'edit').screen.blocks.forEach(b => delete b.to); }), /needs at least one block/);
});
