#!/usr/bin/env node
// UI Cards: a faceless explainer told with dark product-UI cards, a typed terminal hook and small mono captions.
// Every scene follows its voice lines: a scene's beats are cued to a line ("2") or to a word in it ("2:model").
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import os from 'node:os';
import { imageTypes, audioTypes, videoTypes, esc, fixed, asset as resolve, probe, normalizeVoice, lines, spoken as spokenText, speech, Narration, synthesize, mixdown, revealTimes } from './voiceover.mjs';

export const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const require = createRequire(path.join(root, 'package.json'));
const asset = relative => resolve(root, relative);
export const kinds = ['clones', 'connect', 'phones', 'steps', 'inbox', 'approve', 'twins', 'monitor', 'swap', 'team', 'terminal', 'timeline', 'clock', 'cta'];

const defaults = {
  voice: { speaker: 'Alex', rate: 190, gap: 0.12, volume: 1 },
  music: { file: '', volume: 0.35, bed: true },
  sfx: true,
  colors: { ground: '#F3EADD', accent: '#EF7B63', ok: '#8FD3A8' },
  scenes: []
};

// ---------- config ----------
const hex = /^#[0-9a-f]{6}$/i;
const fail = (where, what) => { throw new Error(where + ' ' + what); };
function str(value, max, where, optional = false) {
  if (optional && (value === undefined || value === '')) return '';
  if (typeof value !== 'string' || !value.trim() || value.length > max) fail(where, 'must be text up to ' + max + ' characters.');
  return value;
}
function image(value, where, optional = false) {
  if (optional && (value === undefined || value === '')) return '';
  if (typeof value !== 'string' || !imageTypes.includes(path.extname(value).toLowerCase())) fail(where, 'must be an image path (.png, .jpg, .webp, .svg) inside the template.');
  asset(value);
  return value;
}
function list(value, min, max, where) {
  if (!Array.isArray(value) || value.length < min || value.length > max) fail(where, 'must list ' + min + '–' + max + ' items.');
  return value;
}
const cueSpec = /^\d+(:[^\s:]+|:end)?$/;
function cue(value, where) {
  if (typeof value === 'number' && value >= 0 && value < 60) return value;
  if (typeof value === 'string' && cueSpec.test(value)) return value;
  fail(where, 'must be a cue: "2" (say line 2 starts), "2:word" (that word is spoken), "2:end", or seconds into the scene.');
}
const app = (a, where, max = 32) => ({ icon: image(a?.icon, where + '.icon'), name: str(a?.name, max, where + '.name') });
// A terminal: frames that clear one another, each typing 1–3 lines ("{…}" sits on the highlight block).
function terminal(value, where, say) {
  return list(value, 1, 8, where).map((f, i) => ({
    at: cue(f.at ?? (i ? undefined : 0), where + '[' + i + '].at'),
    lines: list(f.lines, 1, 3, where + '[' + i + '].lines').map((l, k) => {
      const line = typeof l === 'string' ? { text: l } : l;
      return { text: str(line.text, 34, where + '[' + i + '].lines[' + k + ']'), big: Boolean(line.big) };
    })
  }));
}
const scene = {
  clones: (s, w) => ({
    apps: list(s.apps, 2, 5, w + '.apps').map((a, i) => ({ ...app(a, w + '.apps[' + i + ']'), by: str(a.by, 24, w + '.apps[' + i + '].by'),
      clone: { ...app(a.clone, w + '.apps[' + i + '].clone'), note: str(a.clone.note, 24, w + '.apps[' + i + '].clone.note'), later: str(a.clone.later, 24, w + '.apps[' + i + '].clone.later', true) } })),
    badge: str(s.badge, 16, w + '.badge', true), free: str(s.free, 10, w + '.free', true),
    terminal: terminal(s.terminal, w + '.terminal'),
    cues: { clones: cue(s.cues?.clones ?? '1', w + '.cues.clones'), later: cue(s.cues?.later ?? '1:end', w + '.cues.later'), free: cue(s.cues?.free ?? '1:end', w + '.cues.free') }
  }),
  connect: (s, w) => ({
    pairs: list(s.pairs, 2, 5, w + '.pairs').map((p, i) => [app(p[0], w + '.pairs[' + i + '][0]'), app(p[1], w + '.pairs[' + i + '][1]')]),
    brand: app(s.brand, w + '.brand'), title: str(s.title, 28, w + '.title'),
    providers: list(s.providers, 2, 6, w + '.providers').map((p, i) => app(p, w + '.providers[' + i + ']')),
    pick: (() => { if (!Number.isInteger(s.pick) || s.pick < 0 || s.pick >= s.providers.length) fail(w + '.pick', 'must be the index of a provider.'); return s.pick; })(),
    note: str(s.note, 90, w + '.note', true),
    fields: list(s.fields || [], 0, 2, w + '.fields').map((f, i) => ({ label: str(f.label, 20, w + '.fields[' + i + '].label'), value: str(f.value, 30, w + '.fields[' + i + '].value') })),
    cues: { card: cue(s.cues?.card ?? '1', w + '.cues.card'), pick: cue(s.cues?.pick ?? '2', w + '.cues.pick') }
  }),
  phones: (s, w) => ({
    phones: list(s.phones, 2, 2, w + '.phones').map((p, i) => ({ ...app(p, w + '.phones[' + i + ']'), date: str(p.date, 30, w + '.phones[' + i + '].date', true), greeting: str(p.greeting, 26, w + '.phones[' + i + '].greeting'),
      section: str(p.section, 20, w + '.phones[' + i + '].section', true), rows: list(p.rows, 1, 4, w + '.phones[' + i + '].rows').map((r, k) => str(r, 34, w + '.phones[' + i + '].rows[' + k + ']')) })),
    cues: { second: cue(s.cues?.second ?? '0:end', w + '.cues.second') }
  }),
  steps: (s, w) => ({
    steps: list(s.steps, 2, 5, w + '.steps').map((st, i) => {
      const at = w + '.steps[' + i + ']', g = st.widget || {};
      const types = ['repo', 'icon', 'pill', 'icons', 'app'];
      if (!types.includes(g.type)) fail(at + '.widget.type', 'must be one of ' + types.join(', ') + '.');
      const widget = { type: g.type };
      if (g.type === 'repo') Object.assign(widget, { icon: image(g.icon, at + '.widget.icon'), name: str(g.name, 18, at + '.widget.name'), tag: str(g.tag, 10, at + '.widget.tag', true), done: str(g.done, 12, at + '.widget.done'), button: str(g.button, 8, at + '.widget.button') });
      if (g.type === 'icon') widget.icon = image(g.icon, at + '.widget.icon');
      if (g.type === 'pill') widget.text = str(g.text, 14, at + '.widget.text');
      if (g.type === 'icons') { widget.icons = list(g.icons, 2, 5, at + '.widget.icons').map((p, k) => image(p, at + '.widget.icons[' + k + ']')); widget.pick = Number.isInteger(g.pick) ? g.pick : 0; }
      if (g.type === 'app') Object.assign(widget, { date: str(g.date, 30, at + '.widget.date', true), title: str(g.title, 22, at + '.widget.title'), section: str(g.section, 18, at + '.widget.section', true) });
      return { label: str(st.label, 14, at + '.label'), at: cue(st.at, at + '.at'), widget };
    })
  }),
  inbox: (s, w) => ({
    mascot: image(s.mascot, w + '.mascot', true), title: str(s.title, 28, w + '.title'),
    app: { icon: image(s.app?.icon, w + '.app.icon'), label: str(s.app?.label, 40, w + '.app.label'), done: str(s.app?.done, 14, w + '.app.done') },
    emails: list(s.emails, 3, 7, w + '.emails').map((e, i) => ({ from: str(e.from, 16, w + '.emails[' + i + '].from'), subject: str(e.subject, 44, w + '.emails[' + i + '].subject') })),
    needs: { label: str(s.needs?.label, 16, w + '.needs.label'), items: list(s.needs?.items, 1, 2, w + '.needs.items').map((n, i) => ({ title: str(n.title, 46, w + '.needs.items[' + i + '].title'), note: str(n.note, 40, w + '.needs.items[' + i + '].note', true), action: str(n.action, 12, w + '.needs.items[' + i + '].action', true) })) },
    later: { label: str(s.later?.label, 16, w + '.later.label'), title: str(s.later?.title, 30, w + '.later.title'), note: str(s.later?.note, 50, w + '.later.note', true) },
    cues: { list: cue(s.cues?.list ?? '1', w + '.cues.list'), sort: cue(s.cues?.sort ?? '1:end', w + '.cues.sort') }
  }),
  approve: (s, w) => ({
    mascot: image(s.mascot, w + '.mascot', true), title: str(s.title, 24, w + '.title'), meta: str(s.meta, 30, w + '.meta', true),
    fields: list(s.fields, 0, 3, w + '.fields').map((f, i) => ({ label: str(f.label, 10, w + '.fields[' + i + '].label'), value: str(f.value, 30, w + '.fields[' + i + '].value') })),
    body: list(s.body, 1, 4, w + '.body').map((b, i) => str(b, 34, w + '.body[' + i + ']')),
    refuse: str(s.refuse, 14, w + '.refuse'), allow: str(s.allow, 14, w + '.allow'), always: str(s.always, 20, w + '.always', true), sent: str(s.sent, 14, w + '.sent', true),
    cues: { click: cue(s.cues?.click ?? '1:end', w + '.cues.click') }
  }),
  twins: (s, w) => ({
    apps: list(s.apps, 2, 4, w + '.apps').map((a, i) => app(a, w + '.apps[' + i + ']')),
    clones: list(s.clones, 2, 4, w + '.clones').map((a, i) => app(a, w + '.clones[' + i + ']')),
    signin: { icon: image(s.signin?.icon, w + '.signin.icon', true), brand: str(s.signin?.brand, 20, w + '.signin.brand'), title: str(s.signin?.title, 30, w + '.signin.title'),
      buttons: list(s.signin?.buttons, 1, 2, w + '.signin.buttons').map((b, i) => app(b, w + '.signin.buttons[' + i + ']')) },
    cues: { clones: cue(s.cues?.clones ?? '1', w + '.cues.clones'), signin: cue(s.cues?.signin ?? '1:end', w + '.cues.signin'), click: cue(s.cues?.click ?? '1:end', w + '.cues.click') }
  }),
  monitor: (s, w) => ({
    from: app(s.from, w + '.from'), screen: image(s.screen, w + '.screen'), to: app(s.to, w + '.to'),
    check: { title: str(s.check?.title, 20, w + '.check.title'), note: str(s.check?.note, 60, w + '.check.note', true) },
    orbs: list(s.orbs, 2, 4, w + '.orbs').map((c, i) => { if (!hex.test(c)) fail(w + '.orbs[' + i + ']', 'must be #RRGGBB.'); return c; }),
    cues: { to: cue(s.cues?.to ?? '1', w + '.cues.to'), check: cue(s.cues?.check ?? '1:end', w + '.cues.check'), orbs: cue(s.cues?.orbs ?? '1:end', w + '.cues.orbs'), back: cue(s.cues?.back ?? '2', w + '.cues.back') }
  }),
  swap: (s, w) => ({
    from: app(s.from, w + '.from'), to: app(s.to, w + '.to'),
    browser: { title: str(s.browser?.title, 20, w + '.browser.title'), status: str(s.browser?.status, 30, w + '.browser.status', true), url: str(s.browser?.url, 34, w + '.browser.url'),
      bar: str(s.browser?.bar, 20, w + '.browser.bar'), action: str(s.browser?.action, 18, w + '.browser.action') },
    cues: { to: cue(s.cues?.to ?? '1', w + '.cues.to'), browser: cue(s.cues?.browser ?? '2', w + '.cues.browser'), page: cue(s.cues?.page ?? '3', w + '.cues.page'), click: cue(s.cues?.click ?? '3:end', w + '.cues.click') }
  }),
  team: (s, w) => ({
    logo: image(s.logo, w + '.logo'), brand: str(s.brand, 18, w + '.brand'),
    bots: list(s.bots, 2, 4, w + '.bots').map((b, i) => { if (!hex.test(b.color)) fail(w + '.bots[' + i + '].color', 'must be #RRGGBB.'); return { image: image(b.image, w + '.bots[' + i + '].image'), status: str(b.status, 26, w + '.bots[' + i + '].status'), color: b.color }; }),
    cues: { team: cue(s.cues?.team ?? '1', w + '.cues.team'), status: cue(s.cues?.status ?? '2', w + '.cues.status') }
  }),
  terminal: (s, w) => ({ glow: (() => { const g = s.glow ?? '#7A1E1E'; if (!hex.test(g)) fail(w + '.glow', 'must be #RRGGBB.'); return g; })(), terminal: terminal(s.terminal, w + '.terminal') }),
  timeline: (s, w) => ({
    span: str(s.span, 14, w + '.span', true), max: Number.isFinite(s.max) && s.max > 0 ? s.max : 14,
    rows: list(s.rows, 2, 5, w + '.rows').map((r, i) => ({ date: str(r.date, 8, w + '.rows[' + i + '].date'), icon: image(r.icon, w + '.rows[' + i + '].icon'), clone: image(r.clone, w + '.rows[' + i + '].clone'), days: (() => { if (!Number.isFinite(r.days) || r.days <= 0) fail(w + '.rows[' + i + '].days', 'must be a positive number.'); return r.days; })(), unit: str(r.unit ?? 'days', 8, w + '.rows[' + i + '].unit') })),
    focus: Number.isInteger(s.focus) ? s.focus : -1,
    cues: { bars: cue(s.cues?.bars ?? '1', w + '.cues.bars'), focus: cue(s.cues?.focus ?? '1:end', w + '.cues.focus') }
  }),
  clock: (s, w) => ({
    post: { icon: image(s.post?.icon, w + '.post.icon'), name: str(s.post?.name, 20, w + '.post.name'), handle: str(s.post?.handle, 20, w + '.post.handle', true),
      product: str(s.post?.product, 20, w + '.post.product'), productIcon: image(s.post?.productIcon, w + '.post.productIcon', true), time: str(s.post?.time, 34, w + '.post.time') },
    count: (() => { if (!Number.isInteger(s.count) || s.count < 1 || s.count > 999) fail(w + '.count', 'must be a whole number 1–999.'); return s.count; })(),
    unit: str(s.unit ?? 'min', 6, w + '.unit'),
    repo: { icon: image(s.repo?.icon, w + '.repo.icon'), owner: str(s.repo?.owner, 20, w + '.repo.owner', true), name: str(s.repo?.name, 20, w + '.repo.name'), time: str(s.repo?.time, 40, w + '.repo.time', true) },
    cues: { count: cue(s.cues?.count ?? '0:end', w + '.cues.count'), repo: cue(s.cues?.repo ?? '0:end', w + '.cues.repo') }
  }),
  cta: (s, w) => ({
    terminal: terminal(s.terminal, w + '.terminal'),
    links: list(s.links, 1, 4, w + '.links').map((l, i) => ({ ...app(l, w + '.links[' + i + ']'), owner: str(l.owner, 16, w + '.links[' + i + '].owner', true) })),
    button: str(s.button, 24, w + '.button', true),
    cues: { links: cue(s.cues?.links ?? '1', w + '.cues.links') }
  })
};

