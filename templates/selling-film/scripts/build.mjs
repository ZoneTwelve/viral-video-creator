#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const require = createRequire(path.join(root, 'package.json'));
export const kinds = ['icon', 'word', 'build', 'stack', 'screen', 'wall', 'orbit', 'schedule', 'formats', 'slides', 'stat', 'inline', 'end'];
export const screenTypes = ['board', 'chat', 'doc', 'menu', 'prompt', 'result', 'media'];
export const themes = ['flat', 'chrome'];
export const tones = ['night', 'cream', 'green', 'paper', 'yellow', 'violet', 'rose', 'ink'];
const imageTypes = ['.jpg', '.jpeg', '.png', '.webp'], videoTypes = ['.mp4', '.mov', '.m4v', '.webm'], audioTypes = ['.mp3', '.m4a', '.wav', '.aac'];
const fontWeights = [400, 700, 900];

// Platform and format marks are drawn here (a coloured tile and a glyph), so the template ships no third-party logo files.
// A third entry is the glyph used when the film is not in Chinese.
export const platforms = {
  youtube: ['▶', '#E62117'], tiktok: ['♪', '#111318'], douyin: ['♪', '#161823'], instagram: ['◎', '#D6307A'], x: ['𝕏', '#111318'], reddit: ['r/', '#FF4500'],
  bilibili: ['bili', '#0091C2'], xiaohongshu: ['小红书', '#FF2442', 'RED'], threads: ['@', '#161616'], linkedin: ['in', '#0A66C2'], wechat: ['微', '#07C160', 'We'], gmail: ['M', '#EA4335']
};
export const formats = {
  pdf: ['PDF', '#E5352B'], md: ['M↓', '#2A2B30'], word: ['W', '#2B5FC7'], ppt: ['P', '#E0572B'], video: ['▶', '#7B5CF0'], html: ['&lt;/&gt;', '#F08A1D'],
  srt: ['SRT', '#3A8F6B'], image: ['▣', '#D6477A'], sheet: ['X', '#1F7A45']
};
const wordSizes = { medium: 240, big: 370, huge: 520 };
// A config is checked once: build() accepts a raw or an already checked one.
const checked = Symbol('checked');

const defaults = {
  language: 'zh-CN',
  // flat: two flat grounds, flat type and one accent colour. chrome: black, silver type, a gradient and a glow.
  theme: 'flat',
  colors: { dark: '#0D0B10', light: '#EFEDF2', accent: '#214FFD' },
  accent: ['#5B4BFF', '#C06BF0', '#FFB3C7'],
  glow: '#6B4DFF',
  brand: { url: 'youmind.com' },
  music: { file: '', volume: 1 },
  slides: [],
  scenes: []
};

export const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const fixed = value => Number(value).toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
// **bold** inside document and chat text.
const rich = value => esc(value).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');

function text(value, max, label, optional = false) {
  if (optional && (value === undefined || value === '')) return '';
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error(label + ' must be text up to ' + max + ' characters.');
  return value;
}
function list(value, min, max, label) {
  if (!Array.isArray(value) || value.length < min || value.length > max) throw new Error(label + ' must list ' + min + '–' + max + ' items.');
  return value;
}
function colour(value, label) {
  if (typeof value !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(value)) throw new Error(label + ' must be a colour such as #6B4DFF.');
  return value;
}
export function asset(file, types, label) {
  if (typeof file !== 'string' || !types.includes(path.extname(file).toLowerCase())) throw new Error(label + ' must be a file of type ' + types.join(', ') + '.');
  const full = path.resolve(root, file);
  if (!full.startsWith(root + path.sep) || !fs.existsSync(full)) throw new Error(label + ' was not found in the template folder: ' + file);
  return file;
}

