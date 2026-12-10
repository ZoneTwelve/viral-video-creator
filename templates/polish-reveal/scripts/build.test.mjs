import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { root, GRID, LAG, FPS, LENGTH, MOMENTS, MAP, DROP_PLANS, ENTRANCES, PAUSES, tick, cue, land, frameOf, imageSize, readConfig, normalizeConfig, fit, build } from './build.mjs';

const sample = () => JSON.parse(fs.readFileSync(path.join(root, 'template.json'), 'utf8'));
const dry = { write: false };
// The sample without its pictures and music: what a config made of text alone builds (the hook alone, a word for the
// close-up, drawn slides for the before and the drop).
const textOnly = () => {
  const config = sample();
  config.music = { file: '' };
  delete config.deck;
  config.close = '還是很亂';
  config.before = { tag: 'Before' };
  config.drop.cards = ['封面', '問題', '數據', '方法', '成果', '團隊', '謝謝'];
  return config;
};
const near = (a, b) => Math.abs(a - b) < 1e-3;
const frame = t => Math.round(t * FPS);

// The rule, worked out here on its own: a change for a moment of the track (a tick, a section change of the drone, the
// instant a sound stops) shows on the first 30 fps frame that starts at least 10 ms after the moment. Its step never
// starts before the moment, starts after the frame before (which shows none of it), and a move is already under way on
// its own frame.
const firstFrame = t => Math.ceil((t + 0.01) * 30 - 1e-9) / 30;
const onRule = (t, step, label) => {
  const F = firstFrame(t);
  assert.ok(F - t >= 0.01 - 1e-9 && F - 1 / 30 - t < 0.01, label + ': frame ' + F * 30 + ' is the first ≥ 10 ms after ' + t);
  assert.ok(step.t >= t - 1e-9, label + ': starts at ' + step.t + ', before its moment ' + t);
  assert.ok(step.t > F - 1 / 30 + 1e-9 && step.t <= F + 1e-9, label + ': starts at ' + step.t + ', not in the frame before ' + F * 30);
  if (step.d) assert.ok(F - step.t >= 0.009 - 1e-9, label + ': a move only ' + Math.round((F - step.t) * 1000) + ' ms under way on its frame');
};
// Every moment a change may hang on: the grid's ticks and half ticks, and the drone's measured moments.
const ticks = Array.from({ length: 111 }, (_, h) => h / 2);
const moments = [...ticks.map(k => ({ name: 'tick ' + k, t: tick(k) })), ...Object.entries(MOMENTS).map(([name, t]) => ({ name, t }))];
const momentOf = s => moments.find(m => land(m.t) === s.t);
// The steps that change anything on screen after time a and up to time b: a set inside (a, b], a move overlapping it.
const changes = (steps, a, b) => steps.filter(s => s.d ? s.t < b - 1e-9 && s.t + s.d > a + 1e-9 : s.t > a + 1e-9 && s.t <= b + 1e-9);

test('the timing map is the bundled track: the grid, the drone, the pauses and the drop', () => {
  assert.deepEqual(GRID, { period: 0.30465, phase: 0.227 });
  assert.equal(LAG, 0.01);
  assert.equal(FPS, 30);
  assert.equal(LENGTH, 17);
  assert.deepEqual(MOMENTS, { tone: 0.026, lowIn: 4.684, lowOut: 6.69, break: 9.675, stop: 16.954 });
  // The break falls 4 ms after tick 31, the swell on tick 38, the stop 30 ms before tick 55 (after the last frame).
  assert.ok(MOMENTS.break - tick(31) > 0 && MOMENTS.break - tick(31) < 0.005);
  assert.equal(MAP.swell, 38);
  assert.ok(tick(55) > MOMENTS.stop && tick(55) - MOMENTS.stop < 0.031);
  // The drop lands on frame 364 (12.133 s, 25 ms after tick 39); its step starts on the tick itself.
  assert.equal(cue(MAP.land), 12.109);
  assert.equal(frame(frameOf(tick(MAP.land))), 364);
  // The low note: in on frame 141, out on frame 201; the freeze from frame 291; the swell from 355; the stop on 509,
  // the last frame of the 510.
  assert.deepEqual([MOMENTS.lowIn, MOMENTS.lowOut, MOMENTS.break, tick(MAP.swell), MOMENTS.stop].map(t => frame(frameOf(t))), [141, 201, 291, 355, 509]);
  assert.equal(frame(LENGTH), 510);
  // Claps on 40–43 and on every odd tick to 53; the softer hits between them; the end on the last clap.
  assert.deepEqual(MAP.claps, [40, 41, 42, 43, 45, 47, 49, 51, 53]);
  assert.equal(MAP.end, MAP.claps.at(-1));
  for (const n of [5, 6, 7]) {
    const { cards, punches } = DROP_PLANS[n];
    assert.equal(cards.length, n);
    assert.equal(cards[0], MAP.land);
    assert.deepEqual([...cards.slice(1), ...punches].sort((a, b) => a - b), [40, 41, 42, 43, 45, 47, 49, 51].filter(k => k !== 45 || cards.includes(45)));
  }
  assert.deepEqual(PAUSES.map(p => p.name), ['lead-in', 'break', 'stop']);
});

