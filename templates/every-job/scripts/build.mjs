#!/usr/bin/env node
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { audioTypes, videoTypes, esc, fixed, normalizeVoice, lines, Narration, synthesize, mixdown, marked } from './voiceover.mjs';
import { phonk, writeWav } from '../../../scripts/phonk.mjs';

export const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const require = createRequire(path.join(root, 'package.json'));

export const providers = ['anthropic', 'openai', 'google', 'deepseek'];
export const arts = ['doodle', 'serif', 'story', 'video', 'motion', 'report', 'chart', 'vlog'];
const defaults = {
  lang: 'en',
  url: 'https://youmind.com/new-task?tab=home',
  voice: { speaker: 'Samantha', rate: 190, gap: 0.14, volume: 1 },
  music: { file: '', volume: 0.1 },
  sfx: true,
  style: 'clean',
  ui: {
    board: 'Ideas', credits: '', headline: 'What can I do for you?', placeholder: 'Describe a task or ask anything',
    modes: ['Inspirations', 'Home'], model: 'Auto', categories: ['For you', 'Research', 'Write', 'Image', 'Slides', 'Video', 'Webpage'], browse: 'Browse all',
    nav: ['New task', 'Boards', 'Sprite', 'Skills', 'Scheduled', 'Search'], favoritesLabel: 'Favorites', favorites: ['Work', 'Personal'],
    recentsLabel: 'Recents', recents: [], invite: 'Invite friends', inviteSub: 'Earn credits and gift cards', account: 'You', plan: 'Max', cards: []
  },
  menu: { title: 'Model', auto: 'Auto mode', autoNote: '', section: 'Recommended', more: 'More models', models: [], moreModels: [] },
  colors: { accent: '#5B4CF5', answer: '#FFD84D', bg: '#0B0B0C', frame: '#46526B' }
};

function text(value, max, label, optional = false) {
  if (optional && (value === undefined || value === '')) return;
  if (typeof value !== 'string' || !value.trim() || [...value].length > max) throw new Error(label + ' must be text up to ' + max + ' characters.');
}
function list(value, min, max, label) {
  if (!Array.isArray(value) || value.length < min || value.length > max) throw new Error(label + ' must be a list of ' + min + '–' + max + ' items.');
  return value;
}