// ---- type: widths are estimated here, so a line is sized to fit before the page ever lays out -------------------------
const wide = ch => /[⺀-鿿豈-﫿＀-￯　-〿]/.test(ch);
// All-caps Latin lines are set in the tall condensed face, as the reference sets YOUMIND and YOUTUBE · PDF.
const isTall = value => /[A-Z]/.test(value) && !/[a-z]/.test(value) && ![...value].some(wide);
export function measure(value, tall = isTall(value)) {
  let em = 0;
  for (const ch of value) em += wide(ch) ? 1 : ch === ' ' ? (tall ? .2 : .3) : /[·.,:;!|'’、]/.test(ch) ? .34 : /[A-Z0-9]/.test(ch) ? (tall ? .5 : .8) : (tall ? .44 : .68);
  return em;
}
export function fit(value, base, max = 1700) {
  const tall = isTall(value);
  return { tall, size: Math.max(24, Math.min(Math.round(base * (tall ? 1.2 : 1)), Math.floor(max / measure(value, tall)))) };
}
// `dot` ends a line on the accent colour: its own full stop if it has one, a small square if not.
const type = (value, base, cls = 'chrome', max, id, dot = false) => {
  const f = fit(value, base, max), end = dot && value.match(/[。.！!？?]$/);
  const inner = !dot ? esc(value) : end ? esc(value.slice(0, -1)) + '<i class="dot-c">' + esc(end[0]) + '</i>' : esc(value) + '<i class="sq"></i>';
  return '<span' + (id ? ' id="' + id + '"' : '') + ' class="type ' + cls + (f.tall ? ' tall' : '') + '" style="font-size:' + f.size + 'px">' + inner + '</span>';
};

// ---- config -----------------------------------------------------------------------------------------------------------
export function readConfig(file = path.join(root, 'template.json')) {
  return normalizeConfig(JSON.parse(fs.readFileSync(file, 'utf8')));
}

function block(value, label) {
  if (typeof value === 'string') return { tag: 'p', text: text(value, 300, label) };
  if (!value || typeof value !== 'object') throw new Error(label + ' must be text, { "h": … }, { "li": … } or { "text": …, "to": … }.');
  if (value.h !== undefined) return { tag: 'h2', text: text(value.h, 80, label + '.h') };
  const tag = value.li !== undefined ? 'li' : 'p';
  return { tag, text: text(tag === 'li' ? value.li : value.text, 300, label), to: text(value.to, 300, label + '.to', true) };
}
function slide(value, label) {
  if (!value || typeof value !== 'object') throw new Error(label + ' must be an object.');
  if (value.image) return { image: asset(value.image, imageTypes, label + '.image') };
  return { kicker: text(value.kicker, 60, label + '.kicker', true), title: text(value.title, 60, label + '.title'), stat: text(value.stat, 6, label + '.stat', true),
    rows: list(value.rows ?? [], 0, 2, label + '.rows').map((row, i) => text(row, 44, label + '.rows[' + i + ']')) };
}
function screen(value, label) {
  if (!value || !screenTypes.includes(value.type)) throw new Error(label + '.type must be one of ' + screenTypes.join(', ') + '.');
  const s = { type: value.type };
  if (s.type === 'media') {
    s.file = asset(value.file, imageTypes.concat(videoTypes), label + '.file');
    s.video = videoTypes.includes(path.extname(s.file).toLowerCase());
    // full: the picture fills the whole frame, edge to edge, with no window around it (game footage, a film clip).
    if (value.full !== undefined && typeof value.full !== 'boolean') throw new Error(label + '.full must be true or false.');
    s.full = value.full === true;
  } else if (s.type === 'board') {
    Object.assign(s, { board: text(value.board, 40, label + '.board'), tabs: list(value.tabs ?? ['文件'], 1, 3, label + '.tabs'), label: text(value.label, 20, label + '.label', true),
      files: list(value.files, 1, 9, label + '.files').map((f, i) => text(f, 24, label + '.files[' + i + ']')), title: text(value.title, 40, label + '.title'),
      blocks: list(value.blocks, 1, 10, label + '.blocks').map((b, i) => block(b, label + '.blocks[' + i + ']')) });
  } else if (s.type === 'doc') {
    Object.assign(s, { mode: value.mode ?? 'write', title: text(value.title, 40, label + '.title'), blocks: list(value.blocks, 1, 10, label + '.blocks').map((b, i) => block(b, label + '.blocks[' + i + ']')),
      note: text(value.note, 30, label + '.note', true), accept: text(value.accept, 30, label + '.accept', true) });
    if (!['write', 'edit'].includes(s.mode)) throw new Error(label + '.mode must be write or edit.');
    if (s.mode === 'edit' && !s.blocks.some(b => b.to)) throw new Error(label + ' in edit mode needs at least one block with "to".');
  } else if (s.type === 'chat') {
    Object.assign(s, { sources: list(value.sources ?? [], 0, 3, label + '.sources').map((f, i) => text(f, 30, label + '.sources[' + i + ']')), question: text(value.question, 80, label + '.question'),
      answer: text(value.answer, 260, label + '.answer'), cite: value.cite ? { file: text(value.cite.file, 50, label + '.cite.file'), title: text(value.cite.title, 60, label + '.cite.title'), note: text(value.cite.note, 120, label + '.cite.note', true) } : null });
  } else if (s.type === 'menu') {
    Object.assign(s, { items: list(value.items, 2, 5, label + '.items').map((f, i) => text(f, 20, label + '.items[' + i + ']')), connectors: list(value.connectors, 1, 6, label + '.connectors').map((f, i) => text(f, 20, label + '.connectors[' + i + ']')) });
  } else if (s.type === 'prompt') {
    Object.assign(s, { text: text(value.text, 34, label + '.text'), mode: text(value.mode, 10, label + '.mode', true) });
  } else if (s.type === 'result') {
    Object.assign(s, { lines: list(value.lines, 1, 3, label + '.lines').map((f, i) => text(f, 90, label + '.lines[' + i + ']')),
      files: list(value.files, 1, 4, label + '.files').map((f, i) => ({ name: text(f?.name, 24, label + '.files[' + i + '].name'), kind: text(f?.kind, 12, label + '.files[' + i + '].kind') })),
      next: list(value.next ?? [], 0, 2, label + '.next').map((f, i) => text(f, 44, label + '.next[' + i + ']')) });
  }
  return s;
}

export function normalizeConfig(input) {
  if (!input || typeof input !== 'object') throw new Error('template.json must be an object.');
  if (input[checked]) return input;
  const c = { ...defaults, ...input, colors: { ...defaults.colors, ...input.colors }, brand: { ...defaults.brand, ...input.brand }, music: { ...defaults.music, ...input.music } };
  if (typeof c.language !== 'string' || !c.language) throw new Error('language must be a BCP 47 tag such as zh-CN or en.');
  if (c.cjkFont !== undefined && (typeof c.cjkFont !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9 ]{0,39}$/.test(c.cjkFont))) throw new Error('cjkFont must be a font family name such as Noto Sans TC.');
  list(c.accent, 3, 3, 'accent').forEach((value, i) => colour(value, 'accent[' + i + ']'));
  colour(c.glow, 'glow');
  if (!themes.includes(c.theme)) throw new Error('theme must be one of ' + themes.join(', ') + '.');
  for (const name of ['dark', 'light', 'accent']) colour(c.colors[name], 'colors.' + name);
  c.brand.url = text(c.brand.url, 40, 'brand.url', true);
  if (c.music.file) asset(c.music.file, audioTypes, 'music.file');
  if (!Number.isFinite(c.music.volume) || c.music.volume < 0 || c.music.volume > 2) throw new Error('music.volume must be 0–2.');
  c.slides = list(c.slides, 0, 8, 'slides').map((s, i) => slide(s, 'slides[' + i + ']'));
  c.scenes = list(c.scenes, 1, 60, 'scenes').map((input, i) => {
    const label = 'scenes[' + i + ']', s = { ...input };
    if (!kinds.includes(s.kind)) throw new Error(label + '.kind must be one of ' + kinds.join(', ') + '.');
    if (!Number.isFinite(s.seconds) || s.seconds < 0.4 || s.seconds > 20) throw new Error(label + '.seconds must be 0.4–20.');
    s.ground ??= 'dark';
    if (!['dark', 'light'].includes(s.ground)) throw new Error(label + '.ground must be dark or light.');
    if (['word', 'build', 'stat'].includes(s.kind)) { s.style ??= 'chrome'; if (!['chrome', 'accent'].includes(s.style)) throw new Error(label + '.style must be chrome or accent.'); }
    if (s.kind === 'word') {
      s.words = list(s.words, 1, 6, label + '.words').map((w, k) => text(w, 16, label + '.words[' + k + ']'));
      s.size ??= 'big';
      if (!(s.size in wordSizes)) throw new Error(label + '.size must be one of ' + Object.keys(wordSizes).join(', ') + '.');
    } else if (s.kind === 'build') {
      s.parts = list(s.parts, 1, 4, label + '.parts').map((w, k) => text(w, 14, label + '.parts[' + k + ']'));
      s.big = text(s.big, 12, label + '.big');
    } else if (s.kind === 'stack') {
      s.lines = list(s.lines, 1, 5, label + '.lines').map((w, k) => text(w, 44, label + '.lines[' + k + ']'));
      s.size ??= 'big'; s.align ??= s.size === 'small' ? 'left' : 'center';
      if (!['big', 'small'].includes(s.size)) throw new Error(label + '.size must be big or small.');
      if (!['left', 'center'].includes(s.align)) throw new Error(label + '.align must be left or center.');
    } else if (s.kind === 'screen') s.screen = screen(s.screen, label + '.screen');
    else if (s.kind === 'wall') {
      s.cards = list(s.cards, 4, 42, label + '.cards').map((card, k) => {
        const at = label + '.cards[' + k + ']';
        if (card?.image) return { tag: text(card.tag, 10, at + '.tag', true), image: asset(card.image, imageTypes, at + '.image') };
        if (!tones.includes(card?.tone)) throw new Error(at + '.tone must be one of ' + tones.join(', ') + ' (or give an image).');
        return { tag: text(card.tag, 10, at + '.tag', true), title: text(card.title, 24, at + '.title'), tone: card.tone };
      });
    } else if (s.kind === 'orbit') {
      s.label = text(s.label, 16, label + '.label');
      s.platforms = list(s.platforms, 3, Object.keys(platforms).length, label + '.platforms');
      s.platforms.forEach(p => { if (!(p in platforms)) throw new Error(label + '.platforms must use ' + Object.keys(platforms).join(', ') + '.'); });
    } else if (s.kind === 'schedule') {
      s.task = { title: text(s.task?.title, 30, label + '.task.title'), meta: text(s.task?.meta, 40, label + '.task.meta', true), source: text(s.task?.source, 50, label + '.task.source', true) };
      s.weeks = list(s.weeks, 4, 12, label + '.weeks').map((w, k) => text(w, 12, label + '.weeks[' + k + ']'));
      s.runs = list(s.runs ?? [], 0, s.weeks.length - 1, label + '.runs').map((w, k) => text(w, 22, label + '.runs[' + k + ']'));
    } else if (s.kind === 'formats') {
      s.word = text(s.word, 6, label + '.word');
      s.formats = list(s.formats, 2, 6, label + '.formats');
      s.formats.forEach(f => { if (!(f in formats)) throw new Error(label + '.formats must use ' + Object.keys(formats).join(', ') + '.'); });
      s.count = text(s.count, 12, label + '.count', true);
    } else if (s.kind === 'slides') {
      if (c.slides.length < 3) throw new Error(label + ' needs at least three entries in the top-level slides list.');
    } else if (s.kind === 'stat') {
      s.label = text(s.label, 16, label + '.label', true); s.value = text(s.value, 12, label + '.value');
    } else if (s.kind === 'inline') {
      s.lines = list(s.lines, 1, 3, label + '.lines').map((line, k) => {
        text(line, 30, label + '.lines[' + k + ']');
        for (const [, n] of line.matchAll(/\{(\d+)\}/g)) if (!c.slides[n - 1]) throw new Error(label + '.lines[' + k + '] uses {' + n + '}, but slides has ' + c.slides.length + ' entries.');
        return line;
      });
    }
    return s;
  });
  Object.defineProperty(c, checked, { value: true });
  return c;
}

