// Held loops (scene.loops): live pitch while playing, exact loop of compressed files, level and stop.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import assert from 'node:assert/strict'; import { test } from 'node:test';
import { OfflineAudioContext } from 'node-web-audio-api';
import { AudioEngine, encodeWav16 } from '../src/index.js';
import { convertAudio } from '../../../../tools/audio-convert.mjs';

const SR = 48000, N = SR;      // a 1 s loop of a 300 Hz sine (whole cycles: no seam if looped right)
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loop-')), src = path.join(dir, 'src'), out = path.join(dir, 'out');
for (const d of [src + '/loop', out + '/loop']) fs.mkdirSync(d, { recursive: true });
const sine = new Float32Array(N).map((_, i) => 0.5 * Math.sin(2 * Math.PI * 300 * i / SR));
const wav = Buffer.from(encodeWav16([sine, sine], SR));
for (const d of [src, out]) fs.writeFileSync(`${d}/loop/ke_loop_r_engine.wav`, wav);
fs.writeFileSync(out + '/manifest.json', JSON.stringify({ version: 2, scenes: { r: { layers: [], fx: [], stingers: [], loops: ['engine'] } }, samplers: {} }));
const disk = (log) => async (u) => { log.push(u); const p = path.join(out, u); if (!fs.existsSync(p)) return { ok: false, status: 404 };
  const b = fs.readFileSync(p); return { ok: true, status: 200, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };

async function engine(opts = {}, seconds = 4) {
  const ctx = new OfflineAudioContext(1, SR * seconds, SR), log = [];
  const audio = new AudioEngine({ context: ctx, fetch: disk(log), limiter: false, dropWhenSuspended: false, ...opts });
  audio.setManifest(JSON.parse(fs.readFileSync(out + '/manifest.json')));
  await audio.enter('r');
  return { audio, ctx, log, scene: audio.activeScene };
}
/* frequency from upward zero crossings between two times */
function freq(x, a, b) {
  let n = 0, first = -1, last = -1;
  for (let i = Math.round(a * SR) + 1; i < Math.round(b * SR); i++) if (x[i - 1] < 0 && x[i] >= 0) { if (first < 0) first = i; last = i; n++; }
  return n > 1 ? (n - 1) * SR / (last - first) : 0;
}
const rms = (x, a, b) => { let s = 0; const i0 = Math.round(a * SR), i1 = Math.round(b * SR); for (let i = i0; i < i1; i++) s += x[i] * x[i]; return Math.sqrt(s / (i1 - i0)); };
const at = (ctx, t, fn) => ctx.suspend(t).then(() => { fn(); return ctx.resume(); });

test('a loop changes pitch while it plays, glides, and stops', async () => {
  const { ctx, scene } = await engine({ deliveryFormats: [] });
  assert.deepEqual(scene.loops.names, ['engine']);
  const v = scene.loops.start('engine', { rate: 1, fadeIn: 0.01 });
  assert.ok(v);
  at(ctx, 1, () => v.set({ rate: 1.5 }, 0.02));
  at(ctx, 2, () => v.setPitch(-12, 0.02));
  at(ctx, 3, () => v.stop({ fade: 0.05 }));
  const x = (await ctx.startRendering()).getChannelData(0);
  assert.ok(Math.abs(freq(x, 0.2, 0.95) - 300) < 2, 'as recorded');
  assert.ok(Math.abs(freq(x, 1.3, 1.95) - 450) < 3, 'rate 1.5: a fifth up, while playing');
  assert.ok(Math.abs(freq(x, 2.3, 2.95) - 150) < 2, 'an octave down');
  assert.ok(rms(x, 3.3, 3.9) < 1e-4, 'silent after stop');
});

test('the bank level silences all loops (menu) and the scene stop ends them', async () => {
  const { ctx, scene } = await engine({ deliveryFormats: [] }, 3);
  scene.loops.start('engine', { fadeIn: 0.01 });
  at(ctx, 1, () => scene.loops.setLevel(0, 0.02));
  at(ctx, 1.5, () => scene.loops.setLevel(1, 0.02));
  at(ctx, 2, () => scene.stop({ fade: 0.05 }));
  const x = (await ctx.startRendering()).getChannelData(0);
  assert.ok(rms(x, 0.2, 0.9) > 0.3);
  assert.ok(rms(x, 1.1, 1.45) < 1e-4, 'level 0');
  assert.ok(rms(x, 1.6, 1.95) > 0.3, 'back');
  assert.ok(rms(x, 2.3, 2.9) < 1e-4, 'stopped with the scene');
  assert.equal(scene.loops.get('engine'), null);
});

test('compressed loops are padded and loop on the source samples (no seam)', async (t) => {
  const r = await convertAudio({ root: dir, src, out, log: () => {} });
  if (!r) return t.skip('no ffmpeg');
  const m = JSON.parse(fs.readFileSync(out + '/manifest.json'));
  const e = m.delivery.files['loop/ke_loop_r_engine.wav'];
  assert.equal(e.pad, 0.25);
  const { ctx, scene, log, audio } = await engine({ deliveryFormats: ['m4a'] }, 3.5);
  if (audio.deliveryFormats[0] !== 'm4a') return t.skip('m4a does not decode here');
  assert.ok(log.some(u => u.endsWith('.m4a')));
  assert.ok(scene.loops.start('engine', { fadeIn: 0.01 }));
  const x = (await ctx.startRendering()).getChannelData(0);
  // the level stays steady across the seams at 1 s and 2 s (a gap or click would show as a dip or a spike)
  let worst = 0;
  for (let i = Math.round(0.1 * SR); i < Math.round(3.3 * SR); i++) worst = Math.max(worst, Math.abs(x[i] - x[i - 1]));
  const step = 2 * Math.PI * 300 / SR * 0.5;   // the sine's largest sample-to-sample step
  assert.ok(worst < step * 1.5, `largest step ${worst.toFixed(4)} (sine: ${step.toFixed(4)})`);
  assert.ok(Math.abs(freq(x, 0.1, 3.3) - 300) < 1);
});
