import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { root, sceneTypes, readConfig, normalizeConfig, build } from './build.mjs';
import { caption } from './voiceover.mjs';

const sample = () => JSON.parse(fs.readFileSync(path.join(root, 'template.json'), 'utf8'));
const sceneBodies = html => [...html.matchAll(/<div id="s\d+" class="scene[^"]*clip"[^>]*>([\s\S]*?)<\/div>\n/g)].map(m => m[1]);
const planOf = html => JSON.parse(/var plan = (\{.*\});/.exec(html)[1]);

test('the bundled sample builds back to back, with one caption per line and a soundtrack', () => {
  const { metadata, html } = build(readConfig(), { write: false });
  metadata.scenes.forEach((s, i) => assert.ok(i === 0 || Math.abs(s.start - metadata.scenes[i - 1].end) < 1e-9));
  assert.equal((html.match(/class="cap clip/g) || []).length, metadata.lines);
  assert.ok(fs.existsSync(path.join(root, metadata.soundtrack)));
  assert.doesNotMatch(html, /\{\{[A-Z0-9_]+\}\}/);
  assert.match(html, /<html lang="en">/);
});

test('the sample uses every scene type except shot and media, which need a file', () => {
  const types = new Set(sample().scenes.map(s => s.type));
  assert.deepEqual([...types].sort(), sceneTypes.filter(t => t !== 'media' && t !== 'shot').sort());
});

test('a shot fits each camera rect into the window and keeps the image covering it', () => {
  const file = 'assets/inputs/test-shot.png';
  fs.mkdirSync(path.join(root, 'assets/inputs'), { recursive: true });
  spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=white:s=2000x1200', '-frames:v', '1', path.join(root, file)]);
  try {
    const shot = { type: 'shot', src: file, say: ['One.', 'Two.'], camera: [{ rect: [0, 0, 2000, 1200] }, { rect: [1500, 1000, 400, 150], at: 1 }],
      boxes: [{ rect: [100, 100, 200, 80], at: 0 }], cursor: [{ to: [10, 10] }, { to: [500, 500], at: 1, click: true }],
      typing: { rect: [0, 1100, 800, 90], text: 'hello' }, masks: [{ rect: [0, 0, 50, 50] }] };
    const { html, metadata } = build({ ...sample(), scenes: [sample().scenes[0], shot] }, { write: false });
    const cams = planOf(html).anims.filter(a => a.kind === 'cam');
    assert.equal(cams.length, 2);
    for (const c of cams) {
      assert.ok(c.x <= 0 && c.y <= 0 || 2000 * c.s <= 1000, 'image never leaves a gap on the left/top');
      assert.ok(c.x + 2000 * c.s >= 1000 - 0.01 || 2000 * c.s <= 1000, 'image reaches the right edge');
    }
    assert.ok(cams[1].t >= metadata.scenes[1].start);
    assert.ok(planOf(html).anims.some(a => a.kind === 'move' && a.x === 490 && a.y === 490), 'the cursor moves by offsets from where it starts');
    assert.match(html, /class="box shot"/);
    assert.throws(() => normalizeConfig({ ...sample(), scenes: [sample().scenes[0], { ...shot, camera: [{ rect: [0, 0, 10] }] }] }), /\[x, y, width, height\]/);
    assert.throws(() => normalizeConfig({ ...sample(), scenes: [sample().scenes[0], { ...shot, boxes: [{ rect: [0, 0, 1, 1], at: 5 }] }] }), /index of one of this scene/);
  } finally { fs.rmSync(path.join(root, file), { force: true }); }
});

test('an app scene targets elements by name, and nothing in the chat appears before the prompt is sent', () => {
  const { html, metadata } = build(readConfig(), { write: false });
  const i = metadata.scenes.findIndex(s => s.type === 'app'), id = 's' + i, anims = planOf(html).anims.filter(a => a.sel.startsWith('#' + id));
  for (const a of anims.filter(a => a.target)) assert.match(html, new RegExp('id="' + a.target.slice(1) + '"'), a.target + ' exists in the page');
  const sent = anims.find(a => a.kind === 'uring' && a.target === '#' + id + '-t-send').t;
  const shown = anims.filter(a => a.kind === 'rise');
  assert.ok(shown.length && shown.every(a => a.t > sent), 'the conversation appears after the send click');
  for (const box of anims.filter(a => a.kind === 'ubox')) assert.ok(box.t > Math.max(...shown.map(a => a.t)), 'a box never outlines something hidden');
  const base = sample(), app = base.scenes[i];
  const withApp = patch => ({ ...base, scenes: base.scenes.map((s, k) => k === i ? { ...app, ...patch } : s) });
  assert.throws(() => normalizeConfig(withApp({ boxes: [{ target: 'doc:0' }] })), /must be one of board, composer, send/);
  assert.throws(() => normalizeConfig(withApp({ typing: { target: 'popup', text: 'x', send: true } })), /popup/);
  assert.throws(() => normalizeConfig(withApp({ view: 'grid' })), /view must be/);
});

test('long names are cut with an ellipsis, as YouMind does, instead of overflowing', () => {
  const base = sample(), i = base.scenes.findIndex(s => s.type === 'app');
  const long = 'Interview notes — AIGC creator (anonymized)';
  const scenes = base.scenes.map((s, k) => k === i ? { ...s, sidebar: [long], chat: { ...s.chat, files: [long, long] } } : s);
  const { html } = build({ ...base, scenes }, { write: false });
  assert.doesNotMatch(html, new RegExp('>' + long.replace(/[()]/g, '\\$&') + '<'));
  assert.match(html, /<b[^>]*>Interview notes[^<]*…<\/b>/);
});

test('scenes hold plain spans only, so HyperFrames keeps one timeline row per scene', () => {
  for (const body of sceneBodies(build(readConfig(), { write: false }).html)) assert.doesNotMatch(body, /<(div|svg|img|video)\b/);
});

test('every animation lands inside a scene, and split pairs light up after their notes appear', () => {
  const { metadata, html } = build(readConfig(), { write: false });
  const plan = planOf(html);
  for (const a of plan.anims.filter(a => a.kind !== 'talk')) {
    assert.ok(metadata.scenes.find(s => a.t >= s.start - 1e-6 && a.t < s.end), a.sel + ' at ' + a.t + 's falls inside a scene');
  }
  const split = metadata.scenes.findIndex(s => s.type === 'split'), id = 's' + split;
  const written = plan.anims.filter(a => a.sel.startsWith('#' + id + '-l') && a.kind === 'write').map(a => a.t);
  const marked = plan.anims.filter(a => a.sel.startsWith('#' + id + '-l') && a.kind === 'mark').map(a => a.t);
  assert.ok(marked.length && Math.min(...marked) > Math.max(...written));
});

test('the host bubble talks only while a line is spoken', () => {
  const { html } = build(readConfig(), { write: false });
  const talk = planOf(html).anims.filter(a => a.kind === 'talk');
  assert.equal(talk.length, (html.match(/class="cap clip/g) || []).length);
});

test('bad configs fail before any speech is generated', () => {
  const base = sample();
  const scene = (i, patch) => ({ ...base, scenes: base.scenes.map((s, k) => k === i ? { ...s, ...patch } : s) });
  assert.throws(() => normalizeConfig({ ...base, lang: 'English' }), /lang/);
  assert.throws(() => normalizeConfig(scene(1, { pairs: [{ left: 9, right: [0, 0] }] })), /pairs\[0\]\.left/);
  assert.throws(() => normalizeConfig(scene(1, { pairs: [{ left: 0, right: [0, 9] }] })), /right\[1\]/);
  assert.throws(() => normalizeConfig(scene(3, { rows: [{ guess: 'a', verdict: 'maybe' }, { guess: 'b', verdict: 'wrong' }] })), /verdict must be/);
  assert.throws(() => normalizeConfig({ ...base, scenes: [...base.scenes, { type: 'media', src: 'clip.txt', say: 'x' }] }), /image or a video/);
});

test('a Japanese config marks the page as Japanese so the CJK fonts and line breaking apply', () => {
  const { html } = build({ ...sample(), lang: 'ja' }, { write: false });
  assert.match(html, /<html lang="ja">/);
});

test('Japanese and Chinese captions reveal a character at a time but wrap between phrases', () => {
  const text = cap => cap.html.replace(/<span class="cap-text">/, '').replace(/<span id="c-\d+" class="w( hl)?">([^<]*)<\/span>/g, '$2')
    .replace(/<span class="nw">/g, '[').replace(/<\/span>/g, ']').slice(0, -1);
  const line = (t) => caption('c', { text: t, start: 0, seconds: 2 });
  assert.equal(text(line('本人の言葉を{忠実に}訳して、疑問をすべて答え合わせ。')), '[本人の][言葉を]忠実に[訳して、][疑問をすべて][答え][合わせ。]');
  assert.equal(text(line('「強みは全工程？」は、')), '[「強みは][全][工程？」][は、]');
  assert.equal(line('本人の言葉').reveals.length, 5);
  assert.equal(text(line('“优势是整个工作流？”变成了{锅}。')), '[“优势][是][整个][工作][流？”][变成了][锅。]');
  assert.equal(text(line('Comment {NOTES}, and send it.')), 'Comment [NOTES,] and send it.');
});
