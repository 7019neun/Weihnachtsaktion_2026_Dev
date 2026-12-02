// Sampler, cubic interpolation, SampleZone struct and FX panning.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { OfflineAudioContext } from 'node-web-audio-api';
import {
  AudioEngine, Sampler, sampleZone, resampleCubic, toFloat32, decodeWav16,
  sampler_init, sampler_noteOn, sampler_noteOff, sampler_allNotesOff, sampler_deinit, sampler_get,
} from '../src/index.js';

const ASSETS = new URL('../audio/assets/', import.meta.url).pathname;
const SR = 48000;

const sine = (freq, sr, seconds, amp = 0.5) =>
  Float32Array.from({ length: Math.round(sr * seconds) }, (_, i) => amp * Math.sin((2 * Math.PI * freq * i) / sr));

/** Frequency estimate from rising zero crossings (linearly interpolated). */
function pitch(x, sr, from = 0.1, to = 0.5) {
  const a = Math.round(from * sr), b = Math.round(to * sr);
  const zc = [];
  for (let i = a + 1; i < b; i++) if (x[i - 1] < 0 && x[i] >= 0) zc.push(i - 1 + -x[i - 1] / (x[i] - x[i - 1]));
  return ((zc.length - 1) * sr) / (zc[zc.length - 1] - zc[0]);
}
const peak = (x, from, to, sr = SR) => {
  let m = 0;
  for (let i = Math.round(from * sr); i < Math.round(to * sr); i++) m = Math.max(m, Math.abs(x[i]));
  return m;
};
const offline = (seconds = 1) => new OfflineAudioContext(2, SR * seconds, SR);

// ------------------------------------------------------------------ cubic interpolation

test('cubic: step 1 is an exact copy, Int16 converts to float', () => {
  const x = sine(440, 48000, 0.01);
  assert.deepEqual(resampleCubic(x, 1), x);
  assert.deepEqual([...toFloat32(Int16Array.from([0, 16384, -32768]))], [0, 0.5, -1]);
});

test('cubic: transposed sine matches the ideal sine closely', () => {
  const sr = 44100;
  const x = sine(220, sr, 0.5);
  const step = 2 ** (5 / 12); // +5 semitones
  const y = resampleCubic(x, step);
  let err = 0;
  for (let i = 2; i < y.length - 3; i++) err = Math.max(err, Math.abs(y[i] - 0.5 * Math.sin((2 * Math.PI * 220 * i * step) / sr)));
  assert.ok(err < 2e-5, `max error ${err} (interior; edges repeat the end sample)`);
  assert.equal(y.length, Math.floor((x.length - 1) / step) + 1);
});

test('cubic: hits sample points exactly and stays in bounds at the edges', () => {
  const x = Float32Array.from([0, 1, 0, -1, 0, 1]);
  const y = resampleCubic(x, 0.5);
  assert.deepEqual([y[0], y[2], y[4], y[10]], [0, 1, 0, 1]);
  assert.ok(y.every(Number.isFinite));
});

// ------------------------------------------------------------------ SampleZone struct

test('sampleZone: validated, frozen struct with fundamental note and key range', () => {
  const z = sampleZone({ name: 'low', data: new Float32Array(4), rootNote: 51, keyLow: 40, keyHigh: 56, tune: -10 });
  assert.ok(Object.isFrozen(z));
  assert.equal(z.rootNote, 51);
  assert.equal(z.gain, 1);
  assert.throws(() => sampleZone({ data: new Float32Array(4), rootNote: 130 }), /MIDI note/);
  assert.throws(() => sampleZone({ data: new Float32Array(4), rootNote: 60, keyLow: 70, keyHigh: 65 }), /keyLow > keyHigh/);
  assert.throws(() => sampleZone({ rootNote: 60 }), /data missing/);
});

