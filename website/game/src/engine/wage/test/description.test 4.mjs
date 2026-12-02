// JSON descriptions, note names, folder layout, validator CLI and 16-bit converter.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { OfflineAudioContext } from 'node-web-audio-api';
import {
  AudioEngine, noteToMidi, midiToName, parseSamplerDescription, parseSoundtrackDescription,
  loadSamplerDescription, sampler_init, sampler_noteOn, sampler_deinit, encodeWav16, parseWavHeader, decodeWav16,
} from '../src/index.js';

const ROOT = new URL('..', import.meta.url).pathname;
const ASSETS = path.join(ROOT, 'audio/assets');
const SR = 48000;

const sine = (freq, seconds, amp = 0.5) =>
  Float32Array.from({ length: Math.round(SR * seconds) }, (_, i) => amp * Math.sin((2 * Math.PI * freq * i) / SR));

function diskFetch(dir) {
  return async (url) => {
    const p = path.join(dir, url);
    if (!fs.existsSync(p)) return { ok: false, status: 404 };
    const b = fs.readFileSync(p);
    return { ok: true, status: 200, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), json: async () => JSON.parse(b) };
  };
}

function encodeWav24(ch) {
  const frames = ch[0].length, n = ch.length, data = frames * n * 3;
  const b = Buffer.alloc(44 + data);
  b.write('RIFF', 0); b.writeUInt32LE(36 + data, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(n, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * n * 3, 28);
  b.writeUInt16LE(n * 3, 32); b.writeUInt16LE(24, 34); b.write('data', 36); b.writeUInt32LE(data, 40);
  let o = 44;
  for (let i = 0; i < frames; i++) for (let c = 0; c < n; c++) { b.writeIntLE(Math.round(ch[c][i] * 8388607), o, 3); o += 3; }
  return b;
}

function fixture(files) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ke-desc-'));
  for (const [rel, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(d, rel)), { recursive: true });
    fs.writeFileSync(path.join(d, rel), typeof content === 'string' ? content : Buffer.from(content));
  }
  return d;
}

const check = (dir, ...extra) => {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'tools/ke-audio-check.mjs'), dir, ...extra], { encoding: 'utf8' });
  return { code: r.status, out: r.stdout + r.stderr };
};

// ------------------------------------------------------------------ note names

test('note names <-> MIDI, both octave conventions', () => {
  assert.equal(noteToMidi('C4'), 60);
  assert.equal(noteToMidi('c4'), 60);
  assert.equal(noteToMidi('Eb3'), 51);
  assert.equal(noteToMidi('F#5'), 78);
  assert.equal(noteToMidi('C-1'), 0);
  assert.equal(noteToMidi('C3', 'C3'), 60, 'Ableton/Cubase naming');
  assert.equal(noteToMidi('63'), 63);
  assert.equal(noteToMidi(127), 127);
  assert.equal(noteToMidi('H2'), null);
  assert.equal(noteToMidi(128), null);
  assert.equal(midiToName(84), 'C6');
});

// ------------------------------------------------------------------ description parsers

test('sampler description: valid file is normalised to MIDI numbers', () => {
  const r = parseSamplerDescription({
    type: 'ke-sampler', instrument: 'tp', release: 0.3, color: 'red',
    zones: [{ file: 'a.wav', rootNote: 'C4', keyLow: 'E3', tune: -7 }, { file: 'b.wav', rootNote: 72, gain: 0.8 }],
  }, { instrument: 'tp' });
  assert.deepEqual(r.errors, []);
  assert.match(r.warnings[0], /unknown field "color"/);
  assert.deepEqual(r.description.options, { release: 0.3 });
  assert.deepEqual(r.description.zones.map((z) => [z.rootNote, z.keyLow, z.tune, z.gain]), [[60, 52, -7, 1], [72, null, 0, 0.8]]);
});

