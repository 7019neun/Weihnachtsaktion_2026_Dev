// Engine tests against a real Web Audio implementation (node-web-audio-api), using offline rendering.
//   npm install && npm test
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { OfflineAudioContext } from 'node-web-audio-api';
import {
  AudioEngine, SoundtrackValidationError, AudioFormatError, SceneDefinitionError, encodeWav16,
} from '../src/index.js';

const ASSETS = new URL('../audio/assets/', import.meta.url).pathname;
const SR = 48000;

// fetch() replacement that serves files from disk; `dir` defaults to the demo assets
function diskFetch(dir = ASSETS) {
  return async (url) => {
    const p = path.join(dir, url);
    if (!fs.existsSync(p)) return { ok: false, status: 404 };
    const b = fs.readFileSync(p);
    return { ok: true, status: 200, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), json: async () => JSON.parse(b) };
  };
}

function makeEngine(opts = {}, seconds = 20) {
  const ctx = new OfflineAudioContext(2, SR * seconds, SR);
  const engine = new AudioEngine({
    context: ctx, fetch: diskFetch(opts.dir), dropWhenSuspended: false, limiter: false,
    ...(opts.dir ? { folders: null } : {}), // temp fixtures are flat folders
    ...opts,
  });
  const errors = [];
  engine.on('error', ({ error }) => errors.push(error));
  return { engine, ctx, errors };
}

function tmpDir(files) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ke-'));
  for (const [name, src] of Object.entries(files)) {
    fs.writeFileSync(path.join(d, name), typeof src === 'string' ? fs.readFileSync(path.join(ASSETS, src)) : Buffer.from(src));
  }
  return d;
}

const silence = (seconds, ch = 2) => encodeWav16(Array.from({ length: ch }, () => new Float32Array(Math.round(seconds * SR))), SR);

test('loads a 4-layer scene from the manifest', async () => {
  const { engine, errors } = makeEngine();
  await engine.loadManifest('manifest.json');
  const scene = await engine.preload('demo');
  assert.equal(errors.length, 0);
  assert.equal(scene.state, 'ready');
  assert.equal(scene.soundtrack.layers.length, 4);
  assert.ok(scene.soundtrack.ready);
  assert.ok(Math.abs(scene.soundtrack.duration - 16) < 1e-6);
  assert.deepEqual(scene.fx.names.sort(), ['coin', 'hit', 'jump']);
  assert.ok(scene.stingers.has('win') && scene.stingers.has('lose'));
});

test('single-layer soundtrack (layer_0 only) works', async () => {
  const { engine, errors } = makeEngine();
  await engine.loadManifest('manifest.json');
  const scene = await engine.preload('cave');
  assert.equal(errors.length, 0);
  assert.equal(scene.soundtrack.layers.length, 1);
  assert.ok(scene.soundtrack.play());
});

test('rejects soundtrack with unequal layer lengths, FX still usable', async () => {
  const dir = tmpDir({
    'ke_st_x_layer_0.wav': silence(4), 'ke_st_x_layer_1.wav': silence(4.01), 'ke_fx_x_jump.wav': 'fx/ke_fx_demo_jump.wav',
  });
  const { engine, errors } = makeEngine({ dir });
  const scene = await engine.preload({ name: 'x', layers: 2, fx: ['jump'] });
  assert.ok(errors[0] instanceof SoundtrackValidationError, String(errors[0]));
  assert.match(errors[0].message, /same length/);
  assert.equal(scene.soundtrack.rejected, true);
  assert.equal(scene.soundtrack.play(), false);
  assert.ok(scene.fx.play('jump'));
  assert.equal(engine.cache.size, 1, 'rejected layers are released from the cache');
});

test('rejects soundtrack longer than maxLoopSeconds, and without layer_0', async () => {
  const { engine, errors } = makeEngine({ maxLoopSeconds: 10 });
  // (demo assets are in the folder layout: soundtrack/, fx/, ...)
  await engine.preload({ name: 'demo', layers: 4 });
  assert.match(errors[0].message, /max is 10 s/);
  await engine.preload({ name: 'cave2', layers: [1, 2] });
  assert.match(errors[1].message, /layer_0 \(base layer\) is required/);
});

test('rejects non-16-bit files and > 16 FX', async () => {
  const f32 = new Uint8Array(silence(0.1)); // patch header to 32-bit float
  const dv = new DataView(f32.buffer); dv.setUint16(20, 3, true); dv.setUint16(34, 32, true);
  const dir = tmpDir({ 'ke_fx_y_bad.wav': f32 });
  const { engine, errors } = makeEngine({ dir });
  const fx = Array.from({ length: 17 }, (_, i) => (i ? `s${i}` : 'bad'));
  const scene = await engine.preload({ name: 'y', layers: 0, fx });
  assert.ok(errors.some((e) => e instanceof SceneDefinitionError && /17 FX defined, max is 16/.test(e.message)));
  assert.ok(errors.some((e) => e instanceof AudioFormatError && /32-bit float/.test(e.message)));
  assert.equal(scene.fx.names.length, 16);
});

