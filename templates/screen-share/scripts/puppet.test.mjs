import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mouthTrack, offstage, place, puppetLayer, resolveSeg } from './puppet.mjs';

const tokens = [{ text: '哇', t0: 1.0, t1: 1.4 }, { text: '我', t0: 1.4, t1: 1.8 }, { text: '看', t0: 3.0, t1: 3.08 }];

test('mouth is closed outside the spoken words and when the audio is silent', () => {
  const track = mouthTrack({ tokens, fps: 10, duration: 4 });
  assert.equal(track.length, 40);
  track.forEach((level, i) => {
    const t = i / 10 + 0.05, inWord = tokens.some(w => t >= w.t0 && t < w.t1);
    assert.equal(level > 0, inWord, 'frame ' + i);
  });
  const muted = mouthTrack({ tokens, fps: 10, duration: 4, voiced: t => t < 1.4 });
  assert.ok(muted.slice(10, 14).every(l => l > 0));
  assert.ok(muted.slice(14).every(l => l === 0));
});

test('mouth shape: small at the edges of a long word, round for a rounded vowel, open otherwise', () => {
  const track = mouthTrack({ tokens, fps: 20, duration: 4 });
  assert.equal(track[20], 1);            // 1.025 s: first 19% of 哇
  assert.equal(track[24], 2);            // 1.225 s: middle of 哇
  assert.equal(track[32], 3);            // 1.625 s: middle of 我
  assert.equal(track[60], 2);            // a word shorter than 0.12 s has no small edge
});

test('place: head height sets the scale, the anchor sets which point x and y refer to', () => {
  const pose = { headFraction: 0.25 }, size = { w: 500, h: 1000 };
  assert.deepEqual(place({ pose: 'a', headH: 150, x: 1000, y: 1200 }, pose, size), { w: 300, h: 600, left: 850, top: 600, ax: 0.5, ay: 1 });
  assert.deepEqual(place({ pose: 'a', headH: 150, x: 1900, y: 1200, anchor: [1, 1] }, pose, size), { w: 300, h: 600, left: 1600, top: 600, ax: 1, ay: 1 });
  assert.equal(place({ pose: 'a', h: 400, x: 0, y: 0, anchor: [0, 0] }, {}, size).w, 200);
  assert.throws(() => place({ pose: 'a', headH: 150, x: 0, y: 0 }, {}, size), /headFraction/);
});

test('offstage moves the whole box out of the frame', () => {
  const box = { left: 1600, top: 700, w: 300, h: 500 };
  assert.ok(box.top + offstage('rise', box, 1920, 1080).y >= 1080);
  assert.ok(box.top + box.h + offstage('top', box, 1920, 1080).y <= 0);
  assert.ok(box.left + box.w + offstage('left', box, 1920, 1080).x <= 0);
  assert.ok(box.left + offstage('right', box, 1920, 1080).x >= 1920);
  assert.throws(() => offstage('spin', box, 1920, 1080), /Unknown/);
});

function layer(schedule, extra = {}) {
  const sizes = { stand: [400, 1000], 'stand-talk': [400, 1000], mute: [400, 1000], m1: [50, 20], m2: [50, 30], m3: [30, 30] };
  return puppetLayer({ mouths: ['m1', 'm2', 'm3'], headH: 100, fps: 10, spots: { r: { x: 1900, y: 1200, anchor: [1, 1] } }, ...extra, schedule }, {
    poses: { stand: { mouth: [0.5, 0.2, 0.1, 0.03, 10], headFraction: 0.25 }, mute: { headFraction: 0.25 } },
    art: name => (sizes[name] ? { src: 'img/' + name + '.png', w: sizes[name][0], h: sizes[name][1] } : null),
    tokens, duration: 6
  });
}

test('resolveSeg: spot and defaults, the entry itself wins', () => {
  assert.deepEqual(resolveSeg({ headH: 120, spots: { r: { x: 5, y: 6 } } }, { spot: 'r', pose: 'p', y: 9 }), { headH: 120, x: 5, y: 9, spot: 'r', pose: 'p' });
});

test('each segment is shown from its start to its end and only then', () => {
  const out = layer([{ t0: 0.5, t1: 2, pose: 'stand', spot: 'r' }, { t0: 2, t1: 5, pose: 'mute', spot: 'r', enter: 'rise', exit: 'sink' }]);
  assert.equal(out.tags.length, 2);
  assert.match(out.tags[0], /id="pup-0" class="pup" style="left:1740px;top:800px;width:160px;height:400px;transform-origin:100% 100%"/);
  const opacity = id => out.steps.filter(s => s.s === '#' + id && s.v.opacity !== undefined).map(s => [s.t, s.v.opacity]);
  assert.deepEqual(opacity('pup-0'), [[0.5, 1], [2, 0]]);
  assert.deepEqual(opacity('pup-1'), [[2, 1], [5, 0]]);
  // rise starts below the bottom edge, sink ends there
  const first = out.steps.find(s => s.s === '#pup-1' && s.k === 'set' && s.t === 2);
  assert.ok(800 + first.v.y >= 1080);
  const exit = out.steps.find(s => s.s === '#pup-1' && s.k === 'to' && Math.abs(s.t + s.d - 5) < 1e-9);
  assert.ok(800 + exit.v.y >= 1080);
});

