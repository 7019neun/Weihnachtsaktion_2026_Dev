/* Cutscene: the Stadtbahn pulls in and the player gets off. */
import { T } from '../../engine/canvas.js';
import { MW, cur } from '../../engine/tilemap.js';
import { TRAIN_W, TRAIN_X } from '../garden/sprites.js';
import { story } from '../../game/state.js';
import { p } from '../../game/player.js';
import { train } from '../garden/map.js';

/* ---------- arrival: the Stadtbahn pulls in from the right, the player gets off on the far side, the train leaves ---------- */
story.arr = { phase: 0, t: 0, v: 0 };
function updateArrival(dt) {
  const A = story.arr;
  if (cur.name !== 'garden' || A.phase >= 8) return;
  A.t += dt;
  const X0 = MW * T + 24;
  if (A.phase === 0) { train.x = X0; if (A.t > 0.2) { A.phase = 1; A.t = 0; } }
  else if (A.phase === 1) { const k = Math.min(1, A.t / 1.9), e = 1 - Math.pow(1 - k, 3); train.x = X0 + (TRAIN_X - X0) * e; if (p.hide && train.x < p.x - 14) p.hide = false; if (k >= 1) { A.phase = 2; A.t = 0; } }
  else if (A.phase === 2) { if (A.t > 0.15) { A.phase = 3; A.t = 0; A.v = 0; } }
  else if (A.phase === 3) {
    A.v += 300 * dt; train.x -= A.v * dt;
    if (train.x + TRAIN_W < 0) { train.hidden = true; A.phase = 8; }
  }
}

export { updateArrival };
