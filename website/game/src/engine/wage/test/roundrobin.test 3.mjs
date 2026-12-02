// Round robin: up to 4 recordings of one note (ke_[instrument]_sampler_[note]_[n].wav), played in turn.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { OfflineAudioContext } from 'node-web-audio-api';
import {
  AudioEngine, Sampler, sampleZone, encodeWav16, parseSamplerDescription, loadSamplerDescription,
  filePattern, fileName, MAX_ROUND_ROBIN,
} from '../src/index.js';

const SR = 48000;
const ROOT = new URL('..', import.meta.url).pathname;
const sine = (f, s = 0.5, a = 0.5) => Float32Array.from({ length: Math.round(SR * s) }, (_, i) => a * Math.sin((2 * Math.PI * f * i) / SR));
const FREQS = [440, 550, 660, 770];                       // variant k sounds at FREQS[k]: we can hear which one played

function pitch(x, from, to) {
  const a = Math.round(from * SR), b = Math.round(to * SR), zc = [];
  for (let i = a + 1; i < b; i++) if (x[i - 1] < 0 && x[i] >= 0) zc.push(i - 1 + -x[i - 1] / (x[i] - x[i - 1]));
  return ((zc.length - 1) * SR) / (zc[zc.length - 1] - zc[0]);
}

test('naming: _N suffix is the round-robin number', () => {
  assert.deepEqual([...'ke_bird_sampler_c4_1.wav'.match(filePattern.sampler)].slice(1), ['bird', 'c4', '1']);
  assert.deepEqual([...'ke_bird_sampler_60_3.wav'.match(filePattern.sampler)].slice(1), ['bird', '60', '3']);
  assert.equal('ke_bird_sampler_c4.wav'.match(filePattern.sampler)[3], undefined);
  assert.equal(fileName.sampler('bird', 'c4', 2), 'ke_bird_sampler_c4_2.wav');
  assert.equal(fileName.sampler('bird', 'c4'), 'ke_bird_sampler_c4.wav');
  assert.equal(MAX_ROUND_ROBIN, 4);
});

test('sampleZone: variants instead of data, max 4', () => {
  const z = sampleZone({ variants: [sine(440), sine(550)], rootNote: 'A4' });
  assert.equal(z.variants.length, 2);
  assert.throws(() => sampleZone({ variants: FREQS.concat(880).map((f) => sine(f)), rootNote: 69 }), /5 round-robin variants, max is 4/);
  assert.throws(() => sampleZone({ variants: [], rootNote: 69 }), /non-empty/);
});

test('cycle: variants play in order, each note keeps its own counter', async () => {
  const ctx = new OfflineAudioContext(1, SR * 2.2, SR);
  const s = new Sampler({ context: ctx, release: 0.01, retrigger: false });
  s.init([{ variants: FREQS.map((f) => sine(f)), rootNote: 69, name: 'bird' }], SR);
  assert.deepEqual(s.describe()[0].variants, 4);
  const order = [];
  for (let k = 0; k < 5; k++) order.push(s.noteOn(69, 127, k * 0.4).variant);
  assert.deepEqual(order, [0, 1, 2, 3, 0]);
  assert.equal(s.noteOn(70, 127, 2.05).variant, 0, 'another note starts its own cycle');
  const out = (await ctx.startRendering()).getChannelData(0);
  const heard = [0, 1, 2, 3].map((k) => pitch(out, k * 0.4 + 0.05, k * 0.4 + 0.35));
  heard.forEach((f, k) => assert.ok(Math.abs(f - FREQS[k]) < 1, `noteOn ${k} played variant ${k} (${f.toFixed(1)} Hz)`));
});

test('random: never the same variant twice in a row, all variants used', () => {
  const s = new Sampler({ context: new OfflineAudioContext(1, SR, SR), roundRobin: 'random' });
  s.init([{ variants: FREQS.map((f) => sine(f, 0.05)), rootNote: 69 }], SR);
  const seq = Array.from({ length: 200 }, () => s.noteOn(69, 100).variant);
  for (let i = 1; i < seq.length; i++) assert.notEqual(seq[i], seq[i - 1]);
  assert.deepEqual([...new Set(seq)].sort(), [0, 1, 2, 3]);
});

test('transposed notes, prerender and deinit cover every variant', async () => {
  const ctx = new OfflineAudioContext(1, SR, SR);
  const s = new Sampler({ context: ctx, range: 12 });
  s.init([{ variants: [sine(440), sine(550)], rootNote: 69 }], SR);
  assert.equal(s.prerender([69, 81]), 2);
  assert.equal(s._rendered.size, 4, '2 notes x 2 variants');
  s.noteOn(81, 127, 0); s.noteOn(81, 127, 0.5);
  const out = (await ctx.startRendering()).getChannelData(0);
  assert.ok(Math.abs(pitch(out, 0.05, 0.3) - 880) < 1, 'variant 0 an octave up');
  assert.ok(Math.abs(pitch(out, 0.55, 0.8) - 1100) < 1, 'variant 1 an octave up');
  s.deinit();
  assert.equal(s._rendered.size, 0);
});

