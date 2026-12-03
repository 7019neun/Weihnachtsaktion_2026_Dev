// Compressed delivery: the build converter's output loads, loops exactly over the source samples and falls back.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import assert from 'node:assert/strict'; import { test } from 'node:test';
import { OfflineAudioContext } from 'node-web-audio-api';
import { AudioEngine, encodeWav16 } from '../src/index.js';
import { convertAudio } from '../../../../tools/audio-convert.mjs';

const SR = 48000, N = SR * 2;   // a 2 s loop: a ramp 0..1 (a jump back at the seam if the loop points were wrong)
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deliv-')), src = path.join(dir, 'src'), out = path.join(dir, 'out');
for (const d of [src + '/soundtrack', out + '/soundtrack']) fs.mkdirSync(d, { recursive: true });
const tone = new Float32Array(N).map((_, i) => 0.5 * Math.sin(2 * Math.PI * 375 * i / SR)); // 375 Hz: whole cycles per loop
const wav = Buffer.from(encodeWav16([tone, tone], SR));
for (const l of [0, 1]) for (const d of [src, out]) fs.writeFileSync(`${d}/soundtrack/ke_st_t_layer_${l}.wav`, wav);
fs.writeFileSync(out + '/manifest.json', JSON.stringify({ version: 2, scenes: { t: { layers: [0, 1], fx: [], stingers: [], loopSeconds: 2 } }, samplers: {} }));

const disk = (log) => async (u) => { log.push(u); const p = path.join(out, u); if (!fs.existsSync(p)) return { ok: false, status: 404 };
  const b = fs.readFileSync(p); return { ok: true, status: 200, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), json: async () => JSON.parse(b) }; };

test('converter writes ogg + m4a with a wrap-around pad and a delivery manifest', async () => {
  const r = await convertAudio({ root: dir, src, out, log: () => {} });
  assert.deepEqual(r.formats, ['ogg', 'm4a']);
  const m = JSON.parse(fs.readFileSync(out + '/manifest.json'));
  const e = m.delivery.files['soundtrack/ke_st_t_layer_0.wav'];
  assert.equal(e.frames, N); assert.equal(e.sampleRate, SR); assert.equal(e.pad, 0.25);
  assert.match(e.ogg, /^soundtrack\/ke_st_t_layer_0\.[0-9a-f]{8}\.ogg$/);
  assert.ok(fs.existsSync(path.join(out, e.m4a)));
  const again = await convertAudio({ root: dir, src, out, log: () => {} });
  assert.equal(again.encoded, 0, 'second build uses the cache');
});

async function render(opts) {
  const ctx = new OfflineAudioContext(1, SR * 5, SR), log = [];
  const audio = new AudioEngine({ context: ctx, fetch: disk(log), limiter: false, dropWhenSuspended: false, ...opts });
  audio.setManifest(JSON.parse(fs.readFileSync(out + '/manifest.json')));
  await audio.enter('t', { layers: [0] });
  const st = audio.activeScene.soundtrack;
  const b = await ctx.startRendering();
  return { audio, log, st, x: b.getChannelData(0) };
}
// the output against the source tone, sample by sample, over 2 loop seams (t0 = the soundtrack's start)
function seamError(x, st) {
  const t0 = Math.round(st._session ? st._session.t0 * SR : 0); let worst = 0;
  for (let i = t0 + 2000; i < t0 + N * 2 + 2000 && i < x.length; i++) worst = Math.max(worst, Math.abs(x[i] - tone[(i - t0) % N]));
  return worst;
}

for (const ext of ['m4a', 'ogg']) {
  test(`plays the ${ext} file, loops on the source samples`, async (t) => {
    const { log, st, x, audio } = await render({ deliveryFormats: [ext] });
    if (audio.deliveryFormats[0] !== ext) return t.skip(`${ext} does not decode in node-web-audio-api: fell back`);
    assert.ok(log.some(u => u.endsWith('.' + ext)), 'fetched the ' + ext);
    assert.ok(!log.some(u => u.endsWith('.wav')), 'no WAV fetched');
    assert.equal(st.duration, 2);
    const err = seamError(x, st);
    assert.ok(err < 0.05, `max deviation ${err.toFixed(4)} over two loop seams`);
  });
}

test('a format that does not decode falls back to the next, then to the WAV', async () => {
  const m = JSON.parse(fs.readFileSync(out + '/manifest.json'));
  for (const e of Object.values(m.delivery.files)) { fs.writeFileSync(path.join(out, e.ogg), 'not audio'); }
  const events = [];
  const { log, st, x, audio } = await render({ deliveryFormats: ['ogg'], canPlayType: () => 'probably' });
  assert.ok(log.some(u => u.endsWith('.ogg')) && log.some(u => u.endsWith('.wav')));
  assert.equal(audio.deliveryFormats.length, 0, 'ogg marked as failing here');
  assert.ok(seamError(x, st) < 1e-3, 'the WAV plays');
});

test('deliveryFormats: false = WAV only; canPlayType picks the formats', async () => {
  const { log } = await render({ deliveryFormats: false });
  assert.ok(log.every(u => !/\.(ogg|m4a)$/.test(u)));
  const e = new AudioEngine({ context: new OfflineAudioContext(1, 128, SR), canPlayType: m => m.includes('mp4') ? 'maybe' : '' });
  e.setManifest(JSON.parse(fs.readFileSync(out + '/manifest.json')));
  assert.deepEqual(e.deliveryFormats, ['m4a']);
});

test('prefetch downloads without decoding; enter() then uses those bytes', async () => {
  const ctx = new OfflineAudioContext(1, SR, SR), log = [];
  const audio = new AudioEngine({ context: ctx, fetch: disk(log), limiter: false, deliveryFormats: ['m4a'] });
  audio.setManifest(JSON.parse(fs.readFileSync(out + '/manifest.json')));
  assert.equal(audio.sceneFiles('t').length, 2);
  const r = await audio.prefetch(['t', 'nope']);
  assert.equal(r.files, 2); assert.equal(audio.prefetched.files, 2); assert.equal(audio.cache.size, 0, 'nothing decoded');
  const n = log.length;
  await audio.preload('t');
  assert.equal(log.length, n, 'no second download'); assert.equal(audio.prefetched.files, 0);
  audio.cancelPrefetch({ drop: true });
});
