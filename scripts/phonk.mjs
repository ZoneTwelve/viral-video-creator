// An original drift-phonk bed, synthesised from scratch (no samples, nothing to license): 808 cowbell riff, distorted
// 808 bass, half-time trap drums. It follows the video's timeline: a muffled intro with a riser, the drop on `drop`,
// a final impact on `stop`, then the reverb tail until `length`. The first beat is at 0 s, so a template can put its
// cuts on the same grid (60 / bpm).
//
// After the drop it moves through 4-bar phrases (riff, answer riff, breakdown and second drop, counter-melody), and
// `accents` (the video's cuts) get a light crash.
//
// usage: node scripts/phonk.mjs --bpm 145 --drop 4.97 --stop 40.2 --length 41.5 --output bed.wav [--key C#] [--seed 1] [--accents 7.1,10.4]
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';

const SR = 44100;
const NOTES = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const freq = midi => 440 * 2 ** ((midi - 69) / 12);

function random(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// RBJ biquad, in place.
function biquad(buf, type, f, q = 0.707) {
  const w = 2 * Math.PI * Math.min(f, SR * 0.45) / SR, al = Math.sin(w) / (2 * q), c = Math.cos(w);
  const k = { low: [(1 - c) / 2, 1 - c, (1 - c) / 2], high: [(1 + c) / 2, -(1 + c), (1 + c) / 2], band: [al, 0, -al] }[type];
  const a0 = 1 + al, b0 = k[0] / a0, b1 = k[1] / a0, b2 = k[2] / a0, a1 = -2 * c / a0, a2 = (1 - al) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < buf.length; i++) { const x = buf[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; buf[i] = y; }
  return buf;
}
// A small Schroeder reverb (four combs, two allpasses).
function reverb(input, decay = 0.82) {
  const out = new Float32Array(input.length), combs = [1557, 1617, 1491, 1422], passes = [556, 441];
  for (const d of combs) {
    const line = new Float32Array(d); let p = 0, low = 0;
    for (let i = 0; i < input.length; i++) { const y = line[p]; low = y * 0.7 + low * 0.3; line[p] = input[i] + low * decay; p = (p + 1) % d; out[i] += y / combs.length; }
  }
  for (const d of passes) {
    const line = new Float32Array(d); let p = 0;
    for (let i = 0; i < out.length; i++) { const b = line[p], y = -out[i] + b; line[p] = out[i] + b * 0.5; p = (p + 1) % d; out[i] = y; }
  }
  return out;
}
const add = (bus, sound, at, gain = 1) => { const s = Math.round(at * SR); for (let i = 0; i < sound.length && s + i < bus.length; i++) if (s + i >= 0) bus[s + i] += sound[i] * gain; };
const shape = (n, f) => { const b = new Float32Array(n); for (let i = 0; i < n; i++) b[i] = f(i / SR, i); return b; };

export function phonk({ bpm = 145, drop, stop, length, key = 'C#', seed = 1, accents = [] }) {
  if (!(bpm >= 90 && bpm <= 180)) throw new Error('bpm must be 90–180.');
  if (!(drop >= 0 && stop > drop && length >= stop)) throw new Error('Need 0 ≤ drop < stop ≤ length (seconds).');
  const rnd = random(seed), noise = n => shape(n, () => rnd() * 2 - 1), beat = 60 / bpm, step = beat / 4, bar = beat * 4;
  const n = Math.ceil(length * SR), root = 60 + (NOTES[key] ?? 1);
  const drums = new Float32Array(n), bass = new Float32Array(n), bell = new Float32Array(n), fx = new Float32Array(n);

  // One-shots.
  const kick = shape(0.55 * SR, t => Math.tanh(1.6 * Math.sin(2 * Math.PI * (45 * t + (110 / 35) * (1 - Math.exp(-t * 35)))) * Math.exp(-t * 6)));
  const click = biquad(noise(0.006 * SR), 'high', 3000).map((v, i) => v * (1 - i / (0.006 * SR)) * 0.6);
  for (let i = 0; i < click.length; i++) kick[i] += click[i];
  const snare = biquad(noise(0.25 * SR), 'band', 1900, 0.8).map((v, i) => {
    const t = i / SR, clap = [0, 0.011, 0.022].reduce((s, o) => s + (t >= o ? Math.exp(-(t - o) * (o < 0.02 ? 140 : 16)) : 0), 0);
    return v * 2.2 * clap + 0.5 * Math.sin(2 * Math.PI * 185 * t) * Math.exp(-t * 28);
  });
  const hat = (open) => biquad(noise((open ? 0.35 : 0.06) * SR), 'high', 7200).map((v, i) => v * Math.exp(-(i / SR) * (open ? 11 : 70)));
  const closed = hat(false), opened = hat(true);
  // The 808 cowbell: two square-ish oscillators a fifth-and-a-bit apart, band-passed, distorted.
  const cowbell = midi => {
    const f = freq(midi), b = shape(0.42 * SR, t => {
      const env = t < 0.004 ? t / 0.004 : 0.35 * Math.exp(-(t - 0.004) * 7) + 0.65 * Math.exp(-(t - 0.004) * 45);
      return (Math.tanh(5 * Math.sin(2 * Math.PI * f * t)) + Math.tanh(5 * Math.sin(2 * Math.PI * f * 1.4815 * t))) * env;
    });
    biquad(b, 'band', f * 1.6, 1.1); return b.map(v => Math.tanh(3.2 * v) * 0.8);
  };
  // Distorted 808 bass held until `len`.
  const sub = (midi, len) => {
    const f = freq(midi);
    return shape((len + 0.12) * SR, t => {
      const ph = 2 * Math.PI * f * (t + 0.6 / 40 * (1 - Math.exp(-t * 40)));
      const env = Math.exp(-t * 2.2) * (t > len ? Math.exp(-(t - len) * 40) : 1) * Math.min(1, t / 0.003);
      return Math.tanh(3 * (Math.sin(ph) + 0.25 * Math.sin(2 * ph)) * env) * 0.9;
    });
  };

  // The riff: two bars of sixteenths in natural minor (semitones from the root), the phonk call-and-answer.
  const riffA = [[[0, 0], [3, 0], [6, 3], [8, 0], [10, 7], [12, 3], [14, 0]], [[0, 0], [3, 0], [6, 3], [8, 8], [10, 7], [12, 5], [14, 3]]], riff = riffA;
  const bells = {}; const bellOf = m => (bells[m] ??= cowbell(m));
  const bassLine = [0, 0, -4, -2]; // root, root, b6, b7 — one per bar
  const firstBar = Math.floor(drop / bar - 1e-9);

  // Intro: the riff, muffled, from the first full bar, with soft hats; then a riser into the drop.
  for (let b = 0; b * bar < drop; b++) for (const [s, deg] of riff[b % 2]) { const t = b * bar + s * step; if (t < drop - step) add(fx, bellOf(root + 12 + deg), t, 0.5); }
  biquad(fx, 'low', 900, 0.9);
  for (let t = 0; t < drop; t += step * 2) add(fx, closed, t, 0.12);
  const riseLen = Math.min(drop, beat * 2);
  const riser = biquad(noise(riseLen * SR), 'high', 1500).map((v, i) => v * (i / (riseLen * SR)) ** 2 * 0.5);
  add(fx, riser, drop - riseLen);

  // Main: 4-bar phrases from the drop (a short video changes every few seconds), each changing something:
  //   A  — the call-and-answer riff over the half-time kit
  //   B  — an answer riff an octave up, double-time snares, a gliding 808 line, sixteenth hats and ghost snares
  //   A2 — the riff doubled an octave up, open hats on the offbeats, a long-note counter-melody on top
  //   B2 — B with the counter-melody
  // A phrase with another after it ends on a fill; before an A2 the last bar breaks down instead (drums and 808 out,
  // the bell muffled, a riser and a snare build), so the next phrase lands like a second drop.
  const bellHi = new Float32Array(n), lead = new Float32Array(n), dark = new Float32Array(n);
  const riffB = [[[0, 12], [2, 12], [4, 10], [6, 7], [8, 8], [10, 7], [12, 3], [14, 5]], [[0, 7], [3, 7], [6, 8], [8, 10], [10, 12], [12, 10], [14, 7]]];
  const counter = [[[0, 15, 6], [8, 14, 6]], [[0, 12, 6], [8, 10, 8]], [[0, 15, 6], [8, 17, 6]], [[0, 19, 4], [6, 17, 4], [12, 15, 4]]];
  const bassB = [0, -2, -4, -5];
  const kicksOf = (kind, b) => kind[0] === 'A' ? (b % 2 ? [0, 3, 6, 10] : [0, 6, 10, 11]) : (b % 2 ? [0, 3, 10] : [0, 7, 10, 13]);
  // A soft, detuned saw lead with a slow vibrato: the long notes of the counter-melody.
  const leadNote = (midi, len) => {
    const f = freq(midi), b = shape((len + 0.25) * SR, t => {
      const vib = 1 + 0.004 * Math.sin(2 * Math.PI * 5.5 * t) * Math.min(1, Math.max(0, (t - 0.12) / 0.2));
      let v = 0; for (const d of [0.9954, 1.0046]) for (let h = 1; h <= 6; h++) v += Math.sin(2 * Math.PI * f * d * h * vib * t) / h;
      const env = Math.min(1, t / 0.02) * (t < len ? 0.75 + 0.25 * Math.exp(-t * 4) : 0.75 * Math.exp(-(t - len) * 14));
      return v * env * 0.22;
    });
    return biquad(b, 'low', 2600, 0.8);
  };
  // An 808 that slides in from the previous note.
  const glide = (from, to, len) => {
    const f0 = freq(from), f1 = freq(to);
    let ph = 0;
    return shape((len + 0.12) * SR, t => {
      ph += 2 * Math.PI * (f1 + (f0 - f1) * Math.exp(-t * 28)) / SR;
      const env = Math.exp(-t * 2.2) * (t > len ? Math.exp(-(t - len) * 40) : 1) * Math.min(1, t / 0.003);
      return Math.tanh(3 * (Math.sin(ph) + 0.25 * Math.sin(2 * ph)) * env) * 0.9;
    });
  };
  const tom = shape(0.4 * SR, t => Math.tanh(1.4 * Math.sin(2 * Math.PI * (120 * t + (140 / 18) * (1 - Math.exp(-t * 18))))) * Math.exp(-t * 9));
  const swell = (len) => { const c = biquad(noise(len * SR), 'high', 5000); return c.map((v, i) => v * (i / c.length) ** 3 * 0.45); };
  const kindOf = ph => ph < 4 ? ['A', 'B', 'A2', 'B2'][ph] : ph % 2 ? 'B2' : 'A2';
  const boom = shape(2.6 * SR, t => Math.tanh(2 * Math.sin(2 * Math.PI * (32 * t + (90 / 6) * (1 - Math.exp(-t * 6)))) * Math.exp(-t * 1.6)));
  const crash = biquad(noise(2.2 * SR), 'high', 4500).map((v, i) => v * Math.exp(-(i / SR) * 2.4) * 0.35);
  const kickTimes = [], PHRASE = 4;
  const bars = Math.ceil((stop - drop) / bar - 1e-9);
  let prevBass = root - 24;
  for (let b = 0; b < bars; b++) {
    const t0 = drop + b * bar, phrase = Math.floor(b / PHRASE), pos = b % PHRASE, kind = kindOf(phrase);
    const nextKind = kindOf(phrase + 1), last = pos === PHRASE - 1 && b + 1 < bars - 1;
    const breakdown = last && nextKind === 'A2', fill = last && !breakdown;
    const riff = kind[0] === 'A' ? riffA : riffB;
    if (breakdown) {
      // Drums and 808 out; the riff muffled; eighths, then sixteenths of snare rising into the next phrase.
      for (const [s, deg] of riff[b % 2]) add(dark, bellOf(root + 12 + deg), t0 + s * step, 0.5);
      for (let s = 0; s < 16; s += s < 8 ? 2 : 1) add(drums, snare, t0 + s * step, 0.12 + 0.4 * (s / 16) ** 2);
      const r = swell(bar); add(fx, r, t0);
      continue;
    }
    // Phrase starts: a crash (a sub boom too, after a breakdown).
    if (pos === 0 && b > 0) { add(fx, crash, t0, 0.55); if (kind === 'A2') { add(fx, boom, t0, 0.6); } }
    const kicks = kicksOf(kind, b), line = kind[0] === 'A' ? bassLine : bassB, note = root - 24 + line[b % 4];
    kicks.forEach((s, k) => {
      const t = t0 + s * step; if (t >= stop) return;
      add(drums, kick, t, 0.95); kickTimes.push(t);
      const len = Math.max(step, Math.min(((k + 1 < kicks.length ? kicks[k + 1] : 16) - s) * step, stop - t) - 0.02);
      add(bass, kind[0] === 'B' && k === 0 && prevBass !== note ? glide(prevBass, note, len) : sub(note, len), t, 0.42);
    });
    prevBass = note;
    // A keeps the half-time snare on beat 3; B switches to double time (beats 2 and 4) with a ghost note.
    for (const s of kind[0] === 'A' ? [8] : [4, 12]) if (t0 + s * step < stop) add(drums, snare, t0 + s * step, 0.55);
    if (kind[0] === 'B' && b % 2 && t0 + 15 * step < stop) add(drums, snare, t0 + 15 * step, 0.18); // ghost
    if (kind[0] === 'A') {
      // A2 lifts with an open hat on every offbeat.
      for (let s = 0; s < 16; s += 2) if (t0 + s * step < stop) add(drums, s === 14 || (kind === 'A2' && s % 4 === 2) ? opened : closed, t0 + s * step, s % 4 ? 0.16 : 0.22);
      if (b % 4 === 3) for (let r = 0; r < 6; r++) { const t = t0 + 12 * step + r * (step * 2 / 3); if (t < stop) add(drums, closed, t, 0.14); } // triplet roll
    } else {
      for (let s = 0; s < 16; s++) if (t0 + s * step < stop) add(drums, s === 6 || s === 14 ? opened : closed, t0 + s * step, s % 2 ? 0.1 : s % 4 ? 0.15 : 0.2);
      if (pos === 1) for (let r = 0; r < 8; r++) { const t = t0 + 12 * step + r * step / 2; if (t < stop) add(drums, closed, t, 0.1 + r * 0.012); } // 32nd roll
    }
    if (fill) {
      // The last beat of the phrase: sixteenth snares rising, a falling tom, a swell into the next downbeat.
      for (let s = 12; s < 16; s++) add(drums, snare, t0 + s * step, 0.22 + (s - 12) * 0.08);
      add(drums, tom, t0 + 14 * step, 0.5); add(fx, swell(beat), t0 + 12 * step);
    }
    for (const [s, deg] of riff[b % 2]) { const t = t0 + s * step; if (t < stop) add(bell, bellOf(root + 12 + deg), t, 0.42); }
    if (kind === 'A2') for (const [s, deg] of riff[b % 2]) { const t = t0 + s * step; if (t < stop) add(bellHi, bellOf(root + 24 + deg), t, 0.2); }
    if (kind.endsWith('2')) for (const [s, deg, len] of counter[b % 4]) { const t = t0 + s * step; if (t < stop) add(lead, leadNote(root + deg, Math.min(len * step, stop - t)), t, 0.5); }
  }
  // Answers the video cuts to get a light crash, so the music hits with the picture.
  for (const t of accents) if (t > drop + 0.3 && t < stop - 0.3 && Math.abs(((t - drop + bar) % (bar * PHRASE)) - bar) > 0.05) add(fx, crash, t, 0.22);
  // Pump the bass, bell and lead under every kick.
  const duck = new Float32Array(n).fill(1);
  for (const t of kickTimes) {
    const i0 = Math.round(t * SR); for (let i = 0; i < 0.14 * SR && i0 + i < n; i++) duck[i0 + i] = Math.min(duck[i0 + i], 0.25 + 0.75 * (i / (0.16 * SR)));
  }
  // Impacts on the drop and the stop: a sub boom, a crash and (on the stop) one last bell left to ring.
  for (const t of [drop, stop]) { add(fx, boom, t, 0.7); add(fx, crash, t, 0.8); add(drums, kick, t, 1); }
  add(bell, bellOf(root + 12), stop, 0.5);
  biquad(dark, 'low', 900, 0.9);

  const melodic = new Float32Array(n); for (let i = 0; i < n; i++) melodic[i] = bell[i] + bellHi[i] + lead[i];
  const wet = reverb(melodic, 0.84), out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = Math.tanh(0.85 * (drums[i] + (bass[i] + (bell[i] + bellHi[i]) * 0.8 + lead[i]) * duck[i] + wet[i] * 0.22 + fx[i] + dark[i]));
  const fade = Math.round(0.4 * SR); for (let i = 0; i < fade; i++) out[n - 1 - i] *= i / fade;
  const peak = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
  return out.map(v => v / peak * 0.89);
}

export function writeWav(file, samples) {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((v, i) => data.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(v * 32767))), i * 2));
  const head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22); head.writeUInt32LE(SR, 24); head.writeUInt32LE(SR * 2, 28); head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.concat([head, data]));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values: v } = parseArgs({ options: { bpm: { type: 'string', default: '145' }, drop: { type: 'string' }, stop: { type: 'string' }, length: { type: 'string' },
    key: { type: 'string', default: 'C#' }, seed: { type: 'string', default: '1' }, accents: { type: 'string', default: '' }, output: { type: 'string' } } });
  if (!v.drop || !v.stop || !v.length || !v.output) { console.error('usage: node scripts/phonk.mjs --bpm 145 --drop <s> --stop <s> --length <s> --output bed.wav [--key C#] [--seed 1]'); process.exit(1); }
  writeWav(path.resolve(v.output), phonk({ bpm: Number(v.bpm), drop: Number(v.drop), stop: Number(v.stop), length: Number(v.length), key: v.key, seed: Number(v.seed), accents: v.accents ? v.accents.split(',').map(Number) : [] }));
}
