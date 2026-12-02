#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { audioTypes, videoTypes, esc, fixed, normalizeVoice, lines, Narration, synthesize, mixdown, caption, marked } from './voiceover.mjs';

export const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const require = createRequire(path.join(root, 'package.json'));

// The video is always these three scenes, in this order.
export const sceneTypes = ['tabs', 'models', 'end'];
export const providers = ['anthropic', 'openai', 'google', 'deepseek'];
export const arts = ['doodle', 'serif', 'story', 'video', 'motion', 'report', 'chart', 'vlog'];
const defaults = {
  lang: 'en',
  voice: { speaker: 'Samantha', rate: 180, gap: 0.14, volume: 1 },
  music: { file: '', volume: 0.12 },
  sfx: true,
  colors: { accent: '#5B4CF5', highlight: '#FFD84D', bg: '#0B0B0C', frame: '#46526B' }
};
const uiDefaults = {
  brand: 'YouMind', board: 'Ideas', credits: '', headline: 'What can I do for you?', placeholder: 'Describe a task or ask anything',
  modes: ['Inspirations', 'Home'], model: 'Auto', categories: ['For you', 'Research', 'Write', 'Image', 'Slides', 'Video', 'Webpage'], browse: 'Browse all',
  nav: ['New task', 'Boards', 'Sprite', 'Skills', 'Scheduled', 'Search'], favoritesLabel: 'Favorites', favorites: ['Work', 'Personal'],
  recentsLabel: 'Recents', recents: [], invite: 'Invite friends', inviteSub: 'Earn credits and gift cards', account: 'You', plan: 'Max', cards: []
};
const menuDefaults = { title: 'Model', auto: 'Auto mode', autoNote: '', section: 'Recommended', more: 'More models', models: [], moreModels: [] };

