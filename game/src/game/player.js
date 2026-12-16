/* The player: position, camera, levels of the hill, collision, and the per-frame movement. */
import { T, VH, VW } from '../engine/canvas.js';
import { HEART } from '../sprites/story.js';
import { I, MH, MW, cur, ground, hs } from '../engine/tilemap.js';
import { down } from '../engine/input.js';
import { RM } from '../engine/i18n.js';
import { thinkShow } from './hud.js';
import { sfx, tone } from '../engine/audio/synth.js';
import { Player } from './objects/Player.js';

/* ---------- player ---------- */
const HB_W = 10, HB_H = 6, GRAV = 520, V0 = 132;
const p = new Player({ x: 0, y: 0, z: 0, vz: 0, dir: 'd', duck: false, anim: 0, moving: false, coy: 0, buf: 0, land: 0, air: false }); // (Dec 16) game/objects/Player.js
const cam = { x: 0, y: 0, ok: false, f: 1, zt: 0, zb: 0 };
/* the hill: four terraces, stacked north. Each has a floor band; stairs run through the walls between them. */
const LV = [null, { t: 38 * T, b: 44 * T }, { t: 25 * T, b: 34 * T }, { t: 13 * T, b: 22 * T }, { t: 2 * T, b: 10 * T }]; // (Dec 15) the top wall one row higher
function levelF(y) {
  if (y >= LV[1].t) return 1;
  for (let k = 2; k <= 4; k++) if (y >= LV[k].t) return y <= LV[k].b ? k : k - (y - LV[k].b) / (LV[k - 1].t - LV[k].b);
  return 4;
}
function floorOf(y) { for (let k = 1; k <= 4; k++) if (y >= LV[k].t && y <= LV[k].b) return k; return 0; }
// the camera never leaves the band from just above the next terrace's wall to just below this terrace's own wall
// (Dec 15) the top terrace: the band ends right below the pots on its wall, so with the house (2x, roof at the top of the map) the camera
// stays at the top there and shows the whole house over the terrace
function zoneAt(k) { return k === 4 ? [0, Math.min(VH, 10 * T + 4)] : [Math.max(0, LV[k].t - 48 - 24), Math.min(MH * T, LV[k].b + 48 + 16)]; }
function zoneF(f) { const k0 = Math.floor(f), k1 = Math.min(4, k0 + 1), a = f - k0, z0 = zoneAt(k0), z1 = zoneAt(k1); return [z0[0] + (z1[0] - z0[0]) * a, z0[1] + (z1[1] - z0[1]) * a]; }
let camFocus = null;
const parts = [];
let showHB = false, frozen = false, ovOpen = false;
function box(x, y) { return [Math.floor((x - HB_W / 2) / T), Math.floor((x + HB_W / 2 - 0.001) / T), Math.floor((y - HB_H) / T), Math.floor((y - 0.001) / T)]; }
function blocked(x, y, z) {
  const [x0, x1, y0, y1] = box(x, y);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    if (tx < 0 || ty < 0 || tx >= MW || ty >= MH) return true;
    if (hs[I(tx, ty)] > z + 2) return true;
  }
  return false;
}
function lowAt(x, y) {
  const [x0, x1, y0, y1] = box(x, y); let m = 0;
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    if (tx < 0 || ty < 0 || tx >= MW || ty >= MH) continue;
    const h = hs[I(tx, ty)]; if (h !== Infinity && h > m) m = h;
  }
  return m;
}
function puff(n, spread, x, y) {
  for (let i = 0; i < n; i++) parts.push({ x: (x == null ? p.x : x) + (Math.random() - 0.5) * spread, y: (y == null ? p.y : y) - 1, vx: (Math.random() - 0.5) * 26, vy: -6 - Math.random() * 10, life: 0.35 + Math.random() * 0.15, max: 0.5 });
}
function heart(x, y) { parts.push({ x, y, vx: (Math.random() - 0.5) * 8, vy: -16, life: 1.1, max: 1.1, spr: HEART, g: 0 }); }

