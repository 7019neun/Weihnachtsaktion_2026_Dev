/* Touch controls: the on-screen pads, touch/keyboard mode, which pads a scene shows, and the joystick. */
import { $ } from './canvas.js';
import { CODES, KB, TC, inputHooks, onUse } from './input.js';

const pads = [...document.querySelectorAll('.pad[data-k]')];
/* What the game decides about the touch controls; game/controls.js fills these in. */
const touchHooks = {
  context: () => 'walk',   // which buttons the current scene shows (becomes data-ctx on #touch)
  modeChanged: () => {},   // switched between touch and keyboard (hint texts follow the input mode)
  stickDir: null,          // the joystick moved to a new direction (the Konami code listens)
  rhythmPick: null,        // (dx, dy, R) => direction or null: a rhythm game is running and picks the arrow a tap means
};
function syncPads() { pads.forEach(b => b.classList.toggle('on', !!TC[b.dataset.k])); }
/* input mode: touch (on-screen buttons) or keyboard. It starts from the device (a finger pointer, or a touch screen
   without a mouse), then follows what the player actually uses: a touch shows the buttons, a game key hides them. */
let touchMode = (() => { try { const mq = q => window.matchMedia && matchMedia(q).matches; return mq('(pointer: coarse)') || ((navigator.maxTouchPoints || 0) > 0 && !mq('(any-pointer: fine)')); } catch (e) { return false; } })();
function setTouchMode(on) {
  if (on === touchMode) return; touchMode = on; document.body.classList.toggle('tc', on);
  if (!on) { for (const k in TC) TC[k] = false; syncPads(); }
  try { touchHooks.modeChanged(); } catch (e) {} // the quest card wording follows the input mode
}
document.body.classList.toggle('tc', touchMode);
window.addEventListener('touchstart', () => setTouchMode(true), { passive: true, capture: true });
window.addEventListener('pointerdown', e => { if (e.pointerType === 'touch' || e.pointerType === 'pen') setTouchMode(true); }, true);
window.addEventListener('keydown', e => { if (CODES[e.code] && !e.repeat) setTouchMode(false); }, true);
/* no zooming (pinch, double and triple tap) and no text selection or long-press menu while playing */
['gesturestart', 'gesturechange', 'gestureend'].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive: false })); // iOS pinch
document.addEventListener('touchmove', e => { if (e.touches.length > 1 || (e.scale && e.scale !== 1)) e.preventDefault(); }, { passive: false });
document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
document.addEventListener('selectstart', e => e.preventDefault());
document.addEventListener('selectionchange', () => { try { const s = getSelection(); if (s && s.rangeCount && !s.isCollapsed && !(s.anchorNode && s.anchorNode.parentElement && s.anchorNode.parentElement.closest('#derr'))) s.removeAllRanges(); } catch (e) {} });
// on the touch controls the browser gets no long press at all (no selection, magnifier or callout); pointer events still drive them
document.querySelectorAll('#touch .pad, #stick, #gb .pad, #gbmenu, #gbdir').forEach(el => el.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); }, { passive: false }));
document.addEventListener('contextmenu', e => { if (touchMode) e.preventDefault(); });
let padCtxNow = '';
/* pick the keyboard or the touch wording of a hint */
const kt = (kb, tc) => touchMode ? tc : kb;
function padTick() { const c = touchHooks.context(); if (c === padCtxNow) return; padCtxNow = c; $('touch').dataset.ctx = c; for (const k in TC) TC[k] = false; if (typeof stickReset === 'function' && stk) stickReset(); if (typeof gbReset === 'function' && gd) gbReset(); syncPads(); }
pads.forEach(b => {
  const k = b.dataset.k;
  b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) {} if (k === 'jump' && !TC.jump) { if (inputHooks.jump) inputHooks.jump(); if (inputHooks.dialogOpen()) onUse(); } if (k === 'use') onUse(); TC[k] = true; syncPads(); });
  const up = e => { TC[k] = false; syncPads(); };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
  b.addEventListener('contextmenu', e => e.preventDefault());
});
/* ---------- the joystick (touch mode): direction from the knob, sprint when pulled past the edge ---------- */
let stickAng = null;
const stickEl = $('stick'), knobEl = $('sknob'), STICK_KEYS = ['left', 'right', 'up', 'down', 'sprint'];
let stk = null, stkDir = null;
function stickReset() { stk = null; stkDir = null; knobEl.style.transform = ''; stickEl.classList.remove('on', 'run'); for (const k of STICK_KEYS) TC[k] = false; syncPads(); }
function stickMove(e) {
  const dx = e.clientX - stk.cx, dy = e.clientY - stk.cy, d = Math.hypot(dx, dy), R = stk.R, k = Math.min(d, R) / (d || 1);
  knobEl.style.transform = 'translate(' + Math.round(dx * k) + 'px,' + Math.round(dy * k) + 'px)';
  const c = padCtxNow, on = d > R * 0.28, ux = dx / (d || 1), uy = dy / (d || 1);
  stickAng = on ? Math.atan2(dy, dx) : null; // the exact joystick angle (the flashlight follows it)
  const H = c === 'walk' ? 0.38 : 0.3, vert = c === 'walk' || c === 'race', V = c === 'race' ? 0.55 : 0.38;
  TC.left = on && ux < -H; TC.right = on && ux > H;
  TC.up = on && vert && uy < -V; TC.down = on && vert && uy > V;
  TC.sprint = (c === 'walk' || c === 'market') && d > R * 1.08; // pulled past the edge of the circle
  stickEl.classList.toggle('on', on); stickEl.classList.toggle('run', TC.sprint);
  // the main direction, for the Konami code (a new push from the middle counts as a new press)
  const dir = !on ? null : Math.abs(ux) > Math.abs(uy) ? (ux < 0 ? 'left' : 'right') : (uy < 0 ? 'up' : 'down');
  if (dir && dir !== stkDir && touchHooks.stickDir) touchHooks.stickDir(dir); stkDir = dir;
  syncPads();
}
stickEl.addEventListener('pointerdown', e => {
  e.preventDefault(); try { stickEl.setPointerCapture(e.pointerId); } catch (x) {}
  const r = stickEl.querySelector('.sbase').getBoundingClientRect();
  stk = { id: e.pointerId, cx: r.left + r.width / 2, cy: r.top + r.height / 2, R: r.width / 2 }; stickMove(e);
});
stickEl.addEventListener('pointermove', e => { if (stk && e.pointerId === stk.id) stickMove(e); });
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => stickEl.addEventListener(t, e => { if (stk && e.pointerId === stk.id) stickReset(); }));
stickEl.addEventListener('contextmenu', e => e.preventDefault());
/* ---------- portrait: the universal control layer (#gb) ----------
   The same in every scene: no context decides what the buttons do. The joystick (dragged; the arrow cross in the recording
   games, tapped) gives the four directions (diagonals too), and pushing past its edge runs (sprint). The buttons are ordinary
   pads (data-k): jump and use; the signet in the middle opens the menu. Mini-games read the same keys as on a keyboard. */
