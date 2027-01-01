// npm run music: writes an original loop of about 100 seconds, for when there
// is no media/music.mp3. Felt piano, soft bells and a pad, in D major.
// Everything you hear is calculated here; no samples, no borrowed tune.
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { encode, loudness } from './lib/audio.mjs';

const RATE = 44100, BPM = 70, BEAT = 60 / BPM, BAR = BEAT * 4, BARS = 29, LENGTH = BARS * BAR, N = Math.floor(LENGTH * RATE), TAU = Math.PI * 2;
const dry = [new Float64Array(N), new Float64Array(N)], send = [new Float64Array(N), new Float64Array(N)];
let seed = 20; const rand = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, hz = (n) => { const [, l, s, o] = /^([A-G])([#b]?)(\d)$/.exec(n); return 440 * 2 ** ((NOTE[l] + (s === '#') - (s === 'b') + 12 * (+o + 1) - 69) / 12); };

function add(i, v, pan, wet) { if (i >= N) return; const l = Math.cos(pan * Math.PI / 2), r = Math.sin(pan * Math.PI / 2); dry[0][i] += v * l; dry[1][i] += v * r; send[0][i] += v * l * wet; send[1][i] += v * r * wet; }

/** Felt piano: few high partials, soft hammer, two strings a hair apart. */
function piano(note, at, vel, until) {
  at += (rand() - 0.5) * 0.016; vel *= 0.9 + rand() * 0.2;
  const f = hz(note), start = Math.max(0, Math.floor(at * RATE)), life = Math.min(6.5, until - at + 1.3), n = Math.floor(life * RATE), pan = 0.5 + Math.max(-0.2, Math.min(0.2, Math.log2(f / 300) * 0.11)), parts = [];
  for (let k = 1; k <= 11; k++) {
    const g = f * k * Math.sqrt(1 + 0.00035 * k * k); if (g > 7000) break;
    const a = Math.pow(k, -1.25) * Math.exp(-k * (0.34 - 0.13 * vel) * Math.pow(f / 262, 0.35)) * (k === 2 ? 1.15 : 1);
    parts.push([g, a, (4.6 * Math.pow(262 / f, 0.42)) / (1 + 0.42 * (k - 1)), rand() * TAU]);
  }
  const cut = (until - at) * RATE; let lp = 0;
  const osc = parts.flatMap(([g, a, tau, ph]) => [[g * 1.00022, a * 0.55, tau, ph], [g * 0.99982, a * 0.45, tau * 1.25, ph + 0.6]]);
  const st = osc.map(([g, a, tau, ph]) => ({ s: Math.sin(ph), c: Math.cos(ph), ds: Math.sin(TAU * g / RATE), dc: Math.cos(TAU * g / RATE), e: a, d: Math.exp(-1 / (tau * RATE)) }));
  for (let i = 0; i < n; i++) {
    let v = 0; for (const o of st) { v += o.s * o.e; const s = o.s * o.dc + o.c * o.ds; o.c = o.c * o.dc - o.s * o.ds; o.s = s; o.e *= o.d; }
    const t = i / RATE, attack = t < 0.011 ? 0.5 - 0.5 * Math.cos(t / 0.011 * Math.PI) : 1, damp = i > cut ? Math.exp(-(i - cut) / RATE / 0.28) : 1;
    lp += ((rand() * 2 - 1) - lp) * 0.06; const thump = lp * Math.exp(-t / 0.022) * 0.35;
    add(start + i, (v * attack + thump) * damp * vel * 0.2, pan, 0.34);
  }
}

function bell(note, at, vel, pan = 0.62) {
  const f = hz(note), start = Math.floor(at * RATE), n = Math.floor(3.6 * RATE), p = [[1, 1, 1.5], [2.0, 0.28, 0.95], [3.01, 0.1, 0.5], [5.42, 0.05, 0.22]];
  for (let i = 0; i < n; i++) { const t = i / RATE; let v = 0; for (const [m, a, tau] of p) v += a * Math.sin(TAU * f * m * t) * Math.exp(-t / tau); add(start + i, v * Math.min(1, t / 0.004) * vel * 0.085, pan, 0.75); }
}

function pad(notes, at, dur, vel) {
  const start = Math.floor(at * RATE), n = Math.floor((dur + 1.6) * RATE);
  notes.forEach((note, j) => {
    const f = hz(note);
    for (const [cents, pan] of [[-5, 0.25], [0, 0.5], [6, 0.75]]) {
      const g = f * 2 ** (cents / 1200), ph = rand() * TAU;
      for (let i = 0; i < n && start + i < N; i++) { const t = i / RATE, env = Math.min(1, t / 1.4) * (t > dur ? Math.max(0, 1 - (t - dur) / 1.6) : 1), e = env * env * (3 - 2 * env), w = TAU * g * t + ph; add(start + i, (Math.sin(w) + 0.22 * Math.sin(2 * w) + 0.07 * Math.sin(3 * w)) * e * vel * 0.0105 * (1 + 0.15 * Math.sin(TAU * 0.13 * t + j)), pan, 0.5); }
    }
  });
}

// left hand figure, pad voicing
const C = {
  D: [['D2', 'A2', 'E3', 'F#3', 'A3'], ['D3', 'A3', 'E4', 'F#4']], Fsm: [['F#2', 'C#3', 'E3', 'A3', 'C#4'], ['F#3', 'A3', 'C#4', 'E4']], G: [['G2', 'D3', 'F#3', 'B3', 'D4'], ['G3', 'B3', 'D4', 'F#4']],
  A: [['A2', 'E3', 'F#3', 'C#4', 'E4'], ['A3', 'C#4', 'E4', 'F#4']], Bm: [['B2', 'F#3', 'A3', 'D4', 'F#4'], ['B3', 'D4', 'F#4', 'A4']], As: [['A2', 'E3', 'A3', 'D4', 'E4'], ['A3', 'D4', 'E4']],
  AG: [['G2', 'E3', 'A3', 'C#4', 'E4'], ['G3', 'A3', 'C#4', 'E4']], Em: [['E2', 'B2', 'G3', 'B3', 'D4'], ['E3', 'G3', 'B3', 'D4']], Gm: [['G2', 'D3', 'E3', 'Bb3', 'D4'], ['G3', 'Bb3', 'D4', 'E4']], DA: [['A2', 'D3', 'F#3', 'A3', 'D4'], ['A3', 'D4', 'F#4']],
};
const bars = ['D', 'D', 'G', 'G', 'D', 'Fsm', 'G', 'A', 'Bm', 'Fsm', 'G', 'As', 'D', 'Fsm', 'G', 'A', 'Bm', 'Fsm', 'G', 'As', 'G', 'AG', 'Fsm', 'Bm', 'Em', 'Gm', 'DA', 'As', 'D'];
const swell = (b) => b < 4 ? 0.6 + b * 0.05 : b < 12 ? 0.8 : b < 20 ? 0.9 : b < 26 ? 1 : b === 26 ? 0.85 : b === 27 ? 0.7 : 0.5;
bars.forEach((name, b) => {
  const [hand, hold] = C[name], t = b * BAR, end = t + BAR * (b === 28 ? 1 : 0.985), s = swell(b);
  const order = b === 28 ? [0, 2, 3, 4] : b < 4 ? [0, 1, 2, 3, 4, 3] : b % 2 ? [0, 1, 3, 2, 4, 3, 2, 3] : [0, 1, 2, 3, 4, 3, 2, 1];
  const step = b < 4 ? BEAT * 4 / 6 : BEAT / 2;
  order.forEach((k, i) => piano(hand[k], t + i * (b === 28 ? BEAT * 0.55 : step), (i ? 0.36 : 0.56) * s, end));
  pad(hold, t, BAR * (b === 28 ? 0.45 : 1), (b < 2 ? 0.7 : 1) * (b > 19 && b < 26 ? 1.25 : 1) * (b === 28 ? 0.6 : 1));
});

const tune = [
  [4, 0, 'F#5', 1.5], [4, 1.5, 'E5', 0.5], [4, 2, 'D5', 1], [4, 3, 'A4', 1], [5, 0, 'C#5', 2], [5, 2.5, 'A4', 0.5], [5, 3, 'C#5', 1], [6, 0, 'B4', 1.5], [6, 1.5, 'D5', 0.5], [6, 2, 'G5', 2], [7, 0, 'F#5', 1], [7, 1, 'E5', 2.5],
  [8, 0, 'D5', 1.5], [8, 1.5, 'F#5', 0.5], [8, 2, 'B5', 2], [9, 0, 'A5', 2], [9, 2, 'F#5', 1], [9, 3, 'C#5', 1], [10, 0, 'D5', 1], [10, 1, 'B4', 1], [10, 2, 'G4', 1], [10, 3, 'B4', 1], [11, 0, 'A4', 2.5], [11, 3, 'E5', 1],
  [12, 0, 'F#5', 1.5], [12, 1.5, 'E5', 0.5], [12, 2, 'D5', 1], [12, 3, 'F#5', 1], [13, 0, 'A5', 1.5], [13, 1.5, 'G5', 0.5], [13, 2, 'E5', 2], [14, 0, 'D5', 1], [14, 1, 'B4', 0.5], [14, 1.5, 'D5', 0.5], [14, 2, 'G5', 1.5], [14, 3.5, 'A5', 0.5], [15, 0, 'F#5', 2], [15, 2, 'E5', 2],
  [16, 0, 'D5', 1], [16, 1, 'E5', 0.5], [16, 1.5, 'F#5', 0.5], [16, 2, 'B5', 2], [17, 0, 'C#6', 1.5], [17, 1.5, 'B5', 0.5], [17, 2, 'A5', 2], [18, 0, 'G5', 1.5], [18, 1.5, 'F#5', 0.5], [18, 2, 'D5', 2], [19, 0, 'E5', 2], [19, 2, 'D5', 1], [19, 3, 'E5', 1],
  [20, 0, 'B5', 2], [20, 2, 'A5', 1], [20, 3, 'G5', 1], [21, 0, 'A5', 2], [21, 2, 'G5', 1], [21, 3, 'E5', 1], [22, 0, 'F#5', 1.5], [22, 1.5, 'G5', 0.5], [22, 2, 'A5', 2], [23, 0, 'D5', 3], [23, 3, 'C#5', 1],
  [24, 0, 'E5', 1.5], [24, 1.5, 'G5', 0.5], [24, 2, 'B5', 2], [25, 0, 'Bb5', 2], [25, 2, 'G5', 1], [25, 3, 'E5', 1], [26, 0, 'A5', 2], [26, 2, 'F#5', 1], [26, 3, 'D5', 1], [27, 0, 'E5', 2], [27, 2, 'C#5', 2], [28, 0, 'D5', 4],
];
for (const [b, beat, note, len] of tune) piano(note, b * BAR + beat * BEAT, 0.74 * swell(b), b * BAR + (beat + len) * BEAT + 0.35);
const bells = [[2, 0, 'F#6'], [2, 2, 'D6'], [3, 1, 'B5'], [7, 2.5, 'A6'], [11, 1, 'D6'], [11, 2, 'E6'], [12, 0, 'A6'], [13, 2.5, 'C#6'], [14, 2, 'B6'], [15, 2, 'A6'], [16, 2, 'F#6'], [17, 1.5, 'E6'], [18, 2, 'D6'], [18, 3, 'B5'], [19, 1, 'A6'], [20, 0, 'D6'], [20, 2, 'F#6'], [21, 2, 'E6'], [22, 1, 'C#6'], [22, 3, 'E6'], [23, 1, 'F#6'], [23, 2, 'A6'], [24, 2, 'G6'], [25, 1, 'D6'], [25, 3, 'Bb6'], [26, 0, 'A6'], [26, 2, 'F#6'], [28, 1, 'A6'], [28, 2, 'D6']];
bells.forEach(([b, beat, n], i) => bell(n, b * BAR + beat * BEAT + 0.012, 0.55 * swell(b), 0.36 + 0.28 * (i % 2)));

// A small warm hall: eight delay lines feeding each other.
const D = [1687, 1949, 2203, 2411, 2687, 2939, 3217, 3571].map((n) => ({ b: new Float64Array(n), i: 0, lp: 0 })), g = D.map((d) => 10 ** (-3 * d.b.length / RATE / 2.7)), wet = [new Float64Array(N), new Float64Array(N)], pre = Math.floor(0.021 * RATE);
for (let i = 0; i < N; i++) {
  const inL = i >= pre ? send[0][i - pre] : 0, inR = i >= pre ? send[1][i - pre] : 0, o = D.map((d, k) => { const v = d.b[d.i]; d.lp += (v - d.lp) * 0.42; return d.lp * g[k]; }), sum = o.reduce((a, b) => a + b, 0) * 0.25;
  D.forEach((d, k) => { d.b[d.i] = (k % 2 ? inR : inL) + o[k] - sum; d.i = (d.i + 1) % d.b.length; });
  wet[0][i] = (o[0] - o[2] + o[4] - o[6]) * 0.42; wet[1][i] = (o[1] - o[3] + o[5] - o[7]) * 0.42;
}
const mix = [0, 1].map((c) => { const o = new Float32Array(N), f = Math.floor(0.9 * RATE); for (let i = 0; i < N; i++) o[i] = (dry[c][i] + wet[c][i]) * (i > N - f ? 0.5 + 0.5 * Math.cos((i - N + f) / f * Math.PI) : 1); return o; });
const sound = { rate: RATE, channels: mix };
for (let pass = 0; pass < 3; pass++) { // to -16 LUFS, with a soft ceiling
  const k = 10 ** ((-16 - loudness(sound)) / 20);
  for (const ch of mix) for (let i = 0; i < N; i++) { const v = ch[i] * k, a = Math.abs(v); ch[i] = a > 0.7 ? Math.sign(v) * (0.7 + 0.19 * Math.tanh((a - 0.7) / 0.19)) : v; }
}
const mp3 = encode(sound, 96), out = fileURLToPath(new URL('../assets/music/petal-loop.mp3', import.meta.url));
await mkdir(fileURLToPath(new URL('../assets/music', import.meta.url)), { recursive: true }); await writeFile(out, mp3);
console.log(`petal-loop.mp3: ${LENGTH.toFixed(1)} s, ${loudness(sound).toFixed(1)} LUFS, peak ${(20 * Math.log10(Math.max(...mix.map((c) => c.reduce((a, b) => Math.max(a, Math.abs(b)), 0))))).toFixed(1)} dB, ${(mp3.length / 1024).toFixed(0)} KB`);
