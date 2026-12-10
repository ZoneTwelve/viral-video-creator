import assert from 'node:assert/strict';
import test from 'node:test';
import stage from './stage.cjs';
import { mouthFit } from './build.mjs';

// The three shared mouth cels of the paper puppet (pixels) and a pose mouth box in the usual 5:3 shape.
const small = { width: 172, height: 41 }, open = { width: 198, height: 73 }, round = { width: 94, height: 103 };
const near = (got, want) => got.forEach((n, i) => assert.ok(Math.abs(n - want[i]) < 1e-9, `${got} vs ${want}`));

test('stretch (default) fills the box; the small cel is 0.88 x 0.76 of it', () => {
  near(stage.mouthSize(small, 1, 50, 30), [44, 22.8]);
  near(stage.mouthSize(open, 2, 50, 30), [50, 30]);
  near(stage.mouthSize(round, 3, 50, 30), [50, 30]);
  near(stage.mouthSize(round, 3, 50, 30, 'stretch', [2, 2, 2]), [50, 30]);
});

test('contain keeps each cel\'s own proportions inside the box', () => {
  for (const [piece, level] of [[small, 1], [open, 2], [round, 3]]) {
    const [w, h] = stage.mouthSize(piece, level, 50, 30, 'contain');
    assert.ok(Math.abs(w / h - piece.width / piece.height) < 1e-9);
    assert.ok(w <= 50 + 1e-9 && h <= 30 + 1e-9);
    assert.ok(Math.abs(w - 50) < 1e-9 || Math.abs(h - 30) < 1e-9, 'touches the box on one axis');
  }
  near(stage.mouthSize(small, 1, 50, 30, 'contain'), [50, 50 * 41 / 172]);   // wide cels are limited by the width
  near(stage.mouthSize(round, 3, 50, 30, 'contain'), [30 * 94 / 103, 30]);   // the tall round cel by the height
});

test('contain applies mouthScale per level', () => {
  const scale = [1.05, 1.25, 0.95];
  near(stage.mouthSize(small, 1, 50, 30, 'contain', scale), [52.5, 52.5 * 41 / 172]);
  near(stage.mouthSize(open, 2, 50, 30, 'contain', scale), [62.5, 62.5 * 73 / 198]);
  near(stage.mouthSize(round, 3, 50, 30, 'contain', scale), [28.5 * 94 / 103, 28.5]);
});

test('the round cel is no longer wider than tall under contain', () => {
  const [sw, sh] = stage.mouthSize(round, 3, 50, 30);
  const [cw, ch] = stage.mouthSize(round, 3, 50, 30, 'contain', [1.05, 1.25, 0.95]);
  assert.ok(sw > sh && cw < ch);
});

test('config: no mouthFit adds nothing to the plan; bad values are refused', () => {
  assert.deepEqual(mouthFit({}), {});
  assert.deepEqual(mouthFit({ mouthFit: 'contain' }), { mouthFit: 'contain' });
  assert.deepEqual(mouthFit({ mouthFit: 'contain', mouthScale: [1.05, 1.25, 0.95] }), { mouthFit: 'contain', mouthScale: [1.05, 1.25, 0.95] });
  assert.throws(() => mouthFit({ mouthFit: 'cover' }));
  assert.throws(() => mouthFit({ mouthScale: [1, 1, 1] }));
  assert.throws(() => mouthFit({ mouthFit: 'stretch', mouthScale: [1, 1, 1] }));
  assert.throws(() => mouthFit({ mouthFit: 'contain', mouthScale: [1, 0, 1] }));
});

// ---- format: "landscape" (1920x1080 stage)
import { stageFormat, mediaBox } from './build.mjs';

test('format: no key or "portrait" adds nothing to the plan and keeps the 1080x1920 stage', () => {
  assert.deepEqual(stageFormat({}), {});
  assert.deepEqual(stageFormat({ format: 'portrait' }), {});
  assert.deepEqual(stageFormat({ format: 'landscape' }), { format: 'landscape' });
  assert.throws(() => stageFormat({ format: 'square' }));
  for (const plan of [undefined, {}, { format: 'portrait' }]) {
    const g = stage.geometry(plan);
    assert.deepEqual([g.width, g.height, g.captionX, g.captionY, g.captionWidth, g.endCardY], [1080, 1920, 530, 1518, 866, 910]);
  }
  assert.deepEqual([stage.width, stage.height], [1080, 1920]);
});

