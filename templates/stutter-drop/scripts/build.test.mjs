import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { root, GRID, LAG, FPS, LENGTH, MAP, DROP_PLANS, PAUSES, tick, cue, land, frameOf, imageSize, readConfig, normalizeConfig, fit, bands, build } from './build.mjs';

const sample = () => JSON.parse(fs.readFileSync(path.join(root, 'template.json'), 'utf8'));
const dry = { write: false };
// The sample without its pictures and music: what a config made of text alone builds (word stabs, drawn cards).
const textOnly = () => {
  const config = sample();
  config.music = { file: '' };
  delete config.riff;
  config.stabs = ['資料', '引用', '改寫', '定稿', 'PPT'];
  config.drop.cards = ['研究筆記', '提問與引用', '選取修改', '檔案列表', '定稿 PPT'];
  return config;
};
const near = (a, b) => Math.abs(a - b) < 1e-3;
// The ids each element sits inside, read from the page: a hidden wrapper hides everything in it.
const ancestors = html => {
  const out = new Map(), stack = [];
  for (const [, close, attrs = ''] of html.matchAll(/<(\/?)(?:span|div)\b([^>]*)>/g)) {
    if (close) { stack.pop(); continue; }
    const id = (attrs.match(/\bid="([^"]+)"/) || [])[1];
    if (id) out.set('#' + id, stack.filter(Boolean));
    stack.push(id ? '#' + id : null);
  }
  return out;
};
// Which elements of the clip playing at a moment are showing: each element's last opacity step at or before it, inside
// wrappers that are showing too. One whose first opacity step hides it (the hook) is on screen from the start.
const showing = ({ steps, metadata, html }, t) => {
  const scene = metadata.scenes.find(s => s.start <= t && t < s.end), state = new Map(), nest = ancestors(html);
  for (const s of [...steps].sort((a, b) => a.t - b.t)) {
    if (s.to.opacity === undefined || !s.sel.startsWith('#' + scene.id + '-')) continue;
    if (!state.has(s.sel)) state.set(s.sel, s.to.opacity === 0 && !s.d ? 1 : 0);
    if (s.t <= t) state.set(s.sel, s.d && s.to.opacity === 0 ? (t < s.t + s.d ? 1 : 0) : s.to.opacity);
  }
  const on = sel => state.get(sel) > 0 && (nest.get(sel) || []).every(a => !state.has(a) || state.get(a) > 0);
  return [...state.keys()].filter(on);
};

test('the timing map is the bundled track: the grid, the pauses and the drop', () => {
  assert.deepEqual(GRID, { period: 0.2955, phase: 0.0855 });
  assert.equal(LAG, 0.01);
  assert.equal(FPS, 30);
  assert.equal(LENGTH, 9.8);
  assert.ok(near(tick(MAP.drop), 7.473));
  // The drop shows on frame 225 (7.500 s, 27 ms after the tick); its step starts on the tick itself.
  assert.equal(cue(MAP.drop), 7.473);
  assert.equal(frameOf(tick(MAP.drop)) * FPS, 225);
  assert.equal(cue(MAP.end), 9.542);
  assert.ok(cue(MAP.end) < LENGTH && tick(33) > LENGTH);
  // Each silence starts after the hit before it and ends on the hit of a tick (or half tick) of the grid.
  for (const p of PAUSES) {
    assert.equal(p.until * 2 % 1, 0, p.name);
    assert.ok(p.from <= tick(p.until), p.name);
  }
  assert.deepEqual(PAUSES.map(p => p.until), [0, 8, 18, 19, 20, 21, 22.5, 25]);
  // A stab or a soft note sits between every two silences of the stutter.
  const stutter = PAUSES.filter(p => p.until > MAP.breakdown.to);
  stutter.slice(0, -1).forEach((p, k) => assert.ok([...MAP.stabs, ...MAP.ghosts].some(s => s === p.until && tick(s) < stutter[k + 1].from)));
  // Riff pictures change on the strong hits after the first second and on the pickup; none falls in the breath.
  assert.deepEqual(MAP.riff.slides, [3, 5, 6, 6.5, 9]);
  assert.ok(MAP.riff.slides.every(k => k === 6.5 || MAP.riff.strong.includes(k)));
});

