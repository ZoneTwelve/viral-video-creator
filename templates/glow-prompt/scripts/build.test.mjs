import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { root, SOUND, LENGTH, FPS, LAG, PRESETS, MARKS, FONTS, SHARED, OUTRO_CAP, frameOf, land, assign, keystrokes, chipRow, readConfig, normalizeConfig, build } from './build.mjs';

const sample = () => JSON.parse(fs.readFileSync(path.join(root, 'template.json'), 'utf8'));
const dry = { write: false };
const textOnly = (extra = {}) => ({ ...sample(), music: { file: '' }, ...extra });
const near = (a, b) => Math.abs(a - b) < 1e-3;

// The rule, worked out here on its own: a change for a moment of the track shows on the first 30 fps frame that starts
// at least 10 ms after the moment. Its step never starts before the moment, starts after the frame before (which shows
// none of it), and a move is already under way on its own frame.
const firstFrame = t => Math.ceil((t + 0.01) * 30 - 1e-9) / 30;
const onRule = (t, step, label) => {
  const F = firstFrame(t);
  assert.ok(F - t >= 0.01 - 1e-9 && F - 1 / 30 - t < 0.01, label + ': frame ' + F * 30 + ' is the first ≥ 10 ms after ' + t);
  assert.ok(step.t >= t - 1e-9, label + ': starts at ' + step.t + ', before its moment ' + t);
  assert.ok(step.t > F - 1 / 30 + 1e-9 && step.t <= F + 1e-9, label + ': starts at ' + step.t + ', not in the frame before ' + F * 30);
};
// Every measured moment that starts something, with an element that must change on it.
const HITS = () => [
  ['hit', SOUND.hit, '#a-streak'], ...SOUND.brand1.map((t, n) => ['brand1 ' + n, t, '#a-g' + n]), ['dark', SOUND.dark, '#g-dark'],
  ['burst', SOUND.burst, '#b-lock'], ['scatter', SOUND.scatter, '#b-lock'], ['ui', SOUND.ui, '#c'], ['question', SOUND.question, '#c-q'],
  ['tools', SOUND.tools, '#c-row'], ['caret', SOUND.caret, '#c-caret'], ['chips', SOUND.chips, '#c-chip0'], ['key 0', SOUND.keys[0], '#c-k0'],
  ['enter', SOUND.enter, '#c-fill'], ['label', SOUND.label, '#c-label'], ['drag', SOUND.drag, '#c-doc'], ['drop', SOUND.drop, '#c-btn'],
  ['thud', SOUND.thud, '#c-btn'], ['collapse', SOUND.collapse, '#c-pill'], ['analyze', SOUND.analyze, '#d-pill'], ...SOUND.dots.map((t, n) => ['dot ' + n, t, '#d-1']),
  ['out', SOUND.out, '#d-stretch'], ['glint', SOUND.glint, '#e-glint'], ['flip', SOUND.flip, '#e-card'], ['surge', SOUND.surge, '#e-card'],
  ['ring', SOUND.ring, '#f-ring'], ['streak', SOUND.streak, '#f-glow'], ...SOUND.brand2.map((t, n) => ['brand2 ' + n, t, '#f-g' + n]), ['sign', SOUND.sign, '#f-sg']
];

test('the timing map is the bundled track, in order and inside the film', () => {
  assert.equal(FPS, 30);
  assert.equal(LAG, 0.01);
  assert.equal(LENGTH, 14.9);
  assert.equal(SOUND.keys.length, 29);
  const flat = [SOUND.hit, ...SOUND.brand1, SOUND.dark, SOUND.burst, SOUND.scatter, SOUND.ui, SOUND.focus, SOUND.question, SOUND.tools, SOUND.caret, SOUND.chips, ...SOUND.keys, SOUND.enter,
    SOUND.label, SOUND.drag, SOUND.drop, SOUND.thud, SOUND.collapse, SOUND.analyze, ...SOUND.dots, SOUND.out, SOUND.glint, SOUND.flip, SOUND.surge, SOUND.ring, SOUND.streak, ...SOUND.brand2, SOUND.sign, SOUND.low];
  flat.forEach((t, k) => { if (k) assert.ok(t > flat[k - 1], 'moment ' + k + ' (' + t + ') comes after ' + flat[k - 1]); });
  assert.ok(SOUND.low < LENGTH);
  // The reference's three cuts land on the reference's frames: dark at 2.10, the interface at 4.00, the ring at 12.03.
  assert.deepEqual([SOUND.dark, SOUND.ui, SOUND.ring].map(t => Math.round(frameOf(t) * 30)), [63, 120, 361]);
  // The sign-off dissolves in on frames 411–413, as the reference's does on 410–413; the low hit after it changes nothing.
  assert.equal(Math.round(frameOf(SOUND.sign) * 30), 411);
});

