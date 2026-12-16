/* ============================================================================================================
   AudioSettings.js: every audio setting of the game in one place.
   Levels, fades and transition times, ducking, the race engine, the samplers (melodies, KE Studio, voices) and
   the built-in synth. The code that plays the sounds reads its numbers from here; change them here.

   Levels are 0..1 (1 = as delivered), times in seconds unless the name says ms, pitches as MIDI notes (60 = C4)
   or semitones. The developer menu (Audio) changes the LEVELS live; "Copy levels" puts the current BUSES /
   AMBIENCE / FX / LOOPS tables on the clipboard, ready to paste over the ones below.
   ============================================================================================================ */

/* ---------------------------------------------------------------- levels (mixer) */

/* the mixer faders at start and what "Reset mixer" goes back to (missing = 1):
   master, music, ambience, fx, stinger, sampler, synth (the built-in synth's sounds) */
const BUSES = { ambience: 0.3 };            // atmospheres: well under the music (Dec 3: half of 0.6)

/* each scene's atmosphere (ambience/ke_amb_[scene].wav), on top of the ambience bus */
const AMBIENCE = {
  garden_dark: 1.0,
  garden_bright: 1.0,
  forest: 1.0,
  market: 1.0,
  race: 1.0,
  studio: 1.0,
  menu: 1.0,
};

/* each FX per scene (fx/ke_fx_[scene]_[name].wav), on top of the fx bus */
const FX = {
  race: { honk_0: 1, honk_1: 1, honk_2: 1, kombi: 1, bushin: 1 },
  phone: { ring: 1, pickup: 1, dial: 1, hangup: 1 },   // the intro and outro calls (fx/ke_fx_phone_*.wav, played with fxFrom)
};

/* each held loop per scene (loop/ke_loop_[scene]_[name].wav), on top of the fx bus */
const LOOPS = {
  race: { engine: 1 },
};

/* ---------------------------------------------------------------- the audio engine (wage) */

/* options for new AudioEngine() (src/engine/wage/src/AudioEngine.js DEFAULT_OPTIONS has them all) */
const ENGINE_OPTIONS = {
  stingerDuck: 0.0,              // music level while a stinger plays (0 = silent)
  fxVoicesPerSound: 4,           // one FX at most this many times at once (the oldest is cut)
  fxMaxVoices: 16,               // all FX of a scene at once
  loadConcurrency: 4,            // files downloaded at the same time
  prefetchBudget: 32 * 1024 * 1024,   // bytes of other scenes downloaded ahead (not decoded)
  maxLoopSeconds: 90,            // longest soundtrack / atmosphere loop
};

/* ---------------------------------------------------------------- transitions and fades */

const TRANSITIONS = {
  sceneCrossfade: 1,             // one scene's music and atmosphere into the next
  devOverrideCrossfade: 0.6,     // developer menu: switching the auditioned scene
  layerFade: 2,                  // soundtrack layers that come and go with the game (hens, climb height, places)
  layerQuantize: 'bar',          // ... starting on the next 'bar' | 'beat' | 'now'
  menuFade: 0.25,                // the menu turns music, atmosphere and held loops down / up again
  quietAfterMenuMs: 500,         // a scene change this soon after the menu closed cuts the old scene instead of crossfading
  quietCut: 0.03,                // ... that cut
  busFade: 0.05,                 // a mixer fader / the player's volume sliders
  soundSwitchFade: 0.05,         // the sound on/off switch
  // a detour through these scenes (the travel map) pauses the scene behind it: its soundtrack stops at the exact sample
  // and starts there again when the game comes back to it (instead of from the top). Going somewhere else forgets it.
  resumeAcross: ['map'],
};

/* ---------------------------------------------------------------- the pause menu */

