/* The one AudioContext of the game, and the bus the built-in synth plays into.
   Everything that makes sound uses this context: the synth (synth.js, sounds.js, the race engine) today, and the
   wage audio engine later (new AudioEngine({ context: acx() }), see docs/AUDIO-INTEGRATION.md). The synth does not
   play straight into the speakers but into synthBus; setSynthTarget() can route it into a bus of the audio engine,
   so the engine's master volume, pause and limiter apply to the old sounds as well. */

import { VOL, onPlayerVolume } from './volume.js';

let AC = null, synthBus = null, synthTarget = null, uiBus = null, uiTarget = null;

/* the context, created on first use (browsers only start it after a tap or key press) */
function acx() {
  if (!AC) {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {} // iOS 17+: play like media, even with the silent switch on
    try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; }
  }
  if (AC && AC.state === 'suspended') { try { AC.resume(); } catch (e) {} }
  return AC;
}

/* the node the synth connects its voices to (a gain of 1 into the speakers, or into setSynthTarget's node) */
function synthOut(a) {
  if (!synthBus || synthBus.context !== a) { synthBus = a.createGain(); synthBus.gain.value = VOL.sound; synthBus.connect(synthTarget || a.destination); }
  return synthBus;
}
/* UI sounds (menu clicks, the Play chime): their own bus, which the audio engine connects past the game bus, so the
   pause menu's filter never touches them (setUiTarget) */
function uiOut(a) {
  if (!uiBus || uiBus.context !== a) { uiBus = a.createGain(); uiBus.gain.value = VOL.sound; uiBus.connect(uiTarget || a.destination); }
  return uiBus;
}
function setUiTarget(node) {
  uiTarget = node || null;
  if (uiBus) { try { uiBus.disconnect(); } catch (e) {} uiBus.connect(uiTarget || uiBus.context.destination); }
}
/* the player's Sounds slider (engine/audio/volume.js) turns the synth and the UI sounds up and down too (with or without the audio engine) */
onPlayerVolume(k => { if (k !== 'sound') return; for (const b of [synthBus, uiBus]) if (b) b.gain.setTargetAtTime(VOL.sound, b.context.currentTime, 0.02); });

/* route the synth into another node of the same context (null: back to the speakers) */
function setSynthTarget(node) {
  synthTarget = node || null;
  if (synthBus) { try { synthBus.disconnect(); } catch (e) {} synthBus.connect(synthTarget || synthBus.context.destination); }
}

export { acx, setSynthTarget, setUiTarget, synthOut, uiOut };
