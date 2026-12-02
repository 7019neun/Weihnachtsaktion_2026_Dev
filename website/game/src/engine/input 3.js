/* Keyboard input: held keys (KB), touch keys (TC), the key codes and the ENTER edge. */

/* ---------- input ---------- */
const KB = {}, TC = {};
const down = n => !!(KB[n] || TC[n]);
const CODES = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  Space: 'jump', ShiftLeft: 'sprint', ShiftRight: 'sprint', MetaLeft: 'duck', MetaRight: 'duck', KeyC: 'duck', Enter: 'use'
};
let useEdge = false; // ENTER (or a tap on a prompt) since the last frame
function onUse() { useEdge = true; }
/* What the game decides about keys. The engine only tracks them; game/controls.js fills these in. */
const inputHooks = {
  escape: null,            // ESC: close the open overlay, or open/close the menu
  blocked: () => false,    // true while the menu or an overlay has the keys
  debugKey: null,          // H: the hitbox view
  dialogOpen: () => false, // a speech bubble is open (SPACE then goes on, like ENTER)
  jump: null,              // SPACE went down: buffer a jump
};
window.addEventListener('keydown', e => {
  if (e.code === 'Escape' && !e.repeat && inputHooks.escape) { e.preventDefault(); inputHooks.escape(); return; }
  if (inputHooks.blocked()) return;
  if (e.ctrlKey || e.altKey) return;
  if (e.metaKey && !CODES[e.code]) return; // leave other Cmd shortcuts alone, but let Cmd (duck) + walking keys through
  if (e.code === 'KeyH' && !e.metaKey) { if (!e.repeat && inputHooks.debugKey) inputHooks.debugKey(); return; }
  const n = CODES[e.code]; if (!n) return;
  if (e.target && e.target.tagName === 'BUTTON' && (e.code === 'Enter' || e.code === 'Space') && e.target.id) { /* let page buttons work */ if (e.target.id === 'lang' || e.target.id === 'hb' || e.target.id === 'snd') return; }
  e.preventDefault();
  if (n === 'use' || (n === 'jump' && inputHooks.dialogOpen())) { if (!e.repeat) onUse(); }
  if (n === 'jump' && !e.repeat && !KB.jump && inputHooks.jump) inputHooks.jump();
  KB[n] = true;
});
window.addEventListener('keyup', e => { if (inputHooks.blocked()) return; if (e.code === 'MetaLeft' || e.code === 'MetaRight') { for (const k in KB) KB[k] = false; } /* macOS sends no keyup for other keys while Cmd is held */ const n = CODES[e.code]; if (!n) return; if (e.target && (e.target.id === 'lang' || e.target.id === 'hb' || e.target.id === 'snd')) return; e.preventDefault(); KB[n] = false; });
function setUseEdge(v) { useEdge = v; return v; }

export { CODES, KB, TC, down, inputHooks, onUse, setUseEdge, useEdge };