test('a config of text alone builds the 9.8-second film: riff, hold, stutter, drop', () => {
  const { metadata, html, steps } = build(textOnly(), dry);
  assert.equal(metadata.duration, 9.8);
  assert.deepEqual(metadata.scenes.map(s => s.kind), ['riff', 'hold', 'stutter', 'drop']);
  assert.deepEqual(metadata.scenes.map(s => s.start), [0, cue(10), cue(17), cue(25)]);
  metadata.scenes.forEach((s, i) => assert.ok(i === 0 || s.start === metadata.scenes[i - 1].end));
  assert.equal(metadata.scenes.at(-1).end, 9.8);
  assert.doesNotMatch(html, /\{\{[A-Z0-9_]+\}\}/);
  assert.doesNotMatch(html, /<(audio|video|img)/);
  assert.doesNotMatch(html, /background-image/);
  assert.equal((html.match(/class="skel"/g) || []).length, 5);
  for (const { sel } of steps) assert.ok(html.includes('id="' + sel.slice(1) + '"'), sel);
  for (const step of steps) assert.ok(step.t >= 0 && step.t + (step.d || 0) <= metadata.duration + 1e-9, step.sel);
  // Without riff pictures the hook pushes in through the whole riff and holds alone.
  const push = steps.find(s => s.sel === '#s0-in');
  assert.ok(near(push.t + push.d, cue(MAP.breakdown.from)));
});

// The rule, worked out here on its own: a change for a moment of the track (a tick, or the instant a sound stops)
// shows on the first 30 fps frame that starts at least 10 ms after the moment. Its step never starts before the moment,
// starts after the frame before (which shows none of it), and a move is already under way on its own frame.
const firstFrame = t => Math.ceil((t + 0.01) * 30 - 1e-9) / 30;
const onRule = (t, step, label) => {
  const F = firstFrame(t);
  assert.ok(F - t >= 0.01 - 1e-9 && F - 1 / 30 - t < 0.01, label + ': frame ' + F * 30 + ' is the first ≥ 10 ms after ' + t);
  assert.ok(step.t >= t - 1e-9, label + ': starts at ' + step.t + ', before its moment ' + t);
  assert.ok(step.t > F - 1 / 30 + 1e-9 && step.t <= F + 1e-9, label + ': starts at ' + step.t + ', not in the frame before ' + F * 30);
  if (step.d) assert.ok(F - step.t >= 0.009 - 1e-9, label + ': a move only ' + Math.round((F - step.t) * 1000) + ' ms under way on its frame');
};

