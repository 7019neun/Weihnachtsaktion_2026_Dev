/* Scene melodies from MIDI files, played by the delivered samplers.
   assets/audio/midi/ke_midi_[scene].midi (served as audio/midi/…) holds the melody; MELODIES says which sampler
   plays it. Until the file and the sampler are loaded, or without the audio engine, every place keeps its built-in
   melody and the synth. prepareMelody(scene) is called by game/audio.js when the player gets there (map or mission).

     church   bell rope rhythm game + its playback          bell sampler
     market   trumpet rhythm game in the jump and run       trumpet sampler
     forest   bird rhythm game at the top of the tree       bird sampler (C4 = the recordings' own pitch)
     station  gong / board / drill rhythm game on the roof  bell sampler for the gong; channel 10 = noises (synth)
     studio   the KE Studio DAW: the note of every step     channels 1 bells, 2 trumpet, 4 bird, 10 machines

   Channel 10 (MIDI drums) never goes to a sampler: its notes name a noise the synth makes (DRUMS). */
import { gameAudio } from '../engine/audio/audio.js';

const DRUM_CH = 9;                                                    // MIDI channel 10, counted from 0
const DRUMS = { 36: 'kick', 38: 'snare', 42: 'hat', 75: 'flap', 76: 'drill' };
const MELODIES = {
  church: { instrument: 'bell', opts: { range: 24 }, velocity: 100 },            // the bell ringers' peal (C3..C4)
  market: { instrument: 'trumpet', velocity: 105, release: true },              // Jingle Bells on the trumpet
  forest: { instrument: 'bird', velocity: 110 },                                // the bird's song (A3..G4 on the sampler)
  station: { instrument: 'bell', opts: { range: 24 }, velocity: 100 },           // the station gong (G4..G5)
  studio: { tracks: { 0: { instrument: 'bell', opts: { range: 24 } }, 1: { instrument: 'trumpet', release: true }, 3: { instrument: 'bird' } } },
};
const freq = n => 440 * Math.pow(2, (n - 69) / 12);
const noteOf = f => Math.round(69 + 12 * Math.log2(f / 440));
const instruments = m => (m.tracks ? Object.values(m.tracks) : [m]);
const instrumentFor = (m, channel) => (m.tracks ? m.tracks[channel] : m) || null;

function prepareMelody(scene) {
  const m = MELODIES[scene]; if (!m) return;
  for (const i of instruments(m)) gameAudio.loadInstrument(i.instrument, { ...i.opts, warm: [] });
  gameAudio.loadMidi(scene).then(song => {
    if (!song) return;
    for (const [ch, i] of Object.entries(m.tracks || { all: m })) {
      const warm = song.notes.filter(n => n.channel !== DRUM_CH && (ch === 'all' || n.channel === +ch)).map(n => n.note);
      gameAudio.loadInstrument(i.instrument, { ...i.opts, warm });
    }
  });
}

/* the melody as rhythm-game notes { t, d, note, f, kind, velocity, dir } (seconds from the start), or null until
   loaded. dirs: the arrows, used in turn (the file has no arrows). shift: semitones from f (what the built-in synth
   plays) to the file's note, e.g. -12 when the synth played an octave above the bells. Drum notes: f = 0 and kind. */
function melodyNotes(scene, dirs, shift = 0) {
  const song = gameAudio.midi(scene);
  if (!song || !song.notes.length) return null;
  const t0 = song.notes[0].time;
  return song.notes.map((n, i) => {
    const drum = n.channel === DRUM_CH;
    return { t: n.time - t0, d: n.duration, note: drum ? null : n.note, velocity: n.velocity, f: drum ? 0 : freq(n.note - shift),
      kind: drum ? DRUMS[n.note] || 'drum' : undefined, channel: n.channel, dir: dirs[i % dirs.length] };
  });
}

/* the studio: { [channel]: [note per step] } from ke_midi_studio.midi (one eighth per step), or null until loaded */
function stepNotes(scene, steps) {
  const song = gameAudio.midi(scene);
  if (!song || !song.notes.length) return null;
  const step = 30 / (song.bpm || 120), out = {};
  for (const n of song.notes) {
    const s = Math.round(n.time / step); if (s < 0 || s >= steps) continue;
    (out[n.channel] || (out[n.channel] = new Array(steps).fill(null)))[s] = n.channel === DRUM_CH ? DRUMS[n.note] || 'drum' : n.note;
  }
  return out;
}

/* one note on the scene's sampler (channel: which studio track) -> true, or false (not loaded: play the synth) */
function playMelodyNote(scene, note, velocity, duration, channel) {
  const m = MELODIES[scene], i = m && instrumentFor(m, channel);
  if (!i || note == null || channel === DRUM_CH) return false;
  const v = gameAudio.playNote(i.instrument, note, velocity || i.velocity || m.velocity || 100);
  if (!v) return false;
  if (i.release && duration > 0 && v.release) { try { v.release(0.08, v.startTime + duration); } catch (e) {} }
  return true;
}

/* the whole melody, scheduled on the sampler (recordings played back) -> true, or false (play the synth instead).
   Drum notes are skipped (a sampler can't play them). */
function playMelody(scene) {
  const m = MELODIES[scene], song = gameAudio.midi(scene);
  if (!m || !song || !song.notes.length) return false;
  const t0 = song.notes[0].time;
  let ok = false;
  for (const n of song.notes) {
    const i = instrumentFor(m, n.channel); if (!i || n.channel === DRUM_CH) continue;
    const v = gameAudio.playNote(i.instrument, n.note, n.velocity || i.velocity || m.velocity, { delay: 0.05 + n.time - t0 });
    if (!v) continue; ok = true;
    if (i.release && v.release) { try { v.release(0.08, v.startTime + n.duration); } catch (e) {} }
  }
  return ok;
}

export { DRUMS, DRUM_CH, MELODIES, freq, melodyNotes, noteOf, playMelody, playMelodyNote, prepareMelody, stepNotes };
