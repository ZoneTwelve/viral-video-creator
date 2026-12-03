#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const require = createRequire(path.join(root, 'package.json'));
export const tones = ['light', 'dark'];
const imageTypes = ['.png', '.jpg', '.jpeg', '.webp', '.svg'], audioTypes = ['.mp3', '.m4a', '.wav', '.aac', '.aiff', '.mp4', '.mov'];
const defaults = {
  colors: { accent: '#F9D3C3' }, music: { file: '', volume: 0.5 }, sfx: true,
  hook: { title: 'The structure behind every great {subject}', note: '' }, stages: [], end: {}
};
// The strip sits under the window, as wide as it; blocks share that width in proportion to their seconds (see BREAKDOWN.md).
export const strip = { left: 48, width: 984, gap: 12, height: 280 };
// Average glyph width of Inter in em, used to size text at build time so the result does not depend on font loading.
const EM = 0.58;
export const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const fixed = value => Number(value).toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
const hex = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
const hash = value => createHash('sha1').update(JSON.stringify(value)).digest('hex').slice(0, 16);
const pad2 = n => String(n).padStart(2, '0');
const longest = value => Math.max(...value.trim().split(/\s+/).map(w => w.length));
const fit = (value, width, max) => Math.min(max, Math.floor(width / (longest(value) * EM)));

