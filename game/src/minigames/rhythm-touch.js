/* Rhythm games on touch: which arrow a tap means, on the Game Boy D-pad (#gbdir) and the older arrow cross (#rzone). */
import { $ } from '../engine/canvas.js';
import { TC } from '../engine/input.js';
import { syncPads, touchHooks } from '../engine/touch.js';
import { story } from '../game/state.js';
import { RH } from './rhythm.js';

/* Like a phone keyboard enlarging the letter you are likely to type next (Nov 30, Dec 3: in every recording game and on
   the Game Boy D-pad): the arrow that is due next gets a larger share of the pad, a tap in the middle counts as that
   arrow, and while a rhythm game runs the pad takes taps from an area 50 % larger than itself on every side
   (css/06-touch.css: .gbdir.rhy). Only the hit area changes: the buttons look the same. */
const NEXT_BONUS = 0.5,  // how much wider the due arrow's wedge is: about 125 degrees instead of 90 (the neighbours give way)
  NEXT_MIDDLE = 0.3;     // a tap within this share of the radius from the centre counts as the due arrow

/* the arrow due next in the running rhythm game (the church, the bird, the station roof, the market trumpet), or null */
function due() {
  const ours = RH && RH.song, s = ours ? RH.song : (story.mg && story.mg.song && story.mg.phase === 'rec' ? story.mg.song : null);
  if (!s) return null;
  const st = ours ? RH.st : story.mg.st, n = s.filter(n => !n.res && n.t > st - 0.3).sort((a, b) => a.t - b.t)[0];
  return n ? n.dir : null;
}
const rhythmOn = () => !!((RH && RH.song) || (story.mg && story.mg.song && story.mg.phase === 'rec'));
/* (Dec 15) the church's rose window on touch: the arrow cross too (tap UP / DOWN for a ring, LEFT / RIGHT to turn it),
   easier to hit than the joystick; a tap picks the arrow by its direction (no arrow is "due" there) */
const roseOn = () => !!(story.mg && story.mg.rw);
const crossOn = () => rhythmOn() || roseOn();
const V = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
/* the direction of a tap at (dx, dy) from the pad's centre, R = the pad's radius */
function pick(dx, dy, R) {
  const d = Math.hypot(dx, dy), nx = due();
  if (nx && d < R * NEXT_MIDDLE) return nx;
  let best = nx || 'left', bs = -9;
  for (const k in V) { const sc = (dx * V[k][0] + dy * V[k][1]) / (d || 1) + (k === nx ? NEXT_BONUS : 0); if (sc > bs) { bs = sc; best = k; } }
  return best;
}
/* the Game Boy D-pad (src/engine/touch.js asks this on every tap) */
touchHooks.rhythmPick = (dx, dy, R) => rhythmOn() ? pick(dx, dy, R) : roseOn() && Math.hypot(dx, dy) > R * 0.15 ? pick(dx, dy, R) : null;

/* while a rhythm game runs (class rhy: css/06-touch.css): the arrow cross replaces the joystick, and its hit area grows
   (the arrows themselves look the same) */
(() => {
  const gb = $('gbdir'); if (!gb) return;
  let was = false;
  const tick = () => { requestAnimationFrame(tick); const on = crossOn(); if (on !== was) { was = on; gb.classList.toggle('rhy', on); } };
  requestAnimationFrame(tick);
})();

/* the older arrow cross (#touch): an invisible surface 50 % larger than the cross on every side */
(() => {
  const zone = $('rzone'); if (!zone) return;
  const held = new Map();
  zone.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  zone.addEventListener('pointerdown', e => { e.preventDefault(); try { zone.setPointerCapture(e.pointerId); } catch (x) {}
    const r = zone.parentElement.getBoundingClientRect(), k = pick(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2), r.width / 2);
    held.set(e.pointerId, k); TC[k] = true; syncPads(); });
  const up = e => { const k = held.get(e.pointerId); if (!k) return; held.delete(e.pointerId); if (![...held.values()].includes(k)) TC[k] = false; syncPads(); };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => zone.addEventListener(t, up));
})();
