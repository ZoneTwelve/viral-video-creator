import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { repositoryRoot } from './runtime-paths.mjs';

const help = [
  'Usage: pnpm character check <name>',
  '       pnpm character attach <name> <key> <image>',
  '       pnpm character sheet <name> [--only <id>] [--call]',
  '       pnpm character lines <name> --template <template> [--config <file>] [--write]',
  '       pnpm character finish <name> --template <template> [--config <file>]',
  '       pnpm character shots <name> --template <template> [--config <file>] [--only <shot>] [--model <model and quality>] [--call]',
  'check  lists what is still missing before the character may be used in a video (see characters/AGENT.md).',
  'attach uploads a reference image to YouMind under <key> (e.g. source), so sheet prompts can attach it.',
  'sheet  the character sheet and portrait prompts, in the order they have to be made.',
  'lines  a `pnpm tts --jobs` file that speaks every shot in the character\'s cloned voice.',
  'finish runs the character\'s voice.finish filter over those lines (the untouched takes move to voice-raw/).',
  'shots  one video prompt per empty person slot of a template.',
  'Without --call / --write the prompts are only printed. --call sends them through the YouMind CLI (YOUMIND_API_KEY),',
  'shots --call refuses a character that fails check; --test allows one take before the character is approved.',
  'waits for the result and saves it: sheet images under characters/<name>/sheet/, clips into the template\'s person slots.',
  'Replies and YouMind file IDs are kept under intermediate/characters/<name>/.'
].join('\n');

export function readCharacter(name) {
  const file = path.join(repositoryRoot, 'characters', name, 'character.json');
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name || '') || !fs.existsSync(file)) throw new Error('No character at characters/' + name + '/character.json.');
  const c = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (c.name !== name) throw new Error('character.json name must match its folder: ' + name);
  for (const key of ['identity', 'looks', 'camera', 'performance', 'never', 'voice', 'sheet']) if (!c[key]) throw new Error(`characters/${name}/character.json is missing ${key}.`);
  if (!c.looks[c.defaultLook]) throw new Error('defaultLook must name one of looks.');
  return c;
}

export const sourceModes = ['description', 'reference', 'portrait'];
// Everything characters/AGENT.md requires before a character may appear in a video. `approval: false` leaves out
// the sign-off itself, for the one test take that is part of it.
export function problems(c, { approval = true } = {}) {
  const folder = path.join(repositoryRoot, 'characters', c.name), missing = [], text = value => typeof value === 'string' && value.trim();
  if (!sourceModes.includes(c.source?.mode)) missing.push('source.mode must be description, reference or portrait');
  if (c.source?.mode === 'portrait' && !text(c.source.consent)) missing.push('source.consent: who is in the portrait and how they agreed to it');
  if (c.source?.mode === 'reference' && !text(c.source.differs)) missing.push('source.differs: how the character differs from the reference');
  for (const [key, value] of [['persona', c.persona], ['identity.marks', c.identity.marks], ['camera', c.camera], ['performance', c.performance], ['voice.persona', c.voice.persona], ['voice.instruct', c.voice.instruct], ['voice.reference.text', c.voice.reference?.text]]) if (!text(value)) missing.push(key + ' is empty');
  if (!c.never.length) missing.push('never is empty');
  for (const item of c.sheet) if (!fs.existsSync(path.join(folder, item.file))) missing.push(`sheet "${item.id}" has not been made (${item.file})`);
  for (const id of ['turnaround', 'expressions', 'portrait']) if (!c.sheet.some(item => item.id === id)) missing.push(`sheet needs a "${id}" item`);
  if (!c.voice.reference?.file || !fs.existsSync(path.join(folder, c.voice.reference.file))) missing.push('voice reference clip has not been made');
  if (approval && !(text(c.approved?.date) && text(c.approved?.by))) missing.push('approved: the user has not signed the character off (date, by)');
  return missing;
}