// ---------- person slot ----------
// Where the presenter sits, per the reference: a full-width band under the cards (wide), the same band punched in
// (zoom), a rounded window low in the frame (inset), the whole frame (full), or off screen (none). The person layer is
// one full-frame element; a layout is a crop of it (scale + position + clip), so a clip keeps playing across changes.
// box: the visible window; s: scale; face: where the face line lands; cap: caption top; stage: the cards' bottom edge.
export const layouts = {
  wide: { box: [0, 1020, 1080, 1920], s: 1, face: 1330, cap: 946, stage: 910, r: 0, area: '1080×900 band, y 1020–1920' },
  zoom: { box: [0, 1020, 1080, 1920], s: 1.32, face: 1330, cap: 946, stage: 910, r: 0, area: '1080×900 band, y 1020–1920, punched in ×1.32' },
  inset: { box: [60, 1420, 1020, 1990], s: 0.889, face: 1680, cap: 1252, stage: 1216, r: 28, area: '960×500 window, x 60–1020, y 1420–1920' },
  full: { box: [0, 0, 1080, 1920], s: 1, face: null, cap: 1485, stage: null, r: 0, area: '1080×1920, full frame' },
  none: { box: null, cap: 1485, stage: null, area: 'off screen' }
};
const GLIDE = 0.8;
// The person layer's transform and clip for a layout: the clip's face line (faceY) lands on the layout's face line.
export function personGeometry(name, faceY) {
  const L = layouts[name];
  if (!L.box) return null;
  const sc = L.s, y = L.face == null ? 0 : L.face - 960 - (faceY - 960) * sc, [x0, y0, x1, y1] = L.box;
  const lx = ax => 540 + (ax - 540) / sc, ly = ay => 960 + (ay - 960 - y) / sc, r = v => Math.max(0, Math.round(v * 10) / 10);
  return { y: Math.round(y * 10) / 10, scale: sc, clipPath: 'inset(' + r(ly(y0)) + 'px ' + r(1080 - lx(x1)) + 'px ' + r(1920 - ly(y1)) + 'px ' + r(lx(x0)) + 'px round ' + r(L.r / sc) + 'px)' };
}
// Where each scene kind's cards sit (scene px, top and bottom) at full size; with a person on screen they are scaled
// into the space above the caption.
const contentBox = { clones: [250, 1190], connect: [200, 1180], phones: [230, 1150], steps: [250, 1260], inbox: [210, 1170], approve: [220, 1250], twins: [230, 760],
  monitor: [260, 1250], swap: [180, 1330], team: [210, 1230], terminal: [640, 900], timeline: [350, 1130], clock: [230, 1240], cta: [330, 1090] };
export function stageFit(kind, layout) {
  const L = layouts[layout], [top, bottom] = contentBox[kind];
  if (!L.stage) return { y: 0, scale: 1 };
  const k = Math.min(1, (L.stage - 40 - 110) / (bottom - top));
  return { y: Math.round(110 - top * k), scale: Math.round(k * 1000) / 1000 };
}
function personPlan(value, where) {
  const v = value === undefined ? { layout: 'none' } : typeof value === 'string' ? { layout: value } : value;
  const layout = name => { if (!(name in layouts)) fail(where + '.layout', 'must be one of ' + Object.keys(layouts).join(', ') + '.'); return name; };
  return {
    layout: layout(v.layout),
    changes: list(v.changes || [], 0, 4, where + '.changes').map((c, i) => ({ at: cue(c.at, where + '.changes[' + i + '].at'), layout: layout(c.layout) })),
    hints: list(v.hints || [], 0, 4, where + '.hints').map((h, i) => ({ at: cue(h.at, where + '.hints[' + i + '].at'), text: str(h.text, 60, where + '.hints[' + i + '].text') }))
  };
}

export function readConfig(file = path.join(root, 'template.json')) { return normalizeConfig(JSON.parse(fs.readFileSync(file, 'utf8'))); }
export function normalizeConfig(input) {
  if (!input || typeof input !== 'object') throw new Error('template.json must be an object.');
  const c = { ...defaults, ...input, voice: { ...defaults.voice, ...input.voice }, music: { ...defaults.music, ...input.music }, colors: { ...defaults.colors, ...input.colors } };
  const p = input.person || {};
  c.person = { video: p.video || '', faceFocus: p.faceFocus ?? 0.42, character: p.character || '' };
  if (c.person.video && !videoTypes.includes(path.extname(c.person.video).toLowerCase())) throw new Error('person.video must be a video file (.mp4, .mov, .m4v, .webm).');
  if (!Number.isFinite(c.person.faceFocus) || c.person.faceFocus < 0.2 || c.person.faceFocus > 0.8) throw new Error('person.faceFocus must be 0.2–0.8 (the face line as a share of the clip height).');
  if (typeof c.person.character !== 'string' || c.person.character.length > 40) throw new Error('person.character must be a name up to 40 characters.');
  // A person clip's own audio is the voice: the aligner finds every say line in it, as with voice.file.
  if (c.person.video) c.voice = { ...c.voice, file: c.person.video, volume: Number.isFinite(input.voice?.volume) ? input.voice.volume : 1 };
  if (c.voice.file) {
    if (!audioTypes.concat(videoTypes).includes(path.extname(c.voice.file).toLowerCase())) throw new Error('voice.file must be an audio file.');
    if (!Number.isFinite(c.voice.volume) || c.voice.volume < 0 || c.voice.volume > 3) throw new Error('voice.volume must be 0–3.');
  } else normalizeVoice(c.voice);
  if (c.music.file && !audioTypes.concat(videoTypes).includes(path.extname(c.music.file).toLowerCase())) throw new Error('music.file must be an audio file.');
  if (!Number.isFinite(c.music.volume) || c.music.volume < 0 || c.music.volume > 1) throw new Error('music.volume must be 0–1.');
  if (typeof c.sfx !== 'boolean') throw new Error('sfx must be true or false.');
  for (const color of Object.values(c.colors)) if (!hex.test(color)) throw new Error('Colours must be #RRGGBB: ' + color);
  if (!Array.isArray(c.scenes) || c.scenes.length < 1 || c.scenes.length > 24) throw new Error('scenes must list 1–24 scenes.');
  c.scenes = c.scenes.map((s, i) => {
    const at = 'scenes[' + i + ']';
    if (!s || !kinds.includes(s.kind)) throw new Error(at + '.kind must be one of ' + kinds.join(', ') + '.');
    const say = lines(s.say, at + '.say');
    return { kind: s.kind, say, captions: s.captions !== false, person: personPlan(s.person, at + '.person'), ...scene[s.kind](s, at) };
  });
  return c;
}

