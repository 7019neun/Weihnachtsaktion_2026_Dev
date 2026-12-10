// The game bus filter (the pause menu): a band around 1 kHz glides in and out; what goes to master directly (UI) is untouched.
import assert from 'node:assert/strict'; import { test } from 'node:test';
import { OfflineAudioContext } from 'node-web-audio-api';
import { AudioEngine } from '../src/index.js';

const SR = 48000;
/* level of one frequency in x between a and b seconds (single-bin DFT) */
function level(x, f, a, b) {
  let re = 0, im = 0; const i0 = Math.round(a * SR), i1 = Math.round(b * SR);
  for (let i = i0; i < i1; i++) { const w = 2 * Math.PI * f * i / SR; re += x[i] * Math.cos(w); im += x[i] * Math.sin(w); }
  return 2 * Math.hypot(re, im) / (i1 - i0);
}
function osc(ctx, f, dest) { const o = ctx.createOscillator(); o.frequency.value = f; const g = ctx.createGain(); g.gain.value = 0.2; o.connect(g); g.connect(dest); o.start(); }

test('setGameFilter: the game bus closes to a band around centerHz and opens again; master inputs stay', async () => {
  const ctx = new OfflineAudioContext(1, SR * 5, SR);
  const a = new AudioEngine({ context: ctx, limiter: false, dropWhenSuspended: false });
  assert.ok(a.buses.game, 'a game bus');
  for (const f of [150, 1000, 6000]) osc(ctx, f, a.buses.music);   // the game: three tones on the music bus
  osc(ctx, 3000, a.master);                                        // a UI sound: straight into master
  const at = (t, fn) => ctx.suspend(t).then(() => { fn(); return ctx.resume(); });
  at(1, () => a.setGameFilter(true, { centerHz: 1000, octaves: 1.5, time: 1 }));
  at(3, () => a.setGameFilter(false, { time: 0.5 }));
  const x = (await ctx.startRendering()).getChannelData(0);
  const L = (f, s, e) => level(x, f, s, e);
  // before: all four at 0.2
  for (const f of [150, 1000, 6000, 3000]) assert.ok(Math.abs(L(f, 0.2, 0.9) - 0.2) < 0.01, `${f} Hz open`);
  // filtered (from 2 s): 1 kHz stays, 150 Hz and 6 kHz far down, the UI tone untouched
  assert.ok(L(1000, 2.1, 2.9) > 0.15, '1 kHz passes');
  assert.ok(L(150, 2.1, 2.9) < 0.03, `150 Hz cut (${L(150, 2.1, 2.9).toFixed(3)})`);
  assert.ok(L(6000, 2.1, 2.9) < 0.03, `6 kHz cut (${L(6000, 2.1, 2.9).toFixed(3)})`);
  assert.ok(Math.abs(L(3000, 2.1, 2.9) - 0.2) < 0.01, 'the UI tone is not filtered');
  // halfway through the glide (1.5 s) the 6 kHz tone is on its way down, not cut at once
  const mid = L(6000, 1.45, 1.55); assert.ok(mid < 0.19 && mid > 0.01, `gliding (${mid.toFixed(3)})`);
  // open again after 3.5 s (and on the dry path: exactly the input)
  for (const f of [150, 1000, 6000]) assert.ok(Math.abs(L(f, 3.7, 4.9) - 0.2) < 0.015, `${f} Hz open again (${L(f, 3.7, 4.9).toFixed(3)})`);
  assert.equal(a.gameFiltered, false);
  // a resonance peak (dB) lifts the band edges

});

test('every glide starts when it is asked for, also long after the last one ended (Dec 10 fix)', async () => {
  const ctx = new OfflineAudioContext(1, SR * 6, SR);
  const a = new AudioEngine({ context: ctx, limiter: false, dropWhenSuspended: false });
  const lp = a._gameFilter.lp.frequency, seen = {};
  const at = (t, fn) => ctx.suspend(t).then(() => { fn(); return ctx.resume(); });
  at(0.5, () => a.setGameFilter(true, { centerHz: 1000, octaves: 2, time: 0.5 }));
  at(1.5, () => a.setGameFilter(false, { time: 0.5 }));
  at(4, () => a.setGameFilter(true, { centerHz: 1000, octaves: 2, time: 1 }));   // 2 s after the last glide ended
  for (const t of [4.25, 4.5, 5.1]) at(t, () => { seen[t] = lp.value; });
  await ctx.startRendering();
  const open = Math.min(20000, SR * 0.45), exp = k => open * (2000 / open) ** k;
  for (const [t, k] of [[4.25, 0.25], [4.5, 0.5]]) assert.ok(Math.abs(seen[t] - exp(k)) / exp(k) < 0.05, `${t} s: ${Math.round(seen[t])} Hz, expected ${Math.round(exp(k))}`);
  assert.ok(Math.abs(seen[5.1] - 2000) < 5);
});