// The lock is pasted, unchanged, into every image and video prompt: that is what keeps her the same person.
export function lock(c, look = c.defaultLook) {
  const l = c.looks[look];
  if (!l) throw new Error(`${c.name} has no look "${look}".`);
  const list = object => Object.entries(object).map(([key, value]) => `- ${key}: ${value}`).join('\n');
  return [
    `CHARACTER LOCK: ${c.displayName}, a fictional person. Keep every point exactly; change nothing that is not asked for.`,
    list(c.identity),
    `LOOK "${look}":`, list(l),
    'NEVER:', c.never.map(n => '- ' + n).join('\n')
  ].join('\n');
}

export function sheetPrompt(c, item) {
  return [
    `Generate one image with ${item.model || 'the best photorealistic image model available'}. Aspect ratio ${item.aspect}.`,
    item.brief,
    item.id === 'portrait' ? 'CAMERA: ' + c.camera : 'Ignore the location and light of the look for this sheet: plain studio background only.',
    lock(c),
    item.uses.length ? `The attached image${item.uses.length > 1 ? 's are' : ' is'} the approved reference for this person (${item.uses.join(', ')}). Match the face, hair and outfit exactly.` : '',
    'Return only the image file.'
  ].filter(Boolean).join('\n\n');
}

export function shotPrompt(c, slot, model) {
  const seconds = Math.ceil(slot.seconds + 0.5);
  return [
    `Generate one video with ${model || 'Seedance (the newest version available)'}, ${slot.aspect || '9:16 vertical'}, ${model ? '' : '1080p, '}${seconds} seconds, one continuous take, with synchronized speech audio.`,
    model ? 'Use exactly this model and quality. I confirm the credit spend for this one video, so generate it without asking me anything. If it cannot be generated with these settings, say why in one line and stop.' : '',
    `SHOT ${slot.id}: ${slot.direction || 'She talks to the camera.'}`,
    `She says this line once, in natural ${c.voice.language} with accurate lip sync, starting within the first 0.3 s and finishing by ${slot.speakBy ?? slot.seconds} s:\n「${slot.say}」`,
    'VOICE: ' + c.voice.instruct,
    'CAMERA: ' + c.camera,
    'PERFORMANCE: ' + c.performance,
    slot.layout === 'split' ? `FRAMING: only the ${/top/.test(slot.visible) ? 'top' : 'bottom'} half of the frame is shown in the edit, so keep her whole face and one hand inside that half.` : '',
    lock(c),
    'The attached images are her approved character sheet and portrait. Use the portrait as the first frame and keep her identical to the sheet. No music, no sound effects, no text on screen.',
    'Return only the video file.'
  ].filter(Boolean).join('\n\n');
}

async function templateSlots(template, configFile) {
  const build = path.join(repositoryRoot, 'templates', template || '', 'scripts/build.mjs');
  if (!template || !fs.existsSync(build)) throw new Error('--template must name a template with person slots, e.g. switch-ad.');
  const module = await import(pathToFileURL(build).href);
  if (typeof module.slots !== 'function') throw new Error(template + ' has no person slots.');
  return { module, list: module.slots(module.readConfig(configFile ? path.resolve(configFile) : undefined)) };
}

