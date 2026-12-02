#!/usr/bin/env node
// Synthesizes spec-compliant placeholder assets (Eb major / C minor) for the demo and tests,
// into the standard folder layout (soundtrack/, fx/, stinger/). Description files and real
// recordings (forest, trumpet) are not touched.
//   node tools/make-test-assets.mjs [assets-dir]   (default: audio/assets)
//
// Scene "demo": 4 layers, 8 bars @ 120 bpm (16 s), 3 FX, 2 stingers
// Scene "cave": single-layer soundtrack (layer_0 only), 1 FX
// (descriptions: soundtrack/ke_st_demo.json, soundtrack/ke_st_cave.json)
// Note tails wrap around to the loop start, so every loop is seamless.

import fs from 'node:fs';
import path from 'node:path';
import { encodeWav16 } from '../src/wav.js';

const out = process.argv[2] || new URL('../audio/assets', import.meta.url).pathname;
for (const d of ['soundtrack', 'fx', 'stinger']) fs.mkdirSync(path.join(out, d), { recursive: true });
const SR = 48000;
const midi = (n) => 440 * 2 ** ((n - 69) / 12);

let seed = 1;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32) * 2 - 1;

function buffer(seconds) { const n = Math.round(seconds * SR); return [new Float32Array(n), new Float32Array(n)]; }

/** Add a note. Writes wrap around (loop = true) for seamless loops. */
function note(buf, { t, f, dur, amp = 0.2, attack = 0.01, decay = 0, wave = 'sine', pan = 0, loop = true }) {
  const n = buf[0].length;
  const len = Math.round((dur + (decay ? 0 : 0.05)) * SR);
  const start = Math.round(t * SR);
  const gl = Math.cos(((pan + 1) * Math.PI) / 4), gr = Math.sin(((pan + 1) * Math.PI) / 4);
  for (let i = 0; i < len; i++) {
    const tt = i / SR;
    let env = Math.min(1, tt / attack);
    env *= decay ? Math.exp(-tt / decay) : tt > dur ? Math.max(0, 1 - (tt - dur) / 0.05) : 1;
    const ph = 2 * Math.PI * f * tt;
    let s;
    if (wave === 'sine') s = Math.sin(ph);
    else if (wave === 'soft') s = Math.sin(ph) + 0.3 * Math.sin(2 * ph) + 0.1 * Math.sin(3 * ph);
    else if (wave === 'tri') s = (2 / Math.PI) * Math.asin(Math.sin(ph));
    else if (wave === 'square') s = Math.sign(Math.sin(ph)) * 0.5;
    else s = rnd();
    let j = start + i;
    if (j >= n) { if (!loop) break; j %= n; }
    buf[0][j] += s * env * amp * gl;
    buf[1][j] += s * env * amp * gr;
  }
}

const folderOf = (name) => (name.startsWith('ke_st_') ? 'soundtrack' : name.startsWith('ke_fx_') ? 'fx' : 'stinger');
const write = (name, buf) => fs.writeFileSync(path.join(out, folderOf(name), name), Buffer.from(encodeWav16(buf, SR)));

// ---------------------------------------------------------------- scene "demo"
const BEAT = 0.5, BAR = 2, LOOP = 16;
// Eb – Cm – Ab – Bb, two bars each
const chords = [[51, 55, 58], [48, 51, 55], [44, 48, 51], [46, 50, 53]];