// 24×24 line icons, drawn for this template.
const glyphs = {
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M14.8 9.4c-.5-1-1.5-1.6-2.8-1.6-1.700 0-2.900.9-2.900 2.100 0 2.900 5.900 1.400 5.900 4.300 0 1.200-1.300 2.100-3 2.100-1.400 0-2.500-.6-3-1.700M12 6v1.800M12 16.300V18"/>',
  doc: '<path d="M14 3H6v18h12V7zM14 3v4h4M9 12h6M9 16h6"/>',
  rocket: '<path d="M12 2.500c3.200 2.400 4.800 5.700 4.800 9.500v4H7.200v-4c0-3.800 1.600-7.100 4.800-9.500zM7.200 13.500L4 17v3.200l3.200-1.700M16.800 13.500L20 17v3.200l-3.200-1.700M10 19l2 2.800 2-2.800"/><circle cx="12" cy="9.500" r="1.800"/>',
  chart: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
  people: '<circle cx="9" cy="8" r="3.200"/><path d="M2.500 20c0-3.600 2.900-6 6.500-6s6.500 2.400 6.500 6"/><circle cx="17.500" cy="9" r="2.400"/><path d="M17.800 14.200c2.300.5 3.700 2.400 3.700 5"/>',
  star: '<path d="M12 3l2.700 5.600 6.100.8-4.500 4.300 1.100 6.100L12 16.900l-5.400 2.900 1.100-6.100L3.200 9.400l6.100-.8z"/>',
  megaphone: '<path d="M4 10v4h3l8 4.500v-13L7 10zM18.500 9.500a3.500 3.500 0 0 1 0 5M8 14.500l1.200 5h2.300l-1-4.300"/>',
  code: '<path d="M8.500 7l-5 5 5 5M15.500 7l5 5-5 5M13.500 4.500l-3 15"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.800 2.600 4 5.600 4 9s-1.200 6.400-4 9c-2.800-2.600-4-5.600-4-9s1.200-6.400 4-9z"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5zM3 12.500l9 5 9-5M3 16.500l9 5 9-5"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  spark: '<path fill="currentColor" stroke="none" d="M11 2.500l2 5.900 5.900 2-5.900 2-2 5.900-2-5.900-5.900-2 5.900-2zM18.600 14.600l.9 2.400 2.400.9-2.400.9-.9 2.400-.9-2.400-2.400-.9 2.400-.9z"/>',
  heart: '<path d="M12 20.500s-7.200-4.400-9.100-8.900C1.600 8.400 3.600 5.200 6.800 5.200c1.900 0 3.300 1 4.200 2.400.9-1.400 2.300-2.400 4.200-2.400 3.200 0 5.200 3.200 3.900 6.400-1.900 4.500-7.100 8.900-7.100 8.900z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>'
};
export const glyphNames = Object.keys(glyphs);
// Icons are background images (a data-URI SVG), so scenes stay flat inline markup.
const svgUrl = body => "url('data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" ${body}</svg>`).replaceAll("'", '%27') + "')";
const glyph = (name, color) => `<span class="glyph" style="background-image:${svgUrl(`viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${glyphs[name].replaceAll('currentColor', color)}`)}"></span>`;

export function asset(relative) {
  if (typeof relative !== 'string' || !relative || path.isAbsolute(relative)) throw new Error('Paths must be relative to templates/structure-behind: ' + relative);
  const resolved = fs.realpathSync(path.resolve(root, relative));
  if (!resolved.startsWith(root + path.sep)) throw new Error('Path leaves the template folder: ' + relative);
  return resolved;
}

const text = (value, where, max) => {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error(`${where} must be text up to ${max} characters.`);
  return value.trim();
};
const number = (value, where, min, max) => {
  if (!Number.isFinite(value) || value < min || value > max) throw new Error(`${where} must be a number from ${min} to ${max}.`);
  return value;
};
// Reading time: a short base plus a little per character, so longer cards hold longer and get wider blocks.
const readTime = (...parts) => Math.round(Math.min(6, Math.max(3, 1.6 + parts.join(' ').length * 0.03)) * 10) / 10;

export function readConfig(file = path.join(root, 'template.json')) { return normalizeConfig(JSON.parse(fs.readFileSync(file, 'utf8'))); }
export function normalizeConfig(input) {
  if (!input || typeof input !== 'object') throw new Error('template.json must be an object.');
  const c = { ...defaults, ...input, colors: { ...defaults.colors, ...input.colors }, music: { ...defaults.music, ...input.music }, hook: { ...defaults.hook, ...input.hook }, end: { ...input.end } };
  c.subject = text(c.subject, 'subject', 28);
  for (const [name, value] of Object.entries(c.colors)) if (!hex(value)) throw new Error('colors.' + name + ' must be #RRGGBB.');
  if (c.music.file && !audioTypes.includes(path.extname(c.music.file).toLowerCase())) throw new Error('music.file must be an audio file, or empty for no music.');
  number(c.music.volume, 'music.volume', 0, 2);
  if (typeof c.sfx !== 'boolean') throw new Error('sfx must be true or false.');

  if (!Array.isArray(c.stages) || c.stages.length < 3 || c.stages.length > 8) throw new Error('stages must be a list of 3–8 stages.');
  c.stages = c.stages.map((input, i) => {
    const where = `stages[${i}]`;
    if (!input || typeof input !== 'object') throw new Error(where + ' must be { name, line, ... }.');
    const s = { tone: 'light', ...input };
    s.name = text(s.name, where + '.name', 20);
    s.label = text(s.label ?? s.name, where + '.label', 20);
    s.line = text(s.line, where + '.line', 90);
    for (const [key, max] of [['when', 22], ['example', 44]]) if (s[key] !== undefined) s[key] = text(s[key], `${where}.${key}`, max);
    if (s.icon !== undefined && !(s.icon in glyphs)) throw new Error(`${where}.icon must be one of ${glyphNames.join(', ')}.`);
    if (!tones.includes(s.tone)) throw new Error(`${where}.tone must be one of ${tones.join(', ')}.`);
    s.seconds = number(s.seconds ?? readTime(s.name, s.line, s.example ?? ''), where + '.seconds', 2, 10);
    return s;
  });

  c.hook.title = text(c.hook.title, 'hook.title', 60);
  if (c.hook.title.split('{subject}').length !== 2) throw new Error('hook.title must contain {subject} once, e.g. "The structure behind every great {subject}".');
  c.hook.note = c.hook.note ? text(c.hook.note, 'hook.note', 44).replaceAll('%n', c.stages.length) : '';
  c.hook.seconds = number(c.hook.seconds ?? 3, 'hook.seconds', 2, 8);

  c.end.brand = text(c.end.brand, 'end.brand', 20);
  if (c.end.line !== undefined) c.end.line = text(c.end.line, 'end.line', 60);
  if (c.end.logo && (typeof c.end.logo !== 'string' || !imageTypes.includes(path.extname(c.end.logo).toLowerCase()))) throw new Error('end.logo must be an image (.png, .jpg, .webp or .svg).');
  if (!Array.isArray(c.end.contact) || !c.end.contact.length || c.end.contact.length > 3) throw new Error('end.contact must be a list of 1–3 lines (a link, a handle, an address).');
  c.end.contact = c.end.contact.map((line, i) => text(line, `end.contact[${i}]`, 48));
  c.end.seconds = number(c.end.seconds ?? 4, 'end.seconds', 2, 10);
  return c;
}

// Hook, one scene per stage, end card: back to back. Each stage owns a block whose width is its share of the stage time.
export function timeline(config) {
  let t = 0, x = strip.left;
  const span = (kind, seconds, extra = {}) => { const out = { kind, ...extra, start: t, end: t + seconds, duration: seconds }; t = out.end; return out; };
  const total = config.stages.reduce((sum, s) => sum + s.seconds, 0), usable = strip.width - strip.gap * (config.stages.length - 1);
  const scenes = [span('hook', config.hook.seconds)];
  config.stages.forEach((s, i) => {
    const width = usable * s.seconds / total;
    if (width < 56) throw new Error(`stages[${i}] (${s.name}) is too short next to the others: its block would be ${Math.round(width)} px wide. Give it more seconds or shorten the longest stage.`);
    scenes.push(span('stage', s.seconds, { ...s, index: i, left: x, width }));
    x += width + strip.gap;
  });
  scenes.push(span('end', config.end.seconds));
  const blocks = scenes.filter(s => s.kind === 'stage');
  // Labels read left to right when every one fits its block at a legible size; otherwise the whole strip turns them on their side.
  const across = Math.min(34, ...blocks.map(b => fit(b.label, b.width - 20, 34)));
  const upright = Math.min(34, ...blocks.map(b => Math.floor((strip.height - 36) / (b.label.length * EM))), ...blocks.map(b => Math.floor((b.width - 12) / 1.25)));
  const labels = across >= 26 ? { vertical: false, size: across } : { vertical: true, size: upright };
  return { scenes, duration: t, labels };
}

export function build(input = readConfig(), { write = true } = {}) {
  const config = normalizeConfig(input);
  const { scenes, duration, labels } = timeline(config);
  const stages = scenes.filter(s => s.kind === 'stage'), n = stages.length;
  const anims = [], effects = [], html = [];
  const A = (k, s, t, extra = {}) => anims.push({ k, s, t: Number(Math.max(0, t).toFixed(3)), ...extra });
  // Words appear one at a time; each is its own box so a hyphenated word never splits across lines.
  const words = (id, value, t, step = 0.11) => value.split(/\s+/).map((word, j) => {
    A('word', `#${id}-${j}`, t + j * step);
    return `<span id="${id}-${j}" class="w">${esc(word)}</span>`;
  }).join(' ');
  const [lead, tail] = config.hook.title.split('{subject}').map(part => part.trim());

  for (const [i, s] of scenes.entries()) {
    const t0 = s.start, d = s.duration, id = `sc-${i}`;
    let inner = '', cls = s.kind;
    if (s.kind === 'hook') {
      const leadWords = lead ? lead.split(/\s+/).length : 0, subjectAt = t0 + 0.25 + leadWords * 0.11 + 0.1;
      inner = (lead ? `<span class="h-lead">${words(`hl-${i}`, lead, t0 + 0.25)}</span>` : '')
        + `<span class="h-subject" style="font-size:${fit(config.subject, 840, 124)}px"><span class="mark" id="hm-${i}"></span>${words(`hs-${i}`, config.subject, subjectAt, 0.16)}</span>`
        + (tail ? `<span class="h-lead">${words(`ht-${i}`, tail, subjectAt + 0.4)}</span>` : '')
        + (config.hook.note ? `<span class="h-note" id="hn-${i}">${esc(config.hook.note)}</span>` : '');
      A('fill', `#hm-${i}`, subjectAt + 0.25, { d: 0.5 });
      if (config.hook.note) A('rise', `#hn-${i}`, subjectAt + 0.7, { y: 20 });
      // The empty structure assembles under the title, then the playhead drops onto its start.
      stages.forEach((b, k) => A('pop', `#blk-${k}`, t0 + 0.5 + k * Math.min(0.12, 1.2 / n)));
      A('wipe', '#ruler', t0 + 0.6, { d: 1 });
      A('rise', '#playhead-fade', s.end - 0.45, { y: -24, d: 0.35 });
      A('show', '#header', s.end - 0.25, { d: 0.4 });
    }
    if (s.kind === 'stage') {
      const k = s.index, dark = s.tone === 'dark', ink = dark ? '#FFFFFF' : '#111111';
      cls += dark ? ' dark' : '';
      const nameAt = t0 + 0.3, lineAt = nameAt + s.name.split(/\s+/).length * 0.11 + 0.2;
      inner = `<span class="inner" id="in-${i}"><span class="s-top"><span class="s-num"><b>${pad2(k + 1)}</b> / ${pad2(n)}</span>${s.when ? `<span class="s-when">${esc(s.when)}</span>` : ''}</span>`
        + `<span class="s-tile" id="ti-${i}">${s.icon ? glyph(s.icon, '#111111') : `<span class="s-digit">${k + 1}</span>`}</span>`
        + `<span class="s-name" style="font-size:${fit(s.name, 840, 124)}px">${words(`sn-${i}`, s.name, nameAt)}</span>`
        + `<span class="s-line" id="sl-${i}">${esc(s.line)}</span>`
        + (s.example ? `<span class="s-example" id="se-${i}" style="font-size:${Math.min(36, Math.floor(780 / (s.example.length * EM * 0.92)))}px">${glyph('spark', ink)}<span>${esc(s.example)}</span></span>`
          // Without an example the card's lower half is empty, so the stage number fills it as a watermark.
          : `<span class="s-ghost" id="sg-${i}">${pad2(k + 1)}</span>`) + '</span>';
      A('rise', `#${id} .s-top`, t0 + 0.1, { y: 16 });
      A('pop', `#ti-${i}`, t0 + 0.15);
      A('rise', `#sl-${i}`, lineAt, { y: 22 });
      A(s.example ? 'wipe' : 'show', `#${s.example ? 'se' : 'sg'}-${i}`, lineAt + 0.45, { d: 0.55 });
      A('camera', `#in-${i}`, t0, { scale: 1.035, d });
      // Its block lights while the playhead crosses it, then goes back to grey.
      A('block', `#blk-${k}`, t0, { on: true });
      A('block', `#blk-${k}`, s.end - 0.2, { on: false });
      A('travel', '#playhead', t0, { from: s.left, to: k === n - 1 ? s.left + s.width : stages[k + 1].left, d });
      A('pill', `#pill-${k}`, t0, { off: k === n - 1 ? null : s.end });
      effects.push({ name: 'tick', at: t0 });
    }
    if (s.kind === 'end') {
      const e = config.end;
      if (e.logo) asset(e.logo);
      const contact = e.contact.map((line, j) => {
        A('rise', `#ec-${i}-${j}`, t0 + 1.0 + j * 0.15, { y: 18 });
        return `<span class="e-contact" id="ec-${i}-${j}" style="font-size:${Math.min(38, Math.floor(790 / (line.length * EM)))}px">${esc(line)}</span>`;
      }).join('');
      inner = `<span class="inner" id="in-${i}">` + (e.logo ? `<span class="e-logo" id="eg-${i}" style="background-image:url('${esc(e.logo)}')"></span>` : '')
        + `<span class="e-brand" style="font-size:${Math.min(168, Math.floor(820 / (e.brand.length * EM)))}px">${words(`eb-${i}`, e.brand, t0 + 0.3)}</span>`
        + (e.line ? `<span class="e-line" id="el-${i}">${esc(e.line)}</span>` : '') + `<span class="e-contacts">${contact}</span></span>`;
      if (e.logo) A('pop', `#eg-${i}`, t0 + 0.15);
      if (e.line) A('rise', `#el-${i}`, t0 + 0.65, { y: 20 });
      A('camera', `#in-${i}`, t0, { scale: 1.03, d });
      // The whole structure lights up, left to right, under the brand.
      stages.forEach((b, k) => A('block', `#blk-${k}`, t0 + 0.2 + k * 0.07, { on: true }));
      effects.push({ name: 'hit', at: t0 + 0.05 });
    }
    html.push(`    <div id="${id}" class="scene clip ${cls}" data-start="${fixed(t0)}" data-duration="${fixed(d)}" data-track-index="${2 + i % 2}">${inner}</div>`);
    A('show', `#${id}`, t0, { d: i ? 0.25 : 0.01 });
    if (i < scenes.length - 1) A('hide', `#${id}`, s.end - 0.2, { d: 0.2 });
  }

  const blocks = stages.map((b, k) => `<span class="blk" id="blk-${k}" style="left:${(b.left - strip.left).toFixed(1)}px;width:${b.width.toFixed(1)}px"><span class="lbl">${esc(b.label)}</span></span>`).join('');
  // A pill hangs to the right of the playhead, as in the reference, and flips to the left where it would leave the frame.
  const pills = stages.map((b, k) => `<span class="pill${(k === n - 1 ? b.left + b.width : stages[k + 1].left) > 900 ? ' flip' : ''}" id="pill-${k}">${pad2(k + 1)} / ${pad2(n)}</span>`).join('');
  const header = (lead ? esc(lead) + ' ' : '') + `<b>${esc(config.subject)}</b>` + (tail ? ' ' + esc(tail) : '');
  const soundtrack = mixdown(config, effects, duration, write);
  const plan = { duration: Number(duration.toFixed(3)), accent: config.colors.accent, anims };
  const tokens = {
    DURATION: fixed(duration), ACCENT: config.colors.accent, HEADER: header, SCENES: html.join('\n'), BLOCKS: blocks, PILLS: pills,
    STRIP_CLASS: labels.vertical ? 'vertical' : 'across', LABEL_SIZE: labels.size, PLAYHEAD_X: fixed(strip.left),
    AUDIO: soundtrack ? `<audio id="soundtrack" class="clip" src="${esc(soundtrack)}" data-start="0" data-duration="${fixed(duration)}" data-track-index="5" data-volume="1" preload="auto"></audio>` : '',
    PLAN: JSON.stringify(plan)
  };
  const page = fs.readFileSync(path.join(root, 'scripts/structure-behind.html'), 'utf8').replace(/\{\{([A-Z_]+)\}\}/g, (_, name) => {
    if (!(name in tokens)) throw new Error('Unknown template field ' + name); return String(tokens[name]);
  });
  const metadata = { duration, width: 1080, height: 1920, labels, effects, soundtrack,
    scenes: scenes.map(({ kind, name, start, end, left, width }) => ({ kind, ...(name ? { name, left, width } : {}), start, end })) };
  if (!write) return { config, metadata, html: page };
  fs.mkdirSync(path.join(root, 'assets/vendor'), { recursive: true });
  fs.copyFileSync(require.resolve('gsap/dist/gsap.min.js'), path.join(root, 'assets/vendor/gsap.min.js'));
  fs.writeFileSync(path.join(root, 'index.html.tmp'), page);
  fs.renameSync(path.join(root, 'index.html.tmp'), path.join(root, 'index.html'));
  console.log(`Built structure-behind: ${duration.toFixed(2)}s, "${config.subject}", ${n} stages (${stages.map(s => `${s.name} ${s.start.toFixed(1)}s`).join(' → ')}), end card at ${scenes.at(-1).start.toFixed(1)}s, labels ${labels.vertical ? 'on their side' : 'across'} at ${labels.size}px${config.music.file ? ', music ' + config.music.file : ', no music'}.`);
  return { config, metadata, html: page };
}