test('lip flap: only inside spoken words, only on poses with a talk picture, and it ends closed', () => {
  const out = layer([{ t0: 0.5, t1: 2.5, pose: 'stand', spot: 'r' }, { t0: 2.5, t1: 5, pose: 'mute', spot: 'r' }]);
  const flips = out.steps.filter(s => /^#pup-\d-(b|t|m\d)$/.test(s.s));
  assert.ok(flips.length > 0);
  assert.ok(flips.every(s => s.s.startsWith('#pup-0-')), 'the pose without a talk picture never flaps');
  assert.ok(flips.every(s => s.t >= 1.0 - 1e-9 && s.t <= 1.8 + 0.1 + 1e-9), 'changes sit inside 哇我 (one puppet frame of slack)');
  // replay: the closed picture is back at the end, the talk picture and every mouth are hidden
  const state = {};
  flips.sort((a, b) => a.t - b.t).forEach(s => { state[s.s] = s.v.opacity; });
  assert.equal(state['#pup-0-b'], 1);
  assert.equal(state['#pup-0-t'], 0);
  ['#pup-0-m1', '#pup-0-m2', '#pup-0-m3'].forEach(m => assert.equal(state[m] ?? 0, 0));
  // never two mouths at once, and a mouth only together with the talk picture
  const live = { '#pup-0-b': 1 };
  let t = -1;
  const check = () => {
    const mouths = ['#pup-0-m1', '#pup-0-m2', '#pup-0-m3'].filter(m => live[m]).length;
    assert.ok(mouths <= 1);
    assert.equal(mouths === 1, Boolean(live['#pup-0-t']));
    assert.notEqual(Boolean(live['#pup-0-b']), Boolean(live['#pup-0-t']));
  };
  for (const s of flips) { if (s.t !== t && t >= 0) check(); live[s.s] = s.v.opacity; t = s.t; }
  check();
  assert.equal(out.report[0].talks, true);
  assert.equal(out.report[1].talks, false);
  assert.match(out.tags[0], /id="pup-0-m2" class="pup-m"[^>]*transform:rotate\(10deg\)/);
});

test('mouth cels: stretched into the pose mouth box by default, own proportions with mouthFit contain', () => {
  const seg = [{ t0: 0.5, t1: 2.5, pose: 'stand', spot: 'r' }];
  const style = (out, n) => new RegExp('id="pup-0-m' + n + '" class="pup-m"[^>]*style="([^"]*)"').exec(out.tags[0])[1];
  // the mouth box is 16 x 12 px around (80, 80) of the 160 x 400 picture
  const plain = layer(seg);
  assert.equal(style(plain, 1), 'left:73px;top:75.4px;width:14.1px;height:9.1px;transform:rotate(10deg)');
  assert.equal(style(plain, 2), 'left:72px;top:74px;width:16px;height:12px;transform:rotate(10deg)');
  assert.equal(style(plain, 3), 'left:72px;top:74px;width:16px;height:12px;transform:rotate(10deg)');
  const kept = layer(seg, { mouthFit: 'contain', mouthScale: [1, 1, 0.5] });
  assert.equal(style(kept, 1), 'left:72px;top:76.8px;width:16px;height:6.4px;transform:rotate(10deg)');   // 50 x 20 cel
  assert.equal(style(kept, 2), 'left:72px;top:75.2px;width:16px;height:9.6px;transform:rotate(10deg)');   // 50 x 30 cel
  assert.equal(style(kept, 3), 'left:77px;top:77px;width:6px;height:6px;transform:rotate(10deg)');        // 30 x 30 cel at half size
  assert.throws(() => layer(seg, { mouthFit: 'cover' }), /mouthFit/);
});

test('mouthOverrides: a film can move one pose\'s mouth or stop that pose from flapping', () => {
  const seg = [{ t0: 0.5, t1: 2.5, pose: 'stand', spot: 'r' }];
  assert.deepEqual(layer(seg).report[0].mouth, [1820, 880]);
  const moved = layer(seg, { mouthOverrides: { stand: { mouth: [0.25, 0.5, 0.1, 0.03, 0] } } });
  assert.match(moved.tags[0], /id="pup-0-m2" class="pup-m"[^>]*style="left:32px;top:194px;width:16px;height:12px"/);
  assert.deepEqual(moved.report[0].mouth, [1780, 1000]);
  const still = layer(seg, { mouthOverrides: { stand: { talk: false } } });
  assert.equal(still.report[0].talks, false);
  assert.equal(still.report[0].mouth, undefined);
  assert.doesNotMatch(still.tags[0], /pup-m/);
  assert.equal(still.steps.filter(s => /^#pup-0-(b|t|m\d)$/.test(s.s)).length, 0);
  // an override for another pose changes nothing
  assert.deepEqual(layer(seg, { mouthOverrides: { mute: { talk: false } } }).tags, layer(seg).tags);
});

test('bad schedules are reported', () => {
  assert.throws(() => layer([{ t0: 2, t1: 1, pose: 'stand', spot: 'r' }]), /ends before/);
  assert.throws(() => layer([{ t0: 0, t1: 1, pose: 'stand' }]), /needs x and y/);
  assert.throws(() => layer([{ t0: 0, t1: 1, pose: 'nope', spot: 'r' }]), /no picture/);
  assert.throws(() => layer([{ t0: 0, t1: 1, pose: 'stand', spot: 'r' }], { mouths: ['zz'] }), /mouth zz/);
});

test('the layer brings its own CSS; the shadow can be turned off', () => {
  assert.match(layer([{ t0: 0, t1: 1, pose: 'stand', spot: 'r' }]).css, /drop-shadow/);
  assert.doesNotMatch(layer([{ t0: 0, t1: 1, pose: 'stand', spot: 'r' }], { shadow: false }).css, /drop-shadow/);
});