test('assign and keystrokes pair letters onto ticks, never inventing ticks', () => {
  assert.deepEqual(assign(4, 4), [0, 1, 2, 3]);
  assert.deepEqual(assign(5, 4), [0, 1, 2, 3, 3]);
  assert.deepEqual(assign(8, 4), [0, 0, 1, 1, 2, 2, 3, 3]);
  assert.deepEqual(assign(2, 4), [0, 3]);
  assert.deepEqual(keystrokes('Neon', 4).map(u => u.text), ['N', 'e', 'o', 'n']);
  assert.deepEqual(keystrokes('Astra', 4).map(u => u.text), ['A', 's', 't', 'ra']);
  assert.deepEqual(keystrokes('HappyWan', 4).map(u => u.text), ['Ha', 'pp', 'yW', 'an']);
  assert.deepEqual(keystrokes('Seedance', 4).map(u => u.text), ['Se', 'ed', 'an', 'ce']);
  // The reference prompt is 30 characters on 29 clicks: one space rides on the letter after it.
  const ref = keystrokes(SHARED.prompt, SOUND.keys.length);
  assert.equal(ref.length, 29);
  assert.equal(ref.map(u => u.text).join(''), SHARED.prompt);
  assert.deepEqual(ref.map(u => u.tick), [...Array(29).keys()]);
  // A short prompt spreads over the clicks with the first and the last kept.
  const short = keystrokes('Hi', 29);
  assert.deepEqual(short.map(u => u.tick), [0, 28]);
});

test('the sample is the Neon preset with the reference copy and a measured track', () => {
  const c = readConfig();
  assert.equal(c.preset, 'neon');
  assert.equal(c.brand.name, 'Neon');
  assert.equal(c.brand.signoff, 'Gemini Neon');
  assert.equal(c.placeholder, 'Ask Neon');
  assert.equal(c.greeting, 'Hi Alex');
  assert.equal(c.question, 'Where should we start?');
  assert.equal(c.prompt, 'Help me organize this Document');
  assert.equal(c.upload.label, 'Upload Document');
  assert.deepEqual(c.chips.map(x => x.label), ['Create image', 'Create music', 'Help me learn', 'Boost my day', 'Write anything']);
  assert.equal(c.result.kind, 'doc');
  assert.match(c.result.title, /^Q2 Marketing Campaign/);
  assert.ok(c.result.sections.some(s => s.lines.some(l => l.includes('Neon'))), '{name} is filled in');
  assert.ok(fs.existsSync(path.join(root, c.music.file)));
});