test('every change shows on the first frame at least 10 ms after its tick, never before it', () => {
  const { steps, metadata } = build(readConfig(), dry);
  // Every step that brings something in, or moves it, starts for a tick (or half tick) of the grid and keeps the rule.
  const moments = Array.from({ length: 67 }, (_, h) => h / 2);
  for (const s of steps.filter(s => s.from || s.to.opacity === 1)) {
    const k = moments.find(k => cue(k) === s.t);
    assert.ok(k !== undefined, s.sel + ' at ' + s.t + ' is on no tick');
    onRule(tick(k), s, s.sel + ' (tick ' + k + ')');
  }
  // Every step that takes something away is on a tick, on a silence, or ends a flash after its first or second frame.
  const blanks = PAUSES.map(p => land(p.from)), ends = moments.flatMap(k => [1, 2].map(n => Math.ceil((firstFrame(tick(k)) + (n - 1) / 30 + 0.002) * 1000 - 1e-6) / 1000));
  for (const s of steps.filter(s => !s.from && s.to.opacity !== 1)) assert.ok([...moments.map(cue), ...blanks, ...ends].some(t => near(t, s.t)), s.sel + ' at ' + s.t);
  // The riff's flashes, bands and pictures sit on its measured hits; the stutter's stabs, the drop's slides and the end on theirs.
  const arrivals = re => steps.filter(s => re.test(s.sel) && s.to.opacity === 1).map(s => s.t);
  assert.deepEqual(arrivals(/^#s0-f$/), MAP.riff.strong.map(cue));
  assert.deepEqual(arrivals(/^#s0-b\d/), MAP.riff.hits.filter(k => !MAP.riff.strong.includes(k)).map(cue));
  assert.deepEqual(arrivals(/^#s0-p\d$/), MAP.riff.slides.map(cue));
  assert.deepEqual(arrivals(/^#s0-top$/), [cue(MAP.riff.slides[0])]);
  assert.deepEqual(arrivals(/^#s2-k\d$/), MAP.stabs.map(cue));
  assert.deepEqual(arrivals(/^#s2-g\d$/), MAP.ghosts.map(cue));
  assert.deepEqual(arrivals(/^#s3-c\d$/), DROP_PLANS[7].cards.map(cue));
  assert.deepEqual(steps.filter(s => /^#s3-c\dp$/.test(s.sel)).map(s => s.t), []);
  // Hits are sets or moves that ease out.
  for (const s of steps.filter(s => s.from && !/^#s2-k4z$/.test(s.sel))) assert.match(s.ease, /\.out$/, s.sel);
  // A one-frame flash shows on exactly its frame.
  const white = steps.filter(s => s.sel === '#s3-white'), F = firstFrame(tick(MAP.drop));
  assert.ok(white[0].t <= F && white[1].t > F && white[1].t < F + 1 / 30);
  // On tick 32 the accent burst takes the last slide away; the lines and the brand stay to the end.
  assert.deepEqual(arrivals(/^#s3-accent$/), [cue(MAP.end)]);
  assert.deepEqual(steps.filter(s => s.sel === '#s3-c6' && s.to.opacity === 0).map(s => s.t), [cue(MAP.end)]);
  assert.deepEqual(steps.filter(s => s.sel === '#s3-top').map(s => [s.t, s.to.opacity]), [[cue(MAP.drop), 1]]);
  // The scenes cut on the same rule.
  metadata.scenes.slice(1).forEach((s, i) => onRule(tick([MAP.breakdown.from, MAP.breakdown.to, MAP.drop][i]), { t: s.start }, s.kind));
});

test('every silence empties the frame from its first frame after the sound stops, and the breakdown holds still', () => {
  for (const config of [readConfig(), textOnly()]) {
    const built = build(config, dry), { steps } = built;
    for (const p of PAUSES.filter(p => p.until > 0)) {
      // The blank keeps the rule against the instant the sound stops, and the next picture against its own tick.
      for (const s of steps.filter(s => s.t === land(p.from) && s.to.opacity === 0)) onRule(p.from, s, p.name + ' blank ' + s.sel);
      const first = firstFrame(p.from), next = firstFrame(tick(p.until));
      assert.ok(first < next, p.name + ' has no blank frame');
      for (let n = Math.round(first * 30); n < Math.round(next * 30); n++) assert.deepEqual(showing(built, n / 30), [], p.name + ' at frame ' + n);
      assert.ok(showing(built, next).length > 0, p.name + ': nothing lands on frame ' + next * 30);
      // A silence never blanks a frame before the sound has stopped.
      assert.ok(showing(built, first - 1 / 30).length > 0, p.name + ': blank before the sound stops');
    }
    // The lead-in is held, not blanked: the hook is on frame 0 (the thumbnail) and nothing moves until the first hit.
    assert.match(built.html, /<span class="fill" id="s0-box"><span class="band" id="s0-hook">/);
    assert.ok(steps.every(s => s.t >= tick(0)));
    // Outside the silences one picture is always on screen in the stutter.
    for (const k of [...MAP.stabs, ...MAP.ghosts]) assert.equal(showing(built, firstFrame(tick(k))).length, 1, 'tick ' + k);
    // Nothing starts or runs between the drums stopping and the first stab.
    const [a, b] = [cue(MAP.breakdown.from), cue(MAP.breakdown.to)];
    assert.deepEqual(steps.filter(s => s.t + (s.d || 0) > a + 1e-9 && s.t < b - 1e-9).map(s => s.sel), []);
  }
});

test('riff pictures: the hook alone for the first second, then a picture under it on 3, 5, 6, 6.5 and 9, held through the breakdown', () => {
  const built = build(readConfig(), dry), { steps, html } = built;
  // Frames 0 to the one before tick 3's: the hook alone, pushing in until tick 3.
  for (let n = 0; n < Math.round(firstFrame(tick(3)) * 30); n++) {
    const on = showing(built, n / 30).filter(s => !/^#s0-(f|b\d)/.test(s));
    if (on.length) assert.deepEqual(on.sort(), ['#s0-box', '#s0-hook'], 'frame ' + n);
  }
  const push = steps.find(s => s.sel === '#s0-in');
  assert.ok(near(push.t, cue(0)) && near(push.t + push.d, cue(3)));
  // From tick 3's frame the hook sits on top and exactly one picture is under it.
  MAP.riff.slides.forEach((k, n) => {
    const on = showing(built, firstFrame(tick(k)));
    assert.ok(on.includes('#s0-top') && !on.includes('#s0-hook'), 'tick ' + k);
    assert.deepEqual(on.filter(s => /^#s0-p\d$/.test(s)), ['#s0-p' + n], 'tick ' + k);
  });
  // No picture follows itself: riff, hold and stutter show ten different ones, and the hold is the last riff picture.
  const config = readConfig(), seq = [...config.riff, ...config.stabs].map(p => p.image);
  assert.equal(new Set(seq).size, seq.length);
  const hold = html.match(/<div id="s1"[^]*?<\/div>/)[0];
  assert.match(hold, /<span class="head">/);
  assert.match(hold, new RegExp('class="rp on"[^>]*><span class="shot"><span class="pic" style="background-image:url\\(&quot;' + config.riff.at(-1).image));
  // The compact hook and the pictures stay inside the clear band's columns and above 1250 px.
  for (const [, left, top, w, h] of html.matchAll(/class="rp[^"]*"[^>]*style="left:(\d+)px;top:(\d+)px;width:(\d+)px;height:(\d+)px"/g)) {
    assert.ok(+left >= 60 && +left + +w <= 1020 && +top >= 540 && +top + +h <= 1251, left + ' ' + top + ' ' + w + ' ' + h);
  }
});

test('the bundled sample plays its music and slides', () => {
  const { metadata, html, steps } = build(readConfig(), dry);
  assert.equal(metadata.music, 'assets/sample/music.m4a');
  assert.match(html, /<audio id="music" class="clip" src="assets\/sample\/music\.m4a" data-start="0" data-duration="9\.8"/);
  // Five riff slides and the held one, five stabs and their two echoes, seven slides in the drop.
  assert.equal((html.match(/assets\/sample\/ugly-\d+\.jpg/g) || []).length, 13);
  assert.equal((html.match(/assets\/sample\/good-[A-G]\.jpg/g) || []).length, 7);
  assert.match(html, /<em>還長這樣嗎？<\/em>/);
  // The drop: "With" over a 96 px wordmark and the address, compact at the top; slides 1040 px wide under it.
  assert.match(html, /<span class="band top" id="s3-top" style="top:300px;height:268px;justify-content:flex-start">/);
  assert.match(html, /<span class="sig"><span class="logo" style="width:566px;height:96px;[^>]*><\/span><small>youmind\.com<\/small><\/span>/);
  assert.equal((html.match(/<span class="card" id="s3-c\d" style="left:20px;top:\d+px;width:1040px;height:58\dpx">/g) || []).length, 7);
  // The last stab zooms into a blur until the silence before the drop.
  const zoom = steps.find(s => s.sel === '#s2-k4z');
  assert.ok(near(zoom.t, cue(24)) && near(zoom.t + zoom.d, land(PAUSES.at(-1).from)));
  // Every picture it names ships with the template.
  for (const [, file] of html.matchAll(/url\(&quot;(assets\/sample\/[^&]+)&quot;\)/g)) assert.ok(fs.existsSync(path.join(root, file)), file);
  assert.ok(fs.existsSync(path.join(root, 'assets/sample/SOURCES.md')));
});

test('without riff pictures the hold is the hold line, or the hook where it stopped', () => {
  const config = textOnly();
  let hold = build(config, dry).html.match(/<div id="s1"[^]*?<\/div>/)[0];
  assert.match(hold, /你的簡報/);
  assert.doesNotMatch(hold, /class="head"/);
  config.hold = '準備好了嗎？';
  hold = build(config, dry).html.match(/<div id="s1"[^]*?<\/div>/)[0];
  assert.match(hold, /準備好了嗎？/);
  assert.doesNotMatch(hold, /你的簡報/);
});

test('the bands are fixed for a seed, and lines are sized to fit', () => {
  assert.deepEqual(bands(4), bands(4));
  assert.notDeepEqual(bands(4), bands(7));
  for (const k of MAP.riff.hits) for (const b of bands(k)) assert.ok(b.top >= 0 && b.top + b.height <= 1920 + 260);
  assert.ok(fit('還長這樣嗎？', 150, 660) <= 150);
  assert.equal(fit('*還長這樣嗎？*', 150, 660), fit('還長這樣嗎？', 150, 660));
});

test('bad input is refused with the field named', () => {
  const broken = change => { const config = sample(); change(config); return () => normalizeConfig(config); };
  assert.throws(broken(c => { c.stabs.pop(); }), /stabs must list 5 items/);
  assert.throws(broken(c => { c.drop.cards.push({ image: 'assets/sample/good-A.jpg' }); }), /drop\.cards must list 5–7 items/);
  assert.throws(broken(c => { c.drop.cards.splice(4); }), /drop\.cards must list 5–7 items/);
  assert.throws(broken(c => { c.riff.pop(); }), /riff must list 5 items/);
  assert.throws(broken(c => { c.riff[2] = { fit: 'whole' }; }), /riff\[2\] needs an image/);
  assert.throws(broken(c => { c.stabs[0].fit = 'stretch'; }), /stabs\[0\]\.fit must be crop or whole/);
  assert.throws(broken(c => { c.drop.cards[0].fit = 'contain'; }), /drop\.cards\[0\]\.fit must be crop or whole/);
  assert.throws(broken(c => { c.drop.logo = 200; }), /drop\.logo must be the wordmark height/);
  assert.throws(broken(c => { c.stabs[1] = {}; }), /stabs\[1\] needs a word or an image/);
  assert.throws(broken(c => { c.stabs[0].focus = [120, 10]; }), /stabs\[0\]\.focus/);
  assert.throws(broken(c => { c.drop.cards[0] = { image: 'assets/inputs/missing.jpg' }; }), /was not found/);
  assert.throws(broken(c => { c.hook = ['一', '二', '三']; }), /hook must list 1–2 items/);
  assert.throws(broken(c => { c.drop.lines = ['*沒有收尾的強調']; }), /unpaired \*/);
  assert.throws(broken(c => { c.hook = ['這一行字實在是太長了放不下了吧這一行字實在是太長了']; }), /hook\[0\] must be text up to 22/);
  assert.throws(broken(c => { c.colors.accent = 'red'; }), /colors\.accent/);
  assert.throws(broken(c => { delete c.drop; }), /drop must have lines and cards/);
});

test('a checked config is returned as it is', () => {
  const config = normalizeConfig(sample());
  assert.equal(normalizeConfig(config), config);
});

test('five, six or seven drop pictures: the spare ticks punch in, seven is one picture a tick, 25 to 31', () => {
  for (const n of [5, 6, 7]) {
    const config = textOnly();
    config.drop.cards = Array.from({ length: n }, (_, k) => 'Slide ' + (k + 1));
    const { steps } = build(config, dry);
    const arrivals = steps.filter(s => /^#s3-c\d$/.test(s.sel) && s.to.opacity === 1);
    assert.deepEqual(arrivals.map(s => s.t), DROP_PLANS[n].cards.map(cue), n + ' pictures');
    for (const [k, s] of DROP_PLANS[n].cards.map((k, i) => [k, arrivals[i]])) onRule(tick(k), s, n + ' pictures, tick ' + k);
    assert.deepEqual(steps.filter(s => /^#s3-c\dp$/.test(s.sel)).map(s => s.t), DROP_PLANS[n].punches.map(cue));
    // The ticks keep their transitions: the slam on 25, the burst on 30, the whip on 31; the last picture leaves on 32.
    const moves = steps.filter(s => /^#s3-c\di$/.test(s.sel));
    assert.deepEqual(moves.map(s => s.t), [25, 30, 31].map(cue));
    assert.equal(steps.find(s => s.sel === '#s3-c' + (n - 1) && s.to.opacity === 0).t, cue(MAP.end));
  }
  assert.deepEqual(DROP_PLANS[5], { cards: [25, 27, 28, 30, 31], punches: [26, 29] });
  assert.deepEqual(DROP_PLANS[7].cards, [25, 26, 27, 28, 29, 30, 31]);
});

test('fit: crop shows a square close-up at focus, fit: whole the whole picture in a frame of its own shape', () => {
  assert.deepEqual(imageSize('assets/sample/good-A.jpg'), { width: 864, height: 486 });
  assert.deepEqual(imageSize('assets/sample/ugly-01.jpg'), { width: 1048, height: 782 });
  // PNG and WebP headers are read too.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stutter-drop-')), png = Buffer.alloc(24), webp = Buffer.alloc(30);
  png.writeUInt32BE(0x89504e47, 0); png.writeUInt32BE(1600, 16); png.writeUInt32BE(900, 20);
  webp.write('RIFF', 0); webp.write('WEBP', 8); webp.write('VP8X', 12); webp.writeUIntLE(1023, 24, 3); webp.writeUIntLE(767, 27, 3);
  fs.writeFileSync(path.join(dir, 'a.png'), png); fs.writeFileSync(path.join(dir, 'a.webp'), webp);
  assert.deepEqual(imageSize(path.join(dir, 'a.png')), { width: 1600, height: 900 });
  assert.deepEqual(imageSize(path.join(dir, 'a.webp')), { width: 1024, height: 768 });
  // Stabs: a word over a crop (the default fit), and the whole picture: 1048 × 782 fits 960 × 720 at 960 × 716.
  const config = textOnly();
  config.stabs = [{ word: '資料', image: 'assets/sample/ugly-02.jpg', focus: [30, 40] }, { image: 'assets/sample/ugly-01.jpg', fit: 'whole' }, '引用', '改寫', 'PPT'];
  // One whole picture among drawn cards keeps the card layout: 864 × 486 fits 860 × 560 at 860 × 484 on its centre.
  config.drop.cards[0] = { image: 'assets/sample/good-A.jpg', fit: 'whole' };
  const { html } = build(config, dry);
  assert.match(html, /<span class="crop"><span class="pic" style="background-image:url\(&quot;assets\/sample\/ugly-02\.jpg&quot;\);background-position:30% 40%/);
  assert.match(html, /<span class="pile"><span class="t" style="font-size:\d+px">資料<\/span><span class="crop">/);
  // The whole picture is stab 2, so the soft note on tick 20 echoes it too.
  assert.equal((html.match(/class="shot" style="width:960px;height:716px"/g) || []).length, 2);
  assert.match(html, /<span class="card" id="s3-c0" style="left:110px;top:873px;width:860px;height:484px">/);
  assert.match(html, /<span class="band top" id="s3-top">/);
});

test('a Traditional Chinese film is set in Noto Sans TC, any other in Noto Sans SC; drop.logo sizes the wordmark', () => {
  const tc = build(sample(), dry).html;
  assert.match(tc, /href="assets\/vendor\/noto-sans-tc\/noto-sans-tc\.css"/);
  assert.match(tc, /--f: 'Drop', 'Noto Sans TC', sans-serif/);
  const config = sample();
  config.language = 'zh-CN';
  delete config.drop.logo;
  const sc = build(config, dry).html;
  assert.match(sc, /noto-sans-sc\/noto-sans-sc\.css/);
  assert.match(sc, /<span class="sig"><span class="logo" style="width:260px;height:44px;/);
});