/* ---------- player update ---------- */
function updatePlayer(dt) {
  const fl0 = lowAt(p.x, p.y), grounded = p.z <= fl0 + 0.01 && p.vz <= 0;
  const lock = frozen || !!p.rest;
  p.duck = grounded && !lock && down('duck');
  let ax = lock ? 0 : (down('right') ? 1 : 0) - (down('left') ? 1 : 0), ay = lock ? 0 : (down('down') ? 1 : 0) - (down('up') ? 1 : 0);
  p.moving = !!(ax || ay);
  if (ax && ay) { ax *= 0.7071; ay *= 0.7071; }
  const sprint = !lock && !p.duck && down('sprint') && (ax || ay) && grounded;
  p.sprint = !!sprint;
  const spd = p.duck ? 30 : sprint ? 104 : 64;
  p.vx = ax * spd; p.vy = ay * spd;
  if (ax) { const nx = p.x + ax * spd * dt; if (!blocked(nx, p.y, p.z)) p.x = nx; }
  if (ay) { const ny = p.y + ay * spd * dt; if (!blocked(p.x, ny, p.z)) p.y = ny; }
  if (ax || ay) {
    const h = Math.abs(ax) > 0, v = Math.abs(ay) > 0;
    if (h && !v) p.dir = ax > 0 ? 'r' : 'l'; else if (v && !h) p.dir = ay > 0 ? 'd' : 'u';
    else if (p.dir === 'l' || p.dir === 'r') p.dir = ax > 0 ? 'r' : 'l'; else p.dir = ay > 0 ? 'd' : 'u';
    p.anim += dt * (p.duck ? 5 : sprint ? 14 : 9);
    if (sprint && !RM && Math.random() < dt * 9) puff(1, 6);
  } else p.anim = 0;
  const fl = lowAt(p.x, p.y), onGround = p.z <= fl + 0.01 && p.vz <= 0;
  p.coy = onGround ? 0.08 : Math.max(0, p.coy - dt); p.buf = lock ? 0 : Math.max(0, p.buf - dt);
  if (p.buf > 0 && p.coy > 0 && !p.duck) { p.vz = V0; p.buf = 0; p.coy = 0; p.air = true; puff(3, 8); sfx('jump'); } // the character's jump sound (AudioSettings.js SFX.jump), as in the market
  if (!down('jump') && p.vz > 0) p.vz -= GRAV * dt * 1.6;
  const fl2 = lowAt(p.x, p.y);
  if (p.z > fl2 + 0.001 || p.vz > 0) {
    p.vz -= GRAV * dt; p.z += p.vz * dt;
    if (p.z <= fl2 && p.vz <= 0) { const imp = -p.vz; p.z = fl2; p.vz = 0; p.air = false; if (imp > 70) { p.land = 0.09; puff(4, 10); } }
  } else { p.z = fl2; p.vz = 0; }
  p.land = Math.max(0, p.land - dt);
  { // jumping over the pond: land in it and you get a cold splash and a trip back to the bank
    const wt = (p.x >= 0 && p.y >= 3) ? ground[I(Math.floor(p.x / T), Math.floor((p.y - 3) / T))] : 0;
    if (wt === 20 && p.z <= 7.6 && p.vz <= 0 && cur.name === 'garden') {
      const d = p.lastDry || { x: p.x, y: p.y + 24 };
      puff(8, 12); puff(6, 6, d.x, d.y); tone(220, 0.25, 'sine', 0.06); tone(165, 0.3, 'sine', 0.05, 0.08);
      p.x = d.x; p.y = d.y; p.z = 0; p.vz = 0; p.air = false; p.land = 0.25; thinkShow({ en: 'Brr! Cold!', de: 'Brr! Kalt!' }, 1.8);
    } else if (wt !== 20 && p.z <= lowAt(p.x, p.y) + 0.01) p.lastDry = { x: p.x, y: p.y };
  }
  for (let i = parts.length - 1; i >= 0; i--) { const q = parts[i]; q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.g !== 0) q.vy += 20 * dt; if (q.life <= 0) parts.splice(i, 1); }
  const fx = camFocus ? camFocus.x : p.x, fy = camFocus ? camFocus.y : p.y;
  const tx = MW * T <= VW ? (MW * T - VW) / 2 : Math.max(0, Math.min(MW * T - VW, fx - VW / 2));
  let ty;
  if (cur.name === 'garden') {
    const tf = levelF(fy); cam.f = cam.ok ? cam.f + (tf - cam.f) * Math.min(1, dt * 7) : tf;
    const [zt, zb] = zoneF(cam.f); cam.zt = zt; cam.zb = zb;
    ty = zb - zt <= VH ? (zt + zb) / 2 - VH / 2 : Math.max(zt, Math.min(zb - VH, fy - VH / 2 - 8));
    // (Dec 15) the top terrace: the house (2x) is taller than the screen, so the camera keeps you near the bottom of the view and pans up
    // (above the map's top edge, cur.above) when you walk up the lawn beside the house: the chimney and its smoke
    const up = cur.above ? cur.above.height : 0;
    if (cam.f > 3) { const t4 = Math.max(-up, Math.min(10 * T + 6 - VH, fy + 14 - VH)); ty += (t4 - ty) * Math.min(1, cam.f - 3); }
    ty = Math.max(-up, Math.min(MH * T - VH, ty));
  } else ty = MH * T <= VH ? (MH * T - VH) / 2 : Math.max(0, Math.min(MH * T - VH, fy - VH / 2 - 8));
  if (!cam.ok) { cam.x = tx; cam.y = ty; cam.ok = true; } else { const k = Math.min(1, dt * 9); cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k; }
}
function setShowHB(v) { showHB = v; return v; }
function setFrozen(v) { frozen = v; return v; }
function setCamFocus(v) { camFocus = v; return v; }
function setOvOpen(v) { ovOpen = v; return v; }

export { HB_H, HB_W, LV, blocked, box, cam, camFocus, floorOf, frozen, heart, lowAt, ovOpen, p, parts, puff, setCamFocus, setFrozen, setOvOpen, setShowHB, showHB, updatePlayer };
