// Writes the scene melodies (assets/audio/midi/ke_midi_[scene].midi): popular Christmas songs (all public domain),
// all in Eb major (Dec 10). The earlier files are kept in source-audio/midi/before-dec10/.
//
//   node tools/make-christmas-midi.mjs
//
//   church   Joy to the World (opening)              bell sampler, the bell ringers' rhythm game
//   market   Jingle Bells (chorus)                   trumpet, the jump and run's rhythm part
//   forest   Deck the Halls (opening)                bird sampler, the bird's song at the top of the tree
//   station  We Wish You a Merry Christmas (opening) bell sampler for the gong; then a board flap and the drill (ch 10)
//   studio   one bar per track for the KE Studio's 8 steps: bells Deck the Halls, trumpet Joy to the World,
//            bird We Wish You a Merry Christmas, machines kick / hat / snare (ch 10)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { writeMidi } from '../src/engine/wage/src/midi.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'assets/audio/midi');
// Eb major
const N = { Eb3: 51, F3: 53, G3: 55, Ab3: 56, Bb3: 58, C4: 60, D4: 62, Eb4: 63, F4: 65, G4: 67, Ab4: 68, Bb4: 70, C5: 72, D5: 74, Eb5: 75, F5: 77, G5: 79, Ab5: 80, Bb5: 82 };
const DRUM = { kick: 36, snare: 38, hat: 42, flap: 75, drill: 76 };

/* [[note name, length s], ...] -> notes one after another; gate: how much of its length a note sounds */
function seq(list, { channel = 0, velocity = 100, gate = 0.92, drums = false } = {}) {
  let t = 0; const out = [];
  for (const [n, d] of list) { out.push({ time: t, duration: d * gate, note: drums ? DRUM[n] : N[n], velocity, channel }); t += d; }
  return out;
}
const SONGS = {
  // Joy to the World: do' ti la sol fa mi re do (quarter = 0.8 s: q, e., s, q., e, q, q, half)
  church: { bpm: 75, notes: seq([['Eb4', 0.8], ['D4', 0.6], ['C4', 0.2], ['Bb3', 1.2], ['Ab3', 0.4], ['G3', 0.8], ['F3', 0.8], ['Eb3', 1.4]]) },
  // Jingle Bells, chorus (as before, from C up to Eb)
  market: { bpm: 120, notes: seq([['G4', 0.25], ['G4', 0.25], ['G4', 0.49], ['G4', 0.25], ['G4', 0.25], ['G4', 0.49], ['G4', 0.25], ['Bb4', 0.25], ['Eb4', 0.35], ['F4', 0.17], ['G4', 0.8]], { velocity: 100, gate: 0.9 }) },
  // Deck the Halls: sol fa mi re do re mi do (quarter = 0.45 s)
  forest: { bpm: 133, notes: seq([['Bb4', 0.675], ['Ab4', 0.225], ['G4', 0.45], ['F4', 0.45], ['Eb4', 0.45], ['F4', 0.45], ['G4', 0.45], ['Eb4', 0.7]], { velocity: 110, gate: 0.9 }) },
  // We Wish You a Merry Christmas (3/4, quarter = 0.5 s), then the station's board flap and drill
  station: { bpm: 120, notes: [
    ...seq([['Bb3', 0.5], ['Eb4', 0.5], ['Eb4', 0.25], ['F4', 0.25], ['Eb4', 0.25], ['D4', 0.25], ['C4', 0.5], ['C4', 0.6]]),
    ...seq([['flap', 0.3], ['drill', 0.6]], { channel: 9, drums: true }).map(n => ({ ...n, time: n.time + 3.1 })),
  ] },
  // the KE Studio: 8 steps of 0.3 s (eighths at 100 bpm) per track
  studio: { bpm: 100, notes: [
    ...seq(['Bb5', 'Ab5', 'G5', 'F5', 'Eb5', 'F5', 'G5', 'Eb5'].map(n => [n, 0.3]), { channel: 0, velocity: 100, gate: 0.83 }),
    ...seq(['Eb4', 'D4', 'C4', 'Bb3', 'Ab3', 'G3', 'F3', 'Eb3'].map(n => [n, 0.3]), { channel: 1, velocity: 105, gate: 0.83 }),
    ...seq(['Bb3', 'Eb4', 'Eb4', 'F4', 'Eb4', 'D4', 'C4', 'C4'].map(n => [n, 0.3]), { channel: 3, velocity: 100, gate: 0.83 }),
    ...seq(['kick', 'hat', 'snare', 'hat', 'kick', 'hat', 'snare', 'hat'].map(n => [n, 0.3]), { channel: 9, velocity: 100, gate: 0.83, drums: true }),
  ] },
};
for (const [scene, s] of Object.entries(SONGS)) {
  const file = path.join(OUT, `ke_midi_${scene}.midi`);
  fs.writeFileSync(file, Buffer.from(writeMidi(s.notes, { bpm: s.bpm, name: scene })));
  console.log(`${path.relative(ROOT, file)}: ${s.notes.length} notes`);
}
