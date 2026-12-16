/* (Dec 16) A cat (game/objects/Animal.js): sits, strolls inside its leash area, reacts when petted (react), holds still when told
   (freeze); a sleeper sleeps and breathes little Zzz. set: its sprite set (set[l|r][sit|walk|sleep][frame]). */
import { ctx } from '../../engine/canvas.js';
import { RM } from '../../engine/i18n.js';
import { ZSPR } from '../../scenes/garden/sprites.js';
import { blocked, parts } from '../player.js';
import { pickTarget } from '../actors.js';
import { shadow } from '../draw.js';
import { Animal } from './Animal.js';

class Cat extends Animal {
  constructor(o) { super(o); this.kind = 'cat'; }
  update(dt) {
    super.update(dt);
    const n = this;
    n.t += dt; if (n.react > 0) n.react -= dt;
    if (n.freeze > 0) { n.freeze -= dt; n.state = 'sit'; return; }
    if (n.sleeper) {
      n.state = 'sleep'; n.zt -= dt;
      if (n.zt <= 0) { n.zt = 1.6; parts.push({ x: n.x + (n.dir === 'r' ? -5 : 5), y: n.y - 8, vx: n.dir === 'r' ? -3 : 3, vy: -7, life: 1.6, max: 1.6, spr: ZSPR, g: 0 }); }
      return;
    }
    if (n.tx == null) {
      n.state = 'sit'; n.wait -= dt;
      if (n.wait > 0) return;
      pickTarget(n);
    }
    const ex = n.tx - n.x, ey = n.ty - n.y, d = Math.hypot(ex, ey);
    if (d < 1.5) { n.tx = null; n.wait = 0.4 + Math.random() * 2; n.state = 'sit'; return; }
    const step = 32 * dt; let moved = false; n.state = 'walk';
    const nx = n.x + ex / d * step, ny = n.y + ey / d * step;
    if (!blocked(nx, n.y, 0)) { n.x = nx; moved = true; }
    if (!blocked(n.x, ny, 0)) { n.y = ny; moved = true; }
    if (Math.abs(ex) > 1) n.dir = ex > 0 ? 'r' : 'l';
    if (!moved) { n.stuck += dt; if (n.stuck > 0.4) { n.tx = null; n.wait = 1; n.state = 'sit'; } }
  }
  pose() {
    const n = this, st = n.state || 'sit', fr = st === 'walk' ? Math.floor(n.t * 6) % 2 : st === 'sleep' ? Math.floor(n.t * 0.8) % 2 : Math.floor(n.t * 1.4) % 2;
    const s = n.set[n.dir === 'r' ? 'r' : 'l'][st][fr];
    const sw = n.react > 0 && !RM ? Math.round(Math.sin((1.6 - n.react) * 24)) : 0;
    return { spr: s, x: Math.round(n.x) - 8 + sw, y: Math.round(n.y) - s.height + 1, fx: n.x, fy: n.y };
  }
  draw(cx, cy) {
    const P = this.pose();
    if ((this.state || 'sit') !== 'sleep') shadow(this.x - cx, this.y - cy, 0);
    ctx.drawImage(P.spr, Math.round(P.x - cx), Math.round(P.y - cy));
  }
}

export { Cat };
