/* (Dec 16) A hen in the garden (game/objects/Animal.js). Her state (st): 'loose' (pecking about, fleeing during the hunt),
   'carried' (in your arms: CL is the list of hens you carry, she knows her place in it), 'hop' (jumping onto the roost) and
   'perched' (home on the roost, pecking now and then). mode: 'creep' (lets you come close only ducking) or 'chase' (only
   sprinting catches her). Hints (n.hint) mark the ones you can pick up. */
import { ctx } from '../../engine/canvas.js';
import { cur } from '../../engine/tilemap.js';
import { RM } from '../../engine/i18n.js';
import { HEART, HEN } from '../../sprites/story.js';
import { story } from '../state.js';
import { blocked, p } from '../player.js';
import { MAX_CARRY, onPlaced } from '../hens.js';
import { dlg } from '../dialog.js';
import { fleeFrom, pickTarget } from '../actors.js';
import { shadow } from '../draw.js';
import { Animal } from './Animal.js';

class Hen extends Animal {
  constructor(o) { super(o); this.kind = 'hen'; }
  /** @param {number} dt  @param {Hen[]} CL the hens you carry, this frame */
  update(dt, CL = []) {
    super.update(dt);
    const n = this;
    n.t += dt; if (n.react > 0) n.react -= dt;
    if (n.st === 'carried') {
      const ci = Math.max(0, CL.indexOf(n));
      n.x = p.x + (p.dir === 'l' ? -4 : p.dir === 'r' ? 4 : 0) + (ci === 1 ? -1 : ci === 2 ? 1 : 0); n.y = p.y + 0.4 + ci * 0.1; n.lift = (ci === 0 ? 4 : 10 + ci * 8) + Math.max(0, p.z || 0); n.dir = p.dir === 'l' ? 'l' : p.dir === 'r' ? 'r' : n.dir; n.pecking = false; n.hint = false; n.keyAdd = 0.2 + ci * 0.05; return;
    }
    if (n.st === 'hop') {
      const H = n.hop; H.t += dt; const k = Math.min(1, H.t / 0.42);
      n.x = H.x0 + (H.x1 - H.x0) * k; n.y = H.y0 + (H.y1 - H.y0) * k; n.lift = H.l0 * (1 - k) + Math.sin(Math.PI * k) * 13; n.hint = false;
      if (k >= 1) { n.st = 'perched'; n.x = H.x1; n.y = H.y1; n.lift = 0; onPlaced(n); }
      return;
    }
    if (n.st === 'perched') { n.pecking = Math.sin(n.t * 1.1 + n.id * 2) > 0.93; n.hint = false; return; }
    n.flee -= dt; n.fcd -= dt;
    n.hint = cur.name === 'garden' && CL.length < MAX_CARRY && !dlg.open && story.stage >= 2 && (story.stage === 4 || !n.petted) && Math.hypot(p.x - n.x, p.y - n.y) < 60;
    const fr = n.mode === 'creep' ? (p.duck ? 0 : 55) : n.mode === 'chase' ? 60 : (p.duck ? 11 : 27);
    if (story.stage === 4 && p.moving && n.fcd <= 0 && !(n.freeze > 0) && fr > 0 && Math.hypot(n.x - p.x, n.y - (p.y - 4)) < fr) { if (fleeFrom(n) && n.mode) n.fcd = 0.25; }
    if (n.freeze > 0) { n.freeze -= dt; n.pecking = false; return; }
    if (n.tx == null) {
      n.wait -= dt; n.pecking = n.wait > 0 && Math.floor(n.t * 2 + n.id) % 4 === 0;
      if (n.wait > 0) return;
      pickTarget(n);
    }
    n.pecking = false;
    const ex = n.tx - n.x, ey = n.ty - n.y, d = Math.hypot(ex, ey);
    if (d < 1.5) { n.tx = null; n.wait = n.mode === 'chase' ? 0.05 : 0.2 + Math.random() * 1.3; return; }
    const step = (n.flee > 0 ? (n.mode ? 84 : 46) : 24) * dt; let moved = false;
    const nx = n.x + ex / d * step, ny = n.y + ey / d * step;
    if (!blocked(nx, n.y, 0)) { n.x = nx; moved = true; }
    if (!blocked(n.x, ny, 0)) { n.y = ny; moved = true; }
    if (Math.abs(ex) > 1) n.dir = ex > 0 ? 'r' : 'l';
    if (!moved) { n.stuck += dt; if (n.stuck > 0.4) { n.tx = null; n.wait = 0.5; } }
  }
  pose() {
    const n = this, lift = n.lift || 0, loose = n.st === 'loose';
    const s = HEN[n.dir === 'r' ? 'r' : 'l'][n.pecking ? 1 : 0];
    let hy = (n.tx != null && loose && !(n.freeze > 0) && !RM && Math.abs(Math.sin(n.t * 16)) > 0.6) ? 1 : 0, sw = 0;
    if (n.st === 'carried' && !RM) { hy = p.moving ? (Math.floor(story.t * 10 + n.id) % 2) : 0; sw = (p.moving ? 0 : (Math.floor(story.t * 3) % 2)); }
    if (n.react > 0) { const k = 1.4 - n.react; hy = RM ? 0 : Math.round(Math.abs(Math.sin(k * 9)) * 4 * Math.min(1, n.react * 1.5)); sw = RM ? 0 : Math.round(Math.sin(k * 26) * 1); }
    return { spr: s, x: Math.round(n.x) - 8 + sw, y: Math.round(n.y) - 12 - hy - Math.round(lift), fx: n.x, fy: n.y, sw, hy, lift };
  }
  draw(cx, cy) {
    const n = this, P = this.pose();
    if (n.st === 'loose') shadow(n.x - cx, n.y - cy, 0);
    ctx.drawImage(P.spr, Math.round(P.x - cx), Math.round(P.y - cy));
    if (n.react > 0.4 && n.st === 'perched') ctx.drawImage(HEART, Math.round(n.x - cx) - 3 + P.sw, Math.round(n.y - cy) - 21 - P.hy - Math.round(P.lift));
  }
}

export { Hen };