test('a config of text alone builds the 17-second film: hook, close, before, drop', () => {
  const { metadata, html, steps } = build(textOnly(), dry);
  assert.equal(metadata.duration, 17);
  assert.deepEqual(metadata.scenes.map(s => s.kind), ['hook', 'close', 'before', 'drop']);
  assert.deepEqual(metadata.scenes.map(s => s.start), [0, land(MOMENTS.lowIn), land(MOMENTS.lowOut), cue(MAP.land)]);
  metadata.scenes.forEach((s, i) => assert.ok(i === 0 || s.start === metadata.scenes[i - 1].end));
  assert.equal(metadata.scenes.at(-1).end, 17);
  assert.doesNotMatch(html, /\{\{[A-Z0-9_]+\}\}/);
  assert.doesNotMatch(html, /<(audio|video|img)/);
  assert.doesNotMatch(html, /background-image/);
  // A drawn before slide and seven drawn drop slides; the close-up is the word.
  assert.equal((html.match(/class="skel"/g) || []).length, 8);
  assert.match(html, /還是很亂/);
  for (const { sel } of steps) assert.ok(html.includes('id="' + sel.slice(1) + '"'), sel);
  for (const step of steps) assert.ok(step.t >= 0 && step.t + (step.d || 0) <= metadata.duration + 1e-9, step.sel);
  // Without a deck the hook pushes in through the whole of the tone.
  const push = steps.find(s => s.sel === '#s0-in');
  assert.ok(near(push.t, land(MOMENTS.tone)) && near(push.t + push.d, land(MOMENTS.lowIn)));
});

test('every change shows on the first frame at least 10 ms after its moment, never before it', () => {
  for (const config of [readConfig(), textOnly()]) {
    const { steps, metadata } = build(config, dry);
    // Every step that brings something in, or moves it, starts for a tick or a measured moment and keeps the rule.
    for (const s of steps.filter(s => s.from || s.to.opacity === 1 || s.to.filter)) {
      const m = momentOf(s);
      assert.ok(m, s.sel + ' at ' + s.t + ' is on no moment');
      onRule(m.t, s, s.sel + ' (' + m.name + ')');
    }
    // Every step that takes something away is on a moment, or ends a flash after its first or second frame.
    const ends = moments.flatMap(m => [1, 2].map(n => Math.ceil((firstFrame(m.t) + (n - 1) / 30 + 0.002) * 1000 - 1e-6) / 1000));
    for (const s of steps.filter(s => !s.from && s.to.opacity === 0)) assert.ok(momentOf(s) || ends.some(t => near(t, s.t)), s.sel + ' at ' + s.t);
    // The scenes cut on the same rule: on the low note's entry and exit and on the drop's landing.
    metadata.scenes.slice(1).forEach((s, i) => onRule([MOMENTS.lowIn, MOMENTS.lowOut, tick(MAP.land)][i], { t: s.start }, s.kind));
    // Hits are sets or moves that ease out. The only even-speed moves are the drifts over the drone (the deck or the
    // hook, the close-up, the before slide) and the swell; each starts on a moment and ends on the next one.
    const drifts = { '#s0-reel': ['tone', 'lowIn'], '#s0-in': ['tone', 'lowIn'], '#s1-z': ['lowIn', 'lowOut'], '#s2-s': ['lowOut', 'break'] };
    for (const s of steps.filter(s => s.from && s.ease === 'none')) {
      if (drifts[s.sel]) assert.deepEqual([s.t, s.t + s.d].map(round3), drifts[s.sel].map(k => land(MOMENTS[k])), s.sel);
      else {
        assert.ok(['#s2-box', '#s2-sh'].includes(s.sel), s.sel);
        assert.deepEqual([s.t, round3(s.t + s.d)], [cue(MAP.swell), cue(MAP.land)], s.sel);
      }
    }
    for (const s of steps.filter(s => s.from && s.ease !== 'none')) assert.match(s.ease, /\.out$/, s.sel);
  }
});
const round3 = v => Math.round(v * 1000) / 1000;