/* While the pause menu is open the game keeps sounding, band-limited: a highpass and a lowpass on the pre-master
   "game" bus (everything but the UI sounds) glide to a band around centerHz, `octaves` wide (1.5: about 600-1700 Hz),
   within closeTime seconds, and back out within openTime when the menu closes.
   mode 'duck' instead: music and atmospheres fade out under the menu (the behaviour before Dec 10).
   The KE Studio computer always ducks (its own instruments must be heard clearly). */
const MENU_AUDIO = {
  mode: 'filter',
  centerHz: 1000,
  octaves: 2.0,
  resonance: 2,                  // a peak at both band edges in dB (-3 = flat, 0 = slight, 6 = strong)
  level: 0.85,                   // the game's level while filtered
  closeTime: 0.5,                // menu opens: the band closes in over this time
  openTime: 0.2,                 // menu closes: back to the full sound
};

/* ---------------------------------------------------------------- ducking */

/* while a recording plays its melody through the sampler (the bird at the top of the forest climb) */
const SAMPLER_DUCK = {
  level: 0.1,                    // music x 0.1
  fadeDown: 0.4,
  fadeUp: 1.5,
};

/* ---------------------------------------------------------------- race: the car's engine */

/* loop/ke_loop_race_engine.wav: one held note. Pitch follows the speed, speeding up adds a little strain
   (higher, brighter, louder), braking or rolling takes a little away. At a steady speed it gets quieter. */
const RACE_ENGINE = {
  rateIdle: 1.0,                 // playback rate standing still (1 = as recorded)
  rateTop: 2.0,                  // ... at top speed; the boost goes a little beyond cruise
  accelSemis: 1.5,               // extra semitones at full acceleration
  brakeSemis: -1,                // semitones while braking / slowing down
  loadSpeed: 0.5,                // change of speed (share of top speed per second) that counts as full acceleration
  loadSmooth: 6,                 // how fast the strain follows the pedal (1/s)
  volIdle: 0.75, volTop: 0.9, volLoad: 0.89,       // volume standing, at top speed, extra at full acceleration
  toneIdle: 1400, toneTop: 5500, toneLoad: 2500,    // lowpass cutoff in Hz: duller when slow or rolling
  glide: 0.08,                   // how quickly pitch / volume / tone follow (higher = heavier engine)
  fadeIn: 0.3,                   // when the recording takes over from the synth engine
  fadeOut: 0.4,                  // at the end of the race
  // a steady speed: after steadyAfter seconds without a change, the volume ramps down to steadyVolume over
  // steadyFade seconds; any change of speed brings it back within steadyBack seconds
  steadyAfter: 1,
  steadyFade: 2,
  steadyVolume: 0.85,             // engine level lowers when not braking or accelerating
  steadyBack: 0.25,
  steadyThreshold: 0.02,         // change of speed (share of top speed per second) still counted as steady
  // a slow, constant drift of pitch and volume so the held note never sounds frozen: each is the sum of two slow
  // sine waves (rates in Hz, not multiples of each other, random start per race), so the pattern doesn't repeat
  wobble: {
    pitchCents: 120,              // up to +-12 cents (an eighth of a semitone)
    pitchHz: [0.13, 0.37],
    volume: 0.1,                // up to +-6 % volume
    volumeHz: [0.11, 0.29],
  },
};

/* the race: a car we overtake (from ahead to behind; not the oncoming traffic): with `chance` the Kombi drives by
   (fx/ke_fx_race_kombi.wav), panned to follow that car while the sound lasts and fading with its distance behind */
const RACE_KOMBI = {
  chance: 0.10,
  panWidth: 0.45,                // pan per road unit to the side (our lane +-0.5, the oncoming lanes at 1.85 / 2.85)
  falloff: 8000,                 // the car this far behind: quietest (track units; a segment is 200; overtaking at cruise
                                 // leaves a car behind at about 3700 units a second, so it fades over about 2 s)
  minVolume: 0.25,
  max: 2,                        // at most this many at once
};
/* the race: a car hit (a crash): with `chance` also fx/ke_fx_race_bushin.wav, panned to follow that car and fading with its
   distance like the Kombi (RACE_KOMBI's panWidth, falloff, minVolume). The honk plays on every hit as before. */