// ---------- voice ----------
// Caption words, scene cuts and word cues come from the repo's forced aligner (tools/forced-aligner) run on the
// generated (or recorded) voice. Its words are cached as assets/voice/align-<hash>.words.json and baked into index.html.
const repo = path.resolve(root, '../..');
const sha = value => createHash('sha1').update(JSON.stringify(value)).digest('hex').slice(0, 16);
const alignLanguage = (voice, texts) => {
  const l = (voice.language || 'auto').toLowerCase();
  if (l !== 'auto') return l[0].toUpperCase() + l.slice(1);
  return texts.some(t => /[぀-ヿ]/.test(t)) ? 'Japanese' : texts.some(t => /[㐀-鿿]/.test(t)) ? 'Chinese' : 'English';
};
function runAligner(media, texts, language, base) {
  const python = path.join(repo, '.cache/aligner-venv/bin/python'), model = path.join(repo, '.cache/models/qwen3-forced-aligner-8bit');
  if (!fs.existsSync(python)) throw new Error('Caption timing needs the forced aligner: run pnpm setup:aligner.');
  if (!fs.existsSync(path.join(model, 'model.safetensors'))) throw new Error('Caption timing needs the aligner model: run pnpm download:aligner.');
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-cards-align-'));
  try {
    fs.writeFileSync(path.join(work, 'lines.txt'), texts.join('\n') + '\n');
    console.log('Aligning ' + texts.length + ' voice lines with tools/forced-aligner…');
    const result = spawnSync(python, [path.join(repo, 'tools/forced-aligner/align.py'), '--ffmpeg', 'ffmpeg', '--model', model, '--language', language,
      '--media', media, '--transcript', path.join(work, 'lines.txt'), '--output', path.join(root, base + '.srt')], { stdio: 'inherit', env: { ...process.env, HF_HUB_OFFLINE: '1', PYTHONDONTWRITEBYTECODE: '1' } });
    if (result.error || result.status !== 0) throw new Error('tools/forced-aligner could not align the voice lines.');
  } finally { fs.rmSync(work, { recursive: true, force: true }); }
}
const srtCues = file => [...fs.readFileSync(file, 'utf8').matchAll(/(\d+):(\d+):(\d+),(\d+) --> (\d+):(\d+):(\d+),(\d+)/g)]
  .map(m => [(+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) + (+m[4]) / 1000, (+m[5]) * 3600 + (+m[6]) * 60 + (+m[7]) + (+m[8]) / 1000]);
// Generated lines: every clip, back to back with 0.6 s of silence, aligned in one run. Words come back per line,
// in seconds from the start of that line's clip.
const PAD = 0.6;
export function alignClips(clips, voice) {
  const texts = clips.map(c => c.text), base = 'assets/voice/align-' + sha(['clips', clips.map(c => [c.file, c.text])]), words = path.join(root, base + '.words.json');
  const offsets = []; let acc = 0;
  for (const c of clips) { offsets.push(acc); acc += c.raw + PAD; }
  if (!fs.existsSync(words)) {
    const work = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-cards-voice-')), wav = path.join(work, 'voice.wav');
    try {
      const args = ['-nostdin', '-v', 'error', '-y'], chains = [];
      clips.forEach((c, i) => { args.push('-i', asset(c.file)); chains.push(`[${i}:a]aresample=16000,aformat=channel_layouts=mono,atrim=0:${c.raw.toFixed(3)},apad=whole_dur=${(c.raw + PAD).toFixed(3)}[a${i}]`); });
      chains.push(clips.map((_, i) => `[a${i}]`).join('') + `concat=n=${clips.length}:v=0:a=1[out]`);
      const r = spawnSync('ffmpeg', [...args, '-filter_complex', chains.join(';'), '-map', '[out]', '-ar', '16000', wav], { encoding: 'utf8' });
      if (r.error || r.status !== 0) throw new Error('ffmpeg could not join the voice lines for alignment. ' + (r.stderr || ''));
      runAligner(wav, texts, alignLanguage(voice, texts), base);
    } finally { fs.rmSync(work, { recursive: true, force: true }); }
  }
  const all = JSON.parse(fs.readFileSync(words, 'utf8'));
  return { file: base + '.words.json', lines: clips.map((c, i) => all.filter(w => w.start >= offsets[i] - 0.05 && w.start < offsets[i] + c.raw + PAD / 2).map(w => ({ text: w.text, start: Math.max(0, w.start - offsets[i]), end: Math.max(0, w.end - offsets[i]) }))) };
}
// voice.file: one recording of the whole script. The aligner finds every say line in it (one SRT cue per line).
class Recording {
  constructor(voice, texts, align) {
    this.root = root; this.voice = { ...voice, tempo: 1 }; this.t = 0; this.spoken = []; this.effects = []; this.pending = [];
    const seconds = probe(asset(voice.file)).seconds;
    if (align) {
      const base = 'assets/voice/align-' + sha(['file', voice.file, fs.statSync(asset(voice.file)).mtimeMs, texts]), words = path.join(root, base + '.words.json');
      if (!fs.existsSync(words)) runAligner(asset(voice.file), texts, alignLanguage(voice, texts), base);
      const cues = srtCues(path.join(root, base + '.srt')), all = JSON.parse(fs.readFileSync(words, 'utf8'));
      if (cues.length !== texts.length) throw new Error('The aligner found ' + cues.length + ' of ' + texts.length + ' say lines in voice.file.');
      this.file = base + '.words.json';
      this.lines = cues.map(([s, e]) => ({ start: s, end: e, words: all.filter(w => w.start >= s - 0.01 && w.start <= e) }));
    } else {
      const weights = texts.map(t => t.length + 8), total = weights.reduce((a, b) => a + b, 0);
      let acc = 0;
      this.lines = weights.map(w => { const s = acc; acc += seconds * w / total; return { start: s, end: acc - 0.05, words: null }; });
    }
  }
  wait() { return this.t; }
  say(line, extra = {}) {
    const k = this.spoken.length, l = this.lines[k], start = Math.max(l.start, this.t), end = Math.max(start + 0.3, l.end);
    const words = l.words && l.words.map(w => ({ ...w, start: w.start - start, end: w.end - start }));
    const entry = { ...line, ...extra, file: this.voice.file, start, seconds: end - start, end, words };
    this.spoken.push(entry); this.t = end; return entry;
  }
  sound(name, at, volume = 1) { Narration.prototype.sound.call(this, name, at, volume); }
}
// A line's words with the time each is spoken: aligner words are matched to the script by their letters, so a
// word the aligner splits ("always-on") or a mark it drops still lines up. {Highlights} keep their flag.
const norm = s => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
export function timedWords(entry) {
  const mine = [];
  let open = false;
  for (const raw of entry.text.split(/\s+/).filter(Boolean)) {
    const hl = open || raw.includes('{');
    mine.push({ text: raw.replace(/[{}]/g, ''), hl });
    if (raw.includes('}')) open = false; else if (raw.includes('{')) open = true;
  }
  const scale = entry.tempo || 1, aligned = !entry.speak && entry.words && entry.words.length ? entry.words : null;
  if (!aligned) { // No alignment (a line with "speak", or a test build): spread the words over the clip.
    const list = mine.flatMap((w, i) => i ? [{ space: true }, { text: w.text }] : [{ text: w.text }]), times = revealTimes(list, entry.start, entry.seconds).filter((_, i) => !list[i].space);
    return mine.map((w, i) => ({ ...w, t: times[i] }));
  }
  const spans = []; let c = 0;
  for (const a of aligned) { const n = norm(a.text).length; spans.push([c, c + n, entry.start + a.start / scale]); c += n; }
  let pos = 0, last = spans[0][2];
  return mine.map(w => {
    const n = norm(w.text).length, hit = spans.find(([a, b]) => pos >= a && pos < b) || spans.find(([a]) => a >= pos);
    if (n && hit) last = hit[2];
    pos += n;
    return { ...w, t: last };
  });
}

// The built-in bed when no music file is given: soft electric-piano chords, one per bar, under the voice.
function musicBed(duration) {
  const bar = 2.4, chords = [[220, 261.63, 329.63, 392], [174.61, 220, 261.63, 329.63], [196, 246.94, 293.66, 392], [164.81, 196, 246.94, 329.63]];
  const at = k => `eq(floor(mod(t\\,${4 * bar})/${bar})\\,${k})`;
  const keys = chords.map((ch, k) => `${at(k)}*(${ch.map(f => `sin(2*PI*${f}*t)+0.3*sin(4*PI*${f}*t)`).join('+')})`).join('+');
  const bass = chords.map((ch, k) => `${at(k)}*sin(2*PI*${(ch[0] / 2).toFixed(2)}*t)`).join('+');
  const full = `0.05*exp(-1.6*abs(mod(t\\,${bar})))*(${keys})+0.035*(0.6+0.4*exp(-2*abs(mod(t\\,${bar}))))*(${bass})`;
  const relative = 'assets/voice/bed-' + createHash('sha1').update(full + duration.toFixed(2)).digest('hex').slice(0, 12) + '.m4a', target = path.join(root, relative);
  if (fs.existsSync(target)) return relative;
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const result = spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-f', 'lavfi', '-i', `aevalsrc=${full}|${full}:s=48000:d=${(duration + 0.5).toFixed(2)}`,
    '-af', 'lowpass=f=3200,aecho=0.8:0.5:180|360:0.22|0.12,afade=t=in:d=1', '-t', (duration + 0.5).toFixed(2), '-c:a', 'aac', '-b:a', '160k', target + '.tmp.m4a'], { encoding: 'utf8' });
  if (result.error || result.status !== 0) throw new Error('ffmpeg could not generate the music bed. ' + (result.stderr || ''));
  fs.renameSync(target + '.tmp.m4a', target);
  return relative;
}