// ---- pieces ---------------------------------------------------------------------------------------------------------------
function slideHtml(s, style = '') {
  const open = '<div class="slide"' + (style ? ' style="' + style + '"' : '') + '>';
  if (s.image) return open + '<img src="' + esc(s.image) + '" alt=""></div>';
  return open + (s.kicker ? '<span class="kick">' + esc(s.kicker) + '</span>' : '') + '<div class="head"><span>' + esc(s.title) + '</span></div>' + (s.stat ? '<span class="num">' + esc(s.stat) + '</span>' : '')
    + '<div class="rows">' + s.rows.map(row => '<span>' + esc(row) + '</span>').join('') + '</div></div>';
}
function blocksHtml(blocks, id, shown) {
  return blocks.map((b, k) => {
    const cls = 'blk' + (b.tag === 'li' ? ' li' : ''), style = shown ? ' style="opacity:1"' : '', tag = b.tag === 'li' ? 'div' : b.tag;
    return '<' + tag + ' id="' + id + '-b' + k + '" class="' + cls + '"' + style + '><span class="txt">' + rich(b.text) + '</span>' + (b.to ? '<span class="new">' + rich(b.to) + '</span><span class="dot"></span>' : '') + '</' + tag + '>';
  }).join('');
}

export function build(input = readConfig(), { write = true } = {}) {
  const config = normalizeConfig(input), steps = [], html = [], extra = [], flat = config.theme === 'flat';
  // Chinese films keep the Chinese platform glyphs; any other language gets the Latin ones.
  const chinese = /^zh\b/i.test(config.language);
  // A Japanese film sets its kana and kanji in a Japanese face (the system's Hiragino Sans, or an installed Noto Sans JP)
  // ahead of Noto Sans SC, whose kanji are drawn the Chinese way. Every other language builds exactly as before.
  const japanese = /^ja\b/i.test(config.language);
  const jpFace = (weights, names) => "\n    @font-face { font-family: 'Film JP'; src: " + names.map(n => "local('" + n + "')").join(', ') + '; font-weight: ' + weights + '; }';
  const cjkFaces = !japanese ? '' : jpFace('100 500', ['HiraginoSans-W3', 'Hiragino Sans W3', 'NotoSansJP-Regular', 'Noto Sans JP Regular', 'NotoSansCJKjp-Regular'])
    + jpFace('501 799', ['HiraginoSans-W6', 'Hiragino Sans W6', 'NotoSansJP-Bold', 'Noto Sans JP Bold', 'NotoSansCJKjp-Bold'])
    + jpFace('800 900', ['HiraginoSans-W9', 'Hiragino Sans W9', 'NotoSansJP-Black', 'Noto Sans JP Black', 'NotoSansCJKjp-Black']);
  const round = value => Math.round(value * 1000) / 1000;
  const at = (sel, t, to, d = 0, from, ease) => steps.push({ sel, t: round(t), to, ...(d ? { d: round(d) } : {}), ...(from ? { from } : {}), ...(ease ? { ease } : {}) });
  const show = (sel, t) => at(sel, t, { opacity: 1 }), hide = (sel, t) => at(sel, t, { opacity: 0 });
  const slam = (sel, t) => at(sel, t, { opacity: 1, scale: 1 }, 0.16, { opacity: 0, scale: 1.24 }, 'power4.out');
  const pop = (sel, t) => at(sel, t, { opacity: 1, scale: 1 }, 0.24, { opacity: 0, scale: 0.55 }, 'back.out(2.2)');
  const rise = (sel, t, y = 18) => at(sel, t, { opacity: 1, y: 0 }, 0.26, { opacity: 0, y });
  // A product window tips in, then keeps creeping towards the viewer for as long as it is on screen.
  const enter = (sel, t, d) => {
    at(sel, t, { opacity: 1, scale: 1, rotationX: 0, y: 0 }, 0.34, { opacity: 0, scale: 0.9, rotationX: 10, y: 40 });
    at(sel, t + 0.34, { scale: 1.04 }, Math.max(0.1, d - 0.34), null, 'none');
  };
  // The brand files are used as masks, so they take the colour of the element they sit in.
  const mark = '<span class="brand-mark"></span>', logo = '<span class="brand-logo"></span>';

  const screens = {
    board(s, id, T, d) {
      s.files.forEach((_, k) => at('#' + id + '-f' + k, T(0.12) + k * 0.05, { opacity: 1 }, 0.18));
      return '<div class="win" id="' + id + '-win"><div class="board"><div class="side"><div class="side-title">' + esc(s.board) + '</div><div class="side-tabs">' + s.tabs.map(tab => '<span>' + esc(tab) + '</span>').join('') + '</div>'
        + (s.label ? '<div class="side-label">' + esc(s.label) + '</div>' : '') + s.files.map((f, k) => '<div class="file" id="' + id + '-f' + k + '"><i></i>' + esc(f) + '</div>').join('')
        + '</div><div class="main"><div class="paper"><h1>' + esc(s.title) + '</h1>' + blocksHtml(s.blocks, id, true) + '</div></div></div></div>';
    },
    doc(s, id, T, d) {
      const marked = s.blocks.map((b, k) => ({ b, k })).filter(({ b }) => b.to), edit = s.mode === 'edit';
      if (!edit) s.blocks.forEach((_, k) => rise('#' + id + '-b' + k, T(0.14) + k * (d * 0.62 / s.blocks.length), 10));
      else {
        // Each marked passage is selected and numbered, the note bar goes up, then the new wording replaces the old.
        marked.forEach(({ k }, n) => {
          const t = T(0.08 + 0.4 * n / marked.length);
          at('#' + id + '-b' + k + ' .txt', t, { backgroundSize: '100% 100%' }, Math.min(0.3, d * 0.08), null, 'none');
          pop('#' + id + '-b' + k + ' .dot', t + 0.12);
        });
        pop('#' + id + '-note', T(0.52)); hide('#' + id + '-note', T(0.68));
        marked.forEach(({ k }) => {
          at('#' + id + '-b' + k + ' .txt', T(0.68), { opacity: 0 }, 0.2); at('#' + id + '-b' + k + ' .new', T(0.7), { opacity: 1 }, 0.25); hide('#' + id + '-b' + k + ' .dot', T(0.68));
        });
        pop('#' + id + '-accept', T(0.76));
      }
      return '<div class="win lilac" id="' + id + '-win"><div class="paper"><h1>' + esc(s.title) + '</h1>'
        + blocksHtml(s.blocks, id, edit).replace(/<span class="dot"><\/span>/g, (() => { let n = 0; return () => '<span class="dot">' + (++n) + '</span>'; })()) + '</div>'
        + (edit ? '<div class="bar" id="' + id + '-note">' + esc(s.note || marked.length + ' 条批注') + '<span class="send">↑</span></div><div class="bar dark" id="' + id + '-accept">' + esc(s.accept || '✕ 全部拒绝　　✓ 全部接受') + '</div>' : '') + '</div>';
    },
    chat(s, id, T, d) {
      rise('#' + id + '-ask', T(0.06));
      steps.push({ sel: '#' + id + '-answer', t: round(T(0.2)), d: round(d * 0.5), text: s.answer });
      if (s.cite) pop('#' + id + '-cite', T(0.76));
      return '<div class="win" id="' + id + '-win"><div class="chat"><div class="ask" id="' + id + '-ask">' + s.sources.map(f => '<span class="chip"><i></i>' + esc(f) + '</span>').join('') + esc(s.question) + '</div>'
        + '<div class="answer" id="' + id + '-answer"></div>' + (s.cite ? '<div class="cite" id="' + id + '-cite"><div class="cite-file"><i></i>' + esc(s.cite.file) + '</div><div class="cite-title">' + esc(s.cite.title) + '</div>'
        + (s.cite.note ? '<div class="cite-note">' + esc(s.cite.note) + '</div>' : '') + '</div>' : '') + '</div></div>';
    },
    menu(s, id, T, d) {
      const last = s.items.length - 1, itemY = 144 + last * 78 + 39, subTop = 130 + last * 78, cursor = '#' + id + '-cur', move = (x, y, f0, f1) => at(cursor, T(f0), { x, y }, d * (f1 - f0), null, 'power2.inOut');
      at(cursor, T(0.04), { opacity: 1, x: 56, y: 60 }, 0.2, { opacity: 0, x: 300, y: 300 });
      pop('#' + id + '-drop', T(0.2));
      move(230, itemY, 0.26, 0.42);
      at('#' + id + '-hot', T(0.42), { backgroundColor: '#F1F1F4' });
      pop('#' + id + '-sub', T(0.46));
      move(1262, subTop + 14 + 44, 0.54, 0.72);
      at('#' + id + '-sw', T(0.78), { backgroundColor: flat ? config.colors.accent : '#17181C' }, 0.16); at('#' + id + '-sw u', T(0.78), { x: 28 }, 0.16);
      return '<div class="win menu-win" id="' + id + '-win"><div class="plus-row"><b>＋</b><b>◇</b></div><div class="drop" id="' + id + '-drop">'
        + s.items.map((item, k) => '<div class="item"' + (k === last ? ' id="' + id + '-hot"' : '') + '><i></i>' + esc(item) + (k === last ? '<em>›</em>' : '') + '</div>').join('') + '</div>'
        + '<div class="drop sub" id="' + id + '-sub" style="top:' + subTop + 'px">' + s.connectors.map((item, k) => '<div class="item' + (k ? ' dim' : '') + '"><i></i>' + esc(item) + (k ? '' : '<span class="sw" id="' + id + '-sw"><u></u></span>') + '</div>').join('')
        + '</div><span class="cursor" id="' + id + '-cur"></span></div>';
    },
    prompt(s, id, T, d) {
      steps.push({ sel: '#' + id + '-text', t: round(T(0.03)), d: round(d * 0.4), text: s.text });
      at('#' + id + '-send', T(0.92), { scale: 1 }, 0.3, { scale: 0.8 }, 'back.out(3)');
      return '<div class="prompt" id="' + id + '-win"><div class="prompt-text" id="' + id + '-text"></div><div class="prompt-row"><span>＋</span><span>◇</span>' + (s.mode ? '<span class="mode">' + esc(s.mode) + ' ⌄</span>' : '<span class="mode"></span>')
        + '<span class="send" id="' + id + '-send">↑</span></div></div>';
    },
    result(s, id, T, d) {
      const all = [...s.lines.map((_, k) => 'p' + k), ...s.files.map((_, k) => 't' + k), ...s.next.map((_, k) => 'n' + k)];
      all.forEach((name, k) => rise('#' + id + '-' + name, T(0.12) + k * (d * 0.6 / all.length), 12));
      return '<div class="win" id="' + id + '-win"><div class="result">' + s.lines.map((line, k) => '<p id="' + id + '-p' + k + '">' + rich(line) + '</p>').join('')
        + '<div class="tiles">' + s.files.map((f, k) => '<div class="tile-file' + (k ? ' plain' : '') + '" id="' + id + '-t' + k + '"><i></i><span><b>' + esc(f.name) + '</b><small>' + esc(f.kind) + '</small></span></div>').join('') + '</div>'
        + s.next.map((line, k) => '<div class="next" id="' + id + '-n' + k + '">◇ ' + esc(line) + '<em>→</em></div>').join('') + '</div></div>';
    },
    media(s, id, T, d, timing) {
      const full = s.full ? ' full' : '';
      if (!s.video) return '<div class="win' + full + '" id="' + id + '-win"><img src="' + esc(s.file) + '" alt=""></div>';
      // A video has to be a clip of its own for HyperFrames to play it, so it is not inside the animated window.
      extra.push('<video id="' + id + '-video" class="clip win-video' + full + '" src="' + esc(s.file) + '"' + timing + ' data-track-index="2" muted playsinline preload="auto"></video>');
      // The rendered clip draws no shadow of its own, so a still panel under it carries the window's rim and halo.
      return s.full ? '' : '<div class="win-back" id="' + id + '-back"></div>';
    }
  };

  const scenes = {
    icon(s, id, T, d) {
      at('#' + id + '-tile', T(0), { opacity: 1, scale: 0.84, rotationY: -14, rotationX: 6, rotation: -3 }, 0.5, { opacity: 0, scale: 0.55, rotationY: -40, rotationX: 16, rotation: -10 }, 'power2.out');
      at('#' + id + '-tile', T(0) + 0.5, { scale: 1.1, rotationY: 22, rotationX: -5, rotation: 7 }, Math.max(0.1, d - 0.5), null, 'sine.inOut');
      return '<div class="persp"><div class="tile" id="' + id + '-tile">' + mark + '</div></div>';
    },
    word(s, id, T, d) {
      const slice = d / s.words.length;
      return s.words.map((w, k) => {
        slam('#' + id + '-w' + k, T(0) + k * slice);
        if (k < s.words.length - 1) hide('#' + id + '-w' + k, T(0) + (k + 1) * slice);
        at('#' + id + '-w' + k + 'i', T(0) + k * slice, { scale: 1.06 }, slice, { scale: 1 }, 'none');
        return '<div class="word" id="' + id + '-w' + k + '"><div id="' + id + '-w' + k + 'i">' + type(w, wordSizes[s.size], s.style) + '</div></div>';
      }).join('');
    },
    build(s, id, T, d) {
      const n = s.parts.length, phrase = s.parts.join(''), final = '#' + id + '-final';
      if (n === 1) {
        // One line, then the verdict under it: "3 份报告 / 进。"
        show(final, T(0)); slam(final + ' .top', T(0)); slam(final + ' .big', T(0.42));
        return '<div class="final left" id="' + id + '-final" style="opacity:0"><div class="top">' + type(phrase, 290, 'chrome', 1500) + '</div><div class="big">' + type(s.big, 480, s.style, 1500, null, true) + '</div></div>';
      }
      const slice = d * 0.56 / n, endAt = T(0) + n * slice;
      const phrases = s.parts.map((_, k) => {
        slam('#' + id + '-p' + k, T(0) + k * slice); hide('#' + id + '-p' + k, T(0) + (k + 1) * slice);
        return '<div class="phrase" id="' + id + '-p' + k + '">' + type(s.parts.slice(0, k + 1).join(''), 300, 'chrome', 1640) + '</div>';
      }).join('');
      show(final, endAt); rise(final + ' .top', endAt, -20); slam(final + ' .big', endAt + 0.05);
      return phrases + '<div class="final" id="' + id + '-final"><div class="top">' + type(phrase, 110, 'chrome', 1500) + '</div><div class="big">' + type(s.big, 470, s.style, 1540, null, true) + '</div></div>';
    },
    stack(s, id, T, d) {
      const small = s.size === 'small', base = small ? 96 : Math.min(260, Math.floor(900 / (s.lines.length * 1.06)));
      return '<div class="stack' + (s.align === 'left' ? ' left' : '') + (small ? ' small' : '') + '">' + s.lines.map((line, k) => {
        if (small) rise('#' + id + '-l' + k, T(0) + k * 0.07, 14); else slam('#' + id + '-l' + k, T(0) + k * (d * 0.72 / s.lines.length));
        return type(line, base, 'chrome', small ? 1600 : 1640, id + '-l' + k);
      }).join('') + '</div>';
    },
    screen(s, id, T, d, timing) {
      const inner = screens[s.screen.type](s.screen, id, T, d, timing);
      // A window tips in; a full-frame picture is simply there on the cut.
      if (!s.screen.video && !s.screen.full) enter('#' + id + '-win', T(0), d);
      return '<div class="persp">' + inner + '</div>';
    },
    wall(s, id, T, d) {
      const cards = Array.from({ length: 56 }, (_, k) => s.cards[(k * 5) % s.cards.length]);
      at('#' + id + '-wall', T(0), { x: -360, y: -330 }, d, { x: 300, y: 260 }, 'none');
      return '<div class="wall-box"><div class="wall-tilt"><div class="wall" id="' + id + '-wall">' + cards.map((card, k) => {
        // Cards turn up in a scattered order across the first half of the scene.
        pop('#' + id + '-c' + k, T(0) + ((k * 23) % 56) / 56 * d * 0.5);
        return '<div class="card' + (card.image ? '' : ' tone-' + card.tone) + '" id="' + id + '-c' + k + '">' + (card.image ? '<img src="' + esc(card.image) + '" alt="">' : '')
          + (card.tag ? '<span class="tag">' + esc(card.tag) + '</span>' : '') + (card.image ? '' : '<span class="ttl">' + esc(card.title) + '</span>') + '</div>';
      }).join('') + '</div></div></div>';
    },
    orbit(s, id, T, d) {
      const turn = 46;
      pop('#' + id + '-hub', T(0));
      at('#' + id + '-spin', T(0), { rotation: turn }, d, { rotation: 0 }, 'none');
      // A longer label (Social Media) gets a smaller size so it stays inside the 300px hub.
      const labelSize = Math.min(44, Math.floor(270 / measure(s.label, false)));
      return '<div class="orbit"><div class="ring"></div><div class="spin" id="' + id + '-spin">' + s.platforms.map((p, k) => {
        const angle = (k / s.platforms.length) * Math.PI * 2 - Math.PI / 2.6, [native, color, latin] = platforms[p], glyph = !chinese && latin ? latin : native, sel = '#' + id + '-o' + k;
        pop(sel, T(0.08) + k * (d * 0.4 / s.platforms.length));
        at(sel, T(0), { rotation: -turn }, d, { rotation: 0 }, 'none');
        return '<span class="sat' + (k ? '' : ' hot') + (glyph.length > 2 ? ' long' : '') + '" id="' + id + '-o' + k + '" style="left:' + fixed(380 + Math.cos(angle) * 320) + 'px;top:' + fixed(380 + Math.sin(angle) * 320) + 'px;background:' + color + '">' + glyph + '</span>';
      }).join('') + '</div><div class="hub" id="' + id + '-hub">' + mark + '<span' + (labelSize < 44 ? ' style="font-size:' + labelSize + 'px"' : '') + '>' + esc(s.label) + '</span></div></div>';
    },
    schedule(s, id, T, d) {
      const on = flat ? (s.ground === 'light' ? config.colors.dark : config.colors.light) : '#FFFFFF', off = flat ? '#85828D' : '#5E5E6A';
      // The axis starts with the second week under the beam and steps one week to the left until the last-but-one.
      const stepCount = s.weeks.length - 3, week = k => '#' + id + '-k' + k;
      rise('#' + id + '-task', T(0.03), 30); at('#' + id + '-beam', T(0.05), { opacity: 1 }, 0.3);
      at(week(1) + ' b', T(0), { color: on });
      if (s.runs[0]) pop('#' + id + '-r1', T(0.12));
      for (let j = 1; j <= stepCount; j++) {
        const t = T(0.18 + 0.76 * (j - 1) / stepCount);
        at('#' + id + '-weeks', t, { x: -460 * j }, Math.min(0.3, d * 0.76 / stepCount * 0.8), null, 'power3.inOut');
        at(week(j) + ' b', t + 0.1, { color: off }); at(week(j + 1) + ' b', t + 0.1, { color: on });
        if (s.runs[j]) pop('#' + id + '-r' + (j + 1), t + 0.2);
      }
      return '<div class="sched"><div class="task" id="' + id + '-task"><b>' + esc(s.task.title) + '</b><small>' + esc(s.task.meta) + (s.task.source ? '<span>' + esc(s.task.source) + '</span>' : '') + '</small></div>'
        + '<div class="axis-line"></div><div class="weeks" id="' + id + '-weeks">' + s.weeks.map((w, k) => '<div class="week" id="' + id + '-k' + k + '"><b>' + esc(w) + '</b><i></i>'
        + (k >= 1 && s.runs[k - 1] ? '<span class="run" id="' + id + '-r' + k + '">' + esc(s.runs[k - 1]) + '</span>' : '') + '</div>').join('') + '</div><div class="beam" id="' + id + '-beam"></div></div>';
    },
    formats(s, id, T, d) {
      const chip = (f, k, sm) => {
        const [glyph, color] = formats[f], long = glyph.replace(/&[a-z]+;/g, 'x').length;
        pop('#' + id + '-f' + k, T(0.06) + k * (d * 0.5 / s.formats.length));
        return '<span class="fmt' + (k ? '' : ' hot') + (sm ? ' sm' : '') + '" id="' + id + '-f' + k + '" style="background:linear-gradient(160deg,' + color + ',color-mix(in srgb,' + color + ' 78%,#000))' + (long > 1 ? ';font-size:' + (sm ? 62 : 76) + 'px' : '') + '">' + glyph + '</span>';
      };
      slam('#' + id + '-word', T(0)); if (s.count) slam('#' + id + '-count', T(0.66));
      return '<div class="formats"><div class="f-row">' + type(s.word, 310, 'chrome', 760, id + '-word') + s.formats.slice(0, 2).map((f, k) => chip(f, k, true)).join('') + '</div>'
        + (s.formats.length > 2 ? '<div class="f-row">' + s.formats.slice(2).map((f, k) => chip(f, k + 2, false)).join('') + '</div>' : '') + (s.count ? type(s.count, 240, 'chrome', 1250, id + '-count') : '') + '</div>';
    },
    slides(s, id, T, d) {
      // The slides stand on a ring; it spins in and stops on the first one.
      const count = 8, theta = 360 / count;
      at('#' + id + '-ring', T(0), { opacity: 1 }, 0.2);
      at('#' + id + '-ring', T(0), { rotationY: 0, z: -800, scale: 1.34 }, d * 0.8, { rotationY: -theta * 3, z: -800, scale: 1.34 }, 'power3.out');
      return '<div class="carousel-box"><div class="carousel" id="' + id + '-ring">' + Array.from({ length: count }, (_, k) =>
        slideHtml(config.slides[k % config.slides.length], 'transform:rotateY(' + fixed(k * theta) + 'deg) translateZ(800px)')).join('') + '</div></div>';
    },
    stat(s, id, T, d) {
      if (s.label) rise('#' + id + '-label', T(0), 10);
      slam('#' + id + '-value', T(0) + 0.06);
      return '<div class="stat">' + (s.label ? '<small id="' + id + '-label">' + esc(s.label) + '</small>' : '') + type(s.value, 290, s.style, 1600, id + '-value') + '</div>';
    },
    inline(s, id, T, d) {
      const parts = s.lines.map(line => line.split(/(\{\d+\})/).filter(Boolean)), thumbEm = 1.9;
      const widest = Math.max(...parts.map(line => line.reduce((em, part) => em + (/^\{\d+\}$/.test(part) ? thumbEm : measure(part, false)), 0)));
      const size = Math.floor(Math.min(340, 1640 / widest, 880 / (s.lines.length * 1.1))), gap = Math.min(0.5, d * 0.42);
      let n = 0;
      return '<div class="inline">' + parts.map((line, k) => '<div class="row">' + line.map((part, j) => {
        const sel = id + '-i' + (n++), t = T(0) + k * gap + j * 0.14, token = part.match(/^\{(\d+)\}$/);
        if (!token) { slam('#' + sel, t); return '<span id="' + sel + '" class="type chrome" style="font-size:' + size + 'px">' + esc(part) + '</span>'; }
        pop('#' + sel, t);
        return '<span class="thumb" id="' + sel + '" style="font-size:' + size + 'px">' + slideHtml(config.slides[token[1] - 1], 'zoom:' + fixed(size * 0.92 / 360)) + '</span>';
      }).join('') + '</div>').join('') + '</div>';
    },
    end(s, id, T, d) {
      at('#' + id + '-end', T(0) + 0.1, { opacity: 1, scale: 1 }, 0.5, { opacity: 0, scale: 0.96 });
      at('#' + id + '-end', T(1) - 0.35, { opacity: 0 }, 0.3, null, 'power1.in');
      return '<div class="end" id="' + id + '-end">' + logo + (config.brand.url ? '<span>' + esc(config.brand.url) + '</span>' : '') + '</div>';
    }
  };

  let clock = 0;
  const plan = config.scenes.map((s, i) => {
    const id = 's' + i, start = round(clock), d = s.seconds, timing = ' data-start="' + fixed(start) + '" data-duration="' + fixed(d) + '"';
    const inner = scenes[s.kind](s, id, f => start + d * f, d, timing);
    // One glow behind the whole film, lit only under product scenes.
    steps.push({ sel: '#glow', t: start, to: { opacity: !flat && ['screen', 'wall', 'orbit', 'schedule', 'slides'].includes(s.kind) ? 1 : 0 } });
    // Inside a clip everything is a <span>: HyperFrames reads a nested <div> as a timeline element of its own.
    html.push('<div id="' + id + '" class="clip scene' + (flat && s.ground === 'light' ? ' light' : '') + '"' + timing + ' data-track-index="1"><span class="mid">' + inner.replace(/<(\/?)(div|h1|h2|p)(?=[ >])/g, (_, close, tag) => '<' + close + 'span' + (close || tag === 'div' ? '' : ' data-tag="' + tag + '"')) + '</span></div>');
    clock += d;
    return { id, kind: s.kind + (s.kind === 'screen' ? '/' + s.screen.type : ''), start, end: round(clock) };
  });
  const duration = round(clock);
  const audio = config.music.file ? '<audio id="music" class="clip" src="' + esc(config.music.file) + '" data-start="0" data-duration="' + fixed(duration) + '" data-track-index="5" data-volume="' + config.music.volume + '" preload="auto"></audio>' : '';
  const tokens = { THEME: config.theme, DARK: config.colors.dark, LIGHT: config.colors.light, BLUE: config.colors.accent, LANG: esc(config.language), CJK: (config.cjkFont ? "'" + config.cjkFont + "', " : '') + (japanese ? "'Film JP', " : '') + "'Noto Sans SC'", CJK_FACES: cjkFaces, DURATION: fixed(duration), A1: config.accent[0], A2: config.accent[1], A3: config.accent[2], GLOW: config.glow,
    SCENES: html.concat(extra).join('\n'), AUDIO: audio, PLAN: JSON.stringify({ duration, steps }) };
  const page = fs.readFileSync(path.join(root, 'scripts/selling-film.html'), 'utf8').replace(/\{\{([A-Z0-9_]+)\}\}/g, (_, name) => {
    if (!(name in tokens)) throw new Error('Unknown template field ' + name); return String(tokens[name]);
  });
  const metadata = { duration, width: 1920, height: 1080, scenes: plan, music: config.music.file || null };
  if (!write) return { config, metadata, steps, html: page };
  vendor();
  fs.writeFileSync(path.join(root, 'index.html.tmp'), page);
  fs.renameSync(path.join(root, 'index.html.tmp'), path.join(root, 'index.html'));
  console.log('Built selling-film: ' + duration.toFixed(2) + 's, ' + plan.length + ' scenes (' + plan.map(s => s.kind).join(' → ') + ')' + (config.music.file ? '' : '. No music: set music.file.'));
  return { config, metadata, steps, html: page };
}

