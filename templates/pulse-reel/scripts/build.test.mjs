import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { root, kinds, readConfig, normalizeConfig, fit, glyphs, build } from './build.mjs';

const sample = () => JSON.parse(fs.readFileSync(path.join(root, 'template.json'), 'utf8'));
const dry = { write: false };
// The sample without its pictures, clip, music and pinned moments: what a config made of text alone builds.
const textOnly = () => {
  const config = sample();
  config.music = { file: '', volume: 1 };
  for (const s of config.scenes) {
    delete s.at;
    if (s.kind === 'cards') s.cards = ['研究笔记', '提问与引用', '撰写', '修改', '添加连接器', '定稿 PPT'];
    if (s.kind === 'wall') { delete s.media; s.cards = ['定稿 PPT', '研究笔记', '海报', '网页']; }
  }
  return config;
};

test('a config of text alone builds 31.2 seconds and uses every scene kind of the reference', () => {
  const { metadata, html, steps } = build(textOnly(), dry);
  assert.equal(metadata.duration, 31.2);
  assert.deepEqual(metadata.scenes.map(s => s.kind), ['stat', 'hello', 'lines', 'lines', 'roll', 'cards', 'pair', 'list', 'count', 'wall', 'sign']);
  // clip (full-frame footage) needs media, so a film of text alone has none.
  assert.deepEqual([...new Set(metadata.scenes.map(s => s.kind))].sort(), kinds.filter(k => k !== 'clip').sort());
  metadata.scenes.forEach((s, i) => assert.ok(i === 0 || Math.abs(s.start - metadata.scenes[i - 1].end) < 1e-9));
  assert.equal((html.match(/class="clip scene light"/g) || []).length, 5);
  assert.doesNotMatch(html, /\{\{[A-Z0-9_]+\}\}/);
  assert.doesNotMatch(html, /<(audio|video|img)/);
  for (const { sel } of steps) assert.ok(html.includes('id="' + sel.slice(1).split(' ')[0] + '"'), sel);
  for (const step of steps) assert.ok(step.t >= 0 && step.t + (step.d || 0) <= metadata.duration + 1e-9, step.sel);
});