// ---------- captions ----------
// 1–3 words a chunk, a new chunk after a comma or full stop; each chunk replaces the last at its first word.
export function chunks(entry) {
  const out = [];
  let cur = null;
  for (const w of timedWords(entry)) {
    if (!cur) { cur = { words: [], t: w.t }; out.push(cur); }
    cur.words.push({ text: w.text, hl: w.hl });
    const len = cur.words.reduce((n, x) => n + x.text.length + 1, 0);
    if (cur.words.length >= 3 || /[,.!?;:]$/.test(w.text) || len > 15) cur = null;
  }
  return out.map(c => ({ ...c, t: Number(c.t.toFixed(3)) }));
}

// ---------- build ----------
const px = n => Math.round(n) + 'px';
const pos = (x, y, w, h) => 'left:' + px(x) + ';top:' + px(y) + (w != null ? ';width:' + px(w) : '') + (h != null ? ';height:' + px(h) : '');
const pic = (file, cls = 'ico') => '<span class="' + cls + '" style="background-image:url(\'' + esc(file) + '\')"></span>';
const marked = (text, cls = 'hl') => esc(text).replace(/\{([^{}]+)\}/g, '<span class="' + cls + '">$1</span>');

// The person layer for the whole film: the clip (person.video) or a placeholder slot (silhouette, PERSON tag,
// visible area, performance hints), with the captions following the layout.
function personLayer(config, events, hints, duration, anim, scenes) {
  const video = config.person.video, faceY = Math.round(config.person.faceFocus * 1920), segments = [];
  for (const e of events.sort((a, b) => a.t - b.t)) {
    const prev = segments.at(-1);
    if (prev && prev.layout === e.layout) continue;
    if (prev && Math.abs(prev.from - e.t) < 1e-6) { prev.layout = e.layout; continue; }
    segments.push({ from: e.t, layout: e.layout, glide: Boolean(prev) && e.glide && prev.layout !== 'none' && e.layout !== 'none', scene: e.scene });
  }
  segments.forEach((g, i) => { g.to = segments[i + 1] ? segments[i + 1].from : duration; });
  const span = (id, cls, style, inner = '') => '<span id="' + id + '" class="' + cls + '"' + (style ? ' style="' + style + '"' : '') + '>' + inner + '</span>';
  let prev = null;
  for (const g of segments) {
    const L = layouts[g.layout], d = g.glide ? GLIDE : 0, t = g.from, on = Boolean(L.box);
    anim(t, '#person', 'tween', { props: on ? { ...personGeometry(g.layout, faceY), autoAlpha: 1 } : { autoAlpha: 0 }, d: on ? d : 0 });
    anim(t, '#person-edge', 'tween', { props: L.box && L.box[1] > 0 && !L.r ? { y: L.box[1], autoAlpha: 1 } : { autoAlpha: 0 }, d: L.box && L.box[1] > 0 && !L.r ? d : 0 });
    anim(t, '.cap', 'tween', { props: { y: L.cap - 33 }, d });
    if (!video) {
      const x0 = on ? L.box[0] : 0, y0 = on ? L.box[1] : 0, w = on ? Math.min(1080, L.box[2]) - x0 : 1080, h = on ? Math.min(1920, L.box[3]) - y0 : 1920;
      anim(t, '#person-info', 'tween', { props: on ? { x: x0, y: y0, autoAlpha: 1 } : { autoAlpha: 0 }, d: on ? d : 0 });
      if (on) anim(t, '#person-frame', 'tween', { props: { width: w - 48, height: h - 48 }, d });
      if (on) anim(t, '#person-text', 'tween', { props: { y: g.layout === 'full' ? 1330 : 0 }, d });
      if (prev && layouts[prev].box) anim(t + d / 2, '#person-l-' + prev, 'hide');
      if (on) anim(t + d / 2, '#person-l-' + g.layout, 'show');
    }
    prev = g.layout;
  }
  const clip = ' data-start="0" data-duration="' + fixed(duration) + '"';
  let html;
  if (video) html = '    <video id="person" class="clip person-media" src="' + esc(video) + '"' + clip + ' data-media-start="0" data-track-index="0" muted playsinline preload="auto"></video>';
  else {
    const labels = Object.keys(layouts).filter(k => layouts[k].box).map(k => span('person-l-' + k, 'slot-meta', 'visibility:hidden', esc(k.toUpperCase()) + ' · ' + esc(layouts[k].area))).join('');
    const tips = hints.map((h, k) => {
      // A hint stays about 2.4 s, never past the next hint or the end of its own scene.
      const next = hints[k + 1], until = Math.min(h.t + 2.4, next ? next.t : Infinity, scenes[h.scene].end - 0.05);
      anim(h.t, '#person-hint' + k, 'show'); anim(until, '#person-hint' + k, 'hide');
      return span('person-hint' + k, 'slot-hint', 'visibility:hidden', '↑ ' + esc(h.text));
    }).join('');
    html = '    <div id="person" class="clip slot"' + clip + ' data-track-index="0">' + span('person-fig', 'slot-figure', 'top:' + (faceY - 215) + 'px') + '</div>\n'
      + '    <div id="person-info" class="clip"' + clip + ' data-track-index="2">' + span('person-frame', 'slot-frame', 'width:1032px;height:852px')
      + span('person-text', 'slot-text', '', '<span class="slot-tag">PERSON</span>' + (config.person.character ? '<span class="slot-meta">' + esc(config.person.character) + '</span>' : '') + '<span class="slot-labels">' + labels + '</span>' + tips) + '</div>';
  }
  html += '\n    <div id="person-edge" class="clip edge"' + clip + ' data-track-index="4"></div>';
  const meta = {
    file: video || 'assets/inputs/person.mp4', filled: Boolean(video), seconds: Number(duration.toFixed(3)), size: '1080×1920', fps: 30, faceFocus: config.person.faceFocus,
    note: 'One continuous take for the whole film, its audio is the voice. Keep the face on the faceFocus line; the layouts below crop it.',
    layouts: segments.map(g => ({ from: Number(g.from.toFixed(3)), to: Number(g.to.toFixed(3)), layout: g.layout, visible: layouts[g.layout].area, glide: g.glide ? GLIDE : 0, scene: g.scene })),
    hints: hints.map(h => ({ at: Number(h.t.toFixed(3)), direction: h.text, scene: h.scene }))
  };
  return { html, meta };
}
// What a person generator (or a recording session) has to deliver: one take, the script with times, the crops.
export function slots(input = readConfig(), options = {}) {
  const { metadata, config } = build(input, { ...options, write: false });
  return { ...metadata.person, character: config.person.character || undefined, language: config.voice.language || 'auto',
    script: metadata.script };
}

export function build(input = readConfig(), { write = true, align = true } = {}) {
  const config = normalizeConfig(input), all = config.scenes.flatMap(s => s.say), texts = all.map(spokenText);
  let narration, aligned = null;
  if (config.voice.file) { narration = new Recording(config.voice, texts, align); aligned = narration.file || null; }
  else {
    // Every clip first (tools/tts runs once for all of them), then one aligner run over all of them.
    const clips = all.map(l => ({ line: l, ...speech(root, l, config.voice) })), pending = clips.filter(c => c.pending).map(c => ({ text: c.pending, file: c.file }));
    if (pending.length) { synthesize(root, config.voice, pending); return build(input, { write, align }); }
    const words = align && all.length ? alignClips(clips.map((c, i) => ({ file: c.file, raw: c.seconds, text: texts[i] })), config.voice) : null;
    aligned = words && words.file;
    narration = new Narration(root, config.voice);
    const say = narration.say.bind(narration);
    let k = 0;
    narration.say = (line, extra) => { const i = k++; return say(line, { ...extra, words: words ? words.lines[i] : null, tempo: config.voice.tempo || 1 }); };
  }
  const scenes = [], anims = [], events = [], hints = [];
  const anim = (t, sel, kind, extra = {}) => anims.push({ t: Number(Math.max(0, t).toFixed(3)), sel, kind, ...extra });
  const sound = (name, t, v = 1) => narration.sound(name, Math.max(0, t), v);

  config.scenes.forEach((s, n) => {
    const id = 's' + n, start = narration.t, where = 'scenes[' + n + ']';
    const spoken = s.say.map(l => narration.say(l, { scene: n }));
    const last = spoken.length ? spoken.at(-1).end : start + 2.4;
    // A cue: "k" (line k starts), "k:end", "k:word" (when that word is spoken), or seconds after the scene starts.
    const at = spec => {
      if (typeof spec === 'number') return start + spec;
      const [k, word] = spec.split(':'), line = spoken[+k];
      if (!line) return start + 0.4 + +k * 1.4 + (word ? 0.6 : 0);
      if (!word) return line.start;
      if (word === 'end') { const w = timedWords(line); return Math.max(w.at(-1).t, line.end - 0.15); }
      const hit = timedWords(line).find(w => norm(w.text).startsWith(norm(word)));
      if (!hit) throw new Error(where + ': the cue word "' + word + '" is not in say[' + k + '].');
      return hit.t;
    };
    const ctx = { id, start, last, at, anim, sound, s };
    const out = render[s.kind](ctx);
    let end = Math.max(last + 0.15, out.min || 0, start + 1.6);
    // A recording plays straight through: the scene ends where its next line starts.
    if (narration instanceof Recording && narration.lines[narration.spoken.length]) end = narration.lines[narration.spoken.length].start;
    narration.t = end;
    // The person's layout at the cut, then the glides inside the scene; the cards follow into the space left.
    const changes = [{ t: start, layout: s.person.layout, glide: false }, ...s.person.changes.map(c => ({ t: at(c.at), layout: c.layout, glide: true }))];
    changes.forEach((c, k) => { events.push({ ...c, scene: n }); anim(c.t, '#' + id + '-stage', 'tween', { props: stageFit(s.kind, c.layout), d: k ? GLIDE : 0 }); });
    hints.push(...s.person.hints.map(h => ({ t: at(h.at), text: h.text, scene: n })));
    scenes.push({ id, kind: s.kind, start, end, html: '<span id="' + id + '-stage" class="stage">' + out.html + '</span>', captions: s.captions });
  });

  // A cut lands on the first spoken word of the next scene.
  scenes.forEach((sc, n) => {
    if (!n) return;
    const first = narration.spoken.find(e => e.scene === n);
    if (!first) return;
    const cut = timedWords(first)[0].t;
    if (cut > scenes[n - 1].start + 0.5 && cut < sc.end - 0.5) { scenes[n - 1].end = cut; sc.start = cut; events.forEach(e => { if (e.scene === n && !e.glide) e.t = cut; }); }
  });
  // A person clip is one take: the film ends with it at the latest.
  if (config.person.video) {
    const length = probe(asset(config.person.video)).seconds, lastLine = narration.spoken.length ? narration.spoken.at(-1).end : 0;
    if (length < lastLine) throw new Error('person.video is ' + length.toFixed(2) + ' s, shorter than its last say line (' + lastLine.toFixed(2) + ' s).');
    scenes.at(-1).end = Math.min(scenes.at(-1).end, Math.floor(length * 30) / 30);
  }
  const duration = scenes.at(-1).end;
  const spoken = narration.spoken, captions = [];
  spoken.forEach((entry, i) => {
    if (!scenes[entry.scene].captions) return;
    const next = spoken[i + 1], until = next && next.scene === entry.scene ? next.start : scenes[entry.scene].end;
    const parts = chunks(entry);
    const html = parts.map((c, k) => {
      const cid = 'cap' + i + '-' + k;
      anim(c.t, '#' + cid, 'show');
      if (parts[k + 1]) anim(parts[k + 1].t, '#' + cid, 'hide');
      return '<span id="' + cid + '" class="chunk"><span class="ct">' + c.words.map(w => w.hl ? '<span class="hl">' + esc(w.text) + '</span>' : esc(w.text)).join(' ') + '</span></span>';
    }).join('');
    captions.push('<div id="cap' + i + '" class="cap clip" data-start="' + fixed(entry.start) + '" data-duration="' + fixed(Math.max(0.1, until - entry.start)) + '" data-track-index="3">' + html + '</div>');
  });

  const person = personLayer(config, events, hints, duration, anim, scenes);
  const music = config.music.file ? config.music : config.music.bed && config.music.volume > 0 ? { file: musicBed(duration), volume: config.music.volume } : {};
  const voiced = config.voice.file ? { ...narration, root, voice: narration.voice, effects: narration.effects, pending: [], spoken: [{ file: config.voice.file, start: 0 }] } : narration;
  const mix = mixdown(voiced, duration, { sfx: config.sfx, music });
  const c = config.colors;
  const fields = {
    DURATION: fixed(duration), PLAN: JSON.stringify({ duration, anims }), GROUND: c.ground, ACCENT: c.accent, OK: c.ok,
    SCENES: scenes.map(s => '    <div id="' + s.id + '" class="scene ' + s.kind + ' clip" data-start="' + fixed(s.start) + '" data-duration="' + fixed(s.end - s.start) + '" data-track-index="1">' + s.html + '</div>').join('\n'),
    CAPTIONS: captions.join('\n'),
    PERSON: person.html,
    AUDIO: mix ? '<audio id="soundtrack" class="clip" src="' + esc(mix) + '" data-start="0" data-duration="' + fixed(duration) + '" data-track-index="5" data-volume="1" preload="auto"></audio>' : ''
  };
  const html = fs.readFileSync(path.join(root, 'scripts/ui-cards.html'), 'utf8').replace(/\{\{([A-Z_]+)\}\}/g, (_, name) => {
    if (!(name in fields)) throw new Error('Unknown template field ' + name); return String(fields[name]);
  });
  const metadata = { duration, width: 1080, height: 1920, aligned, person: person.meta, script: spoken.map(e => ({ at: Number(e.start.toFixed(3)), until: Number(e.end.toFixed(3)), say: spokenText(e), scene: e.scene })), voice: [...new Set(spoken.map(e => e.file))], music: music.file || null, scenes: scenes.map(s => ({ kind: s.kind, start: s.start, end: s.end })), lines: spoken.length, captions: captions.length, soundtrack: mix };
  if (!write) return { config, metadata, html };
  fs.mkdirSync(path.join(root, 'assets/vendor'), { recursive: true });
  fs.copyFileSync(require.resolve('gsap/dist/gsap.min.js'), path.join(root, 'assets/vendor/gsap.min.js'));
  fs.writeFileSync(path.join(root, 'index.html.tmp'), html);
  fs.renameSync(path.join(root, 'index.html.tmp'), path.join(root, 'index.html'));
  console.log('Built ui-cards: ' + duration.toFixed(2) + 's, ' + scenes.length + ' scenes, ' + spoken.length + ' voice lines.');
  return { config, metadata, html };
}

