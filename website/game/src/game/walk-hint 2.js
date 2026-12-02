/* The first-steps hint ("walk with WASD / the joystick") that fades once the player has walked a bit. */
import { $ } from '../engine/canvas.js';
import { story } from './state.js';
import { p } from './player.js';

story.wh = { t: 0, on: false, done: false, d: 0, lx: 0, ly: 0 };
function walkHintTick(dt) {
  const W = story.wh, el = $('walkhint'); if (!el || W.done) return;
  if (!W.on) { W.on = true; el.hidden = false; el.classList.remove('off'); W.lx = p.x; W.ly = p.y; }
  W.t += dt; W.d += Math.hypot(p.x - W.lx, p.y - W.ly); W.lx = p.x; W.ly = p.y;
  if (W.d > 90 || W.t > 18 || story.stage > 2) { W.done = true; el.classList.add('off'); setTimeout(() => { el.hidden = true; }, 700); }
}

export { walkHintTick };