const RACE_BUSHIN = { chance: 0.10 };

/* the synth engine: plays until the recording has loaded, and without the audio engine */
const RACE_SYNTH_ENGINE = {
  sawBase: 52, sawSpan: 200,     // sawtooth Hz at standstill, + span at top speed
  sineBase: 150, sineSpan: 640,  // sine overtone
  lpBase: 480, lpSpan: 1900,     // lowpass Hz
  gainBase: 0.02, gainSpan: 0.014,
  glide: 0.08,
};

/* ---------------------------------------------------------------- samplers: scene melodies (MIDI) */

/* audio/midi/ke_midi_[scene].midi and the sampler that plays it (game/melodies.js).
   opts: sampler options (range: semitones the outer zones may be transposed), velocity 1..127,
   release: end each note after its MIDI length, shift: semitones added to the file's notes */
const MELODIES = {
  church: { instrument: 'bell', opts: { range: 24 }, velocity: 100 },            // Joy to the World (Eb3..Eb4)
  market: { instrument: 'trumpet', velocity: 105, release: true },              // Jingle Bells on the trumpet (Eb4..Bb4)
  forest: { instrument: 'bird', velocity: 110 },                                // Deck the Halls (Eb4..Bb4 on the sampler)
  // Hauptbahnhof (Dec 16): the KE Studio's file (midi), only its machines track (channel 10), played by the percussion
  // samplers as in the studio (kit: DAW.machines: kick and hat percmetal, snare percsaw). No bells.
  station: { midi: 'studio', channels: [9], kit: 'machines' },
  studio: { tracks: { 0: { instrument: 'bell', opts: { range: 24 }, shift: -24 }, 1: { instrument: 'trumpet', release: true }, 3: { instrument: 'bird' } } },
};
/* a little randomness per note of a sampler, so repeated notes never sound mechanical (every playNote: melodies,
   KE Studio). cents: pitch up to +- this much; velocity: up to +- this much (1..127; the level goes with velocity^2) */
const HUMANIZE = {
  bell: { cents: 12, velocity: 10 },
};
/* MIDI channel 10 (drums): note -> the noise it names */
const DRUMS = { 36: 'kick', 38: 'snare', 42: 'hat', 75: 'flap', 76: 'drill' };

/* ---------------------------------------------------------------- samplers: KE Studio (the DAW) */

/* the four tracks of the studio's step sequencer (scenes/studio/daw.js). The notes of each step come from
   ke_midi_studio.midi (channels 1 bells, 2 trumpet, 4 bird, 10 machines); until it is loaded, the synth's notes.
   shift: semitones added to every note (the bell recordings sit two octaves below the synth's bells). */
const DAW = {
  stepMs: 300,                   // one step (an eighth note)
  bells: { instrument: 'bell', velocity: 100, shift: -24, opts: { range: 24 } },
  trumpet: { instrument: 'trumpet', velocity: 105 },
  bird: { instrument: 'bird', velocity: 100 },
  // the machines track: each drum hit of the pattern played by a percussion sampler (note: the sampler's root)
  machines: {
    kick: { instrument: 'percmetal', note: 60, velocity: 120 },   // the metal hammer
    snare: { instrument: 'percsaw', note: 48, velocity: 115 },    // the hand saw
    hat: { instrument: 'percmetal', note: 60, velocity: 55 },     // the hammer, softly
  },
};

/* ---------------------------------------------------------------- samplers: pickups */

/* a pickup: one of the 30 little silver bells in the garden, the market, the station maze and the forest climb (game/silver-bells.js)
   through engine/audio/sounds.js pickupSound():
   the sleighbell sampler, four takes of one shake (C3 = MIDI 48) played in turn. velocity: a range, picked at random,
   so a quick row of bells never sounds the same twice. Until the sampler has loaded, the synth's two-note chime. */