// ---------- shared pieces ----------
// A typed terminal. Frames replace each other; each line types into its own width (monospace: 1ch a character).
const CHAR = 0.6; // Recursive Mono advance, in em
function typeTerminal(c, frames, { x, y, w, small = 46, big = 112, align = 'left', until }) {
  let html = '';
  const times = frames.map(f => c.at(f.at));
  frames.forEach((f, i) => {
    const fid = c.id + '-tm' + i, from = times[i], to = times[i + 1] ?? until;
    let t = from + 0.05, top = 0;
    html += '<span id="' + fid + '" class="term ' + align + '" style="' + pos(x, y, w) + ';visibility:hidden">';
    c.anim(from, '#' + fid, 'show'); if (times[i + 1] != null) c.anim(to, '#' + fid, 'hide');
    f.lines.forEach((line, k) => {
      const segs = line.text.split(/(\{[^{}]*\})/).filter(Boolean), chars = segs.reduce((a, s) => a + s.replace(/[{}]/g, '').length, 0) + (k === 0 ? 2 : 2);
      const base = line.big ? big : small, size = Math.min(base, Math.floor(w / ((chars + 1.2) * CHAR)));
      const lid = fid + '-l' + k;
      html += '<span class="tl ' + (line.big ? 'big' : 'small') + '" style="font-size:' + size + 'px"><span class="pr">' + (k === 0 ? '&gt; ' : '&nbsp; ') + '</span>';
      segs.forEach((seg, j) => {
        const hl = seg.startsWith('{'), text = seg.replace(/[{}]/g, ''), sid = lid + '-' + j, d = text.length * 0.042;
        if (hl) { html += '<span id="' + sid + '-b" class="blk" style="visibility:hidden">'; c.anim(t, '#' + sid + '-b', 'show'); }
        html += '<span id="' + sid + '" class="tw" style="width:0ch">' + esc(text) + '</span>' + (hl ? '</span>' : '');
        c.anim(t, '#' + sid, 'type', { n: text.length, d });
        for (let s = 0; s < d; s += 0.4) c.sound('type', t + s, 0.6);
        t += d;
      });
      const cur = lid + '-c';
      html += '<span id="' + cur + '" class="cur" data-layout-ignore style="visibility:hidden"></span></span>';
      c.anim(t - 0.01 - segs.reduce((a, s) => a + s.replace(/[{}]/g, '').length * 0.042, 0), '#' + cur, 'show');
      if (k < f.lines.length - 1) c.anim(t + 0.06, '#' + cur, 'hide');
      else c.anim(t + 0.1, '#' + cur, 'blink', { d: Math.max(0, (to ?? t + 2) - t - 0.2) });
      t += 0.08; top++;
    });
    html += '</span>';
  });
  return { html, end: times.at(-1) };
}
// A macOS-style pointer that glides to (x, y) and clicks there.
function pointer(c, name, x, y, t, from = [x + 120, y + 160]) {
  const pid = c.id + '-' + name;
  c.anim(t - 0.55, '#' + pid, 'glide', { from, to: [x, y] });
  c.anim(t, '#' + pid, 'click');
  c.sound('click', t);
  return '<span id="' + pid + '" class="pointer" data-layout-ignore style="left:0;top:0;opacity:0"></span>';
}
const ring = n => '<span class="num">' + n + '</span>';

