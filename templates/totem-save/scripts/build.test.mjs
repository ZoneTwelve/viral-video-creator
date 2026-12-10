import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { root, SOUND, PAUSES, LENGTH, FPS, LAG, CAMERA, PLACES, FORMATS, PASSED, PIECES, frameOf, land, still, seeded, fit, readConfig, normalizeConfig, build } from './build.mjs';

const sample = () => JSON.parse(fs.readFileSync(path.join(root, 'template.json'), 'utf8'));
const dry = { write: false };
// The sample without its music: what a config made of text alone builds.
const textOnly = () => { const c = sample(); c.music = { file: '' }; return c; };
const near = (a, b) => Math.abs(a - b) < 1e-3;
const moves = steps => steps.filter(s => s.d);

// The rule, worked out here on its own: a change for a moment of the track shows on the first 30 fps frame that starts
// at least 10 ms after the moment. Its step never starts before the moment, starts after the frame before (which shows
// none of it), and a move is already under way on its own frame.
const firstFrame = t => Math.ceil((t + 0.01) * 30 - 1e-9) / 30;
const onRule = (t, step, label) => {
  const F = firstFrame(t);
  assert.ok(F - t >= 0.01 - 1e-9 && F - 1 / 30 - t < 0.01, label + ': frame ' + F * 30 + ' is the first ≥ 10 ms after ' + t);
  assert.ok(step.t >= t - 1e-9, label + ': starts at ' + step.t + ', before its moment ' + t);
  assert.ok(step.t > F - 1 / 30 + 1e-9 && step.t <= F + 1e-9, label + ': starts at ' + step.t + ', not in the frame before ' + F * 30);
  if (step.d) assert.ok(F - step.t >= 0.009 - 1e-9, label + ': a move only ' + Math.round((F - step.t) * 1000) + ' ms under way on its frame');
};
// Every measured moment that starts something, with what must start on it.
const HITS = () => [
  ['rev1', SOUND.rev1, '#m-shL'], ['rev2', SOUND.rev2, '#m-shL'], ['go', SOUND.go, '#m-root'], ['smash', SOUND.on, '#flash'],
  ['totem', SOUND.totem, '#totem'], ...SOUND.thumps.map((t, n) => ['thump ' + n, t, '#totem-kick']), ['drop', SOUND.drop, '#nb-title'],
  ['land', SOUND.land, '#dust'], ['line', SOUND.line, '#end'], ['brand', SOUND.brand, '#lockup']
];

test('the timing map is the bundled track: its bursts, silences, the totem and its thumps', () => {
  assert.equal(FPS, 30);
  assert.equal(LAG, 0.01);
  assert.equal(LENGTH, 12.1);
  assert.deepEqual(SOUND, { rev1: 0.228, rev2: 0.531, go: 0.803, off: 2.598, on: 2.875, silence: 4.562, totem: 4.722, thumps: [5.813, 5.967, 6.038], drop: 6.404, land: 7.129, line: 8.313, brand: 9.423 });
  assert.deepEqual(PAUSES.map(p => [p.from, p.until]), [[0, 0.228], [0.39, 0.531], [0.693, 0.803], [2.598, 2.875], [4.562, 4.722]]);
  // Each silence ends on the attack after it, and they come in order.
  PAUSES.forEach((p, k) => { assert.ok(p.from < p.until); if (k) assert.ok(p.from > PAUSES[k - 1].until); });
  // The frames: the throttle drop freezes from frame 79 to 86, the impact holds frames 138–141, the totem lands on 142.
  assert.deepEqual([still(PAUSES[3]), frameOf(SOUND.on)].map(t => Math.round(t * 30)), [79, 87]);
  assert.deepEqual([still(PAUSES[4]), frameOf(SOUND.totem)].map(t => Math.round(t * 30)), [138, 142]);
  assert.equal(land(SOUND.totem), 4.722);
  assert.ok(SOUND.brand < LENGTH);
});

