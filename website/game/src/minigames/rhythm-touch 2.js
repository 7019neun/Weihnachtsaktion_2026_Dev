/* Rhythm games on touch: one invisible hit surface around the arrow cross. */
import { $ } from '../engine/canvas.js';
import { TC } from '../engine/input.js';
import { syncPads } from '../engine/touch.js';
import { story } from '../game/state.js';
import { RH } from './rhythm.js';

/* rhythm games on touch (Nov 30): an invisible surface 30 % larger than the arrow cross takes every tap; the direction comes
   from where the tap lands relative to the cross's centre, and the arrow that is due next gets a larger share (like a phone
   keyboard enlarging the likely next letter); a tap right in the middle counts as that arrow. No dead gaps between buttons. */
(() => {
  const zone = $('rzone'); if (!zone) return;
  const V = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }, held = new Map();
  const due = () => { const ours = RH && RH.song, s = ours ? RH.song : (story.mg && story.mg.song && story.mg.phase === 'rec' ? story.mg.song : null);
    if (!s) return null; const st = ours ? RH.st : story.mg.st, n = s.filter(n => !n.res && n.t > st - 0.3).sort((a, b) => a.t - b.t)[0]; return n ? n.dir : null; };
  const pick = e => { const r = zone.parentElement.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), d = Math.hypot(dx, dy), R = r.width / 2, nx = due();
    let best = nx || 'left', bs = -9;
    if (d < R * 0.14 && nx) return nx;
    for (const k in V) { const sc = (dx * V[k][0] + dy * V[k][1]) / (d || 1) + (k === nx ? 0.45 : 0); if (sc > bs) { bs = sc; best = k; } }
    return best; };
  zone.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  zone.addEventListener('pointerdown', e => { e.preventDefault(); try { zone.setPointerCapture(e.pointerId); } catch (x) {} const k = pick(e); held.set(e.pointerId, k); TC[k] = true; syncPads(); });
  const up = e => { const k = held.get(e.pointerId); if (!k) return; held.delete(e.pointerId); if (![...held.values()].includes(k)) TC[k] = false; syncPads(); };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => zone.addEventListener(t, up));
})();