function youmind(api, body) {
  const result = spawnSync(path.join(repositoryRoot, 'node_modules/.bin/youmind'), ['call', api], { input: JSON.stringify(body), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (result.status !== 0) throw new Error(`YouMind refused ${api}: ${(result.stdout || result.stderr || '').trim().slice(0, 300)}`);
  return JSON.parse(result.stdout);
}

// Sends one prompt as a YouMind chat, waits for the generation, and saves the newest generated file to `target`.
// `key` is the name later prompts use to attach the result (kept in intermediate/characters/<name>/youmind.json).
async function send(c, id, message, uses, target, key) {
  const work = path.join(repositoryRoot, 'intermediate/characters', c.name);
  fs.mkdirSync(work, { recursive: true });
  const idsFile = path.join(work, 'youmind.json'), ids = { files: {}, ...(fs.existsSync(idsFile) ? JSON.parse(fs.readFileSync(idsFile, 'utf8')) : {}) };
  const missing = uses.filter(use => !ids.files[use]);
  if (missing.length) throw new Error(`${id} needs ${missing.join(', ')} first: generate ${missing.length > 1 ? 'them' : 'it'} with "pnpm character sheet ${c.name} --only <id> --call".`);
  const chat = youmind('createChat', { message, ...(ids.boardId ? { boardId: ids.boardId } : {}),
    ...(uses.length ? { atReferences: uses.map(use => ({ type: 'file', id: ids.files[use], name: use, instruction: 'Character reference: keep this exact person.' })) } : {}) });
  let messages = chat.messages;
  for (let i = 0; messages.at(-1).status === 'generating' && i < 180; i++) {
    await new Promise(resolve => setTimeout(resolve, 10000));
    messages = youmind('listMessages', { chatId: chat.id }).messages;
  }
  fs.writeFileSync(path.join(work, id + '.messages.json'), JSON.stringify({ chatId: chat.id, messages }, null, 2));
  const reply = messages.at(-1), media = (reply.blocks || []).flatMap(block => block.toolResult?.mediaIds || (block.toolResult?.gen_media_id ? [block.toolResult.gen_media_id] : [])).at(-1);
  if (reply.status !== 'success' || !media) throw new Error(`${id}: YouMind finished with status "${reply.status}" and ${media ? 'a' : 'no'} file. See intermediate/characters/${c.name}/${id}.messages.json (chat ${chat.id}).`);
  // Generated videos come back without a download link; their file record carries the CDN address as playUrl.
  const got = youmind('download', { id: media }), downloadUrl = got.downloadUrl || got.file?.playUrl;
  if (!downloadUrl) throw new Error(`${id}: YouMind file ${media} has no download link yet.`);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, Buffer.from(await (await fetch(downloadUrl)).arrayBuffer()));
  if (key) { ids.files[key] = media; fs.writeFileSync(idsFile, JSON.stringify(ids, null, 2) + '\n'); }
  console.log(`${id}: saved ${path.relative(repositoryRoot, target)} (YouMind file ${media}).`);
}

async function main(argv) {
  const { values, positionals } = parseArgs({ args: argv.filter(arg => arg !== '--'), allowPositionals: true, options: {
    help: { type: 'boolean' }, test: { type: 'boolean' }, only: { type: 'string' }, call: { type: 'boolean' }, write: { type: 'boolean' }, template: { type: 'string' }, config: { type: 'string' }, model: { type: 'string' }
  } });
  const [command, name] = positionals;
  if (values.help || !command) { console.log(help); return; }
  const c = readCharacter(name), show = (id, text) => console.log(`\n===== ${id} =====\n${text}`);

  if (command === 'check') {
    const missing = problems(c);
    console.log(missing.length ? `${c.name} is not ready:\n` + missing.map(m => '- ' + m).join('\n') : `${c.name} is locked: approved ${c.approved.date} by ${c.approved.by}.`);
    if (missing.length) process.exitCode = 1;
  } else if (command === 'attach') {
    // Three steps: ask for an upload address by hash, PUT the bytes, then register the file on the board.
    const [, , key, file] = positionals, types = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
    const mimeType = types[path.extname(file || '').toLowerCase()];
    if (!/^[a-z][a-z0-9-]*$/.test(key || '') || !mimeType || !fs.existsSync(file)) throw new Error('Usage: pnpm character attach <name> <key> <image.png|jpg|webp>');
    const work = path.join(repositoryRoot, 'intermediate/characters', c.name), idsFile = path.join(work, 'youmind.json');
    fs.mkdirSync(work, { recursive: true });
    const ids = { files: {}, ...(fs.existsSync(idsFile) ? JSON.parse(fs.readFileSync(idsFile, 'utf8')) : {}) };
    const bytes = fs.readFileSync(file), hash = createHash('sha256').update(bytes).digest('hex');
    const slot = youmind('genSignedPutUrlIfNotExist', { hash, mimeType });
    if (!slot.alreadyExists) { const put = await fetch(slot.uploadUrl, { method: 'PUT', headers: { 'Content-Type': mimeType }, body: bytes }); if (!put.ok) throw new Error(`Upload failed: ${put.status}`); }
    const created = youmind('replace', { ...(ids.boardId ? { boardId: ids.boardId } : {}), title: `${c.name}-${key}${path.extname(file).toLowerCase()}`, hash, mimeType, cdnUrl: slot.cdnUrl });
    const fileId = created.id || created.file?.id;
    if (!fileId) throw new Error('YouMind did not return a file ID: ' + JSON.stringify(created).slice(0, 200));
    ids.files[key] = fileId; fs.writeFileSync(idsFile, JSON.stringify(ids, null, 2) + '\n');
    console.log(`${key}: uploaded as YouMind file ${fileId}.`);
  } else if (command === 'sheet') {
    for (const item of c.sheet.filter(item => !values.only || item.id === values.only)) {
      const message = sheetPrompt(c, item);
      if (values.call) await send(c, item.id, message, item.uses, path.join(repositoryRoot, 'characters', c.name, item.file), item.id); else show(`${item.id} → characters/${c.name}/${item.file}`, message);
    }
  } else if (command === 'lines') {
    const reference = path.join(repositoryRoot, 'characters', c.name, c.voice.reference.file);
    const { list } = await templateSlots(values.template, values.config), folder = path.join(repositoryRoot, 'templates', values.template);
    // Paths in a jobs file are relative to it, so it sits in the template folder next to assets/.
    const jobs = list.filter(slot => slot.say).map(slot => ({ text: slot.say, output: slot.voice, ref_audio: path.relative(folder, reference), ref_text: c.voice.reference.text, language: c.voice.tts.language }));
    if (!values.write) { console.log(JSON.stringify(jobs, null, 2)); return; }
    if (!fs.existsSync(reference)) throw new Error(`${c.name} has no voice reference yet: characters/${c.name}/${c.voice.reference.file}.`);
    const file = path.join(folder, path.dirname(path.dirname(list[0].voice)), 'voice-jobs.json');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(jobs.map(job => ({ ...job, output: path.relative(path.dirname(file), path.join(folder, job.output)), ref_audio: path.relative(path.dirname(file), reference) })), null, 2) + '\n');
    console.log(`Wrote ${jobs.length} lines. Run: pnpm tts --jobs ${path.relative(repositoryRoot, file)} --seed ${c.voice.tts.seed}`);
  } else if (command === 'finish') {
    // TTS comes out studio-clean and evenly paced; the filter trims dead air and makes it sound like the phone that filmed her.
    if (!c.voice.finish) throw new Error(`${c.name} has no voice.finish filter.`);
    const { list } = await templateSlots(values.template, values.config), folder = path.join(repositoryRoot, 'templates', values.template);
    for (const slot of list) {
      const file = path.join(folder, slot.voice), raw = path.join(path.dirname(path.dirname(file)), 'voice-raw', path.basename(file));
      if (!fs.existsSync(raw)) { if (!fs.existsSync(file)) continue; fs.mkdirSync(path.dirname(raw), { recursive: true }); fs.renameSync(file, raw); }
      const result = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-af', c.voice.finish, '-ar', '48000', '-ac', '1', file], { encoding: 'utf8' });
      if (result.status !== 0) throw new Error(`ffmpeg could not finish ${slot.id}: ${result.stderr}`);
    }
    console.log(`Finished ${list.length} lines for ${c.name}.`);
  } else if (command === 'shots') {
    const { list } = await templateSlots(values.template, values.config);
    if (values.call) {
      const missing = problems(c, { approval: !values.test });
      if (missing.length) throw new Error(`${c.name} is not ready for video (characters/AGENT.md):\n` + missing.map(m => '- ' + m).join('\n'));
      if (values.test && !values.only) throw new Error('--test generates one take: add --only <take>.');
    }
    for (const slot of list.filter(slot => !slot.filled && (!values.only || slot.id === values.only))) {
      const message = shotPrompt(c, slot, values.model);
      if (values.call) await send(c, 'shot-' + slot.id, message, c.sheet.map(item => item.id), path.join(repositoryRoot, 'templates', values.template, slot.file)); else show(`${slot.id} → templates/${values.template}/${slot.file}`, message);
    }
  } else throw new Error(help);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  main(process.argv.slice(2)).catch(error => { console.error(error.message); process.exitCode = 1; });
}