// Synthesised sounds (nothing to license), generated once into assets/audio/ (gitignored).
const synth = {
  tick: "aevalsrc='0.5*sin(2*PI*1320*t)*exp(-t*70)+0.3*sin(2*PI*660*t)*exp(-t*45)':s=48000:d=0.25",
  hit: "aevalsrc='0.8*sin(2*PI*(62-20*t)*t)*exp(-t*3.2)+0.2*sin(2*PI*124*t)*exp(-t*6)':s=48000:d=1.6,lowpass=f=2400,aecho=0.8:0.6:120|260:0.25|0.15"
};
function generated(name, source, write) {
  const relative = `assets/audio/${name}-${hash(source).slice(0, 8)}.wav`, target = path.join(root, relative);
  if (write && !fs.existsSync(target)) {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const result = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', source, '-ac', '2', target + '.tmp.wav']);
    if (result.error || result.status !== 0) throw new Error('ffmpeg could not generate the ' + name + ' sound.');
    fs.renameSync(target + '.tmp.wav', target);
  }
  return relative;
}
// The user's music (looped and faded) and the stage ticks in one file, cached by its inputs. No music and no sfx means no audio at all.
export function mixdown(config, effects, duration, write = true) {
  const parts = [];
  if (config.music.file && config.music.volume > 0) parts.push({ file: config.music.file, at: 0, volume: config.music.volume, music: true });
  if (config.sfx) for (const e of effects) parts.push({ file: generated(e.name, synth[e.name], write), at: e.at, volume: { tick: 0.7, hit: 0.7 }[e.name] });
  if (!parts.length) return null;
  const stamp = file => write ? fs.statSync(asset(file)).mtimeMs : 0;
  const relative = 'assets/audio/mix-' + hash([parts.map(p => [p.file, stamp(p.file), p.at.toFixed(3), p.volume]), duration.toFixed(3)]) + '.m4a';
  const target = path.join(root, relative);
  if (!write || fs.existsSync(target)) return relative;
  const args = ['-v', 'error', '-y'], chains = [], labels = [];
  parts.forEach((p, i) => {
    if (p.music) args.push('-stream_loop', '-1');
    args.push('-i', asset(p.file));
    const ms = Math.round(p.at * 1000), fade = Math.max(0, duration - 1.5).toFixed(3);
    chains.push(`[${i}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${p.volume.toFixed(3)}` + (p.music ? `,atrim=0:${duration.toFixed(3)},afade=t=out:st=${fade}:d=1.5` : `,adelay=${ms}|${ms}`) + `[a${i}]`);
    labels.push(`[a${i}]`);
  });
  chains.push(`${labels.join('')}amix=inputs=${labels.length}:normalize=0:dropout_transition=0,alimiter=limit=0.95,apad,atrim=0:${duration.toFixed(3)}[out]`);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const result = spawnSync('ffmpeg', [...args, '-filter_complex', chains.join(';'), '-map', '[out]', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', target + '.tmp.m4a'], { encoding: 'utf8' });
  if (result.error || result.status !== 0) throw new Error('ffmpeg could not mix the soundtrack. ' + (result.stderr || ''));
  fs.renameSync(target + '.tmp.m4a', target);
  return relative;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values } = parseArgs({ options: { config: { type: 'string' } } });
    build(readConfig(values.config ? path.resolve(values.config) : undefined));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