test('strict mode throws', async () => {
  const { engine } = makeEngine({ strict: true });
  await assert.rejects(engine.preload({ name: 'nope', layers: 1 }), /scene "nope" loaded with 1 error/);
});

test('layers stay sample-accurately in sync when switched on later', async () => {
  // layer_1 is layer_0 with inverted polarity: once both play, the output must cancel to
  // (near) zero, which only happens if the layers are aligned to the sample.
  let seed = 7;
  const noise = new Float32Array(SR * 2).map(() => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32) - 0.5);
  const dir = tmpDir({
    'ke_st_sync_layer_0.wav': encodeWav16([noise, noise], SR),
    'ke_st_sync_layer_1.wav': encodeWav16([noise.map((v) => -v), noise.map((v) => -v)], SR),
  });
  const { engine, ctx } = makeEngine({ dir }, 6);
  const scene = await engine.preload({ name: 'sync', layers: 2 });
  scene.soundtrack.play({ layers: [0] });
  scene.soundtrack.setLayer(1, true, { fade: 0, at: 3 });
  const out = (await ctx.startRendering()).getChannelData(0);
  const peak = (a, b) => { let m = 0; for (let i = Math.round(a * SR); i < Math.round(b * SR); i++) m = Math.max(m, Math.abs(out[i])); return m; };
  assert.ok(peak(1, 2.9) > 0.3, 'layer 0 alone is audible');
  assert.ok(peak(3.01, 6) < 1e-3, `layers cancel after switch-on (peak ${peak(3.01, 6)}), i.e. they're in sync across loop restarts`);
});

test('quantize to bar boundary', async () => {
  const { engine, ctx } = makeEngine({}, 4);
  await engine.loadManifest('manifest.json');
  const scene = await engine.preload({ ...engine.manifest.scenes.demo, name: 'demo', bars: 8 });
  scene.soundtrack.play();
  const t0 = scene.soundtrack._session.t0;
  assert.equal(scene.soundtrack.barSeconds, 2);
  const at = scene.soundtrack.setLayer(2, true, { quantize: 'bar', at: 0.7 });
  assert.ok(Math.abs(at - (t0 + 2)) < 1e-9, `expected change at first bar line (t0+2s), got ${at - t0}`);
  assert.ok(Math.abs(scene.soundtrack.nextBoundary('beat', t0 + 2.6) - (t0 + 3)) < 1e-9);
  assert.ok(Math.abs(scene.soundtrack.nextBoundary('loop', 1) - (t0 + 16)) < 1e-9);
  await ctx.startRendering();
});

test('voice limiting, stinger ducking and fire-and-forget cleanup', async () => {
  const { engine, ctx } = makeEngine({}, 4);
  await engine.loadManifest('manifest.json');
  const scene = await engine.enter('demo');
  for (let i = 0; i < 6; i++) scene.fx.play('jump', { randomPitch: 50, pan: -0.5 });
  assert.equal(scene.fx.voices.length, 4, 'max 4 voices per sound');
  const win = scene.stingers.play('win');
  const lose = scene.stingers.play('lose');
  assert.ok(win.stopped && !lose.stopped, 'stingers are exclusive');
  assert.equal(engine._duckers.size, 2);
  await ctx.startRendering();
  await lose.ended;
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(scene.fx.voices.length, 0, 'voices remove themselves when done');
  assert.equal(engine._duckers.size, 0, 'music un-ducked after stingers');
});

test('scene change crossfades and frees memory; shared files stay cached', async () => {
  const { engine } = makeEngine();
  await engine.loadManifest('manifest.json');
  await engine.enter('demo');
  assert.equal(engine.cache.size, 12, '4 layers + 3 fx + 2 stingers + 3 trumpet samples');
  const cave = await engine.enter('cave', { crossfade: 1 });
  assert.equal(engine.activeScene, cave);
  assert.equal(engine.scenes.has('demo'), false);
  assert.equal(engine.cache.size, 5, 'demo buffers released; trumpet samples shared with cave stay cached');
  assert.ok(cave.soundtrack.playing);

  // rapid scene switching: only the last one wins, the skipped scene is unloaded
  const a = engine.enter('demo');
  const b = engine.enter('cave');
  await Promise.all([a, b]);
  assert.equal(engine.activeScene.name, 'cave');
  assert.equal(engine.scenes.has('demo'), false);
});
