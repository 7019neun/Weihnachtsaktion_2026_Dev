/* Scene melodies from MIDI files, played by the delivered samplers.
   assets/audio/midi/ke_midi_[scene].midi (served as audio/midi/…) holds the melody; MELODIES says which sampler
   plays it. Until the file and the sampler are loaded, or without the audio engine, every place keeps its built-in
   melody and the synth. prepareMelody(scene) is called by game/audio.js when the player gets there (map or mission).

     church   bell rope rhythm game + its playback          bell sampler
     market   trumpet rhythm game in the jump and run       trumpet sampler
     forest   bird rhythm game at the top of the tree       bird sampler (C4 = the recordings' own pitch)
     station  the roof's rhythm game: the studio file's      percmetal and percsaw (the studio's machines), no bells
              machines track (ke_midi_studio.midi, ch 10)
     studio   the KE Studio DAW: the note of every step     channels 1 bells, 2 trumpet, 4 bird, 10 machines

   Channel 10 (MIDI drums): its notes name a noise (DRUMS); the synth makes it, or a kit's sampler (kit: 'machines'). */
import { gameAudio } from '../engine/audio/audio.js';
import { DAW, DRUMS, MELODIES } from '../AudioSettings.js';   // which sampler plays which melody, the drum notes, the studio's kits

const DRUM_CH = 9;                                                    // MIDI channel 10, counted from 0
const freq = n => 440 * Math.pow(2, (n - 69) / 12);
const noteOf = f => Math.round(69 + 12 * Math.log2(f / 440));
const instruments = m => (m.tracks ? Object.values(m.tracks) : [m]);
const instrumentFor = (m, channel) => (m.tracks ? m.tracks[channel] : m) || null;
/* a melody may use another scene's file (midi: 'studio'), only some of its channels (channels: [9]) and play its drum notes on
   samplers (kit: a DAW kit name, e.g. 'machines': kind -> { instrument, note, velocity }) */
const fileOf = scene => (MELODIES[scene] && MELODIES[scene].midi) || scene;
const kitOf = m => (m && m.kit ? DAW[m.kit] : null);
const usesChannel = (m, ch) => !(m && m.channels) || m.channels.includes(ch);
/* the melody's file is loaded (for the rhythm game's ducking) */
const melodyLoaded = scene => !!gameAudio.midi(fileOf(scene));
/* a drum hit of a melody with a kit: its sampler -> true, or false (no kit / not loaded: the synth plays) */
function playMelodyDrum(scene, kind, opts) {
  const k = kitOf(MELODIES[scene]), h = k && k[kind];
  return !!(h && gameAudio.playNote(h.instrument, h.note, h.velocity, opts));
}

function prepareMelody(scene) {
  const m = MELODIES[scene]; if (!m) return;
  const kit = kitOf(m);
  if (kit) {   // the kit's samplers, each warmed at the notes it plays
    const perc = {}; for (const h of Object.values(kit)) (perc[h.instrument] || (perc[h.instrument] = [])).push(h.note);
    for (const [inst, notes] of Object.entries(perc)) gameAudio.loadInstrument(inst, { warm: notes });
    gameAudio.loadMidi(fileOf(scene));
    return;
  }
  for (const i of instruments(m)) gameAudio.loadInstrument(i.instrument, { ...i.opts, warm: [] });
  gameAudio.loadMidi(fileOf(scene)).then(song => {
    if (!song) return;
    for (const [ch, i] of Object.entries(m.tracks || { all: m })) {
      const warm = song.notes.filter(n => n.channel !== DRUM_CH && (ch === 'all' || n.channel === +ch)).map(n => n.note + (i.shift || 0));
      gameAudio.loadInstrument(i.instrument, { ...i.opts, warm });
    }
  });
}

/* the melody as rhythm-game notes { t, d, note, f, kind, velocity, dir } (seconds from the start), or null until
   loaded. dirs: the arrows, used in turn (the file has no arrows). shift: semitones from f (what the built-in synth
   plays) to the file's note, e.g. -12 when the synth played an octave above the bells. Drum notes: f = 0 and kind. */
function melodyNotes(scene, dirs, shift = 0) {
  const m = MELODIES[scene], song = gameAudio.midi(fileOf(scene));
  const notes = song ? song.notes.filter(n => usesChannel(m, n.channel)) : [];
  if (!notes.length) return null;
  const t0 = notes[0].time;
  return notes.map((n, i) => {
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
  const v = gameAudio.playNote(i.instrument, note + (i.shift || 0), velocity || i.velocity || m.velocity || 100);
  if (!v) return false;
  if (i.release && duration > 0 && v.release) { try { v.release(0.08, v.startTime + duration); } catch (e) {} }
  return true;
}

/* the whole melody, scheduled on the sampler (recordings played back) -> true, or false (play the synth instead).
   Drum notes are skipped (a sampler can't play them). */
function playMelody(scene) {
  const m = MELODIES[scene], song = gameAudio.midi(fileOf(scene));
  const notes = song ? song.notes.filter(n => usesChannel(m, n.channel)) : [];
  if (!m || !notes.length) return false;
  const t0 = notes[0].time;
  let ok = false;
  for (const n of notes) {
    if (n.channel === DRUM_CH) { if (playMelodyDrum(scene, DRUMS[n.note], { delay: 0.05 + n.time - t0 })) ok = true; continue; }   // a kit plays the drums
    const i = instrumentFor(m, n.channel); if (!i) continue;
    const v = gameAudio.playNote(i.instrument, n.note + (i.shift || 0), n.velocity || i.velocity || m.velocity, { delay: 0.05 + n.time - t0 });
    if (!v) continue; ok = true;
    if (i.release && v.release) { try { v.release(0.08, v.startTime + n.duration); } catch (e) {} }
  }
  return ok;
}

export { DRUMS, DRUM_CH, MELODIES, freq, melodyLoaded, melodyNotes, noteOf, playMelody, playMelodyDrum, playMelodyNote, prepareMelody, stepNotes };