// ---------- scenes ----------
const render = {
  clones(c) {
    const { s, id, anim, sound, at } = c, n = s.apps.length, rowH = 140, gap = 26, top = 250;
    let html = '';
    const tClones = at(s.cues.clones), tLater = at(s.cues.later), tFree = at(s.cues.free);
    s.apps.forEach((a, i) => {
      const y = top + i * (rowH + gap), rid = id + '-r' + i, cid = id + '-c' + i;
      anim(c.start + i * 0.12, '#' + rid, 'stack'); sound('pop', c.start + i * 0.12, 0.5);
      anim(tClones - 0.1, '#' + rid, 'shrink', { dx: -50, width: 400 });
      html += '<span id="' + rid + '" class="row app" style="' + pos(120, y, 840, rowH) + '">' + pic(a.icon) + '<span class="names"><b>' + esc(a.name) + '</b><i>' + esc(a.by) + '</i></span>'
        + (s.badge ? '<span id="' + rid + '-on" class="badge">● ' + esc(s.badge) + '</span>' : '') + '</span>';
      if (s.badge) { anim(c.start + 0.9 + i * 0.12, '#' + rid + '-on', 'pop'); anim(tClones - 0.2, '#' + rid + '-on', 'fadeout', { d: 0.15 }); }
      const tc = tClones + 0.15 + i * 0.16;
      anim(tc, '#' + id + '-a' + i, 'draw'); anim(tc + 0.08, '#' + cid, 'slide'); sound('pop', tc + 0.08, 0.6);
      html += '<span id="' + id + '-a' + i + '" class="arrow" style="' + pos(484, y + rowH / 2 - 14, 56, 28) + '"></span>'
        + '<span id="' + cid + '" class="row app clone" style="' + pos(550, y, 460, rowH) + '">' + pic(a.clone.icon) + '<span class="names"><b>' + esc(a.clone.name) + '</b>'
        + '<i id="' + cid + '-n">' + esc(a.clone.note) + '</i>' + (a.clone.later ? '<i id="' + cid + '-l" class="later">' + esc(a.clone.later) + '</i>' : '') + '</span>'
        + (s.free ? '<span id="' + cid + '-f" class="chip ok">' + esc(s.free) + '</span>' : '') + '</span>';
      if (a.clone.later) { anim(tLater + i * 0.1, '#' + cid + '-n', 'hide'); anim(tLater + i * 0.1, '#' + cid + '-l', 'show'); anim(tLater + i * 0.1, '#' + cid, 'edge'); }
      if (s.free) { anim(tFree + i * 0.08, '#' + cid + '-f', 'pop'); sound('tick', tFree + i * 0.08, 0.7); }
    });
    const term = typeTerminal(c, s.terminal, { x: 90, y: top + n * (rowH + gap) + 80, w: 900, until: c.last + 0.25 });
    return { html: html + term.html, min: Math.max(tFree + 0.9, term.end + 1.4) };
  },

  connect(c) {
    const { s, id, anim, sound, at } = c, tCard = at(s.cues.card), tPick = at(s.cues.pick);
    let html = '';
    // The name grid: originals left, clones right, as mono pills.
    s.pairs.forEach((p, i) => p.forEach((a, k) => {
      const pid = id + '-p' + i + k, t = c.start + 0.05 + (i * 2 + k) * 0.1;
      anim(t, '#' + pid, 'stack'); if (k) sound('tick', t, 0.5);
      html += '<span id="' + pid + '" class="pill mono" style="' + pos(k ? 560 : 130, 320 + i * 120, 390, 96) + '">' + pic(a.icon) + '<b>' + esc(a.name) + '</b></span>';
    }));
    anim(tCard - 0.35, '#' + id + '-grid', 'noop');
    s.pairs.forEach((p, i) => p.forEach((_, k) => anim(tCard - 0.3 + i * 0.03, '#' + id + '-p' + i + k, 'sink')));
    // The card: brand, title, provider rows; the picked row moves up and opens its form.
    const rowsTop = 470, rowH = 102, gap = 16, cardH = 1180 - 200;
    anim(tCard, '#' + id + '-card', 'morph'); sound('whoosh', tCard, 0.7);
    html += '<span id="' + id + '-card" class="card" style="' + pos(80, 200, 920, cardH) + '"><span class="brandline">' + pic(s.brand.icon) + '<b>' + esc(s.brand.name) + '</b></span><span class="bigtitle">' + esc(s.title) + '</span></span>';
    s.providers.forEach((p, i) => {
      const y = rowsTop + i * (rowH + gap), rid = id + '-v' + i, picked = i === s.pick;
      anim(tCard + 0.35 + i * 0.07, '#' + rid, 'stack');
      if (!picked) anim(tPick, '#' + rid, 'defocus');
      else { anim(tPick + 0.1, '#' + rid, 'move', { y: rowsTop - y }); anim(tPick + 0.1, '#' + rid, 'pick'); sound('click', tPick + 0.1); }
      html += '<span id="' + rid + '" class="row prov" style="' + pos(116, y, 848, rowH) + '">' + pic(p.icon, 'ico tile') + '<b>' + esc(p.name) + '</b></span>';
    });
    // A hover walks down the rows before the pick.
    const hov = id + '-hov', steps = Math.min(s.providers.length - 1, 3);
    anim(tCard + 0.9, '#' + hov, 'fade');
    for (let i = 1; i <= steps; i++) anim(tCard + 0.9 + i * Math.max(0.25, (tPick - tCard - 1.2) / (steps + 1)), '#' + hov, 'move', { y: i * (rowH + gap) });
    anim(tPick - 0.05, '#' + hov, 'fadeout', { d: 0.1 });
    html += '<span id="' + hov + '" class="hover" style="' + pos(116, rowsTop, 848, rowH) + ';opacity:0"></span>';
    let y = rowsTop + rowH + 22;
    if (s.note) { anim(tPick + 0.4, '#' + id + '-note', 'rise'); html += '<span id="' + id + '-note" class="note" style="' + pos(150, y, 800) + '">' + marked(s.note, 'mark') + '</span>'; y += 130; }
    const span = Math.max(0.6, c.last - tPick - 0.8);
    s.fields.forEach((f, i) => {
      const fid = id + '-f' + i, t = tPick + 0.6 + i * span / Math.max(1, s.fields.length);
      anim(t - 0.15, '#' + fid, 'rise'); anim(t + 0.05, '#' + fid + '-v', 'type', { n: f.value.length, d: f.value.length * 0.035 });
      for (let k = 0; k < f.value.length * 0.035; k += 0.4) sound('type', t + k, 0.6);
      html += '<span id="' + fid + '" class="field" style="' + pos(116, y, 848) + '"><i>' + esc(f.label) + '</i><span class="input mono"><span id="' + fid + '-v" class="tw" style="width:0ch">' + esc(f.value) + '</span><span class="caret"></span></span></span>';
      y += 170;
    });
    return { html, min: tPick + 0.6 + span + 0.6 };
  },

  phones(c) {
    const { s, id, anim, sound, at } = c, t2 = at(s.cues.second);
    const html = s.phones.map((p, i) => {
      const x = i ? 570 : 110, t = i ? t2 : c.start + 0.05, pid = id + '-ph' + i;
      anim(t, '#' + pid, i ? 'slide' : 'rise'); sound('whoosh', t, 0.6);
      return '<span id="' + pid + '" class="phonebox" style="' + pos(x, 230, 400) + '"><span class="plabel">' + pic(p.icon) + '<b>' + esc(p.name) + '</b></span>'
        + '<span class="phone">' + (p.date ? '<i class="pdate">' + esc(p.date) + '</i>' : '') + '<b class="pgreet">' + esc(p.greeting) + '</b>' + (p.section ? '<i class="psec">' + esc(p.section) + '</i>' : '')
        + p.rows.map(r => '<span class="prow"><b>' + esc(r) + '</b><i class="skel"></i></span>').join('') + '</span></span>';
    }).join('');
    // He points up at the clone here: a pulse on it instead.
    anim(t2 + 0.6, '#' + id + '-ph1', 'pulse');
    return { html, min: t2 + 1.4 };
  },

  steps(c) {
    const { s, id, anim, sound, at } = c, n = s.steps.length, rowH = 170, gap = 22, top = 1300 / 2 + 120 - (n * (rowH + gap)) / 2;
    const times = s.steps.map(st => at(st.at));
    let html = '';
    s.steps.forEach((st, i) => {
      const y = top + i * (rowH + gap), rid = id + '-st' + i, t = times[i], done = times[i + 1] ?? c.last;
      anim(c.start + 0.05 + i * 0.06, '#' + rid, 'ghost');
      anim(t, '#' + rid, 'active'); anim(done - 0.05, '#' + rid, 'done'); sound('tick', done - 0.05, 0.8);
      const g = st.widget, wid = rid + '-w';
      let widget = '';
      if (g.type === 'repo') {
        widget = '<span class="repo">' + pic(g.icon) + '<b>' + esc(g.name) + '</b>' + (g.tag ? '<i class="tag">' + esc(g.tag) + '</i>' : '') + '<span class="repo2"><i id="' + wid + '-d" class="copied" style="visibility:hidden">✓ ' + esc(g.done) + '</i><span class="code">&lt;&gt; ' + esc(g.button) + ' ▾</span></span></span>';
        anim(t + 0.6, '#' + wid + '-d', 'show');
        html += pointer(c, 'ptr' + i, 930, y + 112, t + 0.6);
      }
      if (g.type === 'icon') widget = '<span class="ringed">' + pic(g.icon) + '</span>';
      if (g.type === 'pill') { widget = '<span id="' + wid + '-p" class="signpill">✓ ' + esc(g.text) + '</span>'; anim(t + 0.45, '#' + wid + '-p', 'okfill'); html += pointer(c, 'ptr' + i, 880, y + 100, t + 0.45); }
      if (g.type === 'icons') { widget = '<span class="icons">' + g.icons.map((p, k) => '<span id="' + wid + '-' + k + '" class="mt' + (k === g.pick ? ' pick' : '') + '">' + pic(p) + '</span>').join('') + '</span>'; anim(t + 0.5, '#' + wid + '-' + g.pick, 'pickmark'); sound('click', t + 0.5); }
      if (g.type === 'app') widget = '<span class="mini">' + (g.date ? '<i>' + esc(g.date) + '</i>' : '') + '<b>' + esc(g.title) + '</b>' + (g.section ? '<i class="lilac">' + esc(g.section) + '</i>' : '') + '</span>';
      anim(t + 0.1, '#' + wid, 'pop');
      html = '<span id="' + rid + '" class="step" style="' + pos(70, y, 940, rowH) + '"><span class="dot">' + ring(i + 1) + '<span class="tick">✓</span></span><b class="slabel">' + esc(st.label) + '</b>'
        + '<span id="' + wid + '" class="widget">' + widget + '</span></span>' + html;
    });
    return { html, min: times.at(-1) + 0.9 };
  },

  inbox(c) {
    const { s, id, anim, sound, at } = c, tList = at(s.cues.list), tSort = at(s.cues.sort);
    let html = '';
    if (s.mascot) { anim(c.start + 0.05, '#' + id + '-m', 'pop'); html += '<span id="' + id + '-m" class="mascot" style="' + pos(465, 210, 150, 117) + ';background-image:url(\'' + esc(s.mascot) + '\')"></span>'; }
    anim(c.start + 0.15, '#' + id + '-t', 'rise'); anim(c.start + 0.3, '#' + id + '-app', 'rise');
    const tClick = c.start + Math.min(0.9, (tList - c.start) * 0.4);
    html += '<span id="' + id + '-t" class="bigtitle center" style="' + pos(60, 400, 960) + '">' + esc(s.title) + '</span>'
      + '<span id="' + id + '-app" class="appill" style="' + pos(130, 540, 820, 150) + '">' + pic(s.app.icon, 'wide') + '<b>' + esc(s.app.label) + '</b><span id="' + id + '-plus" class="plus">+</span><span id="' + id + '-ok" class="okchip" style="visibility:hidden">✓ ' + esc(s.app.done) + '</span></span>';
    html += pointer(c, 'ptr', 880, 640, tClick);
    anim(tClick + 0.3, '#' + id + '-plus', 'hide'); anim(tClick + 0.3, '#' + id + '-ok', 'show'); sound('ding', tClick + 0.35, 0.5);
    anim(tList - 0.1, '#' + id + '-t', 'fadeout', { d: 0.2 }); anim(tList - 0.1, '#' + id + '-app', 'fadeout', { d: 0.2 });
    const top = 380;
    s.emails.forEach((e, i) => {
      const eid = id + '-e' + i;
      anim(tList + i * 0.08, '#' + eid, 'stack'); anim(tSort - 0.1 + i * 0.03, '#' + eid, 'defocus'); anim(tSort + 0.35, '#' + eid, 'fadeout', { d: 0.2 });
      html += '<span id="' + eid + '" class="row mail" style="' + pos(110, top + i * 112, 860, 98) + '"><b>' + esc(e.from) + '</b><i>' + esc(e.subject) + '</i></span>';
    });
    sound('type', tList, 0.5); sound('whoosh', tSort + 0.3, 0.6);
    let y = top;
    const g0 = tSort + 0.45;
    html += '<span id="' + id + '-nl" class="glabel lilac" style="' + pos(110, y) + '">' + esc(s.needs.label) + '</span>'; anim(g0, '#' + id + '-nl', 'fade'); y += 60;
    s.needs.items.forEach((it, i) => {
      const nid = id + '-n' + i; anim(g0 + 0.1 + i * 0.12, '#' + nid, 'sharpen'); sound('pop', g0 + 0.1 + i * 0.12, 0.6);
      html += '<span id="' + nid + '" class="row need" style="' + pos(110, y, 860, 190) + '"><b>' + esc(it.title) + '</b>' + (it.note ? '<i>' + esc(it.note) + '</i>' : '') + (it.action ? '<i class="act">' + esc(it.action) + ' →</i>' : '') + '</span>';
      y += 210;
    });
    y += 20;
    html += '<span id="' + id + '-ll" class="glabel" style="' + pos(110, y) + '">' + esc(s.later.label) + '</span>'; anim(g0 + 0.4, '#' + id + '-ll', 'fade'); y += 60;
    html += '<span id="' + id + '-lc" class="row need dim" style="' + pos(110, y, 860, 150) + '"><b>' + esc(s.later.title) + '</b>' + (s.later.note ? '<i>' + esc(s.later.note) + '</i>' : '') + '</span>';
    anim(g0 + 0.5, '#' + id + '-lc', 'sharpen');
    return { html, min: g0 + 1.4 };
  },

  approve(c) {
    const { s, id, anim, sound, at } = c, tClick = at(s.cues.click);
    let html = '';
    if (s.mascot) { anim(c.start + 0.05, '#' + id + '-m', 'pop'); html += '<span id="' + id + '-m" class="mascot" style="' + pos(475, 220, 130, 101) + ';background-image:url(\'' + esc(s.mascot) + '\')"></span>'; }
    anim(c.start + 0.1, '#' + id + '-card', 'rise'); sound('whoosh', c.start + 0.1, 0.5);
    let inner = '<span class="mailhead"><span class="env"></span><span class="names"><b>' + esc(s.title) + '</b>' + (s.meta ? '<i>' + esc(s.meta) + '</i>' : '') + '</span></span>';
    inner += s.fields.map(f => '<span class="mfield"><i>' + esc(f.label) + '</i><b>' + esc(f.value) + '</b></span>').join('');
    const typeFrom = c.start + 0.5, per = Math.max(0.35, Math.min(0.8, ((c.spoken0end ?? tClick) - typeFrom) / s.body.length));
    inner += '<span class="mbody">' + s.body.map((b, i) => { anim(typeFrom + i * per, '#' + id + '-b' + i, 'wipe', { d: per * 0.9 }); sound('type', typeFrom + i * per, 0.5); return '<span id="' + id + '-b' + i + '" class="bline">' + esc(b) + '</span>'; }).join('') + '</span>';
    inner += '<span class="mbtns"><span class="btn dark">' + esc(s.refuse) + '</span><span id="' + id + '-allow" class="btn light">' + esc(s.allow) + '</span></span>' + (s.always ? '<i class="always">' + esc(s.always) + '</i>' : '');
    html += '<span id="' + id + '-card" class="card mailcard" style="' + pos(100, 380, 880) + '">' + inner + '</span>';
    html += pointer(c, 'ptr', 770, 995, tClick);
    anim(tClick, '#' + id + '-allow', 'press');
    if (s.sent) { anim(tClick + 0.3, '#' + id + '-sent', 'pop'); sound('ding', tClick + 0.3, 0.5); html += '<span id="' + id + '-sent" class="okchip toast" style="' + pos(390, 1180, 300) + ';opacity:0">✓ ' + esc(s.sent) + '</span>'; }
    return { html, min: tClick + 0.8 };
  },

  twins(c) {
    const { s, id, anim, sound, at } = c, tClones = at(s.cues.clones), tSign = at(s.cues.signin), tClick = at(s.cues.click);
    const n = s.apps.length, size = 190, gap = 40, x0 = 540 - (n * size + (n - 1) * gap) / 2;
    let html = '';
    s.apps.forEach((a, i) => {
      const aid = id + '-a' + i, t = c.start + 0.05 + i * 0.12;
      anim(t, '#' + aid, 'pop'); sound('pop', t, 0.6); anim(tClones - 0.2 + i * 0.05, '#' + aid, 'flyup');
      html += '<span id="' + aid + '" class="bigicon" style="' + pos(x0 + i * (size + gap), 430, size) + '">' + pic(a.icon, 'ico sq') + '<b>' + esc(a.name) + '</b></span>';
    });
    const m = s.clones.length, mx = 540 - (m * size + (m - 1) * gap) / 2, small = 96, sx = 540 - (m * small + (m - 1) * 26) / 2;
    s.clones.forEach((a, i) => {
      const cid = id + '-k' + i, t = tClones + 0.2 + i * 0.18;
      anim(tClones, '#' + cid + '-e', 'fade'); anim(t, '#' + cid, 'pop'); sound('pop', t, 0.6);
      anim(tSign - 0.2, '#' + cid + '-e', 'fadeout', { d: 0.2 });
      anim(tSign - 0.2, '#' + cid, 'dock', { x: sx + i * (small + 26) - (mx + i * (size + gap)), y: 240 - 430, s: small / size });
      html += '<span id="' + cid + '-e" class="emptytile" style="' + pos(mx + i * (size + gap), 430, size, size) + ';opacity:0"></span>'
        + '<span id="' + cid + '" class="bigicon" style="' + pos(mx + i * (size + gap), 430, size) + ';opacity:0">' + pic(a.icon, 'ico sq') + '<b>' + esc(a.name) + '</b></span>';
    });
    // He points up at the clones: a pulse on the row.
    s.clones.forEach((_, i) => anim(tClones + 0.2 + m * 0.18 + 0.2, '#' + id + '-k' + i + ' .sq', 'pulse'));
    anim(tSign, '#' + id + '-sign', 'rise'); sound('whoosh', tSign, 0.6);
    html += '<span id="' + id + '-sign" class="card signin" style="' + pos(110, 420, 860) + ';opacity:0">'
      + '<span class="sbrand">' + esc(s.signin.brand) + (s.signin.icon ? pic(s.signin.icon) : '') + '</span><b class="stitle">' + esc(s.signin.title) + '</b>'
      + '<span class="sbtns">' + s.signin.buttons.map(b => '<span class="sbtn">' + pic(b.icon) + '<b>' + esc(b.name) + '</b></span>').join('') + '</span></span>';
    html += pointer(c, 'ptr', 330, 700, Math.max(tClick, tSign + 0.7));
    return { html, min: Math.max(tClick, tSign + 0.7) + 0.8 };
  },

  monitor(c) {
    const { s, id, anim, sound, at } = c, tTo = at(s.cues.to), tCheck = at(s.cues.check), tOrbs = at(s.cues.orbs), tBack = at(s.cues.back);
    let html = '';
    anim(c.start + 0.05, '#' + id + '-mon', 'rise');
    anim(c.start + 0.35, '#' + id + '-scr', 'pile'); sound('thud', c.start + 0.4, 0.5); sound('pop', c.start + 0.6, 0.5); sound('pop', c.start + 0.75, 0.5);
    html += '<span id="' + id + '-mon" class="monitor" style="' + pos(140, 260, 800) + '"><span class="mlabel">' + pic(s.from.icon) + '<b>' + esc(s.from.name) + '</b></span>'
      + '<span class="screen"><span id="' + id + '-scr" class="shot" style="background-image:url(\'' + esc(s.screen) + '\')"></span></span><span class="neck"></span><span class="foot"></span></span>';
    anim(tTo - 0.1, '#' + id + '-mon', 'park', { y: -110, s: 0.66 });
    anim(tTo + 0.1, '#' + id + '-to', 'rise'); sound('whoosh', tTo, 0.5);
    html += '<span id="' + id + '-to" class="mlabel solo" style="' + pos(60, 760, 960) + ';opacity:0">' + pic(s.to.icon) + '<b>' + esc(s.to.name) + '</b></span>';
    anim(tTo + 0.3, '#' + id + '-chk', 'rise');
    html += '<span id="' + id + '-chk" class="row check" style="' + pos(100, 860, 880, 150) + ';opacity:0"><span id="' + id + '-box" class="box"></span><span class="names"><b>' + esc(s.check.title) + ' <span class="info">i</span></b>' + (s.check.note ? '<i>' + esc(s.check.note) + '</i>' : '') + '</span></span>';
    const tTick = Math.max(tCheck, tTo + 0.8);
    html += pointer(c, 'ptr', 150, 945, tTick);
    anim(tTick, '#' + id + '-box', 'checked');
    const k = s.orbs.length, w = 200, g = 26, x0 = 540 - (k * w + (k - 1) * g) / 2, tO = Math.max(tOrbs, tTick + 0.3);
    s.orbs.forEach((col, i) => {
      anim(tO + i * 0.12, '#' + id + '-o' + i, 'pop'); sound('pop', tO + i * 0.12, 0.5);
      html += '<span id="' + id + '-o' + i + '" class="minimon" style="' + pos(x0 + i * (w + g), 1080, w) + ';opacity:0"><span class="mscreen"><span class="orb" style="--c:' + col + '"></span></span><span class="mneck"></span></span>';
    });
    anim(Math.max(tBack, tO + 0.6), '#' + id + '-mon', 'pulse');
    return { html, min: Math.max(tBack, tO + 0.6) + 1 };
  },

  swap(c) {
    const { s, id, anim, sound, at } = c, tTo = at(s.cues.to), tBr = at(s.cues.browser), tPage = at(s.cues.page), tClick = Math.max(at(s.cues.click), tPage + 0.5);
    let html = '';
    anim(c.start + 0.05, '#' + id + '-from', 'pop');
    anim(tTo - 0.1, '#' + id + '-from', 'flyup'); anim(tTo + 0.05, '#' + id + '-to', 'swapin'); sound('whoosh', tTo, 0.7);
    html += '<span id="' + id + '-from" class="hero" style="' + pos(290, 330, 500) + '">' + pic(s.from.icon, 'ico sq') + '<b>' + esc(s.from.name) + '</b></span>'
      + '<span id="' + id + '-to" class="hero" style="' + pos(290, 330, 500) + ';opacity:0">' + pic(s.to.icon, 'ico round') + '<b>' + esc(s.to.name) + '</b></span>';
    anim(tBr - 0.1, '#' + id + '-to', 'park', { y: -150, s: 0.62 });
    anim(tBr, '#' + id + '-br', 'rise'); sound('pop', tBr, 0.6);
    html += '<span id="' + id + '-br" class="card browser" style="' + pos(100, 640, 880) + ';opacity:0"><span class="bhead"><span class="globe"></span><span class="names"><b>' + esc(s.browser.title) + '</b><i id="' + id + '-st">' + esc(s.browser.status) + '</i></span><span id="' + id + '-spin" class="spin"></span><span id="' + id + '-done" class="okdot" style="visibility:hidden">✓</span></span>'
      + '<i class="url">' + esc(s.browser.url) + '</i>'
      + '<span id="' + id + '-sk" class="skels"><i class="skel"></i><i class="skel s2"></i><i class="skel s3"></i></span>'
      + '<span id="' + id + '-pg" class="page" style="opacity:0"><span class="hnbar"><span class="y">Y</span><b>' + esc(s.browser.bar) + '</b></span>' + [1, 2, 3, 4, 5].map(k => '<span class="hnrow"><i>' + k + '.</i><i class="skel"></i></span>').join('') + '</span>'
      + '<span id="' + id + '-act" class="btn light act" style="opacity:0">✋ ' + esc(s.browser.action) + '</span></span>';
    anim(tPage, '#' + id + '-spin', 'hide'); anim(tPage, '#' + id + '-done', 'show'); anim(tPage, '#' + id + '-sk', 'fadeout', { d: 0.2 }); anim(tPage + 0.1, '#' + id + '-pg', 'fade'); sound('tick', tPage, 0.8);
    anim(tPage + 0.2, '#' + id + '-act', 'pop');
    html += pointer(c, 'ptr', 720, 1200, tClick);
    anim(tClick, '#' + id + '-act', 'press');
    return { html, min: tClick + 0.9 };
  },

  team(c) {
    const { s, id, anim, sound, at } = c, tTeam = at(s.cues.team), tStatus = at(s.cues.status);
    let html = '';
    anim(c.start + 0.05, '#' + id + '-logo', 'glowup'); sound('whoosh', c.start + 0.1, 0.5);
    html += '<span id="' + id + '-logo" class="logo" style="' + pos(160, 520, 760, 323) + ';background-image:url(\'' + esc(s.logo) + '\')"></span>';
    anim(tTeam - 0.15, '#' + id + '-logo', 'fadeout', { d: 0.25 });
    anim(tTeam, '#' + id + '-brand', 'rise');
    html += '<span id="' + id + '-brand" class="dbrand" style="' + pos(60, 210, 960) + ';opacity:0"><span class="dmark"><i></i><i></i><i></i><i></i></span><b>' + esc(s.brand) + '</b><i class="ddot"></i></span>';
    const n = s.bots.length, cols = n > 2 ? 2 : n, size = 420, g = 30, x0 = 540 - (cols * size + (cols - 1) * g) / 2;
    s.bots.forEach((b, i) => {
      const x = x0 + (i % cols) * (size + g), y = 330 + Math.floor(i / cols) * (size + g), bid = id + '-b' + i, t = tTeam + 0.25 + i * 0.12, ts = tStatus + i * Math.max(0.2, Math.min(0.5, (c.last - tStatus) / n));
      anim(t, '#' + bid, 'pop'); sound('pop', t, 0.6);
      anim(ts, '#' + bid + '-s', 'rise'); anim(ts + 0.35, '#' + bid + '-sp', 'hide'); anim(ts + 0.35, '#' + bid + '-ok', 'show'); sound('tick', ts + 0.35, 0.7);
      html += '<span id="' + bid + '" class="bot" style="' + pos(x, y, size, size) + ';--c:' + b.color + ';opacity:0"><span class="bimg" style="background-image:url(\'' + esc(b.image) + '\')"></span>'
        + '<span id="' + bid + '-s" class="bstat" style="opacity:0"><span id="' + bid + '-sp" class="spin sm"></span><span id="' + bid + '-ok" class="okmark" style="visibility:hidden">✓</span>' + esc(b.status) + '</span></span>';
    });
    return { html, min: tStatus + 1.4 };
  },

  terminal(c) {
    // Over a full-frame person the terminal sits top-left, as in the reference; without one it is centred on a red glow.
    const { s, id } = c, over = s.person.layout === 'full';
    const term = typeTerminal(c, s.terminal, { x: 90, y: over ? 150 : 700, w: 900, small: 58, big: 140, until: c.last + 0.25 }); // this scene fills the frame (top 0)
    if (over) return { html: '<span class="scrim"></span>' + term.html, min: term.end + 1.2 };
    c.anim(c.start, '#' + id + '-glow', 'fade');
    return { html: '<span id="' + id + '-glow" class="glow" style="--g:' + s.glow + '"></span><span class="glowfloor"></span>' + term.html, min: term.end + 1.2 };
  },

  timeline(c) {
    const { s, id, anim, sound, at } = c, tBars = at(s.cues.bars), tFocus = at(s.cues.focus), n = s.rows.length, rowH = 170, top = 450, x0 = 380, w = 360;
    let html = '';
    s.rows.forEach((r, i) => {
      const y = top + i * rowH, rid = id + '-r' + i, t = c.start + 0.05 + i * Math.min(0.3, (tBars - c.start) / (n + 1)), len = Math.min(1, r.days / s.max) * w, tb = tBars + i * 0.12;
      anim(t, '#' + rid, 'stack'); sound('tick', t, 0.6);
      anim(tb, '#' + rid + '-bar', 'grow'); anim(tb + 0.35, '#' + rid + '-end', 'pop');
      if (s.focus >= 0 && i !== s.focus) anim(tFocus, '#' + rid + '-all', 'dim');
      html += '<span id="' + rid + '-all" class="trow" style="' + pos(60, y, 960, 130) + '"><span id="' + rid + '" class="tleft"><i class="mono">' + esc(r.date) + '</i>' + pic(r.icon, 'ico sq') + '</span>'
        + '<span id="' + rid + '-bar" class="tbar' + (i === s.focus ? ' on' : '') + '" style="' + pos(x0 - 60, 63, len) + '"></span>'
        + '<span id="' + rid + '-end" class="tend" style="' + pos(x0 - 60 + len - 50, 15) + ';opacity:0">' + pic(r.clone, 'ico round') + '<b class="mono">' + esc(String(r.days)) + ' ' + esc(r.unit) + '</b></span></span>';
    });
    sound('whoosh', tBars, 0.6);
    if (s.span) { anim(tBars + 0.5, '#' + id + '-span', 'fade'); html += '<span id="' + id + '-span" class="span" style="' + pos(x0, top - 90, w) + ';opacity:0"><b class="mono">' + esc(s.span) + '</b></span>'; }
    // He points at the last launch on "sourced": the focused row pulses.
    if (s.focus >= 0) anim(tFocus + 0.05, '#' + id + '-r' + s.focus + '-end', 'pulse');
    return { html, min: tFocus + 0.7 };
  },

  clock(c) {
    const { s, id, anim, sound, at } = c, tCount = at(s.cues.count), tRepo = Math.max(at(s.cues.repo), tCount + 1.2), p = s.post, r = s.repo;
    let html = '';
    anim(c.start + 0.05, '#' + id + '-post', 'rise'); sound('pop', c.start + 0.05, 0.6);
    html += '<span id="' + id + '-post" class="card post" style="' + pos(120, 230, 840) + '"><span class="phead">' + pic(p.icon, 'ico round') + '<span class="names"><b>' + esc(p.name) + '</b>' + (p.handle ? '<i>' + esc(p.handle) + '</i>' : '') + '</span></span>'
      + '<span class="pimg">' + (p.productIcon ? pic(p.productIcon, 'ico') : '') + '<b class="serif">' + esc(p.product) + '</b></span><i class="ptime">' + esc(p.time) + '</i></span>';
    anim(tCount - 0.2, '#' + id + '-line', 'drop');
    const d = Math.min(1.6, Math.max(0.8, tRepo - tCount - 0.3));
    anim(tCount, '#' + id + '-num', 'count', { to: s.count, d }); anim(tCount, '#' + id + '-cnt', 'fade');
    for (let k = 0; k < d; k += 0.12) sound('tick', tCount + k, 0.45);
    anim(tCount + d, '#' + id + '-num', 'block'); sound('ding', tCount + d, 0.4);
    html += '<span id="' + id + '-line" class="vline" style="' + pos(196, 700, 6, 300) + '"></span>'
      + '<span id="' + id + '-cnt" class="counter" style="' + pos(290, 760) + ';opacity:0"><b id="' + id + '-num" class="mono">' + String(s.count).replace(/\d/g, '0') + '</b><i class="mono">' + esc(s.unit) + '</i></span>';
    anim(tRepo, '#' + id + '-repo', 'rise'); sound('pop', tRepo, 0.6);
    html += '<span id="' + id + '-repo" class="card repo2card" style="' + pos(120, 1040, 840) + ';opacity:0"><span class="phead">' + pic(r.icon, 'ico round') + '<span class="rname">' + (r.owner ? '<i>' + esc(r.owner) + ' / </i>' : '') + '<b>' + esc(r.name) + '</b></span></span>' + (r.time ? '<i class="ptime">' + esc(r.time) + '</i>' : '') + '</span>';
    return { html, min: tRepo + 1 };
  },

  cta(c) {
    const { s, id, anim, sound, at } = c, tLinks = at(s.cues.links);
    const term = typeTerminal(c, s.terminal, { x: 90, y: 330, w: 900, small: 58, big: 120, until: c.last + 1.2 });
    let html = term.html;
    const cols = s.links.length > 1 ? 2 : 1, w = 440, g = 20, x0 = 540 - (cols * w + (cols - 1) * g) / 2;
    s.links.forEach((l, i) => {
      const lid = id + '-l' + i, t = tLinks + i * 0.15;
      anim(t, '#' + lid, 'pop'); sound('pop', t, 0.6); anim(t + 0.6, '#' + lid, 'pulse');
      html += '<span id="' + lid + '" class="row link" style="' + pos(x0 + (i % cols) * (w + g), 640 + Math.floor(i / cols) * 150, w, 130) + ';opacity:0">' + pic(l.icon, 'ico sq') + '<span class="names">' + (l.owner ? '<i>' + esc(l.owner) + '/</i>' : '') + '<b>' + esc(l.name) + '</b></span></span>';
    });
    const rows = Math.ceil(s.links.length / cols);
    if (s.button) { const t = tLinks + s.links.length * 0.15 + 0.2; anim(t, '#' + id + '-btn', 'rise'); sound('tick', t); html += '<span id="' + id + '-btn" class="row guide" style="' + pos(80, 660 + rows * 150, 920, 120) + ';opacity:0"><span class="doc"></span><b>' + esc(s.button) + '</b></span>'; }
    return { html, min: tLinks + s.links.length * 0.15 + 1.8 };
  }
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values, positionals } = parseArgs({ allowPositionals: true, options: { config: { type: 'string' } } });
    const command = positionals[0] || 'build', config = readConfig(values.config ? path.resolve(values.config) : undefined);
    if (command === 'build') {
      const { metadata } = build(config);
      if (!metadata.person.filled) console.log('Person slot is empty: a placeholder stands in. `node scripts/build.mjs slots` lists what to deliver to ' + metadata.person.file + ', then set person.video.');
    } else if (command === 'slots') console.log(JSON.stringify(slots(config), null, 2));
    else throw new Error('Usage: node scripts/build.mjs [build | slots] [--config file.json]');
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
