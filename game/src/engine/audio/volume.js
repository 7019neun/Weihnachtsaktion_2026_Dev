/* The player's two volume sliders (menu > Settings > Sound, Dec 8), 0..1, remembered on this device.
   music: the soundtrack layers (the engine's music bus).
   sound: everything else that makes a sound: ambiences, FX, stingers, samplers and the built-in synth.
   They sit on top of the mixer levels (engine/audio/levels.js, the developer menu's mixer). */
const VOL = { music: 1, sound: 1 };
try { for (const k in VOL) { const v = parseFloat(localStorage.getItem('fp-vol-' + k)); if (v >= 0 && v <= 1) VOL[k] = v; } } catch (e) {}
const listeners = new Set();
function setPlayerVolume(kind, v) {
  if (!(kind in VOL)) return;
  VOL[kind] = Math.max(0, Math.min(1, +v || 0));
  try { localStorage.setItem('fp-vol-' + kind, String(VOL[kind])); } catch (e) {}
  for (const fn of listeners) { try { fn(kind); } catch (e) {} }
}
function onPlayerVolume(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export { VOL, onPlayerVolume, setPlayerVolume };
