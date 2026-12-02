#!/usr/bin/env node
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { imageTypes, videoTypes, audioTypes, esc, fixed, asset as resolve, probe, normalizeVoice, lines, Narration, synthesize, mixdown, caption, marked } from './voiceover.mjs';

export const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const require = createRequire(path.join(root, 'package.json'));
const asset = relative => resolve(root, relative);
export const sceneTypes = ['board', 'split', 'quote', 'verdict', 'steps', 'app', 'shot', 'media', 'cta'];
export const verdicts = ['right', 'wrong', 'mixed', 'open'];

const defaults = {
  lang: 'en',
  url: 'youmind.com',
  host: 'Narrator',
  mock: 'Mock interview · fictional company',
  voice: { speaker: 'Samantha', rate: 180, gap: 0.14, volume: 1 },
  music: { file: '', volume: 0.12 },
  sfx: true,
  labels: { notes: 'Your notes', enhanced: 'Enhanced', you: 'you wrote', ai: 'AI added', right: 'Confirmed', wrong: 'Wrong', mixed: 'Mixed', open: 'Not discussed',
    comment: 'Comment', placeholder: 'Add a comment…', source: 'From',
    tasks: 'Tasks', files: 'Files', yourTasks: 'Your tasks', yourFiles: 'Your files', document: 'Document', auto: 'Auto',
    ask: 'Ask anything…', rewrite: 'Make this text…', account: 'You' },
  scenes: [],
  colors: { accent: '#5B4CF5', mark: '#FFE58A', bg: '#F2F0EB', ink: '#16140F', ai: '#948F85', muted: '#8A857C', host: '#211C52', host2: '#6E5CFF', hlcap: '#FFD84D' }
};

function text(value, max, label, optional = false) {
  if (optional && (value === undefined || value === '')) return '';
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error(label + ' must be text up to ' + max + ' characters.');
  return value;
}
function list(value, min, max, label) {
  if (!Array.isArray(value) || value.length < min || value.length > max) throw new Error(label + ' must list ' + min + '–' + max + ' items.');
  return value;
}
function index(value, length, label) {
  if (!Number.isInteger(value) || value < 0 || value >= length) throw new Error(label + ' must be an index below ' + length + '.');
  return value;
}

function rect(value, label) {
  if (!Array.isArray(value) || value.length !== 4 || !value.every(Number.isFinite) || value[2] <= 0 || value[3] <= 0) throw new Error(label + ' must be [x, y, width, height] in screenshot pixels.');
  return value;
}
function point(value, label) {
  if (!Array.isArray(value) || value.length !== 2 || !value.every(Number.isFinite)) throw new Error(label + ' must be [x, y] in screenshot pixels.');
  return value;
}
function imageSize(file) {
  const out = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file], { encoding: 'utf8' });
  const [w, h] = (out.stdout || '').trim().split(',').map(Number);
  if (!w || !h) throw new Error('Could not read the size of ' + file);
  return { w, h };
}