function text(value, max, label, optional = false) {
  if (optional && (value === undefined || value === '')) return;
  if (typeof value !== 'string' || !value.trim() || [...value].length > max) throw new Error(label + ' must be text up to ' + max + ' characters.');
}
function list(value, min, max, label) {
  if (!Array.isArray(value) || value.length < min || value.length > max) throw new Error(label + ' must be a list of ' + min + '–' + max + ' items.');
  return value;
}
const hex = (value, label) => { if (!/^#[0-9a-f]{6}$/i.test(value)) throw new Error(label + ' must be #RRGGBB.'); };

export function readConfig(file = path.join(root, 'template.json')) { return normalizeConfig(JSON.parse(fs.readFileSync(file, 'utf8'))); }
export function normalizeConfig(input) {
  if (!input || typeof input !== 'object') throw new Error('template.json must be an object.');
  const c = { ...defaults, ...input, voice: { ...defaults.voice, ...input.voice }, music: { ...defaults.music, ...input.music }, colors: { ...defaults.colors, ...input.colors } };
  if (!/^[a-z]{2}(-[A-Z]{2})?$/.test(c.lang)) throw new Error('lang must be a language tag such as en, ja or zh-CN.');
  normalizeVoice(c.voice);
  if (c.music.file && !audioTypes.concat(videoTypes).includes(path.extname(c.music.file).toLowerCase())) throw new Error('music.file must be an audio file.');
  if (!Number.isFinite(c.music.volume) || c.music.volume < 0 || c.music.volume > 1) throw new Error('music.volume must be 0–1.');
  if (typeof c.sfx !== 'boolean') throw new Error('sfx must be true or false.');
  for (const [key, value] of Object.entries(c.colors)) hex(value, 'colors.' + key);
  text(c.pov, 90, 'pov');
  list(c.scenes, 3, 3, 'scenes');
  sceneTypes.forEach((type, i) => { if (c.scenes[i]?.type !== type) throw new Error('scenes must be ' + sceneTypes.join(', ') + ', in that order (scenes[' + i + '] is ' + c.scenes[i]?.type + ').'); });

  const [tabs, models, end] = c.scenes.map((s, i) => ({ ...s, say: lines(s.say, 'scenes[' + i + '].say') }));
  // Tabs: every line but the last visits the next tab; the last line is the pile-up.
  list(tabs.say, 2, 4, 'scenes[0].say');
  list(tabs.tabs, tabs.say.length + 1, 8, 'scenes[0].tabs').forEach((tab, k) => {
    const where = 'scenes[0].tabs[' + k + ']';
    text(tab?.title, 24, where + '.title'); text(tab.url, 40, where + '.url'); text(tab.prompt, 80, where + '.prompt'); hex(tab.color, where + '.color');
  });
  tabs.more = list(tabs.more || [], 0, 12, 'scenes[0].more');
  tabs.more.forEach((v, k) => text(v, 24, 'scenes[0].more[' + k + ']'));
  text(tabs.placeholder, 30, 'scenes[0].placeholder', true);

  list(models.say, 1, 3, 'scenes[1].say');
  text(models.url, 80, 'scenes[1].url'); text(models.tab, 24, 'scenes[1].tab', true);
  const u = models.ui = { ...uiDefaults, ...models.ui }, m = models.menu = { ...menuDefaults, ...models.menu };
  for (const key of ['brand', 'board', 'headline', 'placeholder', 'model', 'browse', 'favoritesLabel', 'recentsLabel', 'invite', 'inviteSub', 'account']) text(u[key], 60, 'ui.' + key);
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
  for (const key of ['title', 'auto', 'section', 'more']) text(m[key], 30, 'menu.' + key);
  text(m.autoNote, 140, 'menu.autoNote');
  const model = (v, where, full) => {
    text(v?.name, 30, where + '.name');
    if (!providers.includes(v.by)) throw new Error(where + '.by must be one of ' + providers.join(', ') + '.');
    if (full) { text(v.tag, 30, where + '.tag'); text(v.credits, 20, where + '.credits'); } else text(v.badge, 10, where + '.badge', true);
  };
  list(m.models, 2, 12, 'menu.models').forEach((v, k) => model(v, 'menu.models[' + k + ']', true));
  list(m.moreModels, 1, 14, 'menu.moreModels').forEach((v, k) => model(v, 'menu.moreModels[' + k + ']', false));

  list(end.say, 0, 2, 'scenes[2].say');
  text(end.text, 60, 'scenes[2].text'); text(end.brand, 20, 'scenes[2].brand');
  c.scenes = [tabs, models, end];
  return c;
}

// The YouMind home page and model menu, rebuilt in HTML (copied from every-job, same window px).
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
  brand: line("<path d='M3.5 18v-7a3.2 3.2 0 0 1 6.4 0v7M9.9 11a3.2 3.2 0 0 1 6.4 0v7M20 6.5V18' stroke-width='2.6'/>"),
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
const iconCss = () => Object.entries(icons).map(([name, svg]) => '.i-' + name + "{-webkit-mask:url(\"data:image/svg+xml," + encodeURIComponent(svg) + "\") center/contain no-repeat;mask:url(\"data:image/svg+xml," + encodeURIComponent(svg) + "\") center/contain no-repeat}").join('\n    ');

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
  h += '<span class="side">' + '<span class="logo">' + ic('brand') + t('logo-t', u.brand) + '</span>';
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
  h += '<span class="cats">' + u.categories.map((v, k) => t('cat' + (k ? '' : ' on'), v)).join('') + '<span class="browse">' + t('browse-t', u.browse) + ic('arrow') + '</span></span>';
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

// Scene 1's browser, in window px: a tab strip that fills up, an address bar and one chat page per tab.
export const BROWSER = { w: 1000, h: 960, x0: 88, strip: 840, tabMax: 200 };
export const tabWidth = n => Math.min(BROWSER.tabMax, BROWSER.strip / n);
const tabLeft = (i, n) => BROWSER.x0 + i * tabWidth(n);
function browser(s) {
  const all = s.tabs.map(tab => tab.title).concat(s.more), color = k => (s.tabs[k] || s.tabs[k % s.tabs.length]).color;
  let h = '<span id="tabwin" class="bw"><span class="bw-dots"><i></i><i></i><i></i></span>';
  h += all.map((title, k) => '<span id="tb' + k + '" class="tab"><span id="tb' + k + '-bg" class="tab-bg"></span><i class="fav" style="background:' + color(k) + '">' + esc([...title][0]) + '</i>'
    + '<span class="tab-t" data-layout-allow-occlusion data-layout-allow-overflow>' + esc(title) + '</span></span>').join('');
  h += '<span id="tbym" class="tab ym"><span class="tab-bg" style="opacity:1"></span>' + ic('brand', 'ym-ic') + '<span class="tab-t" data-layout-allow-occlusion>' + esc(s.ymTab) + '</span></span>';
  h += '<span id="tnew" class="tnew">+</span>';
  h += '<span class="bar"><span class="navs">' + ic('arrow', 'back') + ic('arrow') + ic('sparkle') + '</span><span class="omni">' + ic('lock', 'omni-lock')
    + s.tabs.map((tab, k) => '<span id="url' + k + '" class="omni-t" data-layout-allow-occlusion>' + esc(tab.url) + '</span>').join('') + '</span></span>';
  h += s.tabs.map((tab, k) => {
    const widths = [86, 92, 70, 88, 54];
    return '<span id="pg' + k + '" class="pg"><span class="pg-head"><i class="fav big" style="background:' + tab.color + '">' + esc([...tab.title][0]) + '</i>' + t('pg-name', tab.title) + '</span>'
      + '<span id="pb' + k + '" class="bubble">' + t('bubble-t', tab.prompt) + '</span>'
      + '<span class="reply"><i class="fav big" style="background:' + tab.color + '">' + esc([...tab.title][0]) + '</i>'
      + widths.map((w, j) => '<i id="pr' + k + '-' + j + '" class="rl" style="width:' + (w - (k * 7 + j * 3) % 18) + '%"></i>').join('') + '</span>'
      + '<span class="pc">' + t('pc-ph', (s.placeholder || 'Message') + ' ' + tab.title + '…', 'pc' + k + '-ph') + (k ? '' : t('pc-ty typed', tab.prompt, 'pc0-ty')) + '</span></span>';
  }).join('');
  h += '<span id="tcur" class="cursor"></span><span id="tring" class="ring"></span></span>';
  return h;
}

export function build(input = readConfig(), { write = true } = {}) {
  const config = normalizeConfig(input), [s1, s2, s3] = config.scenes;
  const narration = new Narration(root, config.voice);
  const anims = [], caps = [];
  const anim = (at, sel, kind, extra = {}) => anims.push({ t: Number(Math.max(0, at).toFixed(3)), sel, kind, ...extra });

  // Scene 1: one tab per line, then the pile-up on the last line.
  const pages = s1.tabs.length, total = pages + s1.more.length;
  let shown = s1.say.length, active = 0;
  const visible = () => shown;
  const layout = (at, d = 0.22) => {
    for (let k = 0; k < shown; k++) anim(at, '#tb' + k, 'tab', { left: tabLeft(k, shown), width: tabWidth(shown), d });
    anim(at, '#tnew', 'tab', { left: tabLeft(shown, shown) + 6, d });
  };
  const click = (k, at) => {
    const n = visible(), x = tabLeft(k, n) + tabWidth(n) * 0.5, y = 28;
    anim(at - 0.3, '#tcur', 'cur', { x, y, d: 0.27 });
    anim(at, '#tring', 'ring', { x, y }); narration.sound('click', at, 0.9);
    anim(at, '#tb' + active + '-bg', 'off'); anim(at, '#tb' + k + '-bg', 'on');
    anim(at, '#pg' + active, 'off'); anim(at, '#url' + active, 'off'); anim(at, '#pg' + k, 'on'); anim(at, '#url' + k, 'on');
    for (let j = 0; j < 5; j++) anim(at + 0.15 + j * 0.12, '#pr' + k + '-' + j, 'stream');
    active = k;
  };
  // Start: the first tabs open, the first page showing.
  for (let k = 0; k < shown; k++) anim(0, '#tb' + k, 'tab', { left: tabLeft(k, shown), width: tabWidth(shown), opacity: 1, d: 0 });
  anim(0, '#tnew', 'tab', { left: tabLeft(shown, shown) + 6, d: 0 });
  for (const sel of ['#tb0-bg', '#pg0', '#url0']) anim(0, sel, 'on', { d: 0 });
  anim(0, '#tcur', 'cur', { x: 620, y: 830 });
  anim(0, '#cam', 'cam', { rect: { x: 0, y: 0, w: BROWSER.w, h: BROWSER.h }, zoom: 1.2 });
  narration.wait(0.5);
  const said1 = s1.say.map(l => narration.say(l, { scene: 0 }));
  said1.forEach((line, i) => {
    if (i === 0) {
      // The first tab: the prompt is typed and sent.
      const typing = Math.min(1.1, Math.max(0.6, line.seconds * 0.6));
      anim(line.start, '#pc0-ph', 'off'); anim(line.start, '#pc0-ty', 'type', { d: typing, n: [...s1.tabs[0].prompt].length }); narration.sound('type', line.start, 0.5);
      anim(line.start + typing + 0.1, '#pc0-ty', 'off'); anim(line.start + typing + 0.1, '#pc0-ph', 'on'); anim(line.start + typing + 0.1, '#pb0', 'pop');
      for (let j = 0; j < 5; j++) anim(line.start + typing + 0.3 + j * 0.12, '#pr0-' + j, 'stream');
    } else if (i < said1.length - 1) click(i, line.start);
    else {
      // The pile-up: the rest of the pages open as new tabs and get clicked, then the extra tabs keep coming.
      const step = Math.min(0.45, (line.seconds - 0.3) / Math.max(1, total - shown + 1));
      let at = line.start - 0.1;
      anim(at, '#cam', 'cam', { rect: { x: 40, y: 0, w: 920, h: 700 }, zoom: 1.2, d: 1.2 });
      for (let k = i; k < total; k++) {
        if (k >= shown) { anim(at, '#tb' + k, 'tab', { left: tabLeft(k, k + 1), width: 0, d: 0 }); shown = k + 1; layout(at); anim(at, '#tb' + k, 'show'); narration.sound('tick', at, 0.5); }
        if (k < pages) click(k, at + 0.18);
        at += k < pages ? step : step * 0.55;
      }
    }
  });
  narration.wait(0.35);

  // Scene 2: the tabs fold into one YouMind tab, the page becomes YouMind, and the model menu opens.
  const fold = narration.t;
  for (let k = 0; k < total; k++) anim(fold, '#tb' + k, 'tab', { left: BROWSER.x0, width: tabWidth(1), opacity: 0, d: 0.4 });
  anim(fold, '#tnew', 'tab', { left: tabLeft(1, 1) + 6, d: 0.4 }); narration.sound('whoosh', fold, 0.6);
  anim(fold + 0.3, '#tbym', 'show');
  anim(fold + 0.55, '#tabwin', 'off', { d: 0.35 }); anim(fold + 0.55, '#win', 'on', { d: 0.35 });
  anim(fold + 0.55, '#cam', 'cam', { targets: ['#win'], zoom: 1, d: 0.55 });
  anim(fold + 0.5, '#cursor', 'cur', { target: '#composer', fx: 0.35, fy: 0.62 });
  narration.wait(0.45);
  const said2 = s2.say.map(l => narration.say(l, { scene: 1 }));
  const A = said2[0].start, B = said2.at(-1).end, menu = ['#autobtn', '#menuA'];
  anim(A + 1.0, '#cam', 'cam', { targets: ['#composer'], zoom: 1.5, d: 0.7 });
  anim(A + 1.3, '#cursor', 'cur', { target: '#autobtn', fx: 0.45, d: 0.5 });
  const opened = A + 1.9;
  anim(opened, '#ring', 'ring', { target: '#autobtn', fx: 0.45 }); narration.sound('click', opened, 0.9);
  anim(opened, '#autobtn-bg', 'on'); anim(opened + 0.05, '#menuA', 'open');
  anim(opened + 0.1, '#cam', 'cam', { targets: menu, zoom: 2.2, d: 0.6 });
  const rows = s2.menu.models.length, R0 = opened + 0.75, more = Math.max(R0 + rows * 0.16, B - 1.2), gap = (more - 0.3 - R0) / rows;
  for (let k = 0; k < rows; k++) {
    const at = R0 + k * gap, target = '#mr' + k, scroll = { list: '#mlist', view: '#mview' };
    anim(at - 0.05, '#mlist', 'scroll', { view: '#mview', target, d: Math.min(0.3, gap) });
    anim(at - 0.05, '#cursor', 'cur', { target, fx: 0.62, scroll, d: Math.min(0.25, gap * 0.9) });
    if (k) anim(at, '#mr' + (k - 1) + '-h', 'off');
    anim(at, target + '-h', 'on'); narration.sound('tick', at, 0.35);
  }
  anim(more - 0.25, '#mlist', 'scroll', { view: '#mview', target: '#mmore', d: 0.25 });
  anim(more - 0.25, '#cursor', 'cur', { target: '#mmore', fx: 0.4, scroll: { list: '#mlist', view: '#mview' }, d: 0.25 });
  anim(more, '#mr' + (rows - 1) + '-h', 'off'); anim(more, '#mmore-h', 'on');
  anim(more, '#ring', 'ring', { target: '#mmore', fx: 0.4, scroll: { list: '#mlist', view: '#mview' } }); narration.sound('click', more, 0.9);
  anim(more + 0.05, '#sub', 'open');
  anim(more + 0.1, '#cam', 'cam', { targets: [...menu, '#sub'], zoom: 2.2, d: 0.5 });
  narration.t = Math.max(narration.t, more + 1.1, B + 0.7);
  const cut = narration.t;

  // Scene 3: the end card.
  narration.wait(0.3);
  const said3 = s3.say.map(l => narration.say(l, { scene: 2 }));
  narration.sound('ding', cut + 0.15, 0.6);
  const duration = Number(Math.max(cut + 2.8, (said3.at(-1)?.end || 0) + 0.9).toFixed(3));
  anim(cut + 0.1, '#end-mark', 'pop'); anim(cut + 0.35, '#end-t', 'rise');

  // Captions: one per spoken line, each until the next line or the end of its scene.
  const ends = [said2[0].start, cut, duration];
  narration.spoken.forEach((entry, i) => {
    const next = narration.spoken[i + 1], end = next && next.scene === entry.scene ? next.start : ends[entry.scene];
    const c = caption('cap' + i, entry);
    caps.push({ id: 'cap' + i, start: entry.start, end, html: c.html, reveals: c.reveals });
  });
  anim(0.15, '#pov-t', 'rise');

  if (narration.pending.length) { synthesize(root, config.voice, narration.pending); return build(input, { write }); }
  const mix = mixdown(narration, duration, { sfx: config.sfx, music: config.music });
  anims.sort((a, b) => a.t - b.t);
  const plan = { duration, anims, reveals: caps.flatMap(c => c.reveals) };
  const stageHtml = '<span id="view"><span id="cam">' + browser({ ...s1, ymTab: s2.tab || s2.ui.brand }) + stage({ url: s2.url, ui: s2.ui, menu: s2.menu }) + '</span></span>';
  const clips = [
    '    <div id="stage" class="clip" data-start="0" data-duration="' + fixed(cut) + '" data-track-index="1">' + stageHtml + '</div>',
    '    <div id="pov" class="clip" data-start="0" data-duration="' + fixed(cut) + '" data-track-index="2"><span id="pov-t" class="pov-t"><span>' + marked(config.pov, 'hl') + '</span></span></div>',
    '    <div id="end" class="clip" data-start="' + fixed(cut) + '" data-duration="' + fixed(duration - cut) + '" data-track-index="1"><span id="end-mark" class="end-mark">' + ic('brand', 'end-ic') + '<span class="end-brand">' + esc(s3.brand) + '</span></span>'
      + '<span id="end-t" class="end-t">' + marked(s3.text, 'hl') + '</span></div>',
    ...caps.map(c => '    <div id="' + c.id + '" class="cap clip" data-start="' + fixed(c.start) + '" data-duration="' + fixed(c.end - c.start) + '" data-track-index="3">' + c.html + '</div>')
  ];
  const c = config.colors;
  const tokens = {
    LANG: config.lang, DURATION: fixed(duration), PLAN: JSON.stringify(plan), ICONS: iconCss(),
    ACCENT: c.accent, HIGHLIGHT: c.highlight, BG: c.bg, FRAME: c.frame, CLIPS: clips.join('\n'),
    AUDIO: mix ? '<audio id="soundtrack" class="clip" src="' + esc(mix) + '" data-start="0" data-duration="' + fixed(duration) + '" data-track-index="5" data-volume="1" preload="auto"></audio>' : ''
  };
  const html = fs.readFileSync(path.join(root, 'scripts/pov-tabs.html'), 'utf8').replace(/\{\{([A-Z0-9_]+)\}\}/g, (_, name) => {
    if (!(name in tokens)) throw new Error('Unknown template field ' + name); return String(tokens[name]);
  });
  const metadata = { duration, width: 1080, height: 1920, lang: config.lang, cut, lines: narration.spoken.length, tabs: total, soundtrack: mix };
  if (!write) return { config, metadata, html, plan };
  fs.mkdirSync(path.join(root, 'assets/vendor'), { recursive: true });
  fs.copyFileSync(require.resolve('gsap/dist/gsap.min.js'), path.join(root, 'assets/vendor/gsap.min.js'));
  fs.writeFileSync(path.join(root, 'index.html.tmp'), html);
  fs.renameSync(path.join(root, 'index.html.tmp'), path.join(root, 'index.html'));
  console.log('Built pov-tabs (' + config.lang + '): ' + duration.toFixed(2) + 's, ' + total + ' tabs, ' + narration.spoken.length + ' voice lines.');
  return { config, metadata, html, plan };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values, positionals } = parseArgs({ allowPositionals: true, options: { config: { type: 'string' } } });
    if ((positionals[0] || 'build') !== 'build') throw new Error('Usage: node scripts/build.mjs [build] [--config file.json]');
    build(readConfig(values.config ? path.resolve(values.config) : undefined));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
