/* Actors: hens, cats and the team walking about. */
import { actors, cur } from '../engine/tilemap.js';
import { kt } from '../engine/touch.js';
import { ZSPR } from '../scenes/garden/sprites.js';
import { story } from './state.js';
import { ACTOR_KINDS } from './actor-kinds.js';
import { tip } from './hud.js';
import { blocked, p, parts } from './player.js';
import { MAX_CARRY, carriedList, onPlaced } from './hens.js';
import { dlg } from './dialog.js';

/* ---------- actors ---------- */
function pickTarget(n) {
  const L = n.leash; n.stuck = 0;
  for (let i = 0; i < 12; i++) {
    const tx = L.x0 + Math.random() * (L.x1 - L.x0), ty = L.y0 + Math.random() * (L.y1 - L.y0);
    if (!blocked(tx, ty, 0) && Math.hypot(tx - n.x, ty - n.y) > 10) { n.tx = tx; n.ty = ty; return; }
  }
  n.tx = n.x + (Math.random() - 0.5) * 20; n.ty = n.y;
}
function updateCat(n, dt) {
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
function updateActors(dt) {
  p.lastSprint = p.sprint ? 0 : (p.lastSprint ?? 9) + dt; p.lastDuck = p.duck ? 0 : (p.lastDuck ?? 9) + dt;
  const CL = cur.name === 'garden' ? carriedList() : [];
  for (const n of actors) {
    if (n.kind === 'cat') { updateCat(n, dt); continue; }
    if (ACTOR_KINDS[n.kind] && ACTOR_KINDS[n.kind].update) { ACTOR_KINDS[n.kind].update(n, dt); continue; } // the visitors, the bird
    if (n.kind !== 'hen') continue;
    n.t += dt; if (n.react > 0) n.react -= dt;
    if (n.st === 'carried') {
      const ci = Math.max(0, CL.indexOf(n));
      n.x = p.x + (p.dir === 'l' ? -4 : p.dir === 'r' ? 4 : 0) + (ci === 1 ? -1 : ci === 2 ? 1 : 0); n.y = p.y + 0.4 + ci * 0.1; n.lift = (ci === 0 ? 4 : 10 + ci * 8) + Math.max(0, p.z || 0); n.dir = p.dir === 'l' ? 'l' : p.dir === 'r' ? 'r' : n.dir; n.pecking = false; n.hint = false; n.keyAdd = 0.2 + ci * 0.05; continue;
    }
    if (n.st === 'hop') {
      const H = n.hop; H.t += dt; const k = Math.min(1, H.t / 0.42);
      n.x = H.x0 + (H.x1 - H.x0) * k; n.y = H.y0 + (H.y1 - H.y0) * k; n.lift = H.l0 * (1 - k) + Math.sin(Math.PI * k) * 13; n.hint = false;
      if (k >= 1) { n.st = 'perched'; n.x = H.x1; n.y = H.y1; n.lift = 0; onPlaced(n); }
      continue;
    }
    if (n.st === 'perched') { n.pecking = Math.sin(n.t * 1.1 + n.id * 2) > 0.93; n.hint = false; continue; }
    n.flee -= dt; n.fcd -= dt;
    n.hint = cur.name === 'garden' && CL.length < MAX_CARRY && !dlg.open && story.stage >= 2 && (story.stage === 4 || !n.petted) && Math.hypot(p.x - n.x, p.y - n.y) < 60;
    const fr = n.mode === 'creep' ? (p.duck ? 0 : 55) : n.mode === 'chase' ? 60 : (p.duck ? 11 : 27);
    if (story.stage === 4 && p.moving && n.fcd <= 0 && !(n.freeze > 0) && fr > 0 && Math.hypot(n.x - p.x, n.y - (p.y - 4)) < fr) { if (fleeFrom(n) && n.mode) n.fcd = 0.25; if (n.mode !== 'creep') tip('flee', kt({ en: 'Hold SHIFT to sprint after the hen.', de: 'Halte SHIFT, um dem Huhn hinterherzusprinten.' }, { en: 'Pull the joystick to the edge to sprint after the hen.', de: 'Zieh den Joystick bis zum Rand, um dem Huhn hinterherzusprinten.' }), 6); }
    if (story.stage === 4 && n.mode === 'creep' && Math.hypot(n.x - p.x, n.y - p.y) < 80) tip('creep', kt({ en: 'Hold CMD / C to creep up quietly.', de: 'Halte CMD / C, um dich leise anzuschleichen.' }, { en: 'Hold DUCK to creep up quietly.', de: 'Halte DUCKEN, um dich leise anzuschleichen.' }), 6);
    if (n.freeze > 0) { n.freeze -= dt; n.pecking = false; continue; }
    if (n.tx == null) {
      n.wait -= dt; n.pecking = n.wait > 0 && Math.floor(n.t * 2 + n.id) % 4 === 0;
      if (n.wait > 0) continue;
      pickTarget(n);
    }
    n.pecking = false;
    const ex = n.tx - n.x, ey = n.ty - n.y, d = Math.hypot(ex, ey);
    if (d < 1.5) { n.tx = null; n.wait = n.mode === 'chase' ? 0.05 : 0.2 + Math.random() * 1.3; continue; }
    const step = (n.flee > 0 ? (n.mode ? 84 : 46) : 24) * dt; let moved = false;
    const nx = n.x + ex / d * step, ny = n.y + ey / d * step;
    if (!blocked(nx, n.y, 0)) { n.x = nx; moved = true; }
    if (!blocked(n.x, ny, 0)) { n.y = ny; moved = true; }
    if (Math.abs(ex) > 1) n.dir = ex > 0 ? 'r' : 'l';
    if (!moved) { n.stuck += dt; if (n.stuck > 0.4) { n.tx = null; n.wait = 0.5; } }
  }
}

export { fleeFrom, pickTarget, updateActors };