const pad = buffer(LOOP), bass = buffer(LOOP), arp = buffer(LOOP), hats = buffer(LOOP);
chords.forEach((ch, k) => {
  const t = k * 2 * BAR;
  ch.forEach((m, i) => note(pad, { t, f: midi(m + 12), dur: 2 * BAR - 0.1, amp: 0.09, attack: 0.6, wave: 'soft', pan: (i - 1) * 0.4 }));
  for (let b = 0; b < 8; b++) note(bass, { t: t + b * BEAT, f: midi(ch[0] - 12), dur: 0.4, amp: 0.3, decay: 0.25, wave: 'soft' });
  for (let s = 0; s < 16; s++) {
    const m = ch[[0, 1, 2, 1][s % 4]] + 24 + (s % 8 >= 4 ? 12 : 0);
    note(arp, { t: t + s * BEAT / 2, f: midi(m), dur: 0.2, amp: 0.08, decay: 0.12, wave: 'tri', pan: s % 2 ? 0.5 : -0.5 });
  }
});
for (let e = 0; e < LOOP / (BEAT / 2); e++) {
  note(hats, { t: e * BEAT / 2, f: 0, dur: 0.05, amp: e % 2 ? 0.05 : 0.09, attack: 0.001, decay: 0.03, wave: 'noise' });
}
[pad, bass, arp, hats].forEach((b, i) => write(`ke_st_demo_layer_${i}.wav`, b));

const jump = buffer(0.3);
for (let i = 0; i < jump[0].length; i++) {
  const t = i / SR, f = 300 + 1800 * t;
  const s = Math.sin(2 * Math.PI * (300 * t + 900 * t * t)) * 0.3 * Math.exp(-t / 0.12) * Math.min(1, t / 0.005);
  jump[0][i] = jump[1][i] = s; void f;
}
write('ke_fx_demo_jump.wav', jump);

const coin = buffer(0.5);
note(coin, { t: 0, f: midi(82), dur: 0.07, amp: 0.15, wave: 'square', attack: 0.002, loop: false });
note(coin, { t: 0.07, f: midi(87), dur: 0.35, amp: 0.15, wave: 'square', decay: 0.15, attack: 0.002, loop: false });
write('ke_fx_demo_coin.wav', coin);

const hit = buffer(0.25);
note(hit, { t: 0, f: 0, dur: 0.2, amp: 0.5, attack: 0.001, decay: 0.05, wave: 'noise', loop: false });
note(hit, { t: 0, f: 70, dur: 0.2, amp: 0.4, attack: 0.001, decay: 0.08, loop: false });
write('ke_fx_demo_hit.wav', hit);

const win = buffer(2.2);
[63, 67, 70, 75].forEach((m, i) => note(win, { t: i * 0.12, f: midi(m), dur: 0.25, amp: 0.15, wave: 'tri', decay: 0.3, loop: false }));
[63, 67, 70, 75, 79].forEach((m) => note(win, { t: 0.5, f: midi(m), dur: 1.5, amp: 0.08, wave: 'soft', attack: 0.01, loop: false }));
write('ke_stinger_demo_win.wav', win);

const lose = buffer(2.2);
[67, 63, 60].forEach((m, i) => note(lose, { t: i * 0.35, f: midi(m) * 0.995, dur: 0.33, amp: 0.15, wave: 'tri', loop: false }));
[48, 55, 60, 63].forEach((m) => note(lose, { t: 1.05, f: midi(m), dur: 1.0, amp: 0.08, wave: 'soft', loop: false }));
write('ke_stinger_demo_lose.wav', lose);

// ---------------------------------------------------------------- scene "cave" (single layer)
const cave = buffer(8);
[36, 43, 48, 51].forEach((m, i) => {
  note(cave, { t: 0, f: midi(m), dur: 3.9, amp: 0.07, attack: 1.5, wave: 'soft', pan: i % 2 ? 0.3 : -0.3 });
  note(cave, { t: 4, f: midi(m - (i === 3 ? 0 : 1)), dur: 3.9, amp: 0.07, attack: 1.5, wave: 'soft', pan: i % 2 ? -0.3 : 0.3 });
});
write('ke_st_cave_layer_0.wav', cave);

const drip = buffer(0.4);
for (let i = 0; i < drip[0].length; i++) {
  const t = i / SR;
  drip[0][i] = drip[1][i] = Math.sin(2 * Math.PI * (1200 * t + 2000 * t * t)) * 0.25 * Math.exp(-t / 0.05);
}
write('ke_fx_cave_drip.wav', drip);

console.log(`test assets written to ${out}`);