test('a config of text alone builds the 12.1-second film', () => {
  const { metadata, html, steps } = build(textOnly(), dry);
  assert.equal(metadata.duration, 12.1);
  assert.equal(metadata.music, null);
  assert.doesNotMatch(html, /\{\{[A-Z0-9_]+\}\}/);
  assert.doesNotMatch(html, /<(audio|video|img)\b/);
  assert.doesNotMatch(html, /background-image:url/);
  // Inside the clip everything is a span (or an inline i or b): HyperFrames reads a nested div as an element of its own.
  const clip = html.match(/<div id="s0"[^>]*>([^]*?)<\/div>\n/)[1];
  assert.doesNotMatch(clip, /<div\b/);
  for (const { sel } of steps) assert.ok(html.includes('id="' + sel.slice(1) + '"'), sel);
  for (const s of steps) assert.ok(s.t >= 0 && s.t + (s.d || 0) <= LENGTH + 1e-9, s.sel + ' at ' + s.t);
  // Both slides carry the config's words: the old one's serif title and the new one's cards.
  assert.equal((html.match(/年度專案報告/g) || []).length, 4);
  assert.match(html, /<b class="ot"[^>]*>年度專案報告<\/b>/);
  assert.match(html, /<b class="nt"[^>]*>年度專案報告<\/b>/);
  for (const p of sample().slide.points) assert.ok((html.match(new RegExp(p, 'g')) || []).length >= 4, p);
});

test('every change on a moment of the track shows on the first frame at least 10 ms after it, never before it', () => {
  const { steps } = build(readConfig(), dry);
  for (const [name, t, sel] of HITS()) {
    const mine = steps.filter(s => s.sel === sel && near(s.t, land(t)));
    assert.ok(mine.length, name + ': nothing on ' + sel + ' at ' + land(t));
    for (const s of steps.filter(s => near(s.t, land(t)))) {
      onRule(t, s, name + ' ' + s.sel);
      // Hits are sets, linear moves or moves that ease out: an ease-in hides the change for frames.
      if (s.d) assert.match(s.ease, /^(none|.*\.out(\(.*\))?)$/, name + ' ' + s.sel + ' eases ' + s.ease);
    }
  }
  // The landing itself (the end of his fall) is on the landing thump's frame.
  const fall = steps.find(s => s.sel === '#m-root' && s.d && near(s.t + s.d, frameOf(SOUND.land)));
  assert.ok(fall && fall.to.rotationX === -360, 'he lands on frame ' + frameOf(SOUND.land) * 30);
  // The cut into the slide and the cut back out are on their moments too.
  for (const [sel, t] of [['#inside', SOUND.on], ['#studio', SOUND.on], ['#inside', SOUND.drop], ['#studio', SOUND.drop]]) {
    const s = steps.find(s => s.sel === sel && s.t > 0 && near(s.t, land(t)));
    assert.ok(s, sel + ' at ' + t);
    onRule(t, s, sel);
  }
});

test('every silence is a still picture: everything stops on its first frame and nothing starts before the next attack', () => {
  for (const config of [readConfig(), textOnly()]) {
    const { steps } = build(config, dry);
    for (const p of PAUSES) {
      const a = still(p), b = land(p.until);
      assert.ok(a < frameOf(p.until), p.name + ' has no still frame');
      // No step inside the still window, and no move running into it.
      assert.deepEqual(steps.filter(s => s.t > a + 1e-9 && s.t < b - 1e-9).map(s => s.sel), [], p.name);
      assert.deepEqual(moves(steps).filter(s => s.t < a - 1e-9 && s.t + s.d > a + 1e-9).map(s => s.sel), [], p.name + ': moves cross into it');
      if (p.from > 0) {
        // The picture moves up to the pause's first frame: the camera's move ends exactly there (a freeze, not a stop
        // a frame early), and the frame before it still moves.
        assert.ok(moves(steps).some(s => s.sel === '#cam-pos' && near(s.t + s.d, a)), p.name + ': the camera does not run into it');
      }
    }
    // The lead-in: frame 0 is the thumbnail and nothing moves before the first burst.
    assert.deepEqual(steps.filter(s => s.t > 0 && s.t < land(SOUND.rev1) - 1e-9).map(s => s.sel), []);
  }
});