test('every preset builds; marks, fonts and chips are its own', () => {
  for (const [name, p] of Object.entries(PRESETS)) {
    const { html, metadata, config } = build(textOnly({ preset: name }), dry);
    assert.equal(metadata.preset, name);
    assert.doesNotMatch(html, /\{\{[A-Z0-9_]+\}\}/);
    assert.ok(MARKS[p.mark] && fs.existsSync(path.join(root, MARKS[p.mark].file)), name + ' mark is a logo file in assets/brand');
    assert.match(MARKS[p.mark].file, /^assets\/brand\//);
    for (const role of ['display', 'ui']) assert.ok(fs.existsSync(path.join(root, FONTS[p.fonts[role]].file)), name + ' ' + role + ' font file');
    assert.ok(chipRow(config.chips).width <= 1720, name + ' chips fit');
    assert.equal(metadata.wordmark.length, Math.min(4, [...p.name].length), name + ' types on the four ticks');
    assert.equal(metadata.wordmark.map(u => u.text).join(''), p.name);
    assert.ok(html.includes('>' + p.signoff.replaceAll(' ', '&nbsp;') + '<'), name + ' sign-off');
    assert.ok(html.includes('Ask ' + p.name), name + ' placeholder');
    // No credits or pricing anywhere.
    assert.doesNotMatch(html.replace(/<script[^]*<\/script>/, ''), /credit|\$\d|pricing/i);
  }
});

test('the closing lockup: the reference cap height, no dark disc, a one-colour mark on light of its own hue', () => {
  for (const [name, p] of Object.entries(PRESETS)) {
    const { html } = build(textOnly({ preset: name }), dry);
    const plan = JSON.parse(html.match(/var plan = (\{.*\});\n/)[1]);
    assert.equal(plan.fitLock.cap, OUTRO_CAP, name + ' cap height');
    assert.equal(plan.fitLock.maxWord, 768, name + ' long names stop at 40 % of the width');
    assert.doesNotMatch(html, /class="mhalo"/, name + ' has no dark disc behind the mark');
    const dark = ['b', 'f'].map(k => html.match(new RegExp('id="' + k + '-mk"[^]*?</span></span>'))[0]);
    for (const m of dark) assert.equal(m.includes('class="mkm"'), Boolean(MARKS[p.mark].mono || p.look.outroMark === 'mono'), name + ' dark-ground mark');
  }
  // The Claude and ByteDance marks would sit on light of their own hue: one colour there, the colour mark on the light opening.
  for (const name of ['opus', 'seedance']) {
    const { html } = build(textOnly({ preset: name }), dry);
    assert.match(html.match(/id="a-mk"[^]*?<\/span><\/span>/)[0], /class="mkf"/, name + ' opening mark in colour');
  }
  // The Grok letter is drawn tight enough to read as a G.
  const g = JSON.parse(build(textOnly({ preset: 'grok' }), dry).html.match(/var plan = (\{.*\});\n/)[1]).particles;
  assert.ok(g.edge <= 1.5 && g.strays <= 0.06 * g.count && g.drift < 1, 'grok particle G');
});

test('a config of text alone builds the 14.9-second film with every step on a known element', () => {
  const { metadata, html, steps } = build(textOnly(), dry);
  assert.equal(metadata.duration, 14.9);
  assert.equal(metadata.music, null);
  assert.doesNotMatch(html, /<(audio|video|img)\b/);
  // Inside the wrapper everything is a span (or an inline i or b): HyperFrames reads a nested div as an element of its own.
  const wrap = html.match(/<div id="s0"[^>]*>([^]*?)\n<\/div>/)[1];
  assert.doesNotMatch(wrap, /<div\b/);
  for (const { sel } of steps) assert.ok(html.includes('id="' + sel.slice(1) + '"'), sel);
  for (const s of steps) assert.ok(s.t >= 0 && s.t + (s.d || 0) <= LENGTH + 1e-9, s.sel + ' at ' + s.t);
});

test('every change on a moment of the track shows on the first frame at least 10 ms after it, never before it', () => {
  const { steps } = build(readConfig(), dry);
  for (const [name, t, sel] of HITS()) {
    const mine = steps.filter(s => s.sel === sel && near(s.t, land(t)));
    assert.ok(mine.length, name + ': nothing on ' + sel + ' at ' + land(t));
    for (const s of mine) {
      onRule(t, s, name + ' ' + s.sel);
      // Hits are sets, linear moves or moves that ease out: an ease-in hides the change for frames.
      if (s.d) assert.match(s.ease, /^(none|spring|.*\.out(\(.*\))?)$/, name + ' ' + s.sel + ' eases ' + s.ease);
    }
  }
  // The prompt: each unit appears on its own key click.
  const keys = steps.filter(s => /^#c-k\d+$/.test(s.sel) && s.t > 0 && !s.d);
  assert.equal(keys.length, 29);
  keys.forEach(s => assert.ok(SOUND.keys.some(k => near(land(k), s.t)), s.sel + ' at ' + s.t));
  // Nothing changes on the low hit: the sign-off is already held.
  assert.ok(!steps.some(s => near(s.t, land(SOUND.low))), 'a step on the low hit');
});

test('moves on one element never overlap on the same property', () => {
  for (const name of Object.keys(PRESETS)) {
    const { steps } = build(textOnly({ preset: name }), dry);
    const runs = new Map();
    for (const s of steps.filter(s => s.d)) for (const k of Object.keys(s.to)) {
      const key = s.sel + ' ' + k, list = runs.get(key) || [];
      for (const [a, b] of list) assert.ok(s.t >= b - 1e-6 || s.t + s.d <= a + 1e-6, name + ': ' + key + ' overlaps at ' + s.t);
      list.push([s.t, s.t + s.d]); runs.set(key, list);
    }
  }
});

test('a video result plays in a card of its own shape, timed on the video itself', () => {
  // Uses the Seedance clip from the idea folder's inputs when it is there (inputs are not in git).
  const clip = 'assets/inputs/45-glow-prompt-models/seedance-peiyun-live.mp4';
  if (!fs.existsSync(path.join(root, clip))) return;
  const { html, metadata, steps } = build(textOnly({ preset: 'seedance', result: { kind: 'video', video: clip, start: 1 } }), dry);
  // Two thirds of the frame high.
  assert.deepEqual(metadata.card, [1280, 720]);
  // The pill streaks off on the third dot tick, so the clip is on screen for two seconds before the flip.
  assert.ok(near(metadata.moments.out, land(SOUND.dots[2])));
  const start = Number(html.match(/<video id="e-video"[^>]*data-start="([\d.]+)"/)[1]);
  assert.ok(land(SOUND.flip) - start >= 2, 'the clip plays ' + (land(SOUND.flip) - start).toFixed(2) + ' s before the flip');
  assert.ok(!steps.some(s => /^#d-\d$/.test(s.sel) && s.t >= metadata.moments.out), 'no dot step after the exit');
  assert.match(html, /<video id="e-video" class="clip evid"[^>]*data-media-start="1"[^>]*muted/);
  assert.ok(metadata.card[0] > 0 && metadata.card[1] > 0);
});

// The restrained style: the same moments on its own elements.
const RS_HITS = () => [
  ['hit', SOUND.hit, '#a-mk'], ...SOUND.brand1.map((t, n) => ['brand1 ' + n, t, '#a-g' + n]), ['dark', SOUND.dark, '#g-dark'],
  ['burst', SOUND.burst, '#b-lock'], ['scatter', SOUND.scatter, '#b-lock'], ['ui', SOUND.ui, '#c'], ['question', SOUND.question, '#c-q'],
  ['tools', SOUND.tools, '#c-row'], ['caret', SOUND.caret, '#c-caret'], ['chips', SOUND.chips, '#c-chip0'], ['key 0', SOUND.keys[0], '#c-k0'],
  ['enter', SOUND.enter, '#c-fill'], ['label', SOUND.label, '#c-label'], ['drag', SOUND.drag, '#c-doc'], ['drop', SOUND.drop, '#c-btn'],
  ['thud', SOUND.thud, '#c-btn'], ['collapse', SOUND.collapse, '#c-btn'], ['analyze', SOUND.analyze, '#c-status'], ['dot 0', SOUND.dots[0], '#d-1'],
  ['out', SOUND.dots[1], '#e-card'], ['glint', SOUND.glint, '#e-ul'], ['flip', SOUND.flip, '#e-card'], ['surge', SOUND.surge, '#e-card'],
  ['ring', SOUND.ring, '#hz-glow'], ['streak', SOUND.streak, '#hz-flare'], ...SOUND.brand2.map((t, n) => ['brand2 ' + n, t, '#f-g' + n]), ['sign', SOUND.sign, '#f-sg']
];

test('style "restrained": the horizon instead of the glows, dry type, a short wait, every step on a known element', () => {
  for (const name of Object.keys(PRESETS)) {
    const { html, steps, metadata } = build(textOnly({ preset: name, style: 'restrained' }), dry);
    assert.equal(metadata.style, 'restrained');
    assert.match(html, /class="scene-root rs"/);
    assert.match(html, /id="hz"/);
    assert.doesNotMatch(html, /id="(f-ring|f-glow|f-streak|f-bloom|b-flare|b-ring|a-ring|a-blob|a-streak|c-pill|c-ring|d-pill|g-glow)"/, name + ' has a glow element');
    for (const { sel } of steps) assert.ok(html.includes('id="' + sel.slice(1) + '"'), name + ' ' + sel);
    for (const s of steps) assert.ok(s.t >= 0 && s.t + (s.d || 0) <= LENGTH + 1e-9, name + ' ' + s.sel + ' at ' + s.t);
    const plan = JSON.parse(html.match(/var plan = (\{.*\});\n/)[1]);
    assert.equal(plan.particles.mode, 'dots');
    assert.ok(plan.particles.count <= 800 && plan.particles.strays === 0);
    assert.ok(plan.fitLock.maxWord <= 480 && plan.fitLock.maxSign <= 576 && !plan.fitLock.cap, name + ' outro at most 25 % wide');
    // The wait is about 0.6 s: the box becomes the pill on the collapse and opens into the card on the next dot tick.
    assert.ok(near(metadata.moments.out, land(SOUND.dots[1])));
    assert.ok(metadata.moments.out - metadata.moments.collapse < 0.65);
    const runs = new Map();
    for (const s of steps.filter(s => s.d)) for (const k of Object.keys(s.to)) {
      const key = s.sel + ' ' + k, list = runs.get(key) || [];
      for (const [a, b] of list) assert.ok(s.t >= b - 1e-6 || s.t + s.d <= a + 1e-6, name + ': ' + key + ' overlaps at ' + s.t);
      list.push([s.t, s.t + s.d]); runs.set(key, list);
    }
  }
  // The glow style is untouched by the option.
  assert.equal(build(textOnly(), dry).metadata.style, 'glow');
  assert.throws(() => normalizeConfig({ style: 'loud' }), /style must be one of/);
});

test('style "restrained": every change on a moment shows on the first frame at least 10 ms after it', () => {
  const { steps } = build({ ...sample(), style: 'restrained' }, dry);
  for (const [name, t, sel] of RS_HITS()) {
    const mine = steps.filter(s => s.sel === sel && near(s.t, land(t)));
    assert.ok(mine.length, name + ': nothing on ' + sel + ' at ' + land(t));
    for (const s of mine) {
      onRule(t, s, name + ' ' + s.sel);
      if (s.d) assert.match(s.ease, /^(none|spring|.*\.out(\(.*\))?)$/, name + ' ' + s.sel + ' eases ' + s.ease);
    }
  }
  const keys = steps.filter(s => /^#c-k\d+$/.test(s.sel) && s.t > 0 && !s.d);
  assert.equal(keys.length, 29);
  assert.ok(!steps.some(s => near(s.t, land(SOUND.low))), 'a step on the low hit');
});

test('style "restrained": a clip plays two thirds of the frame high from the end of the wait to the flip', () => {
  const clip = 'assets/inputs/45-glow-prompt-models/seedance-peiyun-live.mp4';
  if (!fs.existsSync(path.join(root, clip))) return;
  const { html, metadata } = build(textOnly({ preset: 'seedance', style: 'restrained', result: { kind: 'video', video: clip, start: 1 } }), dry);
  assert.deepEqual(metadata.card, [1280, 720]);
  const start = Number(html.match(/<video id="e-video"[^>]*data-start="([\d.]+)"/)[1]);
  assert.ok(near(start, land(SOUND.dots[1])));
  assert.ok(land(SOUND.flip) - start >= 2.6, 'the clip plays ' + (land(SOUND.flip) - start).toFixed(2) + ' s before the flip');
});

test('bad configs are refused with a reason', () => {
  assert.throws(() => normalizeConfig({ preset: 'nope' }), /preset must be one of/);
  assert.throws(() => normalizeConfig({ prompt: 'x'.repeat(70) }), /prompt must be text up to 30/);
  assert.throws(() => normalizeConfig({ chips: ['a', 'b'] }), /chips must list 5/);
  assert.throws(() => normalizeConfig({ brand: { name: 'Averyveryverylongname' } }), /brand.name/);
  assert.throws(() => normalizeConfig({ result: { kind: 'video', video: 'nope.mp4' } }), /result.video was not found/);
  assert.throws(() => normalizeConfig({ music: { file: 'nope.wav' } }), /music.file was not found/);
});