const PICKUP = { 
  instrument: 'sleighbell', 
  note: 48, 
  velocity: [35, 45] 
};

/* ---------------------------------------------------------------- samplers: voices */

/* while a line types out, the "voice" sampler plays a syllable for the letters that appear (game/voice.js) */
const VOICE = {
  instrument: 'voice',
  gap: 0.075,                    // seconds between syllables at least
  velocity: 80,
  center: 60, spread: 5,         // pitches around C4, one per speaker picked from the name
  pitches: { marion: 55, alec: 56 }, // { who: MIDI note } to give someone a fixed pitch, e.g. { santa: 52 } (Dec 16: Marion and Alec keep
                                 // the voices they had as office1 and office2)
  // speakers with their own sampler: the cats meow their lines (4 meows in turn), Santa has his own voice.
  // mumble: for a line without words (Santa on the phone: "..."): little random replies for as long as the bubble
  // shows. Each reply: `syllables` (a range), `gap` seconds apart, then a `pause`; `question` of them rise by `rise`
  // semitones on the last syllable, the others fall by `fall` semitones over the phrase; `velocity` a range
  speakers: {
    cat: { instrument: 'cat', pitch: 60, spread: 1, gap: 0.22, velocity: 90 },
    santa: { instrument: 'santavoice', pitch: 60, spread: 1, gap: 0.2, velocity: 100,
      mumble: { syllables: [2, 6], gap: [0.12, 0.22], pause: [0.3, 0.8], question: 0.3, rise: 3, fall: -2, velocity: [85, 112] } },
  },
};

/* ---------------------------------------------------------------- recorded dialogue */

/* assets/audio/dialog/ke_dialog_[speaker]_[language]_[name].wav, played for the lines of the intro and outro calls
   (game/dialog-audio.js). lines: scene -> { line index: recording }. A recording is a file key with {lang} for the
   language (de / en), or { clip, from, to } for a part of a file (seconds; per language as { de, en }).
   A line with a recording plays it instead of the typed syllables, and the call's bubble stays until it has ended
   (plus `pause`). Santa's lines keep his mumble (VOICE.speakers.santa). */
const DIALOG = {
  volume: 1,
  duck: 0.4,                     // the music while a line plays (1 = not ducked)
  duckFade: 0.2, restoreFade: 0.8,
  stopFade: 0.12,                // a line cut short (the next bubble came first)
  pause: 0.35,                   // after a recording, before the next bubble
  lines: {
    // Dec 16: one recording per call and language (ke_dialog_ari_[lang]_intro_call / _outro_call); each of Ari's lines
    // plays its slice of it (from / to in seconds, per language), cut in the silence between the takes
    intro: {
      0: { clip: 'ari_{lang}_intro_call', from: 0, to: 1.82 },                                                 // "Klangerfinder, Ari speaking."
      2: { clip: 'ari_{lang}_intro_call', from: 2.37, to: { de: 4.50, en: 4.69 } },                            // "Hi Santa. What can I do for you?"
      4: { clip: 'ari_{lang}_intro_call', from: 5.12, to: { de: 10.75, en: 10.20 } },                          // "Oh no. But don't worry! ..."
    },
    outro: {
      0: { clip: 'ari_{lang}_outro_call', from: 0, to: { de: 4.51, en: 4.26 } },                               // "Hi Santa, it's Ari. We've uploaded the new jingle."
      2: { clip: 'ari_{lang}_outro_call', from: 4.88, to: { de: 9.51, en: 9.55 } },                            // "Great, we're glad you like it! ... Ciao, ciao."
    },
  },
};

/* ---------------------------------------------------------------- the built-in synth */

/* the synth plays the UI chimes and every sound that has no recording yet (engine/audio/synth.js, sounds.js).
   Its overall level is BUSES.synth (mixer: "Synth"). */