test('sampler description: errors are specific', () => {
  const r = parseSamplerDescription({
    instrument: 'other', middleC: 'C5', maxVoices: 0,
    zones: [
      { file: 'a.wav', rootNote: 'X9' },
      { file: 'sub/b.wav', rootNote: 60, keyLow: 70, keyHigh: 65 },
      { file: 'c.wav', rootNote: 60, loopStart: 100, loopEnd: 50 },
    ],
  }, { instrument: 'tp' });
  assert.equal(r.description, null);
  const all = r.errors.join('\n');
  for (const re of [/file name says "tp"/, /middleC/, /maxVoices/, /zones\[0\].*rootNote/, /zones\[1\].*same folder/, /keyLow is above keyHigh/, /loopEnd must be greater/, /share rootNote 60/]) {
    assert.match(all, re);
  }
  assert.deepEqual(parseSamplerDescription({ zones: [] }, { instrument: 'tp' }).errors, ['"zones" must be a non-empty array']);
});

test('soundtrack description: valid and invalid', () => {
  const ok = parseSoundtrackDescription({ scene: 'f', bpm: 80, bars: 16, sampler: 'trumpet', layers: [{ layer: 0, name: 'pad', volume: 0.8 }, { layer: 2 }] }, { scene: 'f' });
  assert.deepEqual(ok.errors, []);
  assert.deepEqual(ok.description, { bpm: 80, bars: 16, sampler: 'trumpet', layerInfo: [{ layer: 0, name: 'pad', volume: 0.8 }, { layer: 2 }] });
  const bad = parseSoundtrackDescription({ scene: 'g', bpm: -1, bars: 2.5, layers: [{ layer: 4 }, { layer: 0, name: 'a b' }] }, { scene: 'f' });
  assert.equal(bad.description, null);
  assert.equal(bad.errors.length, 5);
});

// ------------------------------------------------------------------ runtime use

test('loadSamplerDescription + sampler_init (C-style API with the JSON description)', async () => {
  const ctx = new OfflineAudioContext(2, SR, SR);
  const engine = new AudioEngine({ context: ctx, limiter: false });
  const desc = await loadSamplerDescription('sampler/ke_trumpet_sampler.json', { fetch: diskFetch(ASSETS) });
  assert.equal(desc.instrument, 'trumpet');
  assert.equal(desc.sampleRate, 48000);
  assert.deepEqual(desc.zones.map((z) => [z.name, z.rootNote, z.tune]), [['trumpet_low', 60, -7], ['trumpet_mid', 72, -7], ['trumpet_high', 84, -7]]);
  const s = sampler_init(desc.zones, desc.sampleRate, desc.options);
  assert.equal(s.options.release, 0.25);
  assert.deepEqual(s.noteRange, [52, 90]);
  assert.ok(sampler_noteOn(63, 100));
  sampler_deinit();
  engine.dispose();
});

test('engine: folder layout, soundtrack description (tempo, layer names, layer volume)', async () => {
  const ctx = new OfflineAudioContext(2, SR * 2, SR);
  const engine = new AudioEngine({ context: ctx, fetch: diskFetch(ASSETS), limiter: false, dropWhenSuspended: false });
  assert.equal(engine.resolveUrl('ke_fx_demo_jump.wav', 'fx'), 'fx/ke_fx_demo_jump.wav');
  await engine.loadManifest('manifest.json');
  const scene = await engine.enter('demo', { layers: ['pad'] });
  const st = scene.soundtrack;
  assert.equal(st.barSeconds, 2);
  assert.deepEqual(st.layers.map((l) => l.name), ['pad', 'bass', 'arp', 'hats']);
  assert.equal(st.layers[2].volume, 0.9);
  assert.ok(st.isLayerOn('pad') && !st.isLayerOn('bass'));
  st.setLayer('bass', true, { fade: 0 });
  st.setLayers(['pad', 'hats'], { fade: 0 });
  assert.deepEqual(st.layers.map((l) => l.on), [true, false, false, true]);
  assert.equal(scene.def.key, 'Eb major');
  engine.dispose();
});

// ------------------------------------------------------------------ validator CLI

test('validator: pitch check catches wrong root notes; the description fixes it', () => {
  const a4 = encodeWav16([sine(440, 1)], SR);
  const dir = fixture({ 'sampler/ke_s_sampler_c4.wav': a4 });
  let r = check(dir);
  assert.match(r.out, /declared root C4 \(60\) but sounds at 440\.0 Hz = A4 \(69\)/);
  assert.match(r.out, /no ke_s_sampler\.json/);
  fs.writeFileSync(path.join(dir, 'sampler/ke_s_sampler.json'), JSON.stringify({ zones: [{ file: 'ke_s_sampler_c4.wav', rootNote: 'A4' }] }));
  r = check(dir, '--manifest', path.join(dir, 'manifest.json'));
  assert.equal(r.code, 0, r.out);
  assert.doesNotMatch(r.out, /declared root/);
  const m = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  assert.deepEqual(m.samplers.s, { options: {}, zones: [{ file: 'ke_s_sampler_c4.wav', rootNote: 69 }] });
});

