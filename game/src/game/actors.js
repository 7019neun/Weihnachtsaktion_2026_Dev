/* Actors: their shared moves (strolling inside a leash area, fleeing the player) and each frame's step. (Dec 16) Their own
   behaviour is in their classes (game/objects/). */
import { actors, cur } from '../engine/tilemap.js';
import { blocked, p } from './player.js';
import { carriedList } from './hens.js';

/* ---------- actors ---------- */
function pickTarget(n) {
  const L = n.leash; n.stuck = 0;
  for (let i = 0; i < 12; i++) {
    const tx = L.x0 + Math.random() * (L.x1 - L.x0), ty = L.y0 + Math.random() * (L.y1 - L.y0);
    if (!blocked(tx, ty, 0) && Math.hypot(tx - n.x, ty - n.y) > 10) { n.tx = tx; n.ty = ty; return; }
  }
  n.tx = n.x + (Math.random() - 0.5) * 20; n.ty = n.y;
}
function fleeFrom(n) {
  const dx = n.x - p.x, dy = n.y - (p.y - 4), base = Math.atan2(dy, dx), L = n.leash;
  for (const da of [0, 0.9, -0.9, 1.8, -1.8]) for (const len of [26, 16]) {
    const a = base + da, tx = n.x + Math.cos(a) * len, ty = n.y + Math.sin(a) * len;
    if (tx > L.x0 - 8 && tx < L.x1 + 8 && ty > L.y0 - 8 && ty < L.y1 + 8 && !blocked(tx, ty, 0)) {
      n.tx = tx; n.ty = ty; n.flee = 1.0; n.fcd = 2.2; n.wait = 0; n.stuck = 0; n.pecking = false; return true;
    }
  }
  return false;
}
/* each actor's step (game/objects/: Hen, Cat, Bird, Visitor, …; scenes/garden/Dome.js, scenes/studio/Swobi.js); the hens get the
   list of the ones you carry, worked out once per frame */
function updateActors(dt) {
  p.lastSprint = p.sprint ? 0 : (p.lastSprint ?? 9) + dt; p.lastDuck = p.duck ? 0 : (p.lastDuck ?? 9) + dt;
  const CL = cur.name === 'garden' ? carriedList() : [];
  for (const n of actors) n.update(dt, CL);
}

export { fleeFrom, pickTarget, updateActors };
