// Experimental half-length loops: the build makes them (even bar counts only), the engine plays them with reducedLoops.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import assert from 'node:assert/strict'; import { test } from 'node:test';
import { OfflineAudioContext } from 'node-web-audio-api';
import { AudioEngine, encodeWav16 } from '../src/index.js';
import { convertAudio } from '../../../../tools/audio-convert.mjs';

const SR = 48000, SEC = 16, N = SR * SEC;   // 8 bars at 120 bpm, 4/4 = 16 s
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'half-')), src = path.join(dir, 'src'), out = path.join(dir, 'out');
for (const k of ['soundtrack', 'ambience']) for (const d of [src, out]) fs.mkdirSync(path.join(d, k), { recursive: true });
// first half 300 Hz, second half 450 Hz: the half loop must hold only 300 Hz (and loop without a gap)
const tone = new Float32Array(N).map((_, i) => 0.5 * Math.sin(2 * Math.PI * (i < N / 2 ? 300 : 450) * i / SR));
const wav = Buffer.from(encodeWav16([tone, tone], SR));
const put = (rel, b) => { for (const d of [src, out]) fs.writeFileSync(path.join(d, rel), b); };
put('soundtrack/ke_st_even_layer_0.wav', wav); put('soundtrack/ke_st_even_layer_1.wav', wav);
put('soundtrack/ke_st_odd_layer_0.wav', wav);
put('ambience/ke_amb_even.wav', wav);
fs.writeFileSync(out + '/manifest.json', JSON.stringify({ version: 2, samplers: {}, scenes: {
  even: { layers: [0, 1], fx: [], stingers: [], loopSeconds: SEC, bars: 8, bpm: 120, ambience: { file: 'ke_amb_even.wav' } },
  odd: { layers: [0], fx: [], stingers: [], loopSeconds: SEC, bars: 7 },
} }));
const disk = (log) => async (u) => { log.push(u); const p = path.join(out, u); if (!fs.existsSync(p)) return { ok: false, status: 404 };
  const b = fs.readFileSync(p); return { ok: true, status: 200, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };

let manifest;
test('the build makes half variants only where the loop has an even number of bars', async (t) => {
  const r = await convertAudio({ root: dir, src, out, log: () => {} });
  if (!r) return t.skip('no ffmpeg');
  manifest = JSON.parse(fs.readFileSync(out + '/manifest.json'));
  const f = manifest.delivery.files;
  assert.equal(f['soundtrack/ke_st_even_layer_0.wav'].half.frames, N / 2);
  assert.ok(f['soundtrack/ke_st_even_layer_1.wav'].half.m4a);
  assert.ok(f['ambience/ke_amb_even.wav'].half, 'atmospheres too');
  assert.equal(f['soundtrack/ke_st_odd_layer_0.wav'].half, undefined, '7 bars: no half');
});

const freq = (x, a, b) => { let n = 0, f0 = -1, l = 0; for (let i = Math.round(a * SR) + 1; i < Math.round(b * SR); i++) if (x[i - 1] < 0 && x[i] >= 0) { if (f0 < 0) f0 = i; l = i; n++; } return (n - 1) * SR / (l - f0); };

test('reducedLoops plays the half loop: half the length and bars, no seam', async (t) => {
  if (!manifest) return t.skip('no ffmpeg');
  const ctx = new OfflineAudioContext(1, SR * 20, SR), log = [];
  const a = new AudioEngine({ context: ctx, fetch: disk(log), deliveryFormats: ['m4a'], reducedLoops: true, limiter: false, dropWhenSuspended: false });
  a.setManifest(manifest);
  const s = await a.enter('even', { layers: [0] });
  if (a.deliveryFormats[0] !== 'm4a') return t.skip('m4a does not decode here');
  assert.ok(log.some(u => /layer_0\.half\.[0-9a-f]{8}\.m4a$/.test(u)), 'fetched the half file');
  assert.equal(s.soundtrack.duration, SEC / 2);
  assert.equal(s.soundtrack.bars, 4);
  const fullBytes = 3 * SR * SEC * 2 * 4;   // 2 layers + atmosphere at full length, decoded
  assert.ok(a.cache.stats().bytes < fullBytes * 0.6, `decoded ${a.cache.stats().bytes} of ${fullBytes}`);
  s.ambience.stop({ fade: 0 });
  const x = (await ctx.startRendering()).getChannelData(0);
  // three loops of 8 s: only the first half's 300 Hz, steady level across the seams at 8 s and 16 s
  assert.ok(Math.abs(freq(x, 1, 7.5) - 300) < 1 && Math.abs(freq(x, 8.5, 15.5) - 300) < 1, 'only the first half plays');
  let worst = 0; for (let i = Math.round(0.5 * SR); i < Math.round(19.5 * SR); i++) worst = Math.max(worst, Math.abs(x[i] - x[i - 1]));
  assert.ok(worst < 2 * Math.PI * 450 / SR * 0.5 * 1.6, `largest step ${worst.toFixed(4)}`);
  const full = new AudioEngine({ context: new OfflineAudioContext(1, SR, SR), fetch: disk([]), deliveryFormats: ['m4a'], dropWhenSuspended: false });
  full.setManifest(manifest);
  const s2 = await full.enter('even', { layers: [0] });
  assert.equal(s2.soundtrack.duration, SEC); assert.equal(s2.soundtrack.bars, 8);
});