test('validator: folder layout, 24-bit, description cross-checks', () => {
  const loop = encodeWav16([sine(100, 2)], SR);
  const dir = fixture({
    'soundtrack/ke_st_t_layer_0.wav': loop,
    'soundtrack/ke_st_t.json': JSON.stringify({ bpm: 100, bars: 1, sampler: 'nope', layers: [{ layer: 1, name: 'x' }] }),
    'fx/ke_st_t_layer_1.wav': loop, // wrong folder
    'fx/ke_fx_t_hit.wav': encodeWav24([sine(300, 0.1)]),
    'stinger/ke_st_ghost.json': '{ "bpm": 90 }',
  });
  const r = check(dir);
  assert.equal(r.code, 1);
  for (const re of [
    /fx\/ke_st_t_layer_1\.wav: must be in "soundtrack\/"/,
    /ke_fx_t_hit\.wav: must be 16-bit PCM, is 24-bit PCM.*to16bit/,
    /sampler "nope" not found/,
    /1 bars at 100 bpm = 2\.400 s, but the loop is 2 s/,
    /stinger\/ke_st_ghost\.json: must be in "soundtrack\/"/,
    /scene "ghost" has no soundtrack files/,
  ]) assert.match(r.out, re);
  assert.equal(check(dir, '--flat').out.includes('must be in'), true, '--flat expects files directly in the folder');
});

test('validator: FX/stinger scene names with underscores', () => {
  const wav = encodeWav16([sine(300, 0.2)], SR);
  const dir = fixture({
    'soundtrack/ke_st_dark_forest_layer_0.wav': wav,
    'fx/ke_fx_dark_forest_door_open.wav': wav,          // known scene: longest prefix wins
    'stinger/ke_stinger_gran_turismo_win.wav': wav,     // no soundtrack: guessed at the last underscore
    'stinger/ke_stinger_gran_turismo_lose.wav': wav,
  });
  const r = check(dir, '--manifest', path.join(dir, 'manifest.json'));
  const m = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  assert.deepEqual(m.scenes.dark_forest.fx, ['door_open']);
  assert.deepEqual(m.scenes.gran_turismo.stingers, ['lose', 'win']);
  assert.equal(m.scenes.gran, undefined);
  assert.match(r.out, /read as scene "gran_turismo", sound "win"/);
});

test('the shipped demo assets pass the validator', () => {
  const r = check(ASSETS);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /forest +4 layer\(s\), 48\.00 s loop +80 bpm, 16 bars/);
  assert.doesNotMatch(r.out, /Warnings/);
});

// ------------------------------------------------------------------ to16bit

test('to16bit converts 24-bit with dither, keeps length, never overwrites the source', () => {
  const src = sine(1000, 0.5, 0.8);
  const dir = fixture({ 'in/a.wav': encodeWav24([src, src]) });
  const run = (...a) => spawnSync(process.execPath, [path.join(ROOT, 'tools/to16bit.mjs'), ...a], { encoding: 'utf8' });
  assert.notEqual(run('--out', path.join(dir, 'in'), path.join(dir, 'in/a.wav')).status, 0, 'same folder is refused');
  const r = run('--out', path.join(dir, 'out'), path.join(dir, 'in/a.wav'));
  assert.equal(r.status, 0, r.stderr);
  const out = fs.readFileSync(path.join(dir, 'out/a.wav'));
  const info = parseWavHeader(out);
  assert.equal(info.bitsPerSample, 16);
  assert.equal(info.frames, src.length);
  const { channels } = decodeWav16(out);
  let err = 0;
  for (let i = 0; i < src.length; i++) err = Math.max(err, Math.abs(channels[1][i] - src[i]));
  assert.ok(err < 3 / 32768, `max error ${err * 32768} LSB`);
  assert.equal(parseWavHeader(fs.readFileSync(path.join(dir, 'in/a.wav'))).bitsPerSample, 24, 'source untouched');
});