const SYNTH = {
  attack: 0.012,                 // tone(): attack time
  // bell(): partials [frequency x, length s, level x]
  //bellPartials: [[1, 1.2, 1], [2, 0.6, 0.3], [3, 0.3, 0.1]],
  // bigBell(): the church bells' partials [frequency x, level x, length s]
  //bigBellPartials: [[0.5, 1, 2.6], [1, 0.9, 2.3], [1.19, 0.45, 1.6], [1.56, 0.3, 1.2], [2, 0.45, 1.0], [2.51, 0.15, 0.7], [3.2, 0.08, 0.4]],
  //trumpet: { gain: 0.09, attack: 0.03, vibratoHz: 5.2, vibratoDepth: 0.011, q: 2, filterStart: 500, filterPeak: 2600, filterEnd: 1500, filterRise: 0.05 },
  birdFullGain: 0.05,            // birdCall(): todo: delete birdCall()
};

/* ---------------------------------------------------------------- synth sound effects */

/* named synth sounds the game uses in many places. Each note: [frequency Hz, length s, wave, level, delay s];
   level: the whole sound (x every note's level). Played with sfx('name') (engine/audio/synth.js). */
const SFX = {
  // the player's jump: a character trait, the same in every scene (walking scenes, the market's jump and run)
  jump: { level: 2.0, notes: [[520, 0.05, 'square', 0.025], [760, 0.07, 'square', 0.02, 0.04]] },
  // a mission starts (the fade into the church, market, station, forest, race; travelling on the map)
  missionStart: { level: 1, notes: [[392, 0.1, 'triangle', 0.05], [587, 0.14, 'triangle', 0.05, 0.08]] },
  // the player gets hurt (market: hit; station maze: caught by security)
  hurt: { level: 1, notes: [[180, 0.14, 'sawtooth', 0.045], [130, 0.2, 'sawtooth', 0.04, 0.1]] },
  // recording: REC starts / stops
  recStart: { level: 1, notes: [[520, 0.05, 'square', 0.04], [780, 0.07, 'square', 0.04, 0.06]] },
  recStop: { level: 1, notes: [[660, 0.06, 'square', 0.04], [440, 0.1, 'square', 0.04, 0.07]] },
  // a pickup while the sleighbell sampler is not loaded (PICKUP above)
  pickupChime: { level: 1, notes: [[988, 0.05, 'triangle', 0.035], [1319, 0.08, 'triangle', 0.035, 0.05]] },
};

/* the level of every synth sound per audio scene (missing = 1): on top of the SFX levels and BUSES.synth.
   e.g. { market_run: 0.8, race: 1.2 } — the scene ids are the ones in the developer menu's Audio > Scene list. */
const SYNTH_SCENES = {};

/* ---------------------------------------------------------------- helpers (used by the code, not settings) */

const LEVELS = { BUSES, AMBIENCE, FX, LOOPS };
const busLevel = b => (BUSES[b] != null ? BUSES[b] : 1);
const ambienceLevel = scene => (AMBIENCE[scene] != null ? AMBIENCE[scene] : 1);
const fxLevel = (scene, name) => (FX[scene] && FX[scene][name] != null ? FX[scene][name] : 1);
const loopLevel = (scene, name) => (LOOPS[scene] && LOOPS[scene][name] != null ? LOOPS[scene][name] : 1);

export {
  RACE_BUSHIN, RACE_KOMBI, HUMANIZE, DIALOG, MENU_AUDIO, SFX, SYNTH_SCENES,
  AMBIENCE, BUSES, DAW, DRUMS, ENGINE_OPTIONS, FX, LEVELS, LOOPS, MELODIES, RACE_ENGINE, RACE_SYNTH_ENGINE,
  PICKUP, SAMPLER_DUCK, SYNTH, TRANSITIONS, VOICE, ambienceLevel, busLevel, fxLevel, loopLevel,
};