// Scene fields: what each one needs, checked up front so a bad config fails before any speech is generated.
export function readConfig(file = path.join(root, 'template.json')) { return normalizeConfig(JSON.parse(fs.readFileSync(file, 'utf8'))); }
export function normalizeConfig(input) {
  if (!input || typeof input !== 'object') throw new Error('template.json must be an object.');
  const c = { ...defaults, ...input, voice: { ...defaults.voice, ...input.voice }, music: { ...defaults.music, ...input.music },
    labels: { ...defaults.labels, ...input.labels }, colors: { ...defaults.colors, ...input.colors } };
  if (!/^[a-z]{2}(-[A-Z]{2})?$/.test(c.lang)) throw new Error('lang must be a language tag such as en or ja.');
  text(c.url, 60, 'url'); text(c.host, 24, 'host', true); text(c.mock, 50, 'mock', true);
  normalizeVoice(c.voice);
  if (c.music.file && !audioTypes.concat(videoTypes).includes(path.extname(c.music.file).toLowerCase())) throw new Error('music.file must be an audio file.');
  if (!Number.isFinite(c.music.volume) || c.music.volume < 0 || c.music.volume > 1) throw new Error('music.volume must be 0–1.');
  if (typeof c.sfx !== 'boolean') throw new Error('sfx must be true or false.');
  for (const [key, value] of Object.entries(c.labels)) text(value, 30, 'labels.' + key);
  for (const color of Object.values(c.colors)) if (!/^#[0-9a-f]{6}$/i.test(color)) throw new Error('Colours must be #RRGGBB: ' + color);
  list(c.scenes, 2, 20, 'scenes');
  c.scenes = c.scenes.map((s, i) => {
    const where = 'scenes[' + i + '] (' + s?.type + ')';
    if (!s || !sceneTypes.includes(s.type)) throw new Error('scenes[' + i + '].type must be one of ' + sceneTypes.join(', ') + '.');
    const q = { ...s, say: lines(s.say, where + '.say') };
    text(s.url, 60, where + '.url', true);
    if (s.type === 'board') {
      text(s.title, 80, where + '.title'); text(s.sub, 90, where + '.sub', true);
      list(s.items || [], 0, 5, where + '.items').forEach((v, k) => text(v, 60, where + '.items[' + k + ']'));
      if (s.highlight !== undefined) index(s.highlight, (s.items || []).length, where + '.highlight');
    }
    if (s.type === 'split') {
      const left = s.left || {}, right = s.right || {};
      text(left.title, 40, where + '.left.title', true);
      list(left.lines, 2, 8, where + '.left.lines').forEach((v, k) => text(v, 40, where + '.left.lines[' + k + ']'));
      text(right.title, 60, where + '.right.title');
      list(right.sections, 1, 4, where + '.right.sections').forEach((sec, k) => {
        text(sec.heading, 30, where + '.right.sections[' + k + '].heading');
        list(sec.items, 1, 4, where + '.right.sections[' + k + '].items').forEach((v, j) => text(v, 70, where + '.right.sections[' + k + '].items[' + j + ']'));
      });
      list(s.pairs || [], 0, 4, where + '.pairs').forEach((p, k) => {
        index(p.left, left.lines.length, where + '.pairs[' + k + '].left');
        if (!Array.isArray(p.right) || p.right.length !== 2) throw new Error(where + '.pairs[' + k + '].right must be [section, item].');
        index(p.right[1], right.sections[index(p.right[0], right.sections.length, where + '.pairs[' + k + '].right[0]')].items.length, where + '.pairs[' + k + '].right[1]');
      });
    }
    if (s.type === 'quote') {
      text(s.requirement, 80, where + '.requirement'); text(s.quote, 240, where + '.quote');
      text(s.who, 30, where + '.who'); text(s.time, 10, where + '.time', true); text(s.source, 60, where + '.source', true);
    }
    if (s.type === 'verdict') {
      text(s.title, 60, where + '.title'); text(s.tally, 50, where + '.tally', true);
      list(s.rows, 2, 6, where + '.rows').forEach((r, k) => {
        text(r.guess, 40, where + '.rows[' + k + '].guess'); text(r.note, 80, where + '.rows[' + k + '].note', true);
        if (!verdicts.includes(r.verdict)) throw new Error(where + '.rows[' + k + '].verdict must be ' + verdicts.join(', ') + '.');
      });
    }
    if (s.type === 'steps') {
      text(s.title, 60, where + '.title');
      q.steps = list(s.steps, 2, 4, where + '.steps').map((st, k) => {
        const v = typeof st === 'string' ? { text: st } : st;
        text(v.text, 40, where + '.steps[' + k + '].text'); text(v.sub, 70, where + '.steps[' + k + '].sub', true);
        return v;
      });
    }
    if (s.type === 'app') {
      if (!['chat', 'split', 'doc'].includes(s.view)) throw new Error(where + '.view must be chat, split or doc.');
      text(s.board, 60, where + '.board'); text(s.time, 10, where + '.time', true);
      if (s.tab !== undefined && !['tasks', 'files'].includes(s.tab)) throw new Error(where + '.tab must be tasks or files.');
      list(s.sidebar || [], 0, 8, where + '.sidebar').forEach((v, k) => text(v, 80, where + '.sidebar[' + k + ']'));
      const names = ['board', 'composer', 'send'];
      (s.sidebar || []).forEach((_, k) => names.push('side:' + k));
      if (s.view !== 'doc') {
        const c = s.chat || {};
        list(c.files || [], 0, 3, where + '.chat.files').forEach((v, k) => { text(v, 80, where + '.chat.files[' + k + ']'); names.push('chip:' + k); });
        if (c.files?.length) names.push('chips');
        text(c.prompt, 900, where + '.chat.prompt'); text(c.status, 40, where + '.chat.status', true); names.push('prompt');
        if (c.status) names.push('status');
        list(c.reply || [], 0, 14, where + '.chat.reply').forEach((b, k) => {
          const kind = ['p', 'h', 'li', 'sub'].find(x => b[x] !== undefined);
          if (!kind) throw new Error(where + '.chat.reply[' + k + '] needs one of p, h, li, sub.');
          text(b[kind], 300, where + '.chat.reply[' + k + '].' + kind); names.push('reply:' + k);
        });
        if (c.reply?.length) names.push('reply');
      }
      if (s.view !== 'chat') {
        const d = s.doc || {};
        text(d.title, 100, where + '.doc.title'); text(d.lead, 400, where + '.doc.lead', true); names.push('title');
        if (d.lead) names.push('lead');
        list(d.blocks, 1, 16, where + '.doc.blocks').forEach((b, k) => {
          const kind = ['h', 'p', 'q'].find(x => b[x] !== undefined);
          if (!kind) throw new Error(where + '.doc.blocks[' + k + '] needs one of h, p, q.');
          text(b[kind], 400, where + '.doc.blocks[' + k + '].' + kind); names.push('doc:' + k);
        });
        if (s.popup) { index(s.popup.block, d.blocks.length, where + '.popup.block'); text(s.popup.text, 60, where + '.popup.text', true); names.push('popup'); }
      }
      const at = (v, label) => { if (v !== undefined && (!Number.isInteger(v) || v < 0 || v >= q.say.length)) throw new Error(label + ' must be the index of one of this scene\'s ' + q.say.length + ' lines.'); };
      const target = (v, label) => { if (!names.includes(v)) throw new Error(label + ' must be one of ' + names.join(', ') + '.'); };
      list(s.camera, 1, 8, where + '.camera').forEach((c, k) => { target(c.target, where + '.camera[' + k + '].target'); at(c.at, where + '.camera[' + k + '].at'); });
      list(s.boxes || [], 0, 8, where + '.boxes').forEach((b, k) => { target(b.target, where + '.boxes[' + k + '].target'); at(b.at, where + '.boxes[' + k + '].at'); });
      list(s.cursor || [], 0, 8, where + '.cursor').forEach((c, k) => { target(c.target, where + '.cursor[' + k + '].target'); at(c.at, where + '.cursor[' + k + '].at'); });
      list(s.reveal || [], 0, 8, where + '.reveal').forEach((r, k) => { target(r.target, where + '.reveal[' + k + '].target'); at(r.at, where + '.reveal[' + k + '].at'); });
      if (s.typing) {
        if (!['composer', 'popup'].includes(s.typing.target)) throw new Error(where + '.typing.target must be composer or popup.');
        if (s.typing.target === 'popup' && !s.popup) throw new Error(where + '.typing needs a popup to type into.');
        if (s.typing.target === 'composer' && s.view === 'doc') throw new Error(where + '.typing into the composer needs a chat or split view.');
        text(s.typing.text, 200, where + '.typing.text'); at(s.typing.at, where + '.typing.at');
        if (s.typing.send && s.typing.target !== 'composer') throw new Error(where + '.typing.send only works in the composer.');
      }
    }
    if (s.type === 'shot') {
      if (typeof s.src !== 'string' || !imageTypes.includes(path.extname(s.src).toLowerCase())) throw new Error(where + '.src must be an image.');
      const at = (v, label) => { if (v !== undefined && (!Number.isInteger(v) || v < 0 || v >= q.say.length)) throw new Error(label + ' must be the index of one of this scene\'s ' + q.say.length + ' lines.'); };
      list(s.camera, 1, 8, where + '.camera').forEach((c, k) => { rect(c.rect, where + '.camera[' + k + '].rect'); at(c.at, where + '.camera[' + k + '].at'); });
      list(s.boxes || [], 0, 8, where + '.boxes').forEach((b, k) => { rect(b.rect, where + '.boxes[' + k + '].rect'); at(b.at, where + '.boxes[' + k + '].at'); });
      list(s.cursor || [], 0, 8, where + '.cursor').forEach((c, k) => { point(c.to, where + '.cursor[' + k + '].to'); at(c.at, where + '.cursor[' + k + '].at'); });
      list(s.masks || [], 0, 6, where + '.masks').forEach((m, k) => { rect(m.rect, where + '.masks[' + k + '].rect'); if (m.color !== undefined && !/^#[0-9a-f]{6}$/i.test(m.color)) throw new Error(where + '.masks[' + k + '].color must be #RRGGBB.'); });
      if (s.typing) { rect(s.typing.rect, where + '.typing.rect'); text(s.typing.text, 400, where + '.typing.text'); at(s.typing.at, where + '.typing.at'); }
    }
    if (s.type === 'media') {
      if (typeof s.src !== 'string' || ![...imageTypes, ...videoTypes].includes(path.extname(s.src).toLowerCase())) throw new Error(where + '.src must be an image or a video.');
      q.fit = s.fit || 'cover';
      if (!['cover', 'contain'].includes(q.fit)) throw new Error(where + '.fit must be cover or contain.');
    }
    if (s.type === 'cta') { text(s.keyword, 20, where + '.keyword'); text(s.line, 70, where + '.line', true); }
    return q;
  });
  return c;
}

export function build(input = readConfig(), { write = true } = {}) {
  const config = normalizeConfig(input), L = config.labels;
  const narration = new Narration(root, config.voice);
  const scenes = [], anims = [], videos = [];
  const anim = (t, sel, kind, extra = {}) => anims.push({ t: Number(t.toFixed(3)), sel, kind, ...extra });
  // Spread n events across [from, to].
  const spread = (n, from, to) => Array.from({ length: n }, (_, i) => n === 1 ? from : from + (to - from) * i / (n - 1));
  const chrome = url => '<span class="box chrome"><span class="dots"><i></i><i></i><i></i></span><span class="tabs"><i class="tab on"></i><i class="tab"></i><i class="tab"></i></span>'
    + '<span class="url">' + esc(url) + '</span></span>';
  const mock = s => s.mock !== false && config.mock ? '<span class="mock">' + esc(config.mock) + '</span>' : '';

  config.scenes.forEach((s, n) => {
    const id = 's' + n, start = narration.t;
    narration.wait(n === 0 ? 0.15 : 0.25);
    if (n) narration.sound('whoosh', start, 0.6);
    const spoken = s.say.map(line => narration.say(line, { scene: n }));
    spoken.forEach(e => anim(e.start, '#host .bars i', 'talk', { d: Number(e.seconds.toFixed(3)) }));
    const talkEnd = spoken.length ? spoken.at(-1).end : start + 2;
    const [a, b] = spoken.length ? [spoken[0].start, Math.max(spoken[0].start + 0.6, talkEnd - 0.35)] : [start + 0.4, start + 1.8];
    let page = '', min = 2.4, tail = 0.4;

    if (s.type === 'board') {
      page += '<span class="wb-tools">' + '<i></i>'.repeat(9) + '</span><span class="wb-flow">';
      page += '<span id="' + id + '-title" class="wb-title" data-max="' + (s.items?.length ? 300 : 560) + '">' + marked(s.title, 'hl') + '</span>';
      anim(start + 0.1, '#' + id + '-title', 'write', { d: 0.7 });
      const items = s.items || [];
      if (items.length) {
        page += '<span class="wb-items">' + items.map((v, k) => '<span id="' + id + '-i' + k + '" class="wb-item"><b>' + (k + 1) + '.</b><span>' + marked(v) + '</span></span>').join('') + '</span>';
        // One line per item (after any intro lines) writes that item as the line starts.
        const times = spoken.length > items.length ? spoken.slice(spoken.length - items.length).map(e => e.start) : spread(items.length, a + 0.3, b - 0.3);
        times.forEach((t, k) => { anim(t, '#' + id + '-i' + k, 'write', { d: 0.5 }); narration.sound('tick', t, 0.6); });
        if (s.highlight !== undefined) anim(Math.min(b, times[s.highlight] + 0.6), '#' + id + '-i' + s.highlight, 'mark');
      }
      if (s.sub) { page += '<span id="' + id + '-sub" class="wb-sub">' + marked(s.sub) + '</span>'; anim(a + (b - a) * 0.6, '#' + id + '-sub', 'fade'); }
      page += '</span>';
      min = 2.6;
    }

    if (s.type === 'split') {
      const left = s.left, right = s.right;
      page += '<span class="box sp-col sp-left"><span class="sp-head"><i></i>' + esc(left.title || L.notes) + '</span>'
        + left.lines.map((v, k) => '<span id="' + id + '-l' + k + '" class="sp-line">' + esc(v) + '</span>').join('') + '</span>';
      const items = right.sections.flatMap((sec, si) => sec.items.map((_, ii) => [si, ii]));
      page += '<span class="box sp-col sp-right"><span class="sp-head"><i></i>' + esc(L.enhanced) + '</span><span class="sp-title">' + esc(right.title) + '</span>'
        + right.sections.map((sec, si) => '<span id="' + id + '-h' + si + '" class="sp-sec">' + esc(sec.heading) + '</span>'
          + sec.items.map((v, ii) => '<span id="' + id + '-r' + si + '-' + ii + '" class="sp-item">' + esc(v) + '</span>').join('')).join('')
        + '<span class="sp-legend"><span>' + esc(L.you) + '</span><span>' + esc(L.ai) + '</span></span></span>';
      spread(left.lines.length, a + 0.1, a + (b - a) * 0.3).forEach((t, k) => { anim(t, '#' + id + '-l' + k, 'write', { d: 0.45 }); narration.sound('type', t, 0.5); });
      const shown = spread(items.length, a + (b - a) * 0.32, a + (b - a) * 0.62);
      items.forEach(([si, ii], k) => { if (!ii) anim(shown[k] - 0.05, '#' + id + '-h' + si, 'fade'); anim(shown[k], '#' + id + '-r' + si + '-' + ii, 'fade'); });
      const pairs = s.pairs || [];
      spread(pairs.length, a + (b - a) * 0.66, b - 0.2).forEach((t, k) => {
        const p = pairs[k], target = '#' + id + '-r' + p.right[0] + '-' + p.right[1];
        anim(t, '#' + id + '-l' + p.left, 'mark'); anim(t + 0.2, target, 'mark'); anim(t + 0.2, target, 'ink'); narration.sound('pop', t + 0.2, 0.7);
      });
      min = 5; tail = 0.5;
    }

    if (s.type === 'quote') {
      page += '<span id="' + id + '-req" class="box q-req" data-max="230">' + marked(s.requirement) + '</span>';
      page += '<span id="' + id + '-meta" class="box q-meta" style="top:290px"><span>' + esc(s.who) + '</span>' + (s.time ? '<span class="q-time">' + esc(s.time) + '</span>' : '') + '</span>';
      page += '<span id="' + id + '-card" class="box q-card"><span id="' + id + '-q" class="q-text">“' + esc(s.quote) + '”</span></span>';
      if (s.source) page += '<span id="' + id + '-src" class="box q-src" style="top:930px">' + esc(L.source) + ' <b>' + esc(s.source) + '</b></span>';
      anim(start + 0.1, '#' + id + '-req', 'rise'); anim(a + 0.2, '#' + id + '-meta', 'pop'); anim(a + 0.1, '#' + id + '-card', 'rise');
      anim(a + 0.3, '#' + id + '-q', 'write', { d: Math.min(3, Math.max(1, (b - a) * 0.6)) }); narration.sound('type', a + 0.3, 0.6);
      if (s.source) anim(Math.max(a + 0.6, b - 0.8), '#' + id + '-src', 'fade');
      min = 4; tail = 0.5;
    }

    if (s.type === 'verdict') {
      page += '<span id="' + id + '-title" class="box v-title" data-max="140">' + marked(s.title) + '</span>';
      page += '<span class="box v-rows" style="top:210px">' + s.rows.map((r, k) => '<span id="' + id + '-v' + k + '" class="v-row"><span class="v-guess">' + esc(r.guess) + '</span>'
        + '<span id="' + id + '-b' + k + '" class="v-badge ' + r.verdict + '">' + esc(L[r.verdict]) + '</span><span id="' + id + '-n' + k + '" class="v-note">' + esc(r.note || '') + '</span></span>').join('') + '</span>';
      if (s.tally) page += '<span id="' + id + '-tally" class="box v-tally" style="top:' + (230 + s.rows.length * 120) + 'px">' + marked(s.tally) + '</span>';
      anim(start + 0.1, '#' + id + '-title', 'rise');
      spread(s.rows.length, a, a + (b - a) * 0.35).forEach((t, k) => anim(t, '#' + id + '-v' + k, 'rise'));
      spread(s.rows.length, a + (b - a) * 0.4, b - 0.4).forEach((t, k) => {
        anim(t, '#' + id + '-b' + k, 'stamp'); anim(t + 0.15, '#' + id + '-n' + k, 'fade'); narration.sound(s.rows[k].verdict === 'right' ? 'ding' : 'thud', t + 0.2, 0.6);
      });
      if (s.tally) anim(b, '#' + id + '-tally', 'pop');
      min = 5; tail = 0.6;
    }

    if (s.type === 'steps') {
      page += '<span id="' + id + '-title" class="box st-title" data-max="200">' + marked(s.title) + '</span>';
      page += '<span class="box st-list">' + s.steps.map((st, k) => '<span id="' + id + '-c' + k + '" class="st-card"><span class="st-num">' + (k + 1) + '</span><span class="st-text">' + esc(st.text)
        + (st.sub ? '<small>' + esc(st.sub) + '</small>' : '') + '</span></span>').join('') + '</span>';
      anim(start + 0.1, '#' + id + '-title', 'rise');
      s.steps.forEach((_, k) => anim(start + 0.2 + k * 0.08, '#' + id + '-c' + k, 'rise'));
      // A step lights up as its own line starts when there is one line per step (after any intro lines).
      const offset = spoken.length - s.steps.length;
      const times = offset >= 0 ? spoken.slice(offset).map(e => e.start) : spread(s.steps.length, a + 0.4, b - 0.2);
      times.forEach((t, k) => { anim(t, '#' + id + '-c' + k, 'on'); narration.sound('tick', t); });
      min = 3.5;
    }

    if (s.type === 'app') {
      // A rebuilt YouMind window (1448x1200 UI px). Targets are element ids the page measures at load, so edited text
      // moves the camera, boxes and cursor with it.
      const ui = id + '-ui', T = name => id + '-t-' + name.replace(':', '-'), sel = name => '#' + T(name);
      const md = v => esc(v).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>');
      // YouMind cuts long names with an ellipsis; the checker measures the full text run, so cut them here (max in em).
      const cut = (v, max) => { let w = 0, out = ''; for (const ch of v) { w += /[\u3000-\u9fff\uff00-\uffef]/.test(ch) ? 1 : 0.56; if (w > max) return out.trimEnd() + '…'; out += ch; } return v; };
      const lineAt = (list, k) => list[k].at !== undefined && spoken[list[k].at] ? spoken[list[k].at].start : spread(list.length, a, b - 0.4)[k];
      const tab = s.tab || (s.view === 'chat' ? 'tasks' : 'files'), typing = s.typing || {};
      let h = '<span id="' + ui + '" class="ui"><span class="ui-bar" data-layout-allow-occlusion><i></i>' + esc(s.url || config.url) + '</span>';
      h += '<span class="ui-side"><span class="ui-logo">YouMind</span><span id="' + T('board') + '" class="ui-board"><i></i>' + esc(cut(s.board, 10.5)) + '</span>'
        + '<span class="ui-tabs"><span class="ui-tab' + (tab === 'tasks' ? ' on' : '') + '">✓ ' + esc(L.tasks) + '</span><span class="ui-tab' + (tab === 'files' ? ' on' : '') + '">' + esc(L.files) + '</span></span>'
        + '<span class="ui-label">' + esc(tab === 'files' ? L.yourFiles : L.yourTasks) + '</span>'
        + (s.sidebar || []).map((v, k) => '<span id="' + T('side:' + k) + '" class="ui-item' + (k ? '' : ' on') + '">' + esc(cut(v, 13)) + '</span>').join('')
        + '<span class="ui-user"><i></i>' + esc(L.account) + '</span></span><span class="ui-main">';
      if (s.view !== 'doc') {
        const c = s.chat, wide = s.view === 'chat';
        h += '<span class="ui-chat" style="left:' + (wide ? 284 : 20) + 'px;width:' + (wide ? 600 : 426) + 'px">' + (s.time ? '<span class="ui-time">' + esc(s.time) + '</span>' : '<span class="ui-time">&nbsp;</span>');
        // The cursor clicks a chip, so covering its label for a moment is intended.
        if (c.files?.length) h += '<span id="' + T('chips') + '" class="ui-chips">' + c.files.map((f, k) => '<span id="' + T('chip:' + k) + '" class="ui-chip"><i></i><span><b data-layout-allow-occlusion>' + esc(cut(f, 10.2)) + '</b><small data-layout-allow-occlusion>' + esc(L.document) + '</small></span></span>').join('') + '</span>';
        h += '<span id="' + T('prompt') + '" class="ui-prompt">' + md(c.prompt) + '</span>';
        if (c.status) h += '<span id="' + T('status') + '" class="ui-status">' + esc(c.status) + ' ›</span><br>';
        if (c.reply?.length) h += '<span id="' + T('reply') + '" class="ui-reply">' + c.reply.map((r, k) => {
          const kind = ['p', 'h', 'li', 'sub'].find(x => r[x] !== undefined);
          return '<span id="' + T('reply:' + k) + '" class="' + { p: 'rp', h: 'rh', li: 'rl', sub: 'rs' }[kind] + '">' + md(r[kind]) + '</span>';
        }).join('') + '</span>';
        h += '<span id="' + T('composer') + '" class="ui-composer"><span id="' + T('composer') + '-ph" class="ph">' + esc(L.ask) + '</span>'
          + (typing.target === 'composer' ? '<span id="' + T('composer') + '-ty" class="typed" style="clip-path:inset(0 100% 0 0)">' + esc(typing.text) + '</span>' : '')
          + '<span class="ui-tools"><i></i><i></i><span class="grow"></span><span>' + esc(L.auto) + ' ⌄</span><i></i><span id="' + T('send') + '" class="ui-send"></span></span></span></span>';
      }
      if (s.view !== 'chat') {
        const d = s.doc, full = s.view === 'doc';
        h += '<span class="ui-doc' + (full ? ' full' : '') + '"' + (full ? '' : ' style="left:466px;right:8px"') + '>' + (full ? '<span class="ui-page">' : '');
        h += '<span id="' + T('title') + '" class="ui-dtitle">' + md(d.title) + '</span>';
        if (d.lead) h += '<span id="' + T('lead') + '" class="ui-dlead' + (s.popup?.block === -1 ? ' ui-sel' : '') + '">' + md(d.lead) + '</span>';
        d.blocks.forEach((blk, k) => {
          const kind = ['h', 'p', 'q'].find(x => blk[x] !== undefined);
          if (s.popup && s.popup.block === k) h += '<span id="' + T('popup') + '" class="ui-pop" style="position:relative;margin:0 0 8px 120px"><span id="' + T('popup') + '-ph" class="ph">' + esc(L.rewrite) + '</span>'
            + (typing.target === 'popup' ? '<span id="' + T('popup') + '-ty" class="typed" style="clip-path:inset(0 100% 0 0)">' + esc(typing.text) + '</span>' : '') + '<span class="grow"></span><i></i></span>';
          h += '<span id="' + T('doc:' + k) + '" class="' + { h: 'ui-dh', p: 'ui-dp', q: 'ui-dq' }[kind] + (s.popup && s.popup.block === k ? ' ui-sel' : '') + '">' + md(blk[kind]) + '</span>';
        });
        h += (full ? '</span>' : '') + '</span>';
      }
      h += '</span>';
      const typed = s.typing ? (typing.at !== undefined && spoken[typing.at] ? spoken[typing.at].start : start + 0.3) : 0;
      const typeFor = s.typing ? Math.min(2.4, Math.max(0.7, [...typing.text].length * 0.03)) : 0, sent = typing.send ? typed + typeFor + 0.25 : 0;
      const shown = {};
      (s.reveal || []).forEach((r, k) => { shown[r.target] = Math.max(lineAt(s.reveal, k), sent + 0.2); anim(shown[r.target], sel(r.target), 'rise'); });
      (s.boxes || []).forEach((bx, k) => {
        h += '<span id="' + id + '-ub' + k + '" class="ui-box"></span>';
        const t = Math.max(lineAt(s.boxes, k) + 0.5, (shown[bx.target] || 0) + 0.3); anim(t, '#' + id + '-ub' + k, 'ubox', { ui: '#' + ui, target: sel(bx.target) }); narration.sound('pop', t, 0.5);
      });
      const cursor = s.cursor || [];
      if (cursor.length) h += '<span id="' + id + '-uc" class="ui-cur"></span>';
      cursor.forEach((c, k) => {
        const t = lineAt(cursor, k), pos = { ui: '#' + ui, target: sel(c.target), fx: c.fx, fy: c.fy };
        anim(k ? t : start, '#' + id + '-uc', 'ucur', k ? { ...pos, d: 0.6 } : pos);
        if (c.click) { h += '<span id="' + id + '-ur' + k + '" class="ui-ring"></span>'; anim(t + (k ? 0.65 : 0.2), '#' + id + '-ur' + k, 'uring', pos); narration.sound('tick', t + (k ? 0.65 : 0.2)); }
      });
      if (s.typing) {
        anim(typed, sel(typing.target) + '-ph', 'hide'); anim(typed, sel(typing.target) + '-ty', 'type', { d: Number(typeFor.toFixed(2)), n: [...typing.text].length }); narration.sound('type', typed, 0.6);
        if (typing.send) {
          // Send: click the button and the composer empties; nothing in the reveal list appears before this.
          h += '<span id="' + id + '-us" class="ui-ring"></span>'; anim(sent, '#' + id + '-us', 'uring', { ui: '#' + ui, target: sel('send') }); narration.sound('tick', sent);
          anim(sent + 0.1, sel('composer') + '-ty', 'hide'); anim(sent + 0.1, sel('composer') + '-ph', 'show');
        }
      }
      h += '</span>';
      page += h;
      // The camera doesn't arrive at something before it appears.
      s.camera.forEach((c, k) => anim(k ? Math.max(lineAt(s.camera, k), (shown[c.target] || 0) - 0.3) : start, '#' + ui, 'ucam', { ui: '#' + ui, target: sel(c.target), zoom: c.zoom, ...(k ? { d: 0.9 } : {}) }));
      min = 3; tail = 0.5;
    }

    if (s.type === 'shot') {
      // The window is 1000x1180; every rect/point is in screenshot pixels and the camera fits a rect into the window.
      const { w: W, h: H } = imageSize(asset(s.src)), VW = 1000, VH = 1180;
      const fit = ([x, y, w, h]) => {
        const sc = Math.min(VW / w, VH / h) * 0.94;
        const clamp = (v, size, view) => size * sc <= view ? (view - size * sc) / 2 : Math.min(0, Math.max(view - size * sc, v));
        return { x: Number(clamp(VW / 2 - (x + w / 2) * sc, W, VW).toFixed(2)), y: Number(clamp(VH / 2 - (y + h / 2) * sc, H, VH).toFixed(2)), s: Number(sc.toFixed(4)) };
      };
      // A keyframe tied to a line starts with it; the rest spread over the spoken time.
      const when = (list, k) => list[k].at !== undefined && spoken[list[k].at] ? spoken[list[k].at].start : spread(list.length, a, b - 0.4)[k];
      const img = id + '-img';
      page += '<span id="' + img + '" class="shot-img" style="width:' + W + 'px;height:' + H + 'px;background-image:url(\'' + esc(s.src) + '\')">';
      (s.masks || []).forEach(m => { page += '<span class="shot-mask" style="left:' + m.rect[0] + 'px;top:' + m.rect[1] + 'px;width:' + m.rect[2] + 'px;height:' + m.rect[3] + 'px;background:' + (m.color || '#F7F7F7') + '"></span>'; });
      (s.boxes || []).forEach((bx, k) => {
        page += '<span id="' + id + '-bx' + k + '" class="shot-box" style="left:' + (bx.rect[0] - 14) + 'px;top:' + (bx.rect[1] - 14) + 'px;width:' + (bx.rect[2] + 28) + 'px;height:' + (bx.rect[3] + 28) + 'px;opacity:0"></span>';
        const t = when(s.boxes, k) + 0.5; anim(t, '#' + id + '-bx' + k, 'box'); narration.sound('pop', t, 0.5);
      });
      if (s.typing) {
        const [x, y, w, h] = s.typing.rect, n = [...s.typing.text].length, t0 = s.typing.at !== undefined && spoken[s.typing.at] ? spoken[s.typing.at].start : start + 0.3;
        // The typed box stays up for the rest of the scene: it covers whatever the screenshot's composer held.
        const d = Math.min(2.6, Math.max(0.8, n * 0.012));
        // Type size follows the box (a one-line popup input or a tall composer), in screenshot pixels.
        const size = Math.round(Math.min(34, h * 0.56)), pad = Math.max(4, Math.round((Math.min(h, size * 1.45 + 8) - size * 1.45) / 2));
        page += '<span id="' + id + '-ty" class="shot-type" style="left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px;font-size:' + size + 'px;padding:' + pad + 'px ' + Math.round(size * 0.6) + 'px;border-radius:' + Math.round(Math.min(28, h * 0.22)) + 'px"><span id="' + id + '-tt" class="typed">' + esc(s.typing.text) + '</span></span>';
        anim(t0, '#' + id + '-tt', 'type', { d: Number(d.toFixed(2)), n }); narration.sound('type', t0, 0.6);
      }
      const cursor = s.cursor || [];
      if (cursor.length) {
        const first = cursor[0].to;
        page += '<span id="' + id + '-cur" class="shot-cursor" style="left:' + first[0] + 'px;top:' + first[1] + 'px;width:64px;height:64px"></span>';
        cursor.forEach((c, k) => {
          const t = when(cursor, k);
          if (k) anim(t, '#' + id + '-cur', 'move', { x: c.to[0] - first[0], y: c.to[1] - first[1], d: 0.6 });
          if (c.click) {
            page += '<span id="' + id + '-ck' + k + '" class="shot-ring" style="left:' + c.to[0] + 'px;top:' + c.to[1] + 'px"></span>';
            anim(t + (k ? 0.65 : 0.2), '#' + id + '-ck' + k, 'click'); narration.sound('tick', t + (k ? 0.65 : 0.2));
          }
        });
      }
      page += '</span>';
      s.camera.forEach((c, k) => {
        const f = fit(c.rect);
        if (!k) anim(start, '#' + img, 'cam', f);
        else anim(when(s.camera, k), '#' + img, 'cam', { ...f, d: 0.9 });
      });
      min = 3; tail = 0.5;
    }

    if (s.type === 'media') {
      const box = 'left:40px;top:268px;width:1000px;height:1062px';
      if (imageTypes.includes(path.extname(s.src).toLowerCase())) page += '<span class="box md" style="left:0;top:0;background-image:url(\'' + esc((asset(s.src), s.src)) + '\');background-size:' + s.fit + '"></span>';
      else videos.push({ src: (asset(s.src), s.src), style: box, fit: s.fit, scene: n });
      min = 2;
    }

    if (s.type === 'cta') {
      const key = s.keyword, typeAt = a + (b - a) * 0.45, typing = Math.min(0.8, 0.06 * [...key].length + 0.2), sendAt = typeAt + typing + 0.3;
      page += '<span id="' + id + '-comment" class="box c-comment">' + esc(L.comment) + '</span>';
      page += '<span class="box c-key-row"><span id="' + id + '-key" class="c-key">“' + esc(key) + '”</span></span>';
      if (s.line) page += '<span id="' + id + '-line" class="box c-line">' + marked(s.line) + '</span>';
      page += '<span id="' + id + '-box" class="box c-box"><span id="' + id + '-ph" class="ph">' + esc(L.placeholder) + '</span><span id="' + id + '-draft" class="draft typed">' + esc(key) + '</span><span id="' + id + '-send" class="c-send"></span></span>';
      anim(start + 0.1, '#' + id + '-comment', 'rise'); anim(a + 0.2, '#' + id + '-key', 'stamp'); narration.sound('thud', a + 0.35);
      if (s.line) anim(a + 0.5, '#' + id + '-line', 'fade');
      anim(a + 0.6, '#' + id + '-box', 'rise'); anim(typeAt, '#' + id + '-ph', 'hide'); anim(typeAt, '#' + id + '-draft', 'type', { d: typing, n: [...key].length });
      narration.sound('type', typeAt); anim(sendAt, '#' + id + '-send', 'pop'); narration.sound('ding', sendAt);
      min = sendAt + 1.5 - start; tail = 1.2;
    }

    const end = Math.max(spoken.length ? talkEnd + tail : start + min, start + min);
    narration.t = end;
    const html = s.type === 'shot' || s.type === 'app' ? '<span class="box shot">' + page + '</span>' : chrome(s.url || config.url) + (s.type === 'media' && !page ? '' : '<span class="box page' + (s.type === 'board' ? ' canvas' : '') + '">' + page + mock(s.type === 'split' || s.type === 'quote' || s.type === 'verdict' ? s : { mock: false }) + '</span>');
    scenes.push({ id, type: s.type, start, end, html });
  });

  const duration = scenes.at(-1).end, spoken = narration.spoken, reveals = [];
  const captions = spoken.map((entry, i) => {
    const next = spoken[i + 1], end = next && next.scene === entry.scene ? next.start : scenes[entry.scene].end;
    const cap = caption('cap' + i, entry);
    reveals.push(...cap.reveals);
    return '<div id="cap' + i + '" class="cap clip" data-start="' + fixed(entry.start) + '" data-duration="' + fixed(end - entry.start) + '" data-track-index="3">' + cap.html + '</div>';
  });
  const clips = videos.map((v, k) => {
    const sc = scenes[v.scene], length = Math.min(sc.end - sc.start, probe(asset(v.src)).seconds);
    return '<video id="media-' + k + '" class="clip" src="' + esc(v.src) + '" style="position:absolute;' + v.style + ';object-fit:' + v.fit + '" data-start="' + fixed(sc.start) + '" data-duration="' + fixed(length) + '" data-track-index="2" muted playsinline preload="auto"></video>';
  });
  if (narration.pending.length) { synthesize(root, config.voice, narration.pending); return build(input, { write }); }
  const mix = mixdown(narration, duration, { sfx: config.sfx, music: config.music });
  const plan = { duration, anims, reveals, accent: config.colors.accent, mark: config.colors.mark, ink: config.colors.ink };
  const c = config.colors;
  const tokens = {
    LANG: config.lang, DURATION: fixed(duration), PLAN: JSON.stringify(plan),
    ACCENT: c.accent, MARK: c.mark, MARK0: 'rgba(' + [1, 3, 5].map(i => parseInt(c.mark.slice(i, i + 2), 16)).join(', ') + ', 0)', BG: c.bg, INK: c.ink, AI: c.ai, MUTED: c.muted, HOST: c.host, HOST2: c.host2, HLCAP: c.hlcap,
    SCENES: scenes.map(s => '    <div id="' + s.id + '" class="scene ' + s.type + ' clip" data-start="' + fixed(s.start) + '" data-duration="' + fixed(s.end - s.start) + '" data-track-index="1">' + s.html + '</div>').join('\n'),
    VIDEOS: clips.join('\n'), CAPTIONS: captions.join('\n'), BARS: '<i></i>'.repeat(5), HOSTNAME: esc(config.host),
    AUDIO: mix ? '<audio id="soundtrack" class="clip" src="' + esc(mix) + '" data-start="0" data-duration="' + fixed(duration) + '" data-track-index="5" data-volume="1" preload="auto"></audio>' : ''
  };
  const html = fs.readFileSync(path.join(root, 'scripts/notes-diff.html'), 'utf8').replace(/\{\{([A-Z0-9_]+)\}\}/g, (_, name) => {
    if (!(name in tokens)) throw new Error('Unknown template field ' + name); return String(tokens[name]);
  });
  const metadata = { duration, width: 1080, height: 1920, lang: config.lang, scenes: scenes.map(s => ({ type: s.type, start: s.start, end: s.end })), lines: spoken.length, videos: videos.length, soundtrack: mix };
  if (!write) return { config, metadata, html };
  fs.mkdirSync(path.join(root, 'assets/vendor'), { recursive: true });
  fs.copyFileSync(require.resolve('gsap/dist/gsap.min.js'), path.join(root, 'assets/vendor/gsap.min.js'));
  fs.writeFileSync(path.join(root, 'index.html.tmp'), html);
  fs.renameSync(path.join(root, 'index.html.tmp'), path.join(root, 'index.html'));
  console.log('Built notes-diff (' + config.lang + '): ' + duration.toFixed(2) + 's, ' + scenes.length + ' scenes (' + scenes.map(s => s.type).join(' → ') + '), ' + spoken.length + ' voice lines.');
  return { config, metadata, html };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values, positionals } = parseArgs({ allowPositionals: true, options: { config: { type: 'string' } } });
    if ((positionals[0] || 'build') !== 'build') throw new Error('Usage: node scripts/build.mjs [build] [--config file.json]');
    build(readConfig(values.config ? path.resolve(values.config) : undefined));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
