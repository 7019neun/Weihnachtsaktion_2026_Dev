/* Synthesised sound effects of the current game (noise hits, sweeps, bells, trumpet, bird song, machine sounds, the jingle melody). */
import { acx, synthOut } from './context.js';
import { sfx, snd, synthSceneLevel, tone } from './synth.js';
import { gameAudio } from './audio.js';
import { PICKUP, SYNTH } from '../../AudioSettings.js';   // bell partials, the synth trumpet, the bird's level

/* ---------- a tiny synth for the sounds you record ---------- */
let NB = null;
function noiseBuf(a) { if (!NB) { NB = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = NB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return NB; }
function noiseHit(dur, gain, freq, q, delay, type) {
  if (!snd) return; gain *= synthSceneLevel(); if (!(gain > 0)) return; const a = acx(); if (!a) return;
  try {
    const t = a.currentTime + (delay || 0), s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = noiseBuf(a); f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q || 1;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(synthOut(a)); s.start(t); s.stop(t + dur + 0.02);
  } catch (e) {}
}
function sweep(f0, f1, dur, type, gain, delay) {
  if (!snd) return; gain = (gain || 0.1) * synthSceneLevel(); if (!(gain > 0)) return; const a = acx(); if (!a) return;
  try {
    const t = a.currentTime + (delay || 0), o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.01, dur / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(synthOut(a)); o.start(t); o.stop(t + dur + 0.03);
  } catch (e) {}
}

/* (Dec 15) the settings for these two are optional in AudioSettings.js (commented out there): without them these defaults */
const BIG_BELL_PARTIALS = [[0.5, 1, 2.6], [1, 0.9, 2.3], [1.19, 0.45, 1.6], [1.56, 0.3, 1.2], [2, 0.45, 1.0], [2.51, 0.15, 0.7], [3.2, 0.08, 0.4]];
const TRUMPET = { gain: 0.09, attack: 0.03, vibratoHz: 5.2, vibratoDepth: 0.011, q: 2, filterStart: 500, filterPeak: 2600, filterEnd: 1500, filterRise: 0.05 };
function bigBell(f, gain, delay) {
  (SYNTH.bigBellPartials || BIG_BELL_PARTIALS).forEach(([m, gn, d]) => tone(f * m, d, 'sine', gain * gn, delay));
}

function trumpetNote(f, dur, delay, gain) {
  if (!snd) return; const a = acx(); if (!a) return;
  try {
    const t = a.currentTime + (delay || 0), o = a.createOscillator(), fl = a.createBiquadFilter(), g = a.createGain(), lfo = a.createOscillator(), lg = a.createGain(), T = SYNTH.trumpet || TRUMPET, gn = (gain || T.gain) * synthSceneLevel();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); lfo.frequency.value = T.vibratoHz; lg.gain.value = f * T.vibratoDepth; lfo.connect(lg); lg.connect(o.frequency);
    fl.type = 'lowpass'; fl.Q.value = T.q; fl.frequency.setValueAtTime(T.filterStart, t); fl.frequency.exponentialRampToValueAtTime(T.filterPeak, t + T.filterRise); fl.frequency.exponentialRampToValueAtTime(T.filterEnd, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gn, t + T.attack); g.gain.setValueAtTime(gn, t + Math.max(0.04, dur - 0.06)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(fl); fl.connect(g); g.connect(synthOut(a)); o.start(t); lfo.start(t); o.stop(t + dur + 0.03); lfo.stop(t + dur + 0.03);
  } catch (e) {}
}

const chirp = (f0, f1, dur, delay, gain) => sweep(f0, f1, dur, 'sine', gain || 0.05, delay);

function birdSong(delay, gain) { const d = delay || 0; [[3400, 4600, .07, 0], [4600, 3200, .06, .1], [3600, 4800, .05, .2], 
  [4800, 3800, .05, .27], [3000, 4200, .08, .37], [4200, 4300, .04, .47], [4400, 3400, .07, .54]].forEach(([a, b, du, t]) => chirp(a, b, du, d + t, gain || 0.045)); 
}

const thump = (d, g) => { sweep(150, 45, 0.16, 'sine', g || 0.16, d); 
  noiseHit(0.03, (g || 0.16) * 0.4, 800, 1, d); 
}
const beep = (d, g) => { 
  tone(1760, 0.07, 'square', g || 0.05, d); 
  tone(2093, 0.09, 'square', g || 0.05, (d || 0) + 0.09); 
}
const clack = (d, g) => noiseHit(0.035, g || 0.1, 2200, 2, d);
const tick = (d, g) => noiseHit(0.02, g || 0.06, 5000, 3, d, 'highpass');
const JB = [[392.0, 0.22], [392.0, 0.22], [392.0, 0.46], [392.0, 0.22], [392.0, 0.22], [392.0, 0.46], [392.0, 0.22], [466.17, 0.22], [311.13, 0.32], [349.22, 0.14], [392.0, 0.8]]; // Jingle Bells, chorus, in Eb major (Dec 10)

/* a bird call: the bird sampler of the current audio scene (forest: ke_bird_sampler, 4 recordings in turn), or the
   synth's birdSong when the scene has no bird. gain as for birdSong (0.05 = full); the sampler's level follows it. */
const BIRD_NOTE = 'C4'; // the root note in ke_bird_sampler.json: the recordings play untransposed
function birdCall(delay, gain) { // -> true when the sampler played it
  if (!snd) return false;
  const g = gain || 0.045;
  const velocity = Math.max(1, Math.round(127 * Math.sqrt(Math.min(1, g / SYNTH.birdFullGain)))); // sampler level = (v/127)^2 = g / birdFullGain
  if (gameAudio.noteOn(BIRD_NOTE, velocity, { delay: delay || 0 })) return true;
  birdSong(delay, g); return false;
}

/* (Dec 10) a pickup: the little silver bells (game/silver-bells.js). A shake of the sleighbell sampler
   (AudioSettings.js PICKUP, its takes in turn, the velocity picked at random), else the synth's two-note chime.
   preparePickup() loads the sampler when a level starts. */
function preparePickup() { gameAudio.loadInstrument(PICKUP.instrument, { warm: [PICKUP.note] }); }
function pickupSound() {
  if (!snd) return;
  const v = PICKUP.velocity, vel = Array.isArray(v) ? Math.round(v[0] + Math.random() * (v[1] - v[0])) : v;
  if (!gameAudio.playNote(PICKUP.instrument, PICKUP.note, vel)) sfx('pickupChime');
}

export { JB, beep, bigBell, birdCall, pickupSound, preparePickup, birdSong, chirp, clack, noiseHit, sweep, thump, tick, trumpetNote };
