// An original drift-phonk bed, synthesised from scratch (no samples, nothing to license): 808 cowbell riff, distorted
// 808 bass, half-time trap drums. It follows the video's timeline: a muffled intro with a riser, the drop on `drop`,
// a final impact on `stop`, then the reverb tail until `length`. The first beat is at 0 s, so a template can put its
// cuts on the same grid (60 / bpm).
//
// usage: node scripts/phonk.mjs --bpm 145 --drop 4.97 --stop 40.2 --length 41.5 --output bed.wav [--key C#] [--seed 1]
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

export function phonk({ bpm = 145, drop, stop, length, key = 'C#', seed = 1 }) {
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
  const riff = [[[0, 0], [3, 0], [6, 3], [8, 0], [10, 7], [12, 3], [14, 0]], [[0, 0], [3, 0], [6, 3], [8, 8], [10, 7], [12, 5], [14, 3]]];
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

  // Main: from the drop to the stop, in bars counted from the drop.
  for (let b = 0; drop + b * bar < stop; b++) {
    const t0 = drop + b * bar, note = root - 24 + bassLine[b % 4];
    const kicks = b % 2 ? [0, 3, 6, 10] : [0, 6, 10, 11];
    kicks.forEach((s, k) => {
      const t = t0 + s * step; if (t >= stop) return;
      add(drums, kick, t, 0.95);
      const next = k + 1 < kicks.length ? kicks[k + 1] : 16;
      add(bass, sub(note, Math.max(step, Math.min((next - s) * step, stop - t) - 0.02)), t, 0.42);
    });
    if (t0 + 8 * step < stop) add(drums, snare, t0 + 8 * step, 0.55);
    for (let s = 0; s < 16; s += 2) if (t0 + s * step < stop) add(drums, s === 14 ? opened : closed, t0 + s * step, s % 4 ? 0.16 : 0.22);
    if (b % 4 === 3) for (let r = 0; r < 6; r++) { const t = t0 + 12 * step + r * (step * 2 / 3); if (t < stop) add(drums, closed, t, 0.14); } // triplet roll
    for (const [s, deg] of riff[b % 2]) { const t = t0 + s * step; if (t < stop) add(bell, bellOf(root + 12 + deg), t, 0.42); }
  }
  // Pump the bass and bell under every kick.
  const duck = new Float32Array(n).fill(1);
  for (let b = 0; drop + b * bar < stop; b++) for (const s of (b % 2 ? [0, 3, 6, 10] : [0, 6, 10, 11])) {
    const i0 = Math.round((drop + b * bar + s * step) * SR); for (let i = 0; i < 0.14 * SR && i0 + i < n; i++) duck[i0 + i] = Math.min(duck[i0 + i], 0.25 + 0.75 * (i / (0.16 * SR)));
  }
  // Impacts on the drop and the stop: a sub boom, a crash and (on the stop) one last bell left to ring.
  const boom = shape(2.6 * SR, t => Math.tanh(2 * Math.sin(2 * Math.PI * (32 * t + (90 / 6) * (1 - Math.exp(-t * 6)))) * Math.exp(-t * 1.6)));
  const crash = biquad(noise(2.2 * SR), 'high', 4500).map((v, i) => v * Math.exp(-(i / SR) * 2.4) * 0.35);
  for (const t of [drop, stop]) { add(fx, boom, t, 0.7); add(fx, crash, t, 0.8); add(drums, kick, t, 1); }
  add(bell, bellOf(root + 12), stop, 0.5);

  const wet = reverb(bell, 0.84), out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = Math.tanh(0.85 * (drums[i] + (bass[i] + bell[i] * 0.8) * duck[i] + wet[i] * 0.22 + fx[i]));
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
    key: { type: 'string', default: 'C#' }, seed: { type: 'string', default: '1' }, output: { type: 'string' } } });
  if (!v.drop || !v.stop || !v.length || !v.output) { console.error('usage: node scripts/phonk.mjs --bpm 145 --drop <s> --stop <s> --length <s> --output bed.wav [--key C#] [--seed 1]'); process.exit(1); }
  writeWav(path.resolve(v.output), phonk({ bpm: Number(v.bpm), drop: Number(v.drop), stop: Number(v.stop), length: Number(v.length), key: v.key, seed: Number(v.seed) }));
}