test('landscape geometry: 1920x1080, captions bottom centre and inside the frame, end card centred', () => {
  const g = stage.geometry({ format: 'landscape' });
  assert.deepEqual([g.width, g.height], [1920, 1080]);
  assert.equal(g.captionX, g.width / 2);
  assert.ok(g.captionY > g.height * 2 / 3, 'default caption sits in the lower third');
  assert.ok(g.captionY + (2 * 68 * 1.18 + 28) / 2 <= g.height, 'a two-line caption at the largest size stays on the canvas');
  assert.ok(g.captionWidth <= g.width - 2 * 42);
  // end card: logo above (-99 and up), name at 0, url at +115 -> roughly centred around the middle of the frame
  assert.ok(Math.abs(g.endCardY - g.height / 2) < 40);
});

test('landscape product shots: full canvas (16:9 crop) or a framed window with a crop of the window\'s shape', () => {
  assert.deepEqual(mediaBox(undefined, undefined), { x: 0, y: 0, w: 1080, h: 1920, ratio: 1080 / 1920 });
  assert.deepEqual(mediaBox('landscape', undefined), { x: 0, y: 0, w: 1920, h: 1080, ratio: 16 / 9 });
  assert.deepEqual(mediaBox('landscape', [760, 40, 1100, 826]), { x: 760, y: 40, w: 1100, h: 826, ratio: 1100 / 826, window: [760, 40, 1100, 826] });
  assert.throws(() => mediaBox(undefined, [0, 0, 400, 400]), /landscape/);          // portrait has no windows
  assert.throws(() => mediaBox('landscape', [900, 40, 1100, 826]));                 // leaves the canvas
  assert.throws(() => mediaBox('landscape', [760, 40, 1101, 826]));                 // odd size
  assert.throws(() => mediaBox('landscape', [760, 40, 1100]));
});

test('landscape drawing: paper around the window, a transparent hole inside it, nothing drawn off the 1920x1080 canvas', () => {
  const calls = [];
  const ctx = new Proxy({}, {
    get: (target, key) => key in target ? target[key] : (...args) => { calls.push([key, ...args, target.globalCompositeOperation]); return { width: 10 }; },
    set: (target, key, value) => { target[key] = value; return true; },
  });
  const plan = { format: 'landscape', paperFps: 10, theme: { paper: '#fbf7ec', captionPaper: '#fffaf0', ink: '#182b2c', accent: '#f2cf65', label: '' }, poses: {}, mouthCels: [] };
  const scene = { mode: 'product', media: { window: [760, 40, 1100, 826] }, props: [], captions: [], mouth: [] };
  stage.draw(ctx, scene, 0, plan, {});
  assert.deepEqual(calls.find(c => c[0] === 'clearRect').slice(1, 5), [0, 0, 1920, 1080]);
  assert.deepEqual(calls.find(c => c[0] === 'fillRect').slice(1, 5), [0, 0, 1920, 1080]);
  const hole = calls.filter(c => c[0] === 'roundRect').at(-1);
  assert.deepEqual(hole.slice(1, 5), [760, 40, 1100, 826]);
  assert.ok(calls.some(c => c[0] === 'fill' && c.at(-1) === 'destination-out'), 'the window is cut out of the paper');
  // portrait product shots are untouched: no paper fill, no window
  calls.length = 0;
  stage.draw(ctx, { ...scene, media: {} }, 0, { ...plan, format: undefined }, {});
  assert.deepEqual(calls.find(c => c[0] === 'clearRect').slice(1, 5), [0, 0, 1080, 1920]);
  assert.ok(!calls.some(c => c[0] === 'fillRect' || c[0] === 'roundRect'));
});

test('fallingFiles: spread scales the pile and its numbers; without it the props are what they were', async () => {
  const { fallingFiles } = await import('./build.mjs');
  const gag = { art: ['a'], count: 9, x: 785, y: 1529, w: 168, numbered: true, drop: 160 };
  const plain = fallingFiles(gag), same = fallingFiles({ ...gag, spread: 1 }), wide = fallingFiles({ ...gag, spread: 1.5 });
  assert.deepEqual(plain, same);
  assert.deepEqual([plain[0].x, plain[0].y, plain[0].fontSize], [785 - 126, 1529 + 18, 38]);
  assert.deepEqual([wide[0].x, wide[0].y, wide[0].fontSize], [785 - 189, 1529 + 27, 57]);
  assert.deepEqual(wide.map(p => [p.from, p.motion.map(m => m.at)]), plain.map(p => [p.from, p.motion.map(m => m.at)]));
  assert.throws(() => fallingFiles({ ...gag, spread: 0 }));
});