// GSAP and the Chinese display face come from node_modules, so neither is committed.
function vendor() {
  fs.mkdirSync(path.join(root, 'assets/vendor'), { recursive: true });
  fs.copyFileSync(require.resolve('gsap/dist/gsap.min.js'), path.join(root, 'assets/vendor/gsap.min.js'));
  const from = path.dirname(require.resolve('@fontsource/noto-sans-sc/package.json')), to = path.join(root, 'assets/vendor/noto-sans-sc');
  if (fs.existsSync(path.join(to, 'noto-sans-sc.css'))) return;
  fs.mkdirSync(path.join(to, 'files'), { recursive: true });
  const css = fontWeights.map(weight => fs.readFileSync(path.join(from, weight + '.css'), 'utf8').replace(/, url\([^)]*\.woff\) format\('woff'\)/g, '').replaceAll('url(./files/', 'url(files/')).join('\n');
  for (const [, file] of css.matchAll(/url\(files\/([^)]+)\)/g)) fs.copyFileSync(path.join(from, 'files', file), path.join(to, 'files', file));
  fs.writeFileSync(path.join(to, 'noto-sans-sc.css'), css);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values } = parseArgs({ allowPositionals: true, options: { config: { type: 'string' } } });
    build(readConfig(values.config ? path.resolve(values.config) : undefined));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