const gbDirEl = $('gbdir'), gbKnobEl = $('gbknob'), GB_ON = 0.22, GB_AXIS = 0.38, GB_RUN = 1.06;
let gd = null, gdDir = null;
function gbReset() {
  gd = null; gdDir = null; stickAng = null;
  if (gbKnobEl) gbKnobEl.style.transform = '';
  if (gbDirEl) { gbDirEl.classList.remove('on', 'run'); gbDirEl.dataset.dir = ''; }
  for (const k of STICK_KEYS) TC[k] = false; syncPads();
}
function gbMove(e) {
  const dx = e.clientX - gd.cx, dy = e.clientY - gd.cy, d = Math.hypot(dx, dy), R = gd.R, k = Math.min(d, R * 0.62) / (d || 1);
  if (gbKnobEl) gbKnobEl.style.transform = 'translate(' + Math.round(dx * k) + 'px,' + Math.round(dy * k) + 'px)';
  const on = d > R * GB_ON, ux = dx / (d || 1), uy = dy / (d || 1);
  stickAng = on ? Math.atan2(dy, dx) : null;
  TC.left = on && ux < -GB_AXIS; TC.right = on && ux > GB_AXIS; TC.up = on && uy < -GB_AXIS; TC.down = on && uy > GB_AXIS;
  TC.sprint = on && d > R * GB_RUN;                              // pushed past the edge of the pad: run
  gbDirEl.classList.toggle('on', on); gbDirEl.classList.toggle('run', TC.sprint);
  gbDirEl.dataset.dir = ['up', 'down', 'left', 'right'].filter(x => TC[x]).join(' ');
  const dir = !on ? null : Math.abs(ux) > Math.abs(uy) ? (ux < 0 ? 'left' : 'right') : (uy < 0 ? 'up' : 'down');
  if (dir && dir !== gdDir && touchHooks.stickDir) touchHooks.stickDir(dir); gdDir = dir;
  syncPads();
}
if (gbDirEl) {
  gbDirEl.addEventListener('pointerdown', e => {
    e.preventDefault(); try { gbDirEl.setPointerCapture(e.pointerId); } catch (x) {}
    const r = gbDirEl.getBoundingClientRect();
    gd = { id: e.pointerId, cx: r.left + r.width / 2, cy: r.top + r.height / 2, R: r.width / 2 };
    /* rhythm games (Dec 3): a tap is one arrow, chosen like a phone keyboard predicts the next letter: the arrow that is
       due next gets a larger share of the pad (and of the enlarged hit area around it), the middle counts as that arrow */
    const k = touchHooks.rhythmPick && touchHooks.rhythmPick(e.clientX - gd.cx, e.clientY - gd.cy, gd.R);
    if (k) { gd.rh = k; for (const d of STICK_KEYS) TC[d] = d === k; gbDirEl.classList.add('on'); gbDirEl.dataset.dir = k; syncPads(); return; }
    gbMove(e);
  });
  gbDirEl.addEventListener('pointermove', e => { if (gd && e.pointerId === gd.id && !gd.rh) gbMove(e); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => gbDirEl.addEventListener(t, e => { if (gd && e.pointerId === gd.id) gbReset(); }));
  gbDirEl.addEventListener('contextmenu', e => e.preventDefault());
}
/* the Klangerfinder signet in the middle opens the menu (Dec 8; was START) */
const gbMenu = $('gbmenu');
if (gbMenu) gbMenu.addEventListener('pointerdown', e => { e.preventDefault(); if (inputHooks.escape) inputHooks.escape(); });

window.addEventListener('blur', () => { for (const k in KB) KB[k] = false; for (const k in TC) TC[k] = false; syncPads(); });

export { kt, padCtxNow, padTick, pads, stickAng, stk, syncPads, touchHooks, touchMode };
