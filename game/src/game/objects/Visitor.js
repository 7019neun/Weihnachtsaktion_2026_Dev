/* (Dec 16) A visitor at the market (game/objects/NPC.js): strolls to random spots inside its leash area, waits a while, walks on.
   Made by addWalker (game/visitors.js). */
import { blocked } from '../player.js';
import { pickTarget } from '../actors.js';
import { NPC } from './NPC.js';

class Visitor extends NPC {
  constructor(o) { super(o); this.kind = 'visitor'; }
  poseName() { return this.walking ? ['stand', 'walk1', 'stand', 'walk3'][Math.floor(this.t * 7) % 4] : 'stand'; }
  update(dt) {
    super.update(dt);
    const n = this; n.t += dt;
    if (n.tx == null) { n.walking = false; n.wait -= dt; if (n.wait > 0) return; pickTarget(n); n.walking = true; }
    const ex = n.tx - n.x, ey = n.ty - n.y, d = Math.hypot(ex, ey);
    if (d < 1.5) { n.tx = null; n.wait = 0.8 + Math.random() * 3; n.walking = false; return; }
    const step = 22 * dt, nx = n.x + ex / d * step, ny = n.y + ey / d * step; let moved = false;
    if (!blocked(nx, n.y, 0)) { n.x = nx; moved = true; }
    if (!blocked(n.x, ny, 0)) { n.y = ny; moved = true; }
    n.dir = Math.abs(ex) >= Math.abs(ey) ? (ex > 0 ? 'r' : 'l') : (ey > 0 ? 'd' : 'u');
    if (!moved) { n.stuck += dt; if (n.stuck > 0.4) { n.tx = null; n.wait = 0.5; n.walking = false; } }
  }
}

export { Visitor };