test('the scene: old slide in the studio, the inside of it, the totem, the new slide', () => {
  const { steps, html } = build(readConfig(), dry);
  const at = (sel, t) => { let v; for (const s of steps.filter(s => s.sel === sel && s.t <= t + 1e-9)) v = s.to.visibility ?? v; return v; };
  // The studio until the smash, the inside of the slide until the drop, the studio again with the new slide.
  for (const [t, studio, inside] of [[0, 'inherit', 'hidden'], [2.8, 'inherit', 'hidden'], [2.9, 'hidden', 'inherit'], [6.4, 'hidden', 'inherit'], [6.44, 'inherit', 'hidden'], [12, 'inherit', 'hidden']]) {
    assert.equal(at('#studio', t), studio, 'studio at ' + t);
    assert.equal(at('#inside', t), inside, 'inside at ' + t);
  }
  assert.equal(at('#board-old', 6.44), 'hidden');
  assert.equal(at('#board-new', 6.44), 'inherit');
  // Nothing is ever set 'visible' (a visible child shows through a hidden parent).
  assert.ok(steps.every(s => s.to.visibility !== 'visible'));
  // The totem: in from below on the whoosh, a wobble on each thump, gone after the drop.
  assert.equal(at('#totem', 4.7), 'hidden');
  assert.equal(at('#totem', 4.75), 'inherit');
  assert.equal(at('#totem', 7), 'hidden');
  assert.deepEqual(steps.filter(s => s.sel === '#totem-kick' && s.to.scale === 1.1).map(s => s.t), SOUND.thumps.map(land));
  // The pieces round the wall turn over on the thumps; the ones the camera flew past are put away first.
  assert.deepEqual(['chart', 'tag', 'points'].map(n => steps.find(s => s.sel === '#in-' + n + 'f' && s.d).t), SOUND.thumps.map(land));
  for (const [name, t] of Object.entries(PASSED)) assert.equal(at('#in-' + name, t + 0.01), 'hidden', name);
  assert.ok(Object.values(PASSED).every(t => t > land(SOUND.on) && t < still(PAUSES[4])));
  // The brand: the extruded mark as the totem, the wordmark and the address at the end.
  assert.equal((html.match(/class="tl"/g) || []).length, 14);
  assert.match(html, /mask-image:url\(&quot;assets\/brand\/youmind-mark\.svg&quot;\)/);
  assert.match(html, /<span class="sig"><span class="logo"[^>]*youmind-logo\.svg[^>]*><\/span><small>youmind\.com<\/small><\/span>/);
  assert.equal(Object.keys(PLACES).sort().join(), PIECES.map(p => p.name).sort().join());
  assert.ok(CAMERA.start && CAMERA.end);
});

test('the bundled sample plays the reference audio for the length of the picture', () => {
  const { metadata, html } = build(readConfig(), dry);
  assert.equal(metadata.music, 'assets/sample/music.m4a');
  assert.match(html, /<audio id="music" class="clip" src="assets\/sample\/music\.m4a" data-start="0" data-duration="12\.1"/);
  assert.ok(fs.existsSync(path.join(root, 'assets/sample/music.m4a')));
});

test('captions stay in the clear band and are sized to fit it', () => {
  const { html } = build(readConfig(), dry);
  for (const [, size, words] of html.matchAll(/<span class="t" style="font-size:(\d+)px">([^<]*(?:<em>[^<]*<\/em>[^<]*)*)<\/span>/g)) {
    assert.ok(+size >= 24 && +size <= 108, words);
    assert.ok(fit(words.replace(/<\/?em>/g, ''), 108, 660) >= +size, words);
  }
  assert.equal(fit('報告前一晚，', 108, 660), 108);
});

test('the particles and shards are fixed for a seed, and a build is the same every time', () => {
  const a = seeded(5), b = seeded(5);
  assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
  assert.notDeepEqual([seeded(5)()], [seeded(6)()]);
  assert.equal(build(readConfig(), dry).html, build(readConfig(), dry).html);
});

