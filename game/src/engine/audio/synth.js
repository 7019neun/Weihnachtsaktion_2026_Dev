/* The built-in synth of the game (tone, bell, the hen scale) and the sound on/off setting. */
import { acx, synthOut } from './context.js';
import { SYNTH } from '../../AudioSettings.js';   // attack, bell partials

/* ---------- sound: a tiny synth, seven hen notes ---------- */
let snd = true; // the sound switch in the menu (saved as fp-snd)
try { snd = localStorage.getItem('fp-snd') !== '0'; } catch (e) {}
function tone(f, dur, type, gain, delay) {
  if (!snd) return; const a = acx(); if (!a) return;
  try {
    const t = a.currentTime + (delay || 0), o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain || 0.1, t + SYNTH.attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(synthOut(a)); o.start(t); o.stop(t + dur + 0.05);
  } catch (e) {}
}
function bell(f, gain, delay) { for (const [m, d, g] of SYNTH.bellPartials) tone(f * m, d, 'sine', gain * g, delay); }
const SCALE = [261.63, 293.66, 329.63, 349.23, 392.0, 440.0, 493.88];
function setSnd(v) { snd = v; return v; }

export { SCALE, bell, setSnd, snd, tone };

// this is a test. Alright Alright!!!