test('key map: derived from neighbouring roots, explicit ranges respected', () => {
  const ctx = offline();
  const s = new Sampler({ context: ctx });
  const d = new Float32Array(100);
  s.init([d, d, d], SR); // default roots 48, 60, 72, range ±6
  assert.deepEqual(s.describe().map((z) => [z.rootNote, z.keyLow, z.keyHigh]), [[48, 42, 53], [60, 54, 65], [72, 66, 78]]);
  assert.equal(s.zoneFor(54).rootNote, 60, 'tie goes to the higher root');
  assert.equal(s.zoneFor(41), null);
  assert.deepEqual(s.noteRange, [42, 78]);

  s.init([
    sampleZone({ name: 'low', data: d, rootNote: 51, keyLow: 36, keyHigh: 58 }),
    { name: 'high', data: d, rootNote: 63 }, // plain object works too; range derived
  ], SR);
  assert.deepEqual(s.describe().map((z) => [z.name, z.keyLow, z.keyHigh]), [['low', 36, 58], ['high', 57, 69]]);
  assert.equal(s.zoneFor(57).name, 'high', 'overlap: nearest root wins');
  assert.equal(s.zoneFor(36).name, 'low');
});

// ------------------------------------------------------------------ playback

test('noteOn plays the right pitch, incl. sample-rate conversion (44.1k source, 48k context)', async () => {
  const ctx = offline(1);
  const s = new Sampler({ context: ctx, range: 12 });
  s.init([sine(220, 44100, 1)], 44100, { rootNotes: [57] }); // A3 recording, played an octave up
  assert.ok(s.noteOn(69, 127)); // A4
  const out = (await ctx.startRendering()).getChannelData(0);
  const f = pitch(out, SR);
  assert.ok(Math.abs(f - 440) < 0.2, `expected 440 Hz, got ${f}`);
});

test('tune and gain fields of the struct are applied', async () => {
  const ctx = offline(1);
  const s = new Sampler({ context: ctx, velocityCurve: 0 });
  s.init([{ data: sine(440, SR, 1), rootNote: 69, tune: 100, gain: 0.5 }], SR); // +100 ct = one semitone up
  s.noteOn(69);
  const out = (await ctx.startRendering()).getChannelData(0);
  assert.ok(Math.abs(pitch(out, SR) - 440 * 2 ** (1 / 12)) < 0.3);
  assert.ok(Math.abs(peak(out, 0.2, 0.5) - 0.25) < 0.01, 'gain 0.5 * amp 0.5');
});

test('velocity curve, noteOff release, voice limit', async () => {
  const ctx = offline(2);
  const s = new Sampler({ context: ctx, release: 0.1, maxVoices: 2 });
  s.init([sine(440, SR, 2)], SR, { rootNotes: [69] });
  s.noteOn(69, 127);
  s.noteOn(70, 64, 0.5);
  s.noteOn(71, 64, 0.6); // 3rd voice steals one
  assert.equal(s.voices.filter((v) => !v.stolen).length, 2);
  const v = s.noteOn(69, 64, 0.0); // retrigger releases the first 69
  assert.ok(v);
  s.allNotesOff(0.1);
  const out = (await ctx.startRendering()).getChannelData(0);
  assert.ok(peak(out, 1.0, 2.0) < 1e-6, 'silent after allNotesOff + release');
});

test('velocity scales level as (v/127)^2', async () => {
  const render = async (vel) => {
    const ctx = offline(0.5);
    const s = new Sampler({ context: ctx });
    s.init([sine(440, SR, 1)], SR, { rootNotes: [69] });
    s.noteOn(69, vel);
    return peak((await ctx.startRendering()).getChannelData(0), 0.1, 0.4);
  };
  const ratio = (await render(64)) / (await render(127));
  assert.ok(Math.abs(ratio - (64 / 127) ** 2) < 0.01, `ratio ${ratio}`);
});

test('looped zone sustains beyond the sample length', async () => {
  const ctx = offline(2);
  const s = new Sampler({ context: ctx, release: 0.05 });
  s.init([{ data: sine(440, SR, 0.2), rootNote: 69, loopStart: 0, loopEnd: SR * 0.2 }], SR);
  s.noteOn(69, 127);
  const out = (await ctx.startRendering()).getChannelData(0);
  assert.ok(peak(out, 1.0, 1.4) > 0.4, 'still sounding long after the 0.2 s sample');
});

test('deinit frees everything; out-of-range and uninitialised calls are safe', () => {
  const ctx = offline();
  const s = new Sampler({ context: ctx });
  s.init([sine(440, SR, 0.2)], SR, { rootNotes: [69] });
  assert.equal(s.prerender(), 13);
  assert.equal(s.noteOn(90), null, 'out of range');
  s.deinit();
  assert.equal(s.ready, false);
  assert.equal(s._rendered.size, 0);
  assert.equal(s.zones.length, 0);
  assert.equal(s.noteOn(69), null);
  s.init([sine(440, SR, 0.2)], SR, { rootNotes: [69] }); // re-init works
  assert.ok(s.noteOn(69));
});