test('pictures can stand in for either slide: shown whole on the board, cut into pieces inside it', () => {
  // A 2 × 1 PNG, written into the ignored inputs folder for the test.
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAIAAAB7QOjdAAAAEElEQVR4nGP4z8DAwMDAAAAN+AH/6ZPrNAAAAABJRU5ErkJggg==', 'base64');
  const file = 'assets/inputs/test-slide.png';
  fs.mkdirSync(path.join(root, 'assets/inputs'), { recursive: true });
  fs.writeFileSync(path.join(root, file), png);
  try {
    const config = textOnly();
    config.slide.before = { image: file };
    config.slide.after = { image: file, fit: 'crop' };
    const { html } = build(config, dry);
    assert.match(html, /class="pic old" style="background-image:url\(&quot;assets\/inputs\/test-slide\.png&quot;\);background-size:contain"/);
    assert.match(html, /class="pic new" style="background-image:url\(&quot;assets\/inputs\/test-slide\.png&quot;\);background-size:cover"/);
    // Six cells of each inside the slide, six of the new one on the board, each showing its cell of the face as the
    // face shows the picture: 2 × 1 contained in 16:9 is 1280 × 640 from y = 40; cropped, 1440 × 720 from x = −80.
    assert.equal((html.match(/class="pic old" style="left:/g) || []).length, 6);
    assert.equal((html.match(/class="pic new" style="left:/g) || []).length, 12);
    assert.match(html, /class="pic old" style="left:0px;top:0px;width:426\.667px;height:360px;background-image:url\(&quot;assets\/inputs\/test-slide\.png&quot;\);background-size:1280px 640px;background-position:0px 40px"/);
    assert.match(html, /class="pic new" style="left:0px;top:0px;width:426\.667px;height:360px;background-image:url\(&quot;assets\/inputs\/test-slide\.png&quot;\);background-size:1440px 720px;background-position:-80px 0px"/);
    // With a picture on one side only, the cards keep the drawn pieces' sizes and the cell sits inside, its own shape.
    delete config.slide.after;
    const mixed = build(config, dry).html;
    assert.match(mixed, /<span class="flip" id="in-tagf" style="left:-105px;top:-105px;width:210px;height:210px"><i class="side oldside"><span class="pic old" style="left:0px;top:/);
    assert.match(mixed, /<b class="nt"/);
    assert.doesNotMatch(html, /<b class="ot"/);
  } finally { fs.rmSync(path.join(root, file)); }
});

test('bad input is refused with the field named', () => {
  const broken = change => { const c = sample(); change(c); return () => normalizeConfig(c); };
  assert.throws(broken(c => { c.hook = ['一', '二', '三']; }), /hook must list 1–2 items/);
  assert.throws(broken(c => { c.hook = ['這一行字實在是太長了放不下了吧']; }), /hook\[0\] must be text up to 14/);
  assert.throws(broken(c => { c.end = ['*沒有收尾']; }), /unpaired \*/);
  assert.throws(broken(c => { c.slide.points = ['一', '二']; }), /slide\.points must list 3–4 items/);
  assert.throws(broken(c => { c.slide.points[0] = '這個重點寫得太長了吧'; }), /slide\.points\[0\] must be text up to 8/);
  assert.throws(broken(c => { c.slide.title = ''; }), /slide\.title/);
  assert.throws(broken(c => { c.slide.tag = '太長的標籤'; }), /slide\.tag must be text up to 4/);
  assert.throws(broken(c => { c.slide.before = { fit: 'whole' }; }), /slide\.before needs an image/);
  assert.throws(broken(c => { c.slide.after = { image: 'assets/inputs/missing.png' }; }), /was not found/);
  assert.throws(broken(c => { c.slide.after = { image: 'assets/sample/music.m4a' }; }), /slide\.after\.image must be a file of type/);
  assert.throws(broken(c => { c.colors.accent = 'green'; }), /colors\.accent/);
  assert.throws(broken(c => { delete c.slide; }), /slide must have a title and points/);
  assert.throws(broken(c => { c.music.volume = 3; }), /music\.volume/);
});

test('a checked config is returned as it is', () => {
  const config = normalizeConfig(sample());
  assert.equal(normalizeConfig(config), config);
});

test('a Traditional Chinese film is set in Noto Sans TC and Noto Serif TC, any other in the SC faces', () => {
  const tc = build(sample(), dry).html;
  assert.match(tc, /href="assets\/vendor\/noto-sans-tc\/noto-sans-tc\.css"/);
  assert.match(tc, /href="assets\/vendor\/noto-serif-tc\/noto-serif-tc\.css"/);
  assert.match(tc, /--serif: 'Noto Serif TC'/);
  const c = sample();
  c.language = 'zh-CN';
  const sc = build(c, dry).html;
  assert.match(sc, /noto-sans-sc\/noto-sans-sc\.css/);
  assert.match(sc, /--serif: 'Noto Serif SC'/);
});

test('a Japanese film puts Japanese faces ahead of the SC ones, and Latin letters count half towards a limit', () => {
  const c = sample();
  c.language = 'ja';
  const ja = build(c, dry).html;
  assert.match(ja, /--f: 'Drop', 'Noto Sans JP', 'Hiragino Sans', 'Noto Sans SC', sans-serif;/);
  assert.match(ja, /--serif: 'Hiragino Mincho ProN', 'Noto Serif JP', 'Noto Serif SC', 'Times New Roman', serif;/);
  const en = sample();
  en.language = 'en';
  en.slide.title = 'Annual Project Recap';
  assert.doesNotThrow(() => build(en, dry));
  en.slide.title = 'Annual Project Recap!!';
  assert.throws(() => build(en, dry), /slide\.title/);
});

test('format: landscape re-frames the same film on 1920 × 1080; the default stays the portrait film', () => {
  const tall = build(sample(), dry), wide = build({ ...sample(), format: 'landscape' }, dry);
  // Without the field, or with portrait, the page is the same one.
  assert.equal(build({ ...sample(), format: 'portrait' }, dry).html, tall.html);
  assert.deepEqual([tall.metadata.width, tall.metadata.height], [1080, 1920]);
  assert.doesNotMatch(tall.html, /Landscape frame/);
  assert.deepEqual([wide.metadata.width, wide.metadata.height], [1920, 1080]);
  assert.match(wide.html, /data-width="1920" data-height="1080"/);
  assert.match(wide.html, /\.eye \{ position: absolute; left: 960px; top: 540px;/);
  assert.match(wide.html, /\.cap \{ left: 96px; right: auto; top: 150px; text-align: left; \}/);
  assert.doesNotMatch(wide.html, /\{\{[A-Z0-9_]+\}\}/);
  // Only the frame changes: every step keeps its element, time, length and ease; moments are the same.
  assert.deepEqual(wide.metadata.moments, tall.metadata.moments);
  assert.deepEqual(wide.steps.map(s => [s.sel, s.t, s.d, s.ease]), tall.steps.map(s => [s.sel, s.t, s.d, s.ease]));
  // What differs is where the camera is and where it looks; the man's own moves are the same.
  const rig = s => s.sel.startsWith('#cam-');
  assert.deepEqual(wide.steps.filter(s => !rig(s)), tall.steps.filter(s => !rig(s)));
  assert.notDeepEqual(wide.steps.filter(rig), tall.steps.filter(rig));
  // Each frame has every camera and every hanging piece; captions fit the landscape band.
  for (const f of Object.values(FORMATS)) {
    assert.deepEqual(Object.keys(f.camera), Object.keys(CAMERA));
    assert.deepEqual(Object.keys(f.places), Object.keys(PLACES));
  }
  for (const [, size, words] of wide.html.matchAll(/<span class="t" style="font-size:(\d+)px">([^<]*(?:<em>[^<]*<\/em>[^<]*)*)<\/span>/g)) assert.ok(+size <= 92 && fit(words.replace(/<\/?em>/g, ''), 92, 680) >= +size, words);
  assert.throws(() => build({ ...sample(), format: 'square' }, dry), /format must be portrait or landscape/);
});
