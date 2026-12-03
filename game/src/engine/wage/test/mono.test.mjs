// The sampler is monophonic by default: a new note ends the one before it, also for notes scheduled ahead.
import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict'; import { test } from 'node:test';
import { OfflineAudioContext } from 'node-web-audio-api';
import { Sampler, decodeWav16 } from '../src/index.js';

const SR = 48000;
const wav = decodeWav16(fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'audio', 'assets', 'sampler', 'ke_trumpet_sampler_c3.wav')));
async function render(play, opts = {}) {
  const ctx = new OfflineAudioContext(1, SR * 1.5, SR);
  const s = new Sampler({ context: ctx, destination: ctx.destination, ...opts });
  s.init([{ data: wav.channels, rootNote: 'C5' }], wav.sampleRate);
  play(s);
  return (await ctx.startRendering()).getChannelData(0);
}
const rms = (x, a, b) => { let e = 0; const i0 = Math.round(a * SR), i1 = Math.round(b * SR); for (let i = i0; i < i1; i++) e += x[i] * x[i]; return Math.sqrt(e / (i1 - i0)); };
const diff = (x, y, a, b) => { let e = 0; const i0 = Math.round(a * SR), i1 = Math.round(b * SR); for (let i = i0; i < i1; i++) e += (x[i] - y[i]) ** 2; return Math.sqrt(e / (i1 - i0)); };

test('mono (default): the second note replaces the first; mono: false keeps both', async () => {
  const onlyB = await render(s => s.noteOn(76, 100, 0.5));
  const mono = await render(s => { s.noteOn(72, 100, 0); s.noteOn(76, 100, 0.5); });
  const poly = await render(s => { s.noteOn(72, 100, 0); s.noteOn(76, 100, 0.5); }, { mono: false });
  assert.ok(rms(mono, 0.1, 0.4) > 0.01, 'the first note plays until the second');
  assert.ok(diff(mono, onlyB, 0.55, 1.2) < 1e-4, 'after 20 ms only the second note sounds');
  assert.ok(diff(poly, onlyB, 0.55, 1.2) > 0.01, 'polyphonic: both sound');
});

test('mono: a note with a scheduled end later than the next start is cut at that start (melodies)', async () => {
  const onlyB = await render(s => s.noteOn(76, 100, 0.5));
  const x = await render(s => { const a = s.noteOn(72, 100, 0); a.release(0.08, 1.0); s.noteOn(76, 100, 0.5); });
  assert.ok(diff(x, onlyB, 0.55, 1.2) < 1e-4);
  const y = await render(s => { const a = s.noteOn(72, 100, 0); s.noteOn(76, 100, 0.5); a.release(0.08, 1.0); }); // release later: ignored
  assert.ok(diff(y, onlyB, 0.55, 1.2) < 1e-4);
});

test('a noteOff right after the noteOn still sounds (attack + release)', async () => {
  const x = await render(s => { s.noteOn(72, 100, 0); s.noteOff(72); });
  assert.ok(rms(x, 0, 0.1) > 0.005);
  assert.ok(rms(x, 0.3, 0.5) < 1e-5, 'and ends');
});