// ------------------------------------------------------------------ flat C-style API

test('sampler_* API (uses the engine sampler bus)', async () => {
  const ctx = offline(1);
  const engine = new AudioEngine({ context: ctx, limiter: false });
  const wav = decodeWav16(fs.readFileSync(path.join(ASSETS, 'sampler', 'ke_trumpet_sampler_c3.wav')));
  const s = sampler_init([{ data: wav.channels, rootNote: 'C5', name: 'trumpet_mid' }], wav.sampleRate);
  assert.equal(sampler_get(), s);
  assert.equal(s.destination, engine.buses.sampler);
  assert.ok(sampler_noteOn(70, 100));
  assert.equal(sampler_noteOff(70, 0), 1);
  sampler_noteOn(74, 100);
  sampler_allNotesOff();
  const out = (await ctx.startRendering()).getChannelData(0);
  assert.ok(peak(out, 0, 0.1) > 0.01);
  sampler_deinit();
  assert.equal(sampler_get(), null);
  assert.equal(sampler_noteOn(60, 100), null, 'calls after deinit are no-ops');
  engine.dispose();
});

// ------------------------------------------------------------------ scene integration + panning

function diskFetch() {
  return async (url) => {
    const b = fs.readFileSync(path.join(ASSETS, url));
    return { ok: true, status: 200, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), json: async () => JSON.parse(b) };
  };
}

test('scene sampler loads the trumpet from its JSON description (via the manifest)', async () => {
  const ctx = offline(1);
  const engine = new AudioEngine({ context: ctx, fetch: diskFetch(), limiter: false, dropWhenSuspended: false });
  const errors = [];
  engine.on('error', ({ error }) => errors.push(error));
  await engine.loadManifest('manifest.json');
  const scene = await engine.preload('forest');
  assert.deepEqual(errors, []);
  assert.ok(scene.sampler.ready);
  const map = scene.sampler.sampler.describe();
  assert.deepEqual(map.map((z) => [z.name, z.rootNote, z.keyLow, z.keyHigh, z.tune]),
    [['trumpet_low', 60, 52, 65, -7], ['trumpet_mid', 72, 66, 77, -7], ['trumpet_high', 84, 78, 90, -7]]);
  assert.equal(scene.sampler.sampler.options.release, 0.25, 'options from the description');
  assert.ok(scene.sampler.noteOn(55, 100), 'E3..F#6 playable');
  assert.equal(scene.sampler.noteOn('Eb4', 100).note, 63, 'note names work in noteOn');
  assert.equal(scene.sampler.noteOff('Eb4'), 1);
  assert.equal(scene.sampler.noteOn('H4', 100), null, 'invalid names are ignored');
  assert.equal(scene.soundtrack.bpm, 80);
  assert.equal(scene.soundtrack.barSeconds, 3);
  engine.unload(scene);
  // per-scene overrides still work on top of the description
  const s2 = await engine.preload({ name: 'x', layers: 0, sampler: { instrument: 'trumpet', release: 0.5, zones: { 72: { tune: -5 } } } });
  assert.equal(s2.sampler.sampler.options.release, 0.5);
  assert.equal(s2.sampler.sampler.describe()[1].tune, -5);
  engine.unload(s2);
  assert.equal(engine.cache.size, 0);
});

test('FX pan: hard left silences the right channel; setPan works while playing', async () => {
  const ctx = offline(1);
  const engine = new AudioEngine({ context: ctx, fetch: diskFetch(), limiter: false, dropWhenSuspended: false });
  const scene = await engine.preload({ name: 'demo', layers: 0, fx: ['coin', 'jump'] });
  scene.fx.play('coin', { pan: -1 });
  const v = scene.fx.play('jump', { delay: 0.6 });
  v.setPan(1, 0);
  const buf = await ctx.startRendering();
  const L = buf.getChannelData(0), R = buf.getChannelData(1);
  assert.ok(peak(L, 0, 0.5) > 0.05 && peak(R, 0, 0.5) < 1e-6, 'coin only on the left');
  assert.ok(peak(R, 0.6, 0.9) > 0.05 && peak(L, 0.6, 0.9) < 1e-6, 'jump only on the right');
});