test('description: "files" for round robin, errors are specific', () => {
  const ok = parseSamplerDescription({ roundRobin: 'random', zones: [
    { files: ['b_0.wav', 'b_1.wav', 'b_2.wav'], rootNote: 'C4', name: 'bird' }, { file: 'x.wav', rootNote: 72 },
  ] }, { instrument: 'bird' });
  assert.deepEqual(ok.errors, []);
  assert.deepEqual(ok.description.options, { roundRobin: 'random' });
  assert.deepEqual(ok.description.zones.map((z) => z.files), [['b_0.wav', 'b_1.wav', 'b_2.wav'], ['x.wav']]);
  const bad = parseSamplerDescription({ roundRobin: 'shuffle', zones: [
    { files: ['1.wav', '2.wav', '3.wav', '4.wav', '5.wav'], rootNote: 60 },
    { file: 'a.wav', files: ['b.wav'], rootNote: 62 },
    { file: 'c.wav', rootNote: 64 }, { file: 'd.wav', rootNote: 64 },
  ] }, { instrument: 'bird' });
  const all = bad.errors.join('\n');
  for (const re of [/"roundRobin" must be "cycle" or "random"/, /5 round-robin files, max is 4/, /"file" or "files", not both/, /share rootNote 64; several recordings of one note belong into one zone/]) assert.match(all, re);
});

// ------------------------------------------------------------------ files on disk: validator, scene sampler, runtime loader

function fixture(withDescription) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ke-rr-'));
  fs.mkdirSync(path.join(d, 'sampler'));
  fs.mkdirSync(path.join(d, 'soundtrack'));
  // all four variants are an A4 (440 Hz) with different timbre: the pitch check must accept every one
  FREQS.forEach((_, k) => {
    const x = sine(440, 0.6).map((v, i) => v + 0.1 * (k + 1) * Math.sin((2 * Math.PI * 880 * i) / SR));
    fs.writeFileSync(path.join(d, `sampler/ke_bird_sampler_a4_${k}.wav`), Buffer.from(encodeWav16([x], SR)));
  });
  fs.writeFileSync(path.join(d, 'soundtrack/ke_st_park_layer_0.wav'), Buffer.from(encodeWav16([sine(100, 2)], SR)));
  fs.writeFileSync(path.join(d, 'soundtrack/ke_st_park.json'), JSON.stringify({ sampler: 'bird' }));
  if (withDescription) {
    fs.writeFileSync(path.join(d, 'sampler/ke_bird_sampler.json'), JSON.stringify({ roundRobin: 'cycle', release: 0.2, zones: [
      { name: 'bird', rootNote: 'A4', files: [0, 1, 2, 3].map((k) => `ke_bird_sampler_a4_${k}.wav`) },
    ] }));
  }
  return d;
}
const check = (dir) => spawnSync(process.execPath, [path.join(ROOT, 'tools/ke-audio-check.mjs'), dir, '--manifest', path.join(dir, 'manifest.json')], { encoding: 'utf8' });
const disk = (dir) => async (u) => { const p = path.join(dir, u); if (!fs.existsSync(p)) return { ok: false, status: 404 };
  const b = fs.readFileSync(p); return { ok: true, status: 200, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), json: async () => JSON.parse(b) }; };

test('validator: without a description, _N files of one note become one round-robin zone', () => {
  const dir = fixture(false);
  const r = check(dir);
  assert.equal(r.status, 0, r.stdout);
  assert.match(r.stdout, /ke_bird_sampler_a4_0\.wav +root A4 \(69\).*rr 1\/4 +measured 440\.0 Hz/);
  assert.match(r.stdout, /ke_bird_sampler_a4_3\.wav .*rr 4\/4/);
  const m = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json')));
  assert.deepEqual(m.samplers.bird.zones, [{ files: [0, 1, 2, 3].map((k) => `ke_bird_sampler_a4_${k}.wav`), rootNote: 69 }]);
  fs.writeFileSync(path.join(dir, 'sampler/ke_bird_sampler_a4_4.wav'), fs.readFileSync(path.join(dir, 'sampler/ke_bird_sampler_a4_0.wav')));
  assert.match(check(dir).stdout, /5 files for A4: max 4 round-robin variants/);
});

test('scene sampler + runtime loader play the round robin from the description', async () => {
  const dir = fixture(true);
  const r = check(dir);
  assert.equal(r.status, 0, r.stdout);
  const ctx = new OfflineAudioContext(1, SR * 2, SR);
  const engine = new AudioEngine({ context: ctx, fetch: disk(dir), limiter: false, dropWhenSuspended: false });
  await engine.loadManifest('manifest.json');
  const scene = await engine.preload('park');
  assert.deepEqual(scene.errors, []);
  assert.equal(scene.sampler.sampler.describe()[0].variants, 4);
  assert.equal(scene.sampler.sampler.options.roundRobin, 'cycle');
  assert.deepEqual([0, 1, 2, 3, 4].map(() => scene.sampler.noteOn('A4', 100).variant), [0, 1, 2, 3, 0]);
  engine.unload(scene);
  assert.equal(engine.cache.size, 0, 'all 4 variants released');

  const desc = await loadSamplerDescription('sampler/ke_bird_sampler.json', { fetch: disk(dir) });
  assert.equal(desc.zones[0].variants.length, 4);
  const s = new Sampler({ context: ctx, ...desc.options });
  s.init(desc.zones, desc.sampleRate);
  assert.deepEqual([s.noteOn(69).variant, s.noteOn(69).variant], [0, 1]);
});
