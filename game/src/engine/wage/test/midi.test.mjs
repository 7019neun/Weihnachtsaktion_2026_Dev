// The light MIDI interpreter: Standard MIDI Files type 0/1 -> notes in seconds.
import assert from 'node:assert/strict'; import { test } from 'node:test';
import { parseMidi, writeMidi, MidiFormatError, fileName, filePattern } from '../src/index.js';

const u8 = (...a) => new Uint8Array(a.flat());
const chunk = (id, body) => [...id].map(c => c.charCodeAt(0)).concat([(body.length >>> 24) & 255, (body.length >> 16) & 255, (body.length >> 8) & 255, body.length & 255], body);
const head = (format, ntrk, ppq) => chunk('MThd', [0, format, 0, ntrk, ppq >> 8, ppq & 255]);

test('writeMidi -> parseMidi round trip (times, durations, velocities, tempo)', () => {
  const notes = [{ time: 0, duration: 0.3, note: 60, velocity: 100 }, { time: 0.33, duration: 0.3, note: 59, velocity: 80 }, { time: 1.5, duration: 0.8, note: 72, velocity: 127 }];
  const s = parseMidi(writeMidi(notes, { bpm: 96, name: 'test' }));
  assert.equal(s.format, 0); assert.equal(s.bpm, 96); assert.deepEqual(s.tracks, ['test']); assert.deepEqual(s.timeSignature, [4, 4]);
  assert.deepEqual(s.notes.map(n => [n.note, n.velocity]), [[60, 100], [59, 80], [72, 127]]);
  s.notes.forEach((n, i) => { assert.ok(Math.abs(n.time - notes[i].time) < 0.002); assert.ok(Math.abs(n.duration - notes[i].duration) < 0.002); });
  assert.ok(Math.abs(s.duration - 2.3) < 0.002);
});

test('running status, note-on with velocity 0 as note-off, a tempo change, type 1 with two tracks', () => {
  // ppq 96. track 0: tempo 120 -> at tick 192 tempo 60. track 1: running status notes
  const t0 = chunk('MTrk', [0, 0xff, 0x51, 3, 0x07, 0xa1, 0x20, 0x81, 0x40, 0xff, 0x51, 3, 0x0f, 0x42, 0x40, 0, 0xff, 0x2f, 0]);
  const t1 = chunk('MTrk', [0, 0xff, 0x03, 4, 0x42, 0x65, 0x6c, 0x6c,          // name "Bell"
    0, 0x91, 60, 90, 0x60, 60, 0,                                           // ch 2: on, (running) on vel 0 after 96 ticks
    0x60, 62, 70, 0x81, 0x40, 62, 0,                                       // on at 192, off at 384 (tempo 60 from 192)
    0, 0xb1, 7, 100, 0, 0xc1, 5, 0, 0xff, 0x2f, 0]);                         // controller + program change: read past
  const s = parseMidi(u8(head(1, 2, 96), t0, t1));
  assert.equal(s.format, 1); assert.equal(s.tracks[1], 'Bell'); assert.equal(s.bpm, 120);
  assert.deepEqual(s.notes.map(n => [n.note, n.channel, n.track, +n.time.toFixed(3), +n.duration.toFixed(3)]), [[60, 1, 1, 0, 0.5], [62, 1, 1, 1, 2]]);
});

test('errors and naming', () => {
  assert.throws(() => parseMidi(u8([1, 2, 3, 4])), MidiFormatError);
  assert.throws(() => parseMidi(u8(head(2, 1, 96))), /format 2/);
  assert.equal(fileName.midi('church'), 'ke_midi_church.midi');
  assert.equal('ke_midi_market_run.midi'.match(filePattern.midi)[1], 'market_run');
  assert.ok(filePattern.midi.test('ke_midi_x.mid'));
});
