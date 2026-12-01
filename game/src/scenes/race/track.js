/* Race: the track. */
import { RC, rcH } from './common.js';

/* ---------- the track ---------- */
let RCT = null;
const RC_NAMES = ['Österreichischer Platz', 'Wilhelmsplatz', 'Charlottenplatz', 'Schillerstraße'];
function rcBuildTrack() {
  const T = { c: [], y: [], g: [], k: [], nm: [], sc: [], n: 0 };
  let cy = 0;
  const ease = t => 0.5 - Math.cos(Math.max(0, Math.min(1, t)) * Math.PI) / 2;
  const road = (enter, hold, leave, curve, dy) => {
    const tot = enter + hold + leave, y0 = cy;
    for (let i = 0; i < tot; i++) {
      const c = i < enter ? curve * ease(i / enter) : i < enter + hold ? curve : curve * ease(1 - (i - enter - hold) / Math.max(1, leave));
      const yy = y0 + dy * ease(i / tot);
      T.c.push(c * RC.CURV); T.y.push(yy); T.g.push(yy); T.k.push(0);
    }
    cy = y0 + dy;
  };
  const under = (name, ramp, tun) => {
    const D = RC.CLEAR + RC.SLAB, g0 = cy;
    for (let i = 0; i < ramp; i++) { T.c.push(0); T.y.push(g0 - D * ease(i / ramp)); T.g.push(g0); T.k.push(1); }
    T.nm[T.c.length] = name;
    for (let i = 0; i < tun; i++) { T.c.push(0); T.y.push(g0 - D); T.g.push(g0); T.k.push(2); }
    for (let i = 0; i < ramp; i++) { T.c.push(0); T.y.push(g0 - D * ease(1 - i / ramp)); T.g.push(g0); T.k.push(3); }
  };
  road(0, 50, 0, 0, 0);
  road(25, 40, 25, 2.2, 0);
  road(0, 25, 0, 0, 0);
  under(RC_NAMES[0], 28, 34);
  road(20, 30, 20, -3, 0);
  road(20, 20, 20, 3.2, 0);
  road(20, 20, 20, -3.2, 0);
  road(25, 10, 25, 0, 450);
  road(25, 10, 25, 0, -450);
  under(RC_NAMES[1], 28, 44);
  road(25, 40, 25, 4, 0);
  road(0, 20, 0, 0, 0);
  road(20, 40, 20, -2.6, 0);
  under(RC_NAMES[2], 28, 40);
  road(0, 15, 0, 0, 0);
  road(18, 22, 18, 3.4, 0);
  road(18, 22, 18, -3.4, 0);
  under(RC_NAMES[3], 28, 30);
  road(20, 35, 20, -2.2, 0);
  road(0, 20, 0, 0, 0);
  T.n = T.c.length;
  // scenery: lamps, a wall of buildings, Christmas trees, signs
  for (let i = 0; i < T.n; i++) {
    const k = T.k[i], L = []; T.sc[i] = L;
    if (k === 2) { if (i % 9 === 0) L.push({ t: 'pil', x: 1.175 }); continue; }
    if (i % 8 === 0) L.push({ t: 'lampL', x: -1.18 });
    if (i % 8 === 4) L.push({ t: 'lampR', x: 3.55 });
    if (k === 0 && i % 10 === 3) L.push({ t: 'lampM', x: 1.175 });
    if (i % 5 === 0) { let v = Math.floor(rcH(i * 3 + 1) * 4); if (i % 160 === 40) v = 4; const w = 3300 + Math.floor(rcH(i + 9) * 1100); L.push({ t: 'bld', v, vr: Math.floor(rcH(i * 7) * 3), x: -2.5 - w / RC.U / 2 - rcH(i + 3) * 0.25, w }); }
    if (i % 5 === 2) { let v = Math.floor(rcH(i * 5 + 2) * 4); if (i % 160 === 100) v = 4; const w = 3300 + Math.floor(rcH(i + 19) * 1100); L.push({ t: 'bld', v, vr: Math.floor(rcH(i * 11) * 3), x: 5.0 + w / RC.U / 2 + rcH(i + 5) * 0.25, w }); }
    if (k === 0 && i % 23 === 11) L.push({ t: 'tree', x: -1.85 });
    if (k === 0 && i % 31 === 20) L.push({ t: 'tree', x: 4.2 });
  }
  for (let i = 0; i < T.n; i++) if (T.nm[i]) { const j = (i - 28 - 7 + T.n) % T.n; T.sc[j].push({ t: 'sign', x: -1.6, name: T.nm[i] }); }
  return T;
}

/* ---------- traffic: one calm flow (all the same speed, so every gap stays fair), plus decorative oncoming cars ---------- */
const RC_COLORS = ['#c8434f', '#3d78c8', '#e0b43a', '#4aa66a', '#8a8fa3', '#2a2d3a', '#eceff6', '#a35fc2', '#e07a3a'];
const RC_KINDS = { car: { w: 40, h: 24, ww: 0.46 }, suv: { w: 42, h: 28, ww: 0.5 }, taxi: { w: 40, h: 28, ww: 0.46 }, van: { w: 44, h: 34, ww: 0.55 }, bus: { w: 50, h: 44, ww: 0.64 } };
function rcMakeCars(T) {
  const cars = [], TL = T.n * RC.SEG; let z = 3600, sd = 11;
  const pick = r => r < 0.38 ? 'car' : r < 0.6 ? 'suv' : r < 0.68 ? 'taxi' : r < 0.84 ? 'van' : 'bus';
  while (z < TL - 3200) {
    const k = pick(rcH(sd++)), col = k === 'taxi' ? '#efe3c0' : k === 'bus' ? '#e9c23a' : RC_COLORS[Math.floor(rcH(sd++) * RC_COLORS.length)];
    cars.push({ z, x: rcH(sd++) < 0.5 ? -0.5 : 0.5, k, col, v: RC.TRAFFIC, w: RC_KINDS[k].ww, dir: 1 });
    z += (15 + rcH(sd++) * 15) * RC.SEG;
  }
  z = 2500;
  while (z < TL - 2000) {
    const k = pick(rcH(sd++)), col = k === 'taxi' ? '#efe3c0' : k === 'bus' ? '#e9c23a' : RC_COLORS[Math.floor(rcH(sd++) * RC_COLORS.length)];
    cars.push({ z, x: rcH(sd++) < 0.5 ? 1.85 : 2.85, k, col, v: -RC.ONC, w: RC_KINDS[k].ww, dir: -1 });
    z += (6 + rcH(sd++) * 10) * RC.SEG;
  }
  return cars;
}
function setRCT(v) { RCT = v; return v; }

export { RCT, RC_KINDS, rcBuildTrack, rcMakeCars, setRCT };