export function readConfig(file = path.join(root, 'template.json')) { return normalizeConfig(JSON.parse(fs.readFileSync(file, 'utf8'))); }
export function normalizeConfig(input) {
  if (!input || typeof input !== 'object') throw new Error('template.json must be an object.');
  const c = { ...defaults, ...input, voice: { ...defaults.voice, ...input.voice }, music: { ...defaults.music, ...input.music },
    ui: { ...defaults.ui, ...input.ui }, menu: { ...defaults.menu, ...input.menu }, colors: { ...defaults.colors, ...input.colors } };
  if (!/^[a-z]{2}(-[A-Z]{2})?$/.test(c.lang)) throw new Error('lang must be a language tag such as en, ja or zh-CN.');
  text(c.url, 80, 'url');
  normalizeVoice(c.voice);
  if (c.music.file && !audioTypes.concat(videoTypes).includes(path.extname(c.music.file).toLowerCase())) throw new Error('music.file must be an audio file.');
  if (!Number.isFinite(c.music.volume) || c.music.volume < 0 || c.music.volume > 1) throw new Error('music.volume must be 0–1.');
  if (typeof c.sfx !== 'boolean') throw new Error('sfx must be true or false.');
  if (!['clean', 'hype'].includes(c.style)) throw new Error('style must be clean or hype.');
  if (c.music.bpm !== undefined && (!Number.isFinite(c.music.bpm) || c.music.bpm < 60 || c.music.bpm > 200)) throw new Error('music.bpm must be 60–200.');
  if (c.music.offset !== undefined && (!Number.isFinite(c.music.offset) || c.music.offset < 0 || c.music.offset > 10)) throw new Error('music.offset must be 0–10 seconds (the first beat in the track).');
  if (c.music.phonk !== undefined) {
    const p = c.music.phonk;
    if (c.music.file) throw new Error('music.phonk generates the track, so leave music.file empty.');
    if (!p || !Number.isFinite(p.bpm) || p.bpm < 90 || p.bpm > 180) throw new Error('music.phonk.bpm must be 90–180.');
    if (p.key !== undefined && !/^[A-G]#?$/.test(p.key)) throw new Error('music.phonk.key must be a note such as C# or F.');
    if (p.seed !== undefined && !Number.isInteger(p.seed)) throw new Error('music.phonk.seed must be an integer.');
  }
  for (const color of Object.values(c.colors)) if (!/^#[0-9a-f]{6}$/i.test(color)) throw new Error('Colours must be #RRGGBB: ' + color);

  const u = c.ui;
  for (const key of ['board', 'headline', 'placeholder', 'model', 'browse', 'favoritesLabel', 'recentsLabel', 'invite', 'inviteSub', 'account']) text(u[key], 60, 'ui.' + key);
  text(u.credits, 12, 'ui.credits', true); text(u.plan, 10, 'ui.plan', true);
  list(u.modes, 2, 2, 'ui.modes').forEach((v, k) => text(v, 20, 'ui.modes[' + k + ']'));
  list(u.categories, 1, 8, 'ui.categories').forEach((v, k) => text(v, 16, 'ui.categories[' + k + ']'));
  list(u.nav, 6, 6, 'ui.nav').forEach((v, k) => text(v, 20, 'ui.nav[' + k + ']'));
  list(u.favorites, 0, 3, 'ui.favorites').forEach((v, k) => text(v, 30, 'ui.favorites[' + k + ']'));
  list(u.recents, 0, 9, 'ui.recents').forEach((v, k) => text(v, 40, 'ui.recents[' + k + ']'));
  list(u.cards, 0, 8, 'ui.cards').forEach((card, k) => {
    text(card?.title, 40, 'ui.cards[' + k + '].title'); text(card.kind, 16, 'ui.cards[' + k + '].kind'); text(card.label, 40, 'ui.cards[' + k + '].label');
    if (!arts.includes(card.art)) throw new Error('ui.cards[' + k + '].art must be one of ' + arts.join(', ') + '.');
  });

  const m = c.menu;
  for (const key of ['title', 'auto', 'section', 'more']) text(m[key], 30, 'menu.' + key);
  text(m.autoNote, 140, 'menu.autoNote');
  const model = (v, where, full) => {
    text(v?.name, 30, where + '.name');
    if (!providers.includes(v.by)) throw new Error(where + '.by must be one of ' + providers.join(', ') + '.');
    if (full) { text(v.tag, 30, where + '.tag'); text(v.credits, 20, where + '.credits'); } else text(v.badge, 10, where + '.badge', true);
  };
  list(m.models, 2, 12, 'menu.models').forEach((v, k) => model(v, 'menu.models[' + k + ']', true));
  list(m.moreModels, 0, 14, 'menu.moreModels').forEach((v, k) => model(v, 'menu.moreModels[' + k + ']', false));

  c.hook = { ...input.hook, say: lines(input.hook?.say, 'hook.say') };
  text(c.hook.text, 80, 'hook.text'); list(c.hook.say, 1, 3, 'hook.say');
  c.outro = { ...input.outro, say: lines(input.outro?.say, 'outro.say') };
  text(c.outro.text, 80, 'outro.text'); text(c.outro.cta, 40, 'outro.cta', true); list(c.outro.say, 1, 3, 'outro.say');

  const names = m.models.map(v => v.name);
  c.beats = list(input.beats, 2, 16, 'beats').map((b, i) => {
    const where = 'beats[' + i + ']', kinds = ['model', 'more', 'auto'].filter(k => b?.[k] !== undefined);
    if (kinds.length !== 1) throw new Error(where + ' needs exactly one of model (a name from menu.models), more: true or auto: true.');
    text(b.ask, 50, where + '.ask'); text(b.answer, 40, where + '.answer', true); text(b.sub, 70, where + '.sub', true);
    text(b.askSpeak, 120, where + '.askSpeak', true); text(b.answerSpeak, 120, where + '.answerSpeak', true);
    if (b.model !== undefined && !names.includes(b.model)) throw new Error(where + '.model must be one of menu.models: ' + names.join(', ') + '.');
    if (b.more !== undefined && (b.more !== true || !m.moreModels.length)) throw new Error(where + '.more needs menu.moreModels.');
    if (b.auto !== undefined && b.auto !== true) throw new Error(where + '.auto must be true.');
    return { ...b };
  });
  if (c.beats.findIndex(b => b.auto) !== -1 && c.beats.findIndex(b => b.auto) !== c.beats.length - 1) throw new Error('The auto beat turns the list off, so it must be the last beat.');
  return c;
}

// Line icons and provider marks, drawn as masks so they take the text colour (24×24 viewBox).
const line = d => "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'>" + d + '</svg>';
const solid = d => "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'>" + d + '</svg>';
const rays = Array.from({ length: 10 }, (_, k) => { const a = k * Math.PI / 5, r = k % 2 ? 7.4 : 9.6; return 'M12 12L' + (12 + r * Math.sin(a)).toFixed(2) + ' ' + (12 - r * Math.cos(a)).toFixed(2); }).join('');
const petals = Array.from({ length: 6 }, (_, k) => "<rect x='9.2' y='2.6' width='5.6' height='11.2' rx='2.8' transform='rotate(" + k * 60 + " 12 12)'/>").join('');
const icons = {
  anthropic: "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2.5' stroke-linecap='round'><path d='" + rays + "'/></svg>",
  openai: "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.6'>" + petals + '</svg>',
  google: solid("<path d='M12 1.5C12.6 7 17 11.4 22.5 12 17 12.6 12.6 17 12 22.5 11.4 17 7 12.6 1.5 12 7 11.4 11.4 7 12 1.5Z'/>"),
  deepseek: solid("<path d='M2.5 12.5c0-3.9 3.9-6.8 9-6.8 3.3 0 5.8 1.3 7.3 3.1.7-1 1.8-1.7 2.9-1.8-.2 1.5-.8 2.8-1.8 3.7.3 4.2-3.7 8.3-9.3 8.3-4.8 0-8.1-2.4-8.1-6.5Z'/><circle cx='8' cy='11' r='1.1' fill='white'/>"),
  plus: line("<path d='M12 5v14M5 12h14'/>"), boards: line("<rect x='4' y='4' width='16' height='16' rx='3'/><path d='M4 12h5l1 2h4l1-2h5'/>"),
  sprite: line("<path d='M5 19V8l3-3 2 3h4l2-3 3 3v11Z'/><path d='M9.5 13h.01M14.5 13h.01'/>"), skills: line("<path d='M6 4h10a2 2 0 0 1 2 2v14H8a2 2 0 0 1-2-2Z'/><path d='M10 9h5M10 13h5'/>"),
  clock: line("<circle cx='12' cy='12' r='8'/><path d='M12 8v4l3 2'/>"), search: line("<circle cx='11' cy='11' r='6.5'/><path d='M16 16l4 4'/>"),
  folder: solid("<path d='M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z'/>"), gear: solid("<circle cx='12' cy='12' r='8'/><circle cx='12' cy='12' r='3' fill='white'/>"),
  stack: solid("<ellipse cx='12' cy='6' rx='8' ry='3'/><path d='M4 9.5c0 1.7 3.6 3 8 3s8-1.3 8-3V13c0 1.7-3.6 3-8 3s-8-1.3-8-3ZM4 16.5c0 1.7 3.6 3 8 3s8-1.3 8-3V19c0 1.7-3.6 3-8 3s-8-1.3-8-3Z'/>"),
  sparkle: line("<path d='M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18'/>"), home: line("<path d='M4 11 12 4l8 7v9h-5v-6H9v6H4Z'/>"),
  cube: line("<path d='M12 3 20 7.5v9L12 21l-8-4.5v-9Z'/><path d='M4 7.5 12 12l8-4.5M12 12v9'/>"), mic: line("<rect x='9' y='3' width='6' height='11' rx='3'/><path d='M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21'/>"),
  up: line("<path d='M12 19V5M6 11l6-6 6 6'/>"), down: line("<path d='M7 10l5 5 5-5'/>"), right: line("<path d='M10 7l5 5-5 5'/>"), arrow: line("<path d='M5 12h14M13 6l6 6-6 6'/>"),
  gift: line("<rect x='4' y='9' width='16' height='11' rx='1.5'/><path d='M3 9h18M12 9v11M12 9c-2-4-6-4-6-1.5S10 9 12 9c2 0 6-.5 6-1.5S14 5 12 9'/>"),
  bolt: solid("<path d='M13.5 2 5 13.5h6L10 22l9-12h-6.2Z'/>"), sliders: line("<path d='M4 8h10M18 8h2M4 16h2M10 16h10'/><circle cx='16' cy='8' r='2'/><circle cx='8' cy='16' r='2'/>"),
  lock: solid("<path d='M7 10V7a5 5 0 0 1 10 0v3h1a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V11a1 1 0 0 1 1-1Zm2 0h6V7a3 3 0 0 0-6 0Z'/>"),
  image: line("<rect x='3.5' y='5' width='17' height='14' rx='2'/><path d='M3.5 16l5-5 4 4 2.5-2.5 5.5 5'/>"), slides: line("<rect x='3.5' y='4' width='17' height='12' rx='1.5'/><path d='M12 16v4M8.5 20h7'/>"),
  write: line("<path d='M4 20h4L19 9l-4-4L4 16Z'/>"), chat: line("<path d='M5 18l-1 3 4-2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9'/>"),
  devices: line("<rect x='3' y='5' width='13' height='10' rx='1.5'/><rect x='15' y='9' width='6' height='11' rx='1.5'/>"),
  link: line("<path d='M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1'/>"),
  camera: line("<rect x='3' y='7' width='18' height='13' rx='2'/><circle cx='12' cy='13.5' r='3.5'/><path d='M9 7l1.5-2.5h3L15 7'/>"),
  globe: line("<circle cx='12' cy='12' r='8.5'/><path d='M3.5 12h17M12 3.5c3 3 3 14 0 17M12 3.5c-3 3-3 14 0 17'/>"), panel: line("<rect x='3.5' y='4.5' width='17' height='15' rx='2'/><path d='M14 4.5v15'/>"),
  wand: line("<path d='M5 19 15 9M14 4v3M19 9h-3M17.5 5.5l-2 2'/>")
};
// YouMind's own logo files, used as masks so they take any colour.
for (const name of ['logo', 'mark']) icons[name] = fs.readFileSync(path.join(root, 'assets/brand/youmind-' + name + '.svg'), 'utf8');
const iconCss = () => Object.entries(icons).map(([name, svg]) => '.i-' + name + "{-webkit-mask:url(\"data:image/svg+xml," + encodeURIComponent(svg) + "\") center/contain no-repeat;mask:url(\"data:image/svg+xml," + encodeURIComponent(svg) + "\") center/contain no-repeat}").join('\n    ');

// How a model name is said: "GPT-6.2" as "GPT 6.2" and "V4.1" as "V 4.1", so the voice doesn't read a minus sign or a word.
export const sayName = name => name.replace(/-(?=\d)/g, ' ').replace(/\bV(?=\d)/g, 'V ');

// What each beat says: the question, then the answer (the model's name unless the beat sets its own).
const answerOf = (b, m) => b.answer || (b.model !== undefined ? b.model : b.more ? m.moreModels.length + ' ' + m.more.toLowerCase() : m.auto);
const askLine = b => ({ text: b.ask, ...(b.askSpeak ? { speak: b.askSpeak } : {}) });
const answerLine = (b, m) => ({ text: answerOf(b, m), speak: b.answerSpeak || sayName(answerOf(b, m)) });
// Every spoken line in order, for build() and idea/tools/check-voice.mjs.
export function voiceLines(c) {
  return [...c.hook.say.map(line => ({ where: 'hook', line })),
    ...c.beats.flatMap((b, i) => [{ where: 'beat ' + (i + 1), line: askLine(b) }, { where: 'beat ' + (i + 1), line: answerLine(b, c.menu) }]),
    ...c.outro.say.map(line => ({ where: 'outro', line }))];
}

// Every UI string is a span marked as intentional layering: the menu and the cursor cover the page on purpose.
const t = (cls, value, id, style) => '<span' + (id ? ' id="' + id + '"' : '') + ' class="' + cls + '"' + (style ? ' style="' + style + '"' : '') + ' data-layout-allow-occlusion data-layout-allow-overlap>' + esc(value) + '</span>';
const ic = (name, cls = '') => '<i class="ic i-' + name + (cls ? ' ' + cls : '') + '"></i>';

function stage(c) {
  const u = c.ui, m = c.menu;
  const navIcons = ['plus', 'boards', 'sprite', 'skills', 'clock', 'search'];
  let h = '<span id="win" class="win">';
  h += '<span class="topbar">' + ic('lock', 'tb-lock') + t('url', c.url) + '<span class="tb-icons">' + ['link', 'image', 'camera', 'panel', 'globe', 'sparkle', 'cube', 'devices', 'panel'].map(n => ic(n)).join('') + '</span></span>';
  h += '<span class="app">';
  // Sidebar
  h += '<span class="side">' + '<span class="logo">' + ic('logo') + '</span>';
  h += u.nav.map((v, k) => '<span class="nav' + (k ? '' : ' on') + '" style="top:' + (70 + k * 45.5) + 'px">' + ic(navIcons[k]) + t('nav-t', v) + '</span>').join('');
  h += t('side-label', u.favoritesLabel, '', 'top:376px');
  h += u.favorites.map((v, k) => '<span class="nav fav" style="top:' + (405 + k * 43) + 'px">' + ic(k ? 'gear' : 'folder', k ? 'violet' : 'red') + t('nav-t', v) + '</span>').join('');
  h += t('side-label', u.recentsLabel, '', 'top:522px');
  h += u.recents.map((v, k) => '<span class="nav rec" style="top:' + (551 + k * 43) + 'px">' + ic(['sparkle', 'stack', 'boards', 'write', 'cube'][k % 5]) + t('nav-t', v) + '</span>').join('');
  h += '<span class="invite">' + ic('gift') + t('inv-t', u.invite) + t('inv-s', u.inviteSub) + ic('right', 'inv-go') + '</span>';
  h += '<span class="acct"><i class="avatar"></i>' + t('acct-t', u.account) + (u.plan ? t('plan', u.plan) : '') + ic('devices', 'acct-i') + ic('chat', 'acct-i2') + '</span>';
  h += '</span>';
  // Main card
  h += '<span class="main">' + '<span class="boardsel">' + ic('stack') + t('board-t', u.board) + ic('down') + '</span>';
  if (u.credits) h += '<span class="credits">' + ic('bolt') + t('credits-t', u.credits) + '</span>';
  h += t('headline', u.headline);
  h += '<span class="modes"><span class="mode">' + ic('sparkle') + t('mode-t', u.modes[0]) + '</span><span class="mode on">' + ic('home') + t('mode-t', u.modes[1]) + '</span></span>';
  h += '<span id="composer" class="composer">' + t('ph', u.placeholder) + '<i class="cbtn">' + ic('plus') + '</i><i class="cbtn c2">' + ic('cube') + '</i>'
    + '<span id="autobtn" class="autobtn"><span id="autobtn-bg" class="autobtn-bg"></span>' + t('auto-t', u.model) + ic('down') + '</span>' + ic('mic', 'mic') + '<i class="send">' + ic('up') + '</i></span>';
  h += '<span class="cats">' + u.categories.map((v, k) => t('cat' + (k ? '' : ' on'), v)).join('') + '</span><span class="browse">' + t('browse-t', u.browse) + ic('arrow') + '</span>';
  const kindIcon = { image: 'image', slides: 'slides', write: 'write' };
  // Card art is decoration (data-layout-ignore); the second row is cut off at the window's bottom edge, as in the product.
  h += u.cards.map((card, k) => '<span class="card" style="left:' + (90 + (k % 4) * 330) + 'px;top:' + (598 + Math.floor(k / 4) * 271) + 'px">'
    + '<span class="art art-' + card.art + '"><span class="art-t" data-layout-ignore>' + esc(card.label) + '</span></span>'
    + (k < 4 ? t('card-t', card.title) + '<span class="card-k">' + ic(kindIcon[card.kind.toLowerCase()] || 'write') + t('card-kt', card.kind) + '</span>' : '') + '</span>').join('');
  h += '</span>';
  // Model menu: the list state (A, scrollable), the auto-on state (B) and the "More models" submenu.
  const row = (v, k) => '<span id="mr' + k + '" class="m-row"><span id="mr' + k + '-h" class="m-hov">' + ic('sliders', 'm-tune') + '</span>' + ic(v.by, 'm-ic') + t('m-name', v.name) + t('m-sub', v.tag + ' · ' + v.credits) + '</span>';
  h += '<span id="menuA" class="menu">' + t('m-title', m.title) + '<span class="m-auto">' + t('m-auto-t', m.auto) + '<span id="toggleA" class="toggle"><i id="knobA" class="knob"></i></span></span><i class="m-div"></i>'
    + '<span id="mview" class="m-view"><span id="mlist" class="m-list">' + t('m-sec', m.section) + m.models.map(row).join('')
    + '<i class="m-div2"></i><span id="mmore" class="m-more"><span id="mmore-h" class="m-hov"></span>' + t('m-more-t', m.more) + ic('right', 'm-more-i') + '</span></span></span></span>';
  h += '<span id="menuB" class="menu b">' + t('m-title', m.title) + '<span class="m-auto">' + t('m-auto-t', m.auto) + '<span class="toggle on"><i class="knob"></i></span></span>' + t('m-note', m.autoNote) + '</span>';
  if (m.moreModels.length) h += '<span id="sub" class="sub">' + m.moreModels.map((v, k) => '<span id="sm' + k + '" class="s-row">' + ic(v.by, 'm-ic') + t('s-name', v.name) + (v.badge ? t('s-badge', v.badge) : '') + '</span>').join('') + '</span>';
  // The cursor and click ring move in window px, the space every target is measured in.
  h += '</span><span id="cursor" class="cursor"></span><span id="ring" class="ring"></span></span>';
  return h;
}

export function build(input = readConfig(), { write = true } = {}) {
  const config = normalizeConfig(input), m = config.menu;
  const narration = new Narration(root, config.voice);
  const anims = [], caps = [];
  const anim = (at, sel, kind, extra = {}) => anims.push({ t: Number(Math.max(0, at).toFixed(3)), sel, kind, ...extra });
  const cap = (start, end, html, cls) => caps.push({ start, end, html, cls });
  const menuRect = ['#autobtn', '#menuA'];
  // With music.bpm, every click (menu open, each answer) waits for the next beat of the track.
  // music.phonk generates an original track on this timeline, with its first beat at 0 s.
  const generated = config.music.phonk;
  const beat = generated ? 60 / generated.bpm : config.music.file && config.music.bpm ? 60 / config.music.bpm : 0, offset = generated ? 0 : config.music.offset || 0;
  const onBeat = () => { if (beat) narration.t = offset + Math.ceil((narration.t - offset) / beat - 1e-6) * beat; };
  // Hype: each answer punches the camera in, flashes and shakes the frame.
  const hit = at => { if (config.style === 'hype') { anim(at, '#bump', 'punch'); anim(at, '#view', 'shake'); anim(at, '#flash', 'flash'); } };

  // Hook: the whole window, then a push in on the composer while the cursor heads for the model button.
  narration.wait(0.3);
  const hook = config.hook.say.map(l => narration.say(l));
  anim(0, '#cam', 'cam', { targets: ['#win'], zoom: 1 });
  anim(0, '#cursor', 'cur', { target: '#composer', fx: 0.35, fy: 0.62 });
  anim(Math.max(0.6, hook.at(-1).start - 0.2), '#cam', 'cam', { targets: ['#composer'], zoom: 1.5, d: 1 });
  anim(hook.at(-1).end - 0.75, '#cursor', 'cur', { target: '#autobtn', fx: 0.45, d: 0.55 });
  narration.wait(0.1); onBeat();
  const opened = narration.t; hit(opened);
  anim(opened, '#ring', 'ring', { target: '#autobtn', fx: 0.45 }); narration.sound('click', opened, 0.9);
  anim(opened, '#autobtn-bg', 'show'); anim(opened + 0.05, '#menuA', 'open');
  anim(opened + 0.1, '#cam', 'cam', { targets: menuRect, zoom: 2.2, d: 0.6 });
  narration.wait(0.55);
  cap(hook[0].start - 0.1, narration.t, '<span class="hook">' + marked(config.hook.text, 'hl') + '</span>', 'hookcap');

  // Beats: ask, then the cursor lands on the answer as its name is said.
  let lit = null;
  config.beats.forEach((b, i) => {
    const k = b.model !== undefined ? m.models.findIndex(v => v.name === b.model) : -1;
    const model = k >= 0 ? m.models[k] : null;
    const answer = answerOf(b, m), ask = narration.say(askLine(b));
    onBeat();
    const said = narration.say(answerLine(b, m));
    hit(said.start);
    narration.wait(0.06);
    const id = 'c' + i, travel = Math.min(0.6, Math.max(0.25, said.start - ask.start - 0.15));
    cap(ask.start, said.start, '<span class="ask">' + esc(b.ask) + '</span>', 'askcap');
    let tile, sub;
    if (model) {
      const target = '#mr' + k;
      anim(ask.start, '#mlist', 'scroll', { view: '#mview', target, d: 0.35 });
      anim(ask.start + 0.05, '#cursor', 'cur', { target, fx: 0.88, fy: 0.78, scroll: { list: '#mlist', view: '#mview' }, d: travel });
      if (lit) anim(said.start, lit, 'off');
      anim(said.start, target + '-h', 'on'); lit = target + '-h';
      anim(said.start, '#ring', 'ring', { target, fx: 0.88, fy: 0.78, scroll: { list: '#mlist', view: '#mview' } });
      tile = '<span class="tile by-' + model.by + '"><i class="ic i-' + model.by + '"></i></span>'; sub = b.sub || model.tag + ' · ' + model.credits;
    } else if (b.more) {
      anim(ask.start, '#mlist', 'scroll', { view: '#mview', target: '#mmore', d: 0.35 });
      anim(ask.start + 0.05, '#cursor', 'cur', { target: '#mmore', fx: 0.4, scroll: { list: '#mlist', view: '#mview' }, d: travel });
      if (lit) anim(said.start, lit, 'off');
      anim(said.start, '#mmore-h', 'on'); lit = '#mmore-h';
      anim(said.start, '#ring', 'ring', { target: '#mmore', fx: 0.4, scroll: { list: '#mlist', view: '#mview' } });
      anim(said.start + 0.05, '#sub', 'open');
      anim(said.start + 0.1, '#cam', 'cam', { targets: [...menuRect, '#sub'], zoom: 2.2, d: 0.5 });
      tile = '<span class="tile more"><b>+' + m.moreModels.length + '</b></span>'; sub = b.sub || m.moreModels.slice(0, 3).map(v => v.name).join(' · ');
    } else {
      if (config.beats.some(x => x.more)) { anim(ask.start, '#sub', 'close'); anim(ask.start, '#cam', 'cam', { targets: menuRect, zoom: 2.2, d: 0.45 }); }
      if (lit) anim(ask.start, lit, 'off');
      anim(ask.start + 0.05, '#cursor', 'cur', { target: '#toggleA', d: travel });
      anim(said.start, '#ring', 'ring', { target: '#toggleA' });
      anim(said.start, '#knobA', 'knob'); anim(said.start, '#toggleA', 'track');
      anim(said.start + 0.25, '#menuA', 'close'); anim(said.start + 0.25, '#menuB', 'show');
      anim(said.start + 0.3, '#cam', 'cam', { targets: ['#autobtn', '#menuB'], zoom: 2.2, d: 0.5 });
      tile = '<span class="tile auto"><i class="ic i-sparkle"></i></span>'; sub = b.sub || m.autoNote.split(/[,，、]/)[0];
    }
    narration.sound('click', said.start, 0.9);
    cap(said.start, null, tile + '<span class="ans">' + esc(answer) + '</span><span class="chip">' + esc(sub) + '</span>', 'anscap');
  });

  // Outro: pull back to the whole window, then the window gives way to the YouMind logo.
  narration.wait(0.1);
  // The last outro line (and the logo with it) lands on a beat.
  const outro = config.outro.say.map((l, k, all) => { if (k && k === all.length - 1) onBeat(); return narration.say(l); });
  anim(outro[0].start - 0.1, '#cam', 'cam', { targets: ['#win'], zoom: 1, d: 0.9 });
  narration.sound('whoosh', outro[0].start - 0.1, 0.5);
  const logoAt = outro.length > 1 ? outro.at(-1).start : outro[0].end - 0.2;
  anim(logoAt - 0.3, '#view', 'dim'); anim(logoAt, '#endlogo', 'logo'); if (config.style === 'hype') anim(logoAt, '#flash', 'flash');
  const duration = Number((outro.at(-1).end + 0.9).toFixed(3));
  cap(outro[0].start - 0.1, duration, '<span class="hook">' + marked(config.outro.text, 'hl') + '</span>' + (config.outro.cta ? '<span class="chip cta">' + esc(config.outro.cta) + '</span>' : ''), 'outcap');
  caps.forEach((c, i) => { if (c.end === null) c.end = caps[i + 1] ? caps[i + 1].start : duration; });

  if (narration.pending.length) { synthesize(root, config.voice, narration.pending); return build(input, { write }); }
  let music = config.music;
  if (generated) {
    const params = { bpm: generated.bpm, key: generated.key || 'C#', seed: generated.seed ?? 1, drop: Number(opened.toFixed(3)), stop: Number(logoAt.toFixed(3)), length: duration };
    const relative = 'assets/voice/phonk-' + createHash('sha1').update(JSON.stringify(params)).digest('hex').slice(0, 16) + '.wav';
    if (!fs.existsSync(path.join(root, relative))) writeWav(path.join(root, relative), phonk(params));
    music = { file: relative, volume: config.music.volume };
  }
  const mix = mixdown(narration, duration, { sfx: config.sfx, music });
  const captions = caps.map((c, i) => '    <div id="cap' + i + '" class="cap ' + c.cls + ' clip" data-start="' + fixed(c.start) + '" data-duration="' + fixed(c.end - c.start) + '" data-track-index="3">' + c.html + '</div>');
  caps.forEach((c, i) => {
    const s = '#cap' + i;
    const enter = config.style === 'hype' ? 'slam' : 'rise';
    if (c.cls === 'anscap') { anim(c.start, s + ' .tile', 'pop'); anim(c.start, s + ' .ans', enter); anim(c.start + 0.12, s + ' .chip', 'fade'); }
    else if (c.cls === 'askcap') anim(c.start, s + ' .ask', enter);
    else { anim(c.start, s + ' .hook', 'rise'); if (c.cls === 'outcap' && config.outro.cta) anim(c.start + 0.6, s + ' .chip', 'fade'); }
  });
  anims.sort((a, b) => a.t - b.t);
  const plan = { duration, anims };
  const c = config.colors;
  const tokens = {
    LANG: config.lang, DURATION: fixed(duration), PLAN: JSON.stringify(plan), ICONS: iconCss(), STAGE: stage(config),
    ACCENT: c.accent, ANSWER: c.answer, BG: c.bg, FRAME: c.frame,
    CAPTIONS: captions.join('\n'),
    AUDIO: mix ? '<audio id="soundtrack" class="clip" src="' + esc(mix) + '" data-start="0" data-duration="' + fixed(duration) + '" data-track-index="5" data-volume="1" preload="auto"></audio>' : ''
  };
  const html = fs.readFileSync(path.join(root, 'scripts/every-job.html'), 'utf8').replace(/\{\{([A-Z0-9_]+)\}\}/g, (_, name) => {
    if (!(name in tokens)) throw new Error('Unknown template field ' + name); return String(tokens[name]);
  });
  const metadata = { duration, width: 1080, height: 1920, lang: config.lang, beats: config.beats.length, lines: narration.spoken.length, captions: caps.length, soundtrack: mix };
  if (!write) return { config, metadata, html, plan };
  fs.mkdirSync(path.join(root, 'assets/vendor'), { recursive: true });
  fs.copyFileSync(require.resolve('gsap/dist/gsap.min.js'), path.join(root, 'assets/vendor/gsap.min.js'));
  fs.writeFileSync(path.join(root, 'index.html.tmp'), html);
  fs.renameSync(path.join(root, 'index.html.tmp'), path.join(root, 'index.html'));
  console.log('Built every-job (' + config.lang + '): ' + duration.toFixed(2) + 's, ' + config.beats.length + ' beats, ' + narration.spoken.length + ' voice lines.');
  return { config, metadata, html, plan };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values, positionals } = parseArgs({ allowPositionals: true, options: { config: { type: 'string' } } });
    if ((positionals[0] || 'build') !== 'build') throw new Error('Usage: node scripts/build.mjs [build] [--config file.json]');
    build(readConfig(values.config ? path.resolve(values.config) : undefined));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