test('the bundled sample plays its music, clip and pictures, with every change pinned to a moment', () => {
  const { metadata, html, steps } = build(readConfig(), dry);
  assert.equal(metadata.duration, 31.2);
  assert.equal(metadata.music, 'assets/sample/music.m4a');
  assert.match(html, /<audio id="music"/);
  assert.match(html, /<video id="s9-video" class="clip wall-video" src="assets\/sample\/wall\.mp4"/);
  assert.equal((html.match(/assets\/sample\/card-\d+\.jpg/g) || []).length, 10);
  const shown = re => steps.filter(s => re.test(s.sel) && s.to.opacity === 1).map(s => s.t);
  assert.deepEqual(shown(/^#s4-i\d+$/), [6.46, 6.96, 7.21, 7.46, 7.71, 7.96, 8.21, 8.46, 8.71, 8.96, 9.22, 9.47]);
  // Eleven formats, two to a beat, with a tile for each in the tally above.
  assert.deepEqual(shown(/^#s7-p\d$/), [16.24, 16.74, 17.24, 17.74, 18.25, 18.75]);
  assert.equal(shown(/^#s7-m\d+$/).length, 11);
  assert.match(html, /<b>11<\/b> \/ 11/);
  assert.deepEqual(shown(/^#s8-g\d$/), [20, 20.25, 20.5, 20.75, 21.01, 21.26, 21.51, 21.76, 22.01]);
  assert.match(html, /class="ico"[^>]*background:#FF2442">小红书/);
  assert.match(html, /class="ico"[^>]*background:#FB7299">bili/);
  assert.throws(() => { const c = sample(); c.scenes[7].at = [1, 2]; normalizeConfig(c); }, /scenes\[7\]\.at must list 6/);
});

test('a checked config is returned as it is', () => {
  const config = normalizeConfig(sample());
  assert.equal(normalizeConfig(config), config);
});

test('roll gives every name one beat and ends on the brand tile', () => {
  const config = sample();
  config.scenes = [{ kind: 'roll', seconds: 4, items: ['网页', '播客', 'PDF', '笔记'], tile: 'YouMind' }];
  const { html, steps } = build(config, dry);
  const shows = steps.filter(s => /^#s0-i\d$/.test(s.sel) && s.to.opacity === 1).map(s => s.t);
  assert.equal(shows.length, 4);
  assert.ok(shows.every((t, k) => k === 0 || Math.abs(t - shows[k - 1] - (shows[1] - shows[0])) < 2e-3));
  assert.match(html, /<b>04<\/b>笔记/);
  assert.match(html, /class="tile" id="s0-tile"><b><span class="logo" style="width:160px;height:96px;[^"]*youmind-mark\.svg/);
  assert.match(build({ ...config, logo: null }, dry).html, /class="tile" id="s0-tile"><b>YouMind<\/b>/);
});

test('a film not in Chinese draws Latin glyphs and full stops', () => {
  const config = sample();
  config.language = 'en';
  config.scenes = [
    { kind: 'roll', seconds: 3, items: [{ name: 'Xiaohongshu', icon: 'xiaohongshu' }, { name: 'Threads', icon: 'threads' }, { name: 'LinkedIn', icon: 'linkedin' }] },
    { kind: 'list', seconds: 2, items: [{ name: 'Article', icon: 'note' }, { name: 'WeChat', icon: 'wechat' }] }
  ];
  const { html } = build(config, dry);
  assert.match(html, /background:#FF2442">RED</);
  assert.match(html, /background:#07C160">We</);
  assert.match(html, /background:#101010">@</);
  assert.match(html, /background:#0A66C2">in</);
  assert.match(html, /Article\.<\/small>/);
  assert.doesNotMatch(html.replace(/<link[^>]*>/g, ''), /[　-〿一-鿿]/);
});

test('clip fills the frame with footage or a picture for exactly its scene', () => {
  const config = sample();
  config.scenes = [
    { kind: 'clip', seconds: 0.94, media: 'assets/sample/wall.mp4', mediaStart: 1.5 },
    { kind: 'clip', seconds: 0.5, media: 'assets/sample/card-01.jpg' },
    { kind: 'pair', seconds: 1, word: '技能' }
  ];
  const { html, metadata } = build(config, dry);
  assert.deepEqual(metadata.scenes.map(s => [s.kind, s.start, s.end]), [['clip', 0, 0.94], ['clip', 0.94, 1.44], ['pair', 1.44, 2.44]]);
  assert.match(html, /<video id="s0-video" class="clip full-video" src="assets\/sample\/wall\.mp4" data-start="0" data-duration="0\.94" data-media-start="1\.5"/);
  assert.match(html, /<div id="s1" [^>]*><span class="full"><span class="pic" style="background-image:url\(&quot;assets\/sample\/card-01\.jpg&quot;\)/);
  assert.throws(() => normalizeConfig({ ...sample(), scenes: [{ kind: 'clip', seconds: 1 }] }), /scenes\[0\]\.media must be a file/);
  assert.throws(() => normalizeConfig({ ...sample(), scenes: [{ kind: 'clip', seconds: 1, media: 'assets/sample/wall.mp4', mediaStart: -1 }] }), /mediaStart/);
});

test('a roll item with a photo shows it in a tile above its name', () => {
  const config = sample();
  config.scenes = [{ kind: 'roll', seconds: 2, items: [{ name: '1 Photo', photo: 'assets/sample/card-01.jpg' }, { name: '1 Game', photo: 'assets/sample/card-02.jpg' }] }];
  const { html } = build(config, dry);
  assert.match(html, /class="roll-item with-photo" id="s0-i0"><span class="badge-row"><span class="photo"><span class="pic" style="background-image:url\(&quot;assets\/sample\/card-01\.jpg&quot;\)"><\/span><\/span><span class="t" style="font-size:120px">1 Photo<i class="sq"><\/i>/);
  assert.match(html, /<b>02<\/b>1 Game/);
  config.scenes[0].items[0].image = 'assets/sample/card-03.jpg';
  assert.throws(() => normalizeConfig(config), /items\[0\] takes image or photo, not both/);
});

test('pinned lines pop in whole on their moments instead of typing', () => {
  const config = sample();
  config.scenes = [
    { kind: 'lines', seconds: 2, lines: ['這就是', 'Slop Miami', 'Skill。'], at: [0, 0.5, 1.5] },
    { kind: 'wall', seconds: 2, cards: ['a', 'b', 'c', 'd'], lines: ['做好的遊戲', '一鍵分享。'], at: [2.5, 3] }
  ];
  const { steps, html } = build(config, dry);
  assert.equal(steps.filter(s => s.text !== undefined).length, 0);
  // Each line is written out whole and arrives on its moment: shown at once, then settling from a little smaller.
  const lines = ['#s0-l0', '#s0-l1', '#s0-l2', '#s1-l0', '#s1-l1'], ends = [0, 0.5, 1.5, 2.5, 3];
  lines.forEach((sel, k) => {
    assert.deepEqual(steps.filter(s => s.sel === sel).map(s => [s.t, s.to.opacity ?? s.to.scale, s.d ?? 0]), [[ends[k], 1, 0], [ends[k], 1, 0.05]]);
  });
  assert.match(html, /<span class="t pop" id="s0-l2" style="font-size:\d+px">Skill<i class="sq" id="s0-dot"><\/i><\/span>/);
  assert.equal(steps.find(s => s.sel === '#s0-dot').t, 1.5);
  assert.equal(steps.find(s => s.sel === '#s1-dot').t, 3);
  assert.throws(() => normalizeConfig({ ...sample(), scenes: [{ kind: 'lines', seconds: 1, lines: ['a', 'b'], at: [0.5] }] }), /scenes\[0\]\.at must list 2/);
});

test('popping cards skip the strip and pop up in place, one per moment', () => {
  const config = sample();
  config.scenes = [{ kind: 'cards', seconds: 2, pop: true, cards: ['a', 'b', 'c', 'd'], at: [0, 0.25, 0.5, 0.75] }];
  const { steps, html } = build(config, dry);
  assert.doesNotMatch(html, /class="strip"/);
  assert.deepEqual(steps.filter(s => s.from).map(s => [s.sel, s.t, s.from.scale, s.d]), [['#s0-c0', 0, 0.6, 0.05], ['#s0-c1', 0.25, 0.6, 0.05], ['#s0-c2', 0.5, 0.6, 0.05], ['#s0-c3', 0.75, 0.6, 0.05]]);
  assert.deepEqual(steps.filter(s => s.to.opacity === 0).map(s => [s.sel, s.t]), [['#s0-c0', 0.25], ['#s0-c1', 0.5], ['#s0-c2', 0.75]]);
  config.scenes[0].at = [0, 0.25, 0.5];
  assert.throws(() => build(config, dry), /scenes\[0\]\.at must list 4/);
});

test('a slamming roll lands every name from a larger size on its moment', () => {
  const config = sample();
  config.scenes = [{ kind: 'roll', seconds: 2, slam: true, items: ['1 Photo', '3 Minutes'], at: [0, 1] }];
  const slams = build(config, dry).steps.filter(s => s.from);
  assert.deepEqual(slams.map(s => [s.sel, s.t, s.from.scale, s.to.scale]), [['#s0-i0', 0, 1.35, 1], ['#s0-i1', 1, 1.35, 1]]);
  // A hard slam: from the given size, blurred, landed in two frames.
  config.scenes[0].slam = [2.5, 1.6];
  const hard = build(config, dry).steps.filter(s => s.from);
  assert.deepEqual(hard.map(s => [s.sel, s.from.scale, s.from.filter, s.d, s.ease]), [['#s0-i0', 2.5, 'blur(18px)', 0.033, 'none'], ['#s0-i1', 1.6, 'blur(7.2px)', 0.033, 'none']]);
  config.scenes[0].slam = [2.5];
  assert.throws(() => build(config, dry), /scenes\[0\]\.slam must be/);
});

test('Traditional Chinese films ask for Traditional glyphs; others keep the bundled face', () => {
  const config = sample();
  assert.match(build(config, dry).html, /--f: 'Reel', 'Noto Sans SC', sans-serif;/);
  config.language = 'zh-TW';
  assert.match(build(config, dry).html, /--f: 'Reel', 'Noto Sans TC', 'Noto Sans SC', sans-serif;/);
  config.language = 'ja';
  assert.match(build(config, dry).html, /--f: 'Reel', 'Noto Sans JP', 'Noto Sans SC', sans-serif;/);
});

test('a pinned sign shows each glyph on its moment and pops the tagline on the last', () => {
  const config = sample();
  const at = [0, 0.14, 0.25, 0.39, 0.5, 0.5, 0.77, 1, 1];
  config.scenes = [{ kind: 'sign', seconds: 3, name: 'YouMind', tagline: 'Slop Miami Skill', url: 'youmind.com', wipe: false, at }];
  const { steps } = build(config, dry);
  assert.deepEqual(steps.filter(s => /^#s0-g\d$/.test(s.sel)).map(s => s.t), at.slice(0, 8));
  // The tagline pops in on the last moment.
  assert.deepEqual(steps.filter(s => s.sel === '#s0-tag').map(s => [s.t, s.from?.scale ?? null]), [[1, null], [1, 0.85]]);
  config.scenes[0].at = at.slice(1);
  assert.throws(() => build(config, dry), /sign\.at must list 9 moments/);
});

test('count doubles the squares on every step: rows first, then columns', () => {
  const config = sample();
  config.scenes = [{ kind: 'count', seconds: 4, values: ['2', '4', '8', '16'], final: { value: '1,500+' } }];
  const sizes = [...build(config, dry).html.matchAll(/id="s0-g\d" style="[^"]*background-size:([\d.]+)px/g)].map(m => Number(m[1]));
  assert.deepEqual(sizes, [860, 480, 430, 240]);
});

test('typed lines drop their own full stop for the accent square', () => {
  const config = sample();
  config.scenes = [{ kind: 'lines', seconds: 2, lines: ['为学习和创作', 'AI 工作室。'] }];
  const typed = build(config, dry).steps.filter(s => s.text !== undefined);
  assert.deepEqual(typed.map(s => s.text), ['为学习和创作', 'AI 工作室']);
  assert.ok(typed[1].t >= typed[0].t + typed[0].d - 1e-9);
  assert.ok(fit('为学习和创作', 160, 860) <= 160);
});

test('the wordmark appears one whole glyph at a time', () => {
  const parts = glyphs(fs.readFileSync(path.join(root, 'assets/brand/youmind-logo.svg'), 'utf8'));
  assert.equal(parts.length, 8); // the mark, then Y o u M i n d
  assert.deepEqual(parts.map(g => g.paths.length), [1, 1, 1, 1, 1, 2, 1, 1]); // the i is a stem and a dot
  assert.ok(parts.every((g, k) => k === 0 || g.from > parts[k - 1].from));
  const config = sample();
  config.scenes = [config.scenes.at(-1)];
  const { html, steps } = build(config, dry);
  const shows = steps.filter(s => /^#s0-g\d$/.test(s.sel));
  assert.deepEqual(shows.map(s => s.sel), parts.map((_, k) => '#s0-g' + k));
  assert.ok(shows.every((s, k) => k === 0 || s.t > shows[k - 1].t));
  assert.equal((html.match(/class="logo glyph"/g) || []).length, 8);
});

test('with beats, cuts and every change inside a scene land on them', () => {
  const config = sample();
  config.music.beats = [0.5, 1.02, 1.49, 2.0, 2.52, 3.01, 3.5, 4.02];
  config.scenes = [{ kind: 'pair', seconds: 1.1, word: '技能' }, { kind: 'list', seconds: 3.4, items: ['PDF', 'Word', 'PPTX'] }];
  const { metadata, steps } = build(config, dry);
  assert.deepEqual(metadata.scenes.map(s => [s.start, s.end]), [[0, 1.02], [1.02, 4.5]]);
  // Six beats fall inside the list: three items take every second one.
  assert.deepEqual(steps.filter(s => /^#s1-s\d$/.test(s.sel) && s.to.opacity === 1).map(s => s.t), [1.49, 2.52, 3.5]);
  assert.throws(() => normalizeConfig({ ...sample(), music: { beats: [2, 1] } }), /music\.beats/);
});

test('bad input is refused with the field named', () => {
  const broken = change => { const config = sample(); change(config); return () => normalizeConfig(config); };
  assert.throws(broken(c => { c.scenes[0].kind = 'intro'; }), /scenes\[0\]\.kind/);
  assert.throws(broken(c => { c.scenes[0].ground = 'blue'; }), /ground must be dark or light/);
  assert.throws(broken(c => { const wall = c.scenes.find(s => s.kind === 'wall'); delete wall.media; wall.cards = []; }), /needs media or at least four cards/);
  assert.throws(broken(c => { c.scenes.find(s => s.kind === 'list').items[0] = { name: 'PDF', icon: 'floppy' }; }), /icon must be one of/);
  assert.throws(broken(c => { c.scenes.find(s => s.kind === 'cards').cards[0] = { image: 'assets/inputs/missing.jpg' }; }), /was not found/);
  assert.throws(broken(c => { c.colors.accent = 'blue'; }), /colors\.accent/);
});

test('format landscape lays the same film out on 1920×1080 without moving a single change', () => {
  const tall = build(sample(), dry), wide = build({ ...sample(), format: 'landscape' }, dry);
  assert.deepEqual([tall.metadata.width, tall.metadata.height, wide.metadata.width, wide.metadata.height], [1080, 1920, 1920, 1080]);
  // Same scenes, same cuts, and every step on the same element at the same moment for the same time.
  assert.deepEqual(wide.metadata.scenes, tall.metadata.scenes);
  const moments = r => r.steps.map(s => [s.sel, s.t, s.d ?? 0, s.text ?? '']);
  assert.deepEqual(moments(wide), moments(tall));
  assert.match(wide.html, /data-width="1920" data-height="1080"/);
  assert.match(wide.html, /html, body \{ margin: 0; width: 1920px; height: 1080px;/);
  assert.match(wide.html, /video\.full-video \{ width: 1920px; height: 1080px; \}/);
  assert.doesNotMatch(wide.html, /\{\{[A-Z0-9_]+\}\}/);
  // The portrait page carries none of the landscape rules or wrappers.
  assert.match(tall.html, /data-width="1080" data-height="1920"/);
  assert.doesNotMatch(tall.html, /Landscape|strip-win|class="done"|hdr side/);
  // The wipe travels the height of the frame.
  assert.deepEqual(wide.steps.filter(s => s.sel === '#wipe').map(s => s.to.y), [1080, 2160]);
  assert.deepEqual(tall.steps.filter(s => s.sel === '#wipe').map(s => s.to.y), [1920, 3840]);
  // Every grid of the count stays inside the frame, and the wide frame takes more columns than rows.
  for (const [, left, top, w, h] of wide.html.matchAll(/class="grid" id="s8-g\d" style="left:([\d.]+)px;top:([\d.]+)px;width:([\d.]+)px;height:([\d.]+)px/g)) {
    assert.ok(+left >= 0 && +top >= 0 && +left + +w <= 1920 && +top + +h <= 1080 && +w >= +h, [left, top, w, h].join(' '));
  }
  assert.throws(() => normalizeConfig({ ...sample(), format: 'square' }), /format must be portrait or landscape/);
});

test('landscape puts a header beside its cards, the earlier list items in their own column and the sign-off in the middle or on the left', () => {
  const config = { ...sample(), format: 'landscape', language: 'en' };
  config.scenes = [
    { kind: 'cards', seconds: 3, header: { label: 'See where', title: 'it looked.' }, cards: ['One', 'Two', 'Three', 'Four', 'Five'] },
    { kind: 'cards', seconds: 2, cards: ['One', 'Two', 'Three'], pop: true },
    { kind: 'list', seconds: 3, items: ['Article', 'Outline', 'Slides'] },
    { kind: 'sign', seconds: 3, tagline: 'One prompt', url: 'youmind.com', align: 'left' }
  ];
  const { html, steps } = build(config, dry);
  assert.match(html, /<span class="hdr side" id="s0-hdr"><small>See where<\/small><b style="font-size:\d+px">it looked/);
  assert.match(html, /<span class="strip-win"><span class="strip" id="s0-strip">/);
  // The strip stops with its last card where the single cards stand: 690 − 600 − 2 × (1120 + 34).
  assert.deepEqual(steps.filter(s => s.sel === '#s0-strip' && s.from).map(s => [s.from.x, s.to.x]), [[1320, -2218]]);
  assert.match(html, /class="card solo lone" id="s1-c0"/);
  assert.match(html, /id="s2-s2"><span class="done"><small>Article\.<\/small><small>Outline\.<\/small><\/span><span class="big-row">/);
  assert.match(html, /<span class="sign left">/);
  assert.match(html, /<span class="sign-tag left" id="s3-tag">/);
  config.scenes[3].align = 'center';
  assert.match(build(config, dry).html, /<span class="sign"><span class="word"/);
  config.scenes[3].align = 'right';
  assert.throws(() => normalizeConfig(config), /scenes\[3\]\.align must be center or left/);
});
