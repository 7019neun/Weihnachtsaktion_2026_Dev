/* Scene melodies from MIDI files, played by the delivered samplers.
   assets/audio/midi/ke_midi_[scene].midi (served as audio/midi/…) holds the melody; MELODIES says which sampler
   plays it. The church's bell ringing and the market's trumpet (both rhythm games) read their notes from here; until
   the file and the sampler are loaded, or without the audio engine, they keep their built-in melody and the synth.
   prepareMelody(scene) is called by game/audio.js when the player gets near (map or mission), so both are ready. */
import { gameAudio } from '../engine/audio/audio.js';

const MELODIES = {
  church: { instrument: 'bell', opts: { range: 24 }, velocity: 100 },          // the bell ringers' peal (C3..C4)
  market: { instrument: 'trumpet', velocity: 105, release: true },            // Jingle Bells on the trumpet
};
const freq = n => 440 * Math.pow(2, (n - 69) / 12);
const noteOf = f => Math.round(69 + 12 * Math.log2(f / 440));

function prepareMelody(scene) {
  const m = MELODIES[scene]; if (!m) return;
  gameAudio.loadInstrument(m.instrument, { ...m.opts, warm: [] });
  gameAudio.loadMidi(scene).then(song => { if (song) gameAudio.loadInstrument(m.instrument, { ...m.opts, warm: song.notes.map(n => n.note) }); });
}

/* the melody as rhythm-game notes { t, d, note, f, velocity, dir } (seconds from the start), or null until loaded.
   dirs: the arrows, used in turn (the MIDI file has no arrows); shift: semitones between the file and f (f is what
   the built-in synth plays, e.g. -12 when the synth played an octave higher) */
function melodyNotes(scene, dirs, shift = 0) {
  const song = gameAudio.midi(scene);
  if (!song || !song.notes.length) return null;
  const t0 = song.notes[0].time;
  return song.notes.map((n, i) => ({ t: n.time - t0, d: n.duration, note: n.note, velocity: n.velocity, f: freq(n.note - shift), dir: dirs[i % dirs.length] }));
}

/* one note on the scene's sampler -> true, or false (not loaded: play the synth) */
function playMelodyNote(scene, note, velocity, duration) {
  const m = MELODIES[scene]; if (!m || note == null) return false;
  const v = gameAudio.playNote(m.instrument, note, velocity || m.velocity);
  if (!v) return false;
  if (m.release && duration > 0 && v.release) { try { v.release(0.08, v.startTime + duration); } catch (e) {} }
  return true;
}

/* the whole melody, scheduled on the sampler (recordings played back) -> true, or false (play the synth instead) */
function playMelody(scene) {
  const m = MELODIES[scene], song = gameAudio.midi(scene);
  if (!m || !song || !song.notes.length) return false;
  const t0 = song.notes[0].time;
  let ok = false;
  for (const n of song.notes) {
    const v = gameAudio.playNote(m.instrument, n.note, n.velocity || m.velocity, { delay: 0.05 + n.time - t0 });
    if (!v) continue; ok = true;
    if (m.release && v.release) { try { v.release(0.08, v.startTime + n.duration); } catch (e) {} }
  }
  return ok;
}

export { MELODIES, freq, melodyNotes, noteOf, playMelody, playMelodyNote, prepareMelody };