test('the slides of the drop land on their claps, each with its own kind of change', () => {
  const { steps } = build(readConfig(), dry);
  const arrivals = re => steps.filter(s => re.test(s.sel) && s.to.opacity === 1).map(s => s.t);
  assert.deepEqual(arrivals(/^#s3-c\d$/), DROP_PLANS[7].cards.map(cue));
  assert.deepEqual(steps.filter(s => /^#s3-c\dp$/.test(s.sel)).map(s => s.t), DROP_PLANS[7].punches.map(cue));
  // The landing: a one-frame white flash on exactly its frame, the lockup and the first slide slammed in.
  const white = steps.filter(s => s.sel === '#s3-white').sort((a, b) => a.t - b.t);
  for (const [n, k] of [[0, MAP.land], [2, 51]]) {
    const F = firstFrame(tick(k));
    assert.ok(white[n].t <= F && white[n + 1].t > F && white[n + 1].t < F + 1 / 30, 'tick ' + k);
  }
  assert.deepEqual(steps.filter(s => s.sel === '#s3-top').map(s => [s.t, s.to.opacity]), [[cue(MAP.land), 1]]);
  const move = k => steps.find(s => s.sel === '#s3-c' + DROP_PLANS[7].cards.indexOf(k) + 'i');
  assert.deepEqual(move(39).from, { scale: 1.16 });
  assert.equal(move(41).from.x, 760);
  assert.equal(move(43).from.x, -760);
  assert.equal(move(45).from.scale, 1.35);
  assert.equal(move(47), undefined);
  assert.equal(move(49).from.x, 760);
  assert.equal(move(51), undefined);
  assert.deepEqual(arrivals(/^#s3-burst$/), [cue(45)]);
  assert.deepEqual(arrivals(/^#s3-white$/), [cue(39), cue(51)]);
  // The softer hits change nothing.
  for (const k of MAP.kicks) assert.deepEqual(steps.filter(s => s.t === cue(k)).map(s => s.sel), [], 'tick ' + k);
  // On the last clap the accent burst takes the last slide away; the lockup is left alone to the end.
  assert.deepEqual(arrivals(/^#s3-accent$/), [cue(MAP.end)]);
  assert.deepEqual(steps.filter(s => /^#s3-c\d$/.test(s.sel) && s.to.opacity === 0).map(s => s.t).at(-1), cue(MAP.end));
  assert.ok(steps.filter(s => /^#s3-c\d$/.test(s.sel) && s.to.opacity === 0).every(s => s.t <= cue(MAP.end)));
});

test('every pause is still: the lead-in, the frozen break and the stop show nothing moving', () => {
  for (const config of [readConfig(), textOnly()]) {
    const { steps } = build(config, dry);
    for (const p of PAUSES) {
      const first = p.from ? firstFrame(p.from) : 0, until = p.until >= LENGTH ? LENGTH - 1 / FPS : firstFrame(p.until) - 1 / FPS;
      // Frames from the first after the sound stops to the last before the sound returns are one and the same.
      assert.deepEqual(changes(steps, first, until).map(s => s.sel), [], p.name);
      if (p.until < LENGTH) assert.ok(changes(steps, until, until + 1 / FPS).length > 0, p.name + ': nothing changes on the frame the sound returns');
    }
    // The freeze is visible: the before slide drains of colour on the break's first frame, and the drift stops there.
    const freeze = steps.find(s => s.sel === '#s2-g');
    assert.equal(freeze.t, land(MOMENTS.break));
    assert.equal(round3(steps.find(s => s.sel === '#s2-s').t + steps.find(s => s.sel === '#s2-s').d), land(MOMENTS.break));
    assert.ok(changes(steps, firstFrame(MOMENTS.break) - 2 / FPS, firstFrame(MOMENTS.break) - 1 / FPS).length > 0, 'the slide is still moving the frame before the break');
    // The lead-in is held on frame 0 (the thumbnail): the hook is there and nothing moves until the tone.
    assert.ok(steps.every(s => s.t >= MOMENTS.tone));
    // The end card: nothing moves after the accent burst has faded (its two frames, then two of fading), through the
    // stop to the last frame.
    const last = Math.max(...steps.map(s => s.t + (s.d || 0)));
    assert.ok(last < firstFrame(tick(MAP.end)) + 4 / FPS && last < MOMENTS.stop);
  }
});

test('the low note cuts to the close-up, and its exit dips to dark before the before slide rises', () => {
  const { steps, html } = build(readConfig(), dry);
  const close = html.match(/<div id="s1"[^]*?<\/div>/)[0];
  assert.match(close, /<span class="full" data-layout-allow-overflow><span id="s1-z" class="pic" style="background-image:url\(&quot;assets\/sample\/ugly-05\.jpg&quot;\);background-position:88% 30%/);
  // The before scene starts dark: its first frame (6.700 s) shows the fade 10 ms in, under a tenth of the way up.
  const fade = steps.find(s => s.sel === '#s2-box' && s.from && s.from.opacity === 0);
  assert.equal(fade.t, land(MOMENTS.lowOut));
  const p = (firstFrame(MOMENTS.lowOut) - fade.t) / fade.d;
  assert.ok(1 - (1 - p) ** 2 < 0.1);
  // On the swell the frozen slide is drawn back into the dark; the drop lands on the next tick.
  const shade = steps.find(s => s.sel === '#s2-sh');
  assert.equal(shade.t, cue(MAP.swell));
  assert.equal(round3(shade.t + shade.d), cue(MAP.land));
});

test('the bundled sample plays its music and slides', () => {
  const { metadata, html } = build(readConfig(), dry);
  assert.equal(metadata.music, 'assets/sample/music.m4a');
  assert.match(html, /<audio id="music" class="clip" src="assets\/sample\/music\.m4a" data-start="0" data-duration="17"/);
  assert.match(html, /<em>救不了<\/em>你的簡報/);
  // Three slides scroll under the hook, one close-up, the before slide; seven slides in the drop.
  for (const n of ['04', '02', '09', '05', '01']) assert.equal((html.match(new RegExp('assets/sample/ugly-' + n + '\\.jpg', 'g')) || []).length, 1, n);
  assert.equal((html.match(/assets\/sample\/good-[A-G]\.jpg/g) || []).length, 7);
  // No picture is shown twice.
  const config = readConfig(), seq = [...config.deck, config.close, config.before, ...config.drop.cards].map(p => p.image);
  assert.equal(new Set(seq).size, seq.length);
  // The lockup: "Try this" over a 96 px wordmark a quarter of the way down; slides 1040 px wide under it.
  assert.match(html, /<span class="band top" id="s3-top" style="top:360px;height:252px"><span id="s3-topi"><span class="lines"><span class="t" style="font-size:120px">Try this<\/span><\/span><\/span><span class="sig"><span class="logo" style="width:566px;height:96px;/);
  assert.equal((html.match(/<span class="card" id="s3-c\d" style="left:20px;top:\d+px;width:1040px;height:58\dpx">/g) || []).length, 7);
  // The tag sits where the lockup will.
  assert.match(html, /<span class="tag" style="top:360px"><span class="lines"><span class="t" style="font-size:120px">Before<\/span>/);
  // Every picture it names ships with the template.
  for (const [, file] of html.matchAll(/url\(&quot;(assets\/sample\/[^&]+)&quot;\)/g)) assert.ok(fs.existsSync(path.join(root, file)), file);
  assert.ok(fs.existsSync(path.join(root, 'assets/sample/SOURCES.md')));
});

test('words stay in the clear band, pictures above 1300 px', () => {
  const { html } = build(readConfig(), dry);
  // The hook from 300 px, the tag and the lockup from 360 px: all of it ends above 840 px.
  assert.match(html, /<span class="head"><span class="lines"><span class="t" style="font-size:97px">/);
  assert.ok(300 + 2 * 97 * 1.12 < 840 && 360 + 252 < 840);
  for (const [, top, h] of html.matchAll(/class="(?:card|bs)"[^>]*style="left:\d+px;top:(\d+)px;width:\d+px;height:(\d+)px"/g)) assert.ok(+top + +h <= 1300, top + ' + ' + h);
  // The deck's window ends at 1300 px too, and each slide in it clears the window's faded edges.
  const [, vTop, vH] = html.match(/<span class="view" style="top:(\d+)px;height:(\d+)px">/);
  assert.equal(+vTop + +vH, 1300);
  for (const [, h] of html.matchAll(/class="slide" style="left:\d+px;top:\d+px;width:\d+px;height:(\d+)px"/g)) assert.ok(+h <= +vH - 88, h);
  for (const [, left, , w] of html.matchAll(/class="card"[^>]*style="left:(\d+)px;top:(\d+)px;width:(\d+)px/g)) assert.ok(+left >= 20 && +left + +w <= 1060);
  assert.ok(fit('*救不了*你的簡報', 104, 660) <= 104);
  assert.equal(fit('*救不了*你的簡報', 104, 660), fit('救不了你的簡報', 104, 660));
});

test('bad input is refused with the field named', () => {
  const broken = change => { const config = sample(); change(config); return () => normalizeConfig(config); };
  assert.throws(broken(c => { c.deck = [c.deck[0]]; }), /deck must list 2–4 items/);
  assert.throws(broken(c => { c.deck[1] = { focus: [10, 10] }; }), /deck\[1\] needs an image/);
  assert.throws(broken(c => { delete c.close; }), /close needs an image or a word/);
  assert.throws(broken(c => { c.close = { word: '這一個字太長了真的太長' }; }), /close\.word must be text up to 8/);
  assert.throws(broken(c => { c.close.focus = [120, 10]; }), /close\.focus/);
  assert.throws(broken(c => { c.before.tag = 'Before and after it all'; }), /before\.tag must be text up to 12/);
  assert.throws(broken(c => { c.before.image = 'assets/inputs/missing.jpg'; }), /before\.image was not found/);
  assert.throws(broken(c => { c.drop.cards.push({ image: 'assets/sample/good-A.jpg' }); }), /drop\.cards must list 5–7 items/);
  assert.throws(broken(c => { c.drop.cards.splice(4); }), /drop\.cards must list 5–7 items/);
  assert.throws(broken(c => { c.drop.cards[0] = { image: 'assets/inputs/missing.jpg' }; }), /drop\.cards\[0\]\.image was not found/);
  assert.throws(broken(c => { c.drop.logo = 130; }), /drop\.logo must be the wordmark height/);
  assert.throws(broken(c => { c.drop.lines = ['一', '二', '三']; }), /drop\.lines must list 1–2 items/);
  assert.throws(broken(c => { c.hook = ['一', '二', '三']; }), /hook must list 1–2 items/);
  assert.throws(broken(c => { c.hook = ['*沒有收尾的強調']; }), /unpaired \*/);
  assert.throws(broken(c => { c.hook = ['這一行字實在是太長了放不下了吧這一行字實在是太長了']; }), /hook\[0\] must be text up to 22/);
  assert.throws(broken(c => { c.colors.accent = 'red'; }), /colors\.accent/);
  assert.throws(broken(c => { c.music.file = 'assets/sample/good-A.jpg'; }), /music\.file must be a file of type/);
  assert.throws(broken(c => { delete c.drop; }), /drop must have cards/);
});

test('a checked config is returned as it is', () => {
  const config = normalizeConfig(sample());
  assert.equal(normalizeConfig(config), config);
});

test('five, six or seven drop slides: the spare claps punch in, each tick keeps its change, the last leaves on 53', () => {
  for (const n of [5, 6, 7]) {
    const config = textOnly();
    config.drop.cards = Array.from({ length: n }, (_, k) => 'Slide ' + (k + 1));
    const { steps } = build(config, dry);
    const arrivals = steps.filter(s => /^#s3-c\d$/.test(s.sel) && s.to.opacity === 1);
    assert.deepEqual(arrivals.map(s => s.t), DROP_PLANS[n].cards.map(cue), n + ' slides');
    for (const [k, s] of DROP_PLANS[n].cards.map((k, i) => [k, arrivals[i]])) onRule(tick(k), s, n + ' slides, tick ' + k);
    assert.deepEqual(steps.filter(s => /^#s3-c\dp$/.test(s.sel)).map(s => s.t).sort((a, b) => a - b), DROP_PLANS[n].punches.map(cue));
    // Punch-ins on one slide push further each time.
    const pushes = steps.filter(s => /^#s3-c\dp$/.test(s.sel));
    for (const s of pushes) assert.ok(s.to.scale > s.from.scale, s.sel);
    const moves = steps.filter(s => /^#s3-c\di$/.test(s.sel));
    assert.deepEqual(moves.map(s => s.t), DROP_PLANS[n].cards.filter(k => ['slam', 'whip', 'whip-back', 'zoom'].includes(ENTRANCES[k])).map(cue));
    assert.equal(steps.find(s => s.sel === '#s3-c' + (n - 1) && s.to.opacity === 0).t, cue(MAP.end));
  }
});

test('slides are shown whole in a frame of their own shape, sized from the file header', () => {
  assert.deepEqual(imageSize('assets/sample/good-A.jpg'), { width: 864, height: 486 });
  assert.deepEqual(imageSize('assets/sample/ugly-01.jpg'), { width: 1048, height: 782 });
  // PNG and WebP headers are read too.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'polish-reveal-')), png = Buffer.alloc(24), webp = Buffer.alloc(30);
  png.writeUInt32BE(0x89504e47, 0); png.writeUInt32BE(1600, 16); png.writeUInt32BE(900, 20);
  webp.write('RIFF', 0); webp.write('WEBP', 8); webp.write('VP8X', 12); webp.writeUIntLE(1023, 24, 3); webp.writeUIntLE(767, 27, 3);
  fs.writeFileSync(path.join(dir, 'a.png'), png); fs.writeFileSync(path.join(dir, 'a.webp'), webp);
  assert.deepEqual(imageSize(path.join(dir, 'a.png')), { width: 1600, height: 900 });
  assert.deepEqual(imageSize(path.join(dir, 'a.webp')), { width: 1024, height: 768 });
  // The before slide (1048 × 782) fits 1000 × 768 at 1000 × 746; the drop's 864 × 486 fills 1040 × 585.
  const { html } = build(readConfig(), dry);
  assert.match(html, /<span class="bs" id="s2-s" style="left:40px;top:543px;width:1000px;height:746px">/);
  assert.match(html, /<span class="card" id="s3-c1" style="left:20px;top:\d+px;width:1040px;height:585px">/);
});

test('a Traditional Chinese film is set in Noto Sans TC, any other in Noto Sans SC; the lockup defaults to Try this', () => {
  const tc = build(sample(), dry).html;
  assert.match(tc, /href="assets\/vendor\/noto-sans-tc\/noto-sans-tc\.css"/);
  assert.match(tc, /--f: 'Reveal', 'Noto Sans TC', sans-serif/);
  const config = sample();
  config.language = 'zh-CN';
  delete config.drop.logo;
  delete config.drop.lines;
  config.url = 'youmind.com';
  const sc = build(config, dry).html;
  assert.match(sc, /noto-sans-sc\/noto-sans-sc\.css/);
  assert.match(sc, /<span class="t" style="font-size:120px">Try this<\/span>/);
  assert.match(sc, /<span class="sig"><span class="logo" style="width:566px;height:96px;[^>]*><\/span><small>youmind\.com<\/small><\/span>/);
  config.drop.logo = 60;
  assert.match(build(config, dry).html, /<span class="logo" style="width:354px;height:60px;/);
});
