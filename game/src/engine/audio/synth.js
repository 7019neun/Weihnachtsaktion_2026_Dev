/* The built-in synth of the game (tone, bell, the hen scale) and the sound on/off setting. */
import { acx, synthOut, uiOut } from './context.js';
import { SFX, SYNTH } from '../../AudioSettings.js';   // attack, bell partials, the named sound effects

/* ---------- sound: a tiny synth, seven hen notes ---------- */
let snd = true; // the sound switch in the menu (saved as fp-snd)
try { snd = localStorage.getItem('fp-snd') !== '0'; } catch (e) {}
/* the synth's level in the audio scene that plays (AudioSettings.js SYNTH_SCENES; set by game/audio.js) */
let sceneLevel = 1;
function setSynthSceneLevel(v) { sceneLevel = v > 0 ? v : 0; }
const synthSceneLevel = () => sceneLevel;
function tone(f, dur, type, gain, delay, bus) {
  if (!snd) return; gain = (gain || 0.1) * sceneLevel; if (!(gain > 0)) return; const a = acx(); if (!a) return;
  try {
    const t = a.currentTime + (delay || 0), o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + SYNTH.attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus === 'ui' ? uiOut(a) : synthOut(a)); o.start(t); o.stop(t + dur + 0.05);
  } catch (e) {}
}
/* (Dec 15) SYNTH.bellPartials in AudioSettings.js is optional (it is commented out there): without it these defaults. It
   used to throw, and a hen put on the roost then never finished its placing, so the hens' finale never came */
const BELL_PARTIALS = [[1, 1.2, 1], [2, 0.6, 0.3], [3, 0.3, 0.1]];
function bell(f, gain, delay) { for (const [m, d, g] of (SYNTH.bellPartials || BELL_PARTIALS)) tone(f * m, d, 'sine', gain * g, delay); }
const SCALE = [261.63, 293.66, 329.63, 349.23, 392.0, 440.0, 493.88];
function setSnd(v) { snd = v; return v; }
/* a named sound effect (AudioSettings.js SFX), e.g. sfx('jump'); delay: seconds from now */
function sfx(name, delay) {
  const s = SFX[name]; if (!s) return;
  const lv = s.level != null ? s.level : 1;
  for (const [f, d, w, g, dl] of s.notes) tone(f, d, w, g * lv, (dl || 0) + (delay || 0));
}

/* a UI sound (menu, buttons): past the pause menu's filter, not scaled by the scene's synth level */
function uiTone(f, dur, type, gain, delay) { const l = sceneLevel; sceneLevel = 1; try { tone(f, dur, type, gain, delay, 'ui'); } finally { sceneLevel = l; } }

export { SCALE, bell, setSnd, setSynthSceneLevel, sfx, snd, synthSceneLevel, tone, uiTone };

// this is a test. Alright Alright!!!
