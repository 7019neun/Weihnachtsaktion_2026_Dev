/* Tile maps: building a map (solid tiles, entities, trees), switching the current map, noise, snow cover, and baking a map into its ground image. */
import { T } from './canvas.js';
import { rngOf } from './random.js';
import { mk, px, r } from './gfx.js';
import { Prop } from './world/Prop.js';

/* ---------- map plumbing ---------- */
let MW = 1, MH = 1, hs, tun, ground, ents, world, interact, actors, cur = null;
const I = (x, y) => y * MW + x;
function beginMap(w, h) { MW = w; MH = h; hs = new Float32Array(w * h); tun = new Uint8Array(w * h); ground = new Uint8Array(w * h); ents = []; interact = []; actors = []; }
function solid(tx, ty, tw, th, h) { for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) hs[I(tx + i, ty + j)] = h; }
function fill(tx, ty, tw, th, g) { for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) ground[I(tx + i, ty + j)] = g; }
/* a prop (engine/world/Prop.js; Class: a subclass, e.g. engine/world/Vehicle.js): sprite, top left (x, top), where it is sorted (base) */
function addEnt(spr, x, top, base, kind, cx, Class = Prop) { const e = new Class({ spr, x, top, base, w: spr.width, h: spr.height, kind, cx: cx == null ? x + spr.width / 2 : cx }); ents.push(e); return e; }
function endMap(name, start) {
  ents.sort((a, b) => a.base - b.base);
  const m = { name, MW, MH, hs, tun, ground, ents, interact, actors, start, world: bake() };
  for (let i = ents.length - 1; i >= 0; i--) if (ents[i].kind === 'decal') ents.splice(i, 1); // they are in the ground now
  return m;
}
function useMap(m) { cur = m; ({ MW, MH, hs, tun, ground, ents, world, interact, actors } = m); }

function blob(g, cx, cy, w, h, a) {
  g.fillStyle = 'rgba(60,50,110,' + a + ')';
  for (let j = 0; j < h; j++) { const dy = (j - (h - 1) / 2) / (h / 2), hw = Math.round(Math.sqrt(Math.max(0, 1 - dy * dy)) * w / 2); g.fillRect(Math.round(cx - hw), Math.round(cy - h / 2 + j), hw * 2, 1); }
}
/* snow drifts lying on the grass: smooth value noise in world pixels, so the patches flow across tiles */
const hash2 = (x, y) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const vnoise = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), a = hash2(ix, iy), b = hash2(ix + 1, iy), c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
const SNOW_T = 0.62;
const snowAt = (wx, wy) => 0.62 * vnoise(wx / 26 + 3.1, wy / 20 + 7.7) + 0.38 * vnoise(wx / 9 + 11.3, wy / 7 + 2.9) > SNOW_T;
function bake() {
  const [w, g] = mk(MW * T, MH * T), gr = rngOf(MW * 31 + MH);
  const same = (x, y, v) => x >= 0 && y >= 0 && x < MW && y < MH && ground[I(x, y)] === v;
  const sp = (x, y, n, col) => { for (let i = 0; i < n; i++) px(g, x + (gr() * 16 | 0), y + (gr() * 16 | 0), col); };
  const isTr = (x, y) => same(x, y, 9) || same(x, y, 11);
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) {
    const x = tx * T, y = ty * T, t = ground[I(tx, ty)];
    if (t === 0) {
      const tufts = Math.sin(tx * 0.8 + ty * 0.3) + Math.cos(ty * 0.7 - tx * 0.2) > 0.2;
      r(g, x, y, T, T, '#a6d08a'); sp(x, y, 8, '#98c47c'); sp(x, y, 5, '#b6dc9a'); sp(x, y, 3, '#8bb871');
      if (tufts) for (let i = 0; i < 2; i++) { const sx = x + 2 + (gr() * 11 | 0), sy = y + 3 + (gr() * 10 | 0); px(g, sx, sy, '#7fae68'); px(g, sx - 1, sy - 1, '#7fae68'); px(g, sx + 1, sy - 2, '#7fae68'); px(g, sx, sy - 1, '#7fae68'); }
      else if (gr() < 0.12) { const sx = x + 3 + (gr() * 10 | 0), sy = y + 3 + (gr() * 10 | 0); px(g, sx, sy, '#f6efe0'); px(g, sx - 1, sy, '#f4d9e0'); px(g, sx + 1, sy, '#f4d9e0'); px(g, sx, sy - 1, '#f4d9e0'); px(g, sx, sy + 1, '#f4d9e0'); px(g, sx, sy, '#f1d98f'); }
      for (let py = 0; py < T; py++) {
        let run = -1;
        for (let pxl = 0; pxl <= T; pxl++) {
          const wx = x + pxl, wy = y + py, on = pxl < T && snowAt(wx, wy);
          if (on && run < 0) run = pxl;
          if (!on && run >= 0) {
            for (let q = run; q < pxl; q++) {
              const X = x + q, below = snowAt(X, wy + 1), above = snowAt(X, wy - 1), left = snowAt(X - 1, wy), right = snowAt(X + 1, wy), hh = hash2(X, wy);
              let col = hh < 0.07 ? '#ffffff' : hh < 0.16 ? '#e9f0fa' : '#f6f9fe';
              if (!below) col = '#c3cfe4'; else if (!snowAt(X, wy + 2)) col = '#dfe7f5';
              else if (!left || !right) col = '#e6edf8';
              else if (!above) col = '#ffffff';
              px(g, X, wy, col);
            }
            run = -1;
          }
        }
      }
    } else if (t === 1) {
      r(g, x, y, T, T, '#e9dccb'); sp(x, y, 7, '#dccbb5'); sp(x, y, 5, '#f6eee2');
      if (!same(tx, ty - 1, 1)) { r(g, x, y, T, 1, '#cdb9a0'); sp(x, y + 1, 3, '#cdb9a0'); }
      if (!same(tx, ty + 1, 1)) { r(g, x, y + 15, T, 1, '#cdb9a0'); }
      if (!same(tx - 1, ty, 1)) { r(g, x, y, 1, T, '#cdb9a0'); }
      if (!same(tx + 1, ty, 1)) { r(g, x + 15, y, 1, T, '#cdb9a0'); }
    } else if (t === 3) { r(g, x, y, T, T, '#4a6a60'); sp(x, y, 6, '#5a7c70'); sp(x, y, 4, '#3d5a52'); sp(x, y, 2, '#e4ebf5'); }
    else if (t === 5) { r(g, x, y, T, T, '#ecd49c'); for (let i = 0; i < 6; i++) r(g, x + (gr() * 12 | 0), y + (gr() * 16 | 0), 4, 1, gr() < 0.5 ? '#f6e5b8' : '#d8b878'); sp(x, y, 3, '#fbf0cf'); }
    else if (t === 6) { r(g, x, y, T, T, '#e2bd99'); r(g, x, y + 7, T, 1, '#c99f7b'); r(g, x, y + 15, T, 1, '#c99f7b'); r(g, x + ((tx + ty) % 2 ? 4 : 11), y, 1, 7, '#c99f7b'); r(g, x + ((tx + ty) % 2 ? 11 : 4), y + 8, 1, 7, '#c99f7b'); sp(x, y, 2, '#efcfb2'); }
    else if (t === 7) { r(g, x, y, T, T, '#b9666f'); for (let i = 0; i < 16; i += 8) { r(g, x + i + 3, y + 2, 2, 12, '#a4565f'); r(g, x + i + 2, y + 7, 4, 2, '#a4565f'); px(g, x + i + 3, y + 4, '#e6b9a8'); } if (!same(tx, ty + 1, 7)) { r(g, x, y + 12, T, 4, '#6e3d46'); r(g, x, y + 12, T, 1, '#d9a49a'); } }
    else if (t === 8) { r(g, x, y, T, T, '#5f9c80'); if (!same(tx, ty - 1, 8)) r(g, x, y, T, 2, '#f3e5c2'); if (!same(tx, ty + 1, 8)) r(g, x, y + 14, T, 2, '#f3e5c2'); if (!same(tx - 1, ty, 8)) r(g, x, y, 2, T, '#f3e5c2'); if (!same(tx + 1, ty, 8)) r(g, x + 14, y, 2, T, '#f3e5c2'); r(g, x + 4, y + 4, 8, 8, '#7bb797'); px(g, x + 8, y + 8, '#f3e5c2'); px(g, x + 6, y + 6, '#e8707c'); px(g, x + 10, y + 10, '#e8707c'); }
    else if (t === 9 || t === 11) {
      const top = !isTr(tx, ty - 1);
      r(g, x, y, T, T, '#a9a4b8'); sp(x, y, 9, '#9893aa'); sp(x, y, 4, '#c3bfd0');
      if (t === 9) for (let i = 1; i < 16; i += 5) { if (top) r(g, x + i, y + 6, 3, 10, '#7a6a68'); else r(g, x + i, y, 3, 10, '#7a6a68'); }
      else { r(g, x, y, T, T, '#d9b995'); r(g, x, y + 5, T, 1, '#c29c78'); r(g, x, y + 11, T, 1, '#c29c78'); sp(x, y, 3, '#ebd0b3'); }
      if (top) { r(g, x, y + 11, T, 2, '#8f8ca4'); r(g, x, y + 11, T, 1, '#e8e6f0'); r(g, x, y + 13, T, 1, '#5d5a74'); }
      else { r(g, x, y + 3, T, 2, '#8f8ca4'); r(g, x, y + 3, T, 1, '#e8e6f0'); r(g, x, y + 5, T, 1, '#5d5a74'); }
    }
    else if (t === 12) { // stone retaining wall of the hill
      const top = !same(tx, ty - 1, 12) && !same(tx, ty - 1, 13), bot = !same(tx, ty + 1, 12) && !same(tx, ty + 1, 13), o = (tx + ty) % 2, M = '#b9ab9b';
      r(g, x, y, T, T, '#d2c4b6'); r(g, x, y + 7, T, 1, M); r(g, x, y + 15, T, 1, M); r(g, x + (o ? 4 : 11), y, 1, 7, M); r(g, x + (o ? 11 : 4), y + 8, 1, 7, M);
      sp(x, y, 6, '#dfd3c6'); sp(x, y, 4, '#c2b4a4');
      if (top) {
        r(g, x, y, T, 5, '#f1eadf'); r(g, x, y, T, 1, '#ffffff'); r(g, x, y + 4, T, 1, '#b9ab9b'); r(g, x, y + 5, T, 2, '#a99c8b'); sp(x, y, 3, '#ffffff');
        const cols = ['#f7dd8c', '#e8707c', '#9fd3ae', '#8fb8e8'];
        for (let i = 0; i < T; i++) { const wy = y + 8 + Math.round(2 * Math.sin(Math.PI * i / 15)); px(g, x + i, wy, '#7a6a70'); if (i % 4 === 2) { const bc = cols[(tx * 3 + (i >> 2)) % 4]; px(g, x + i, wy + 1, bc); px(g, x + i, wy + 2, bc); } }
      }
      if (gr() < (top ? 0.8 : 0.3)) { const sx = x + 2 + (gr() * 12 | 0), len = top ? 8 + (gr() * 6 | 0) : 3 + (gr() * 6 | 0), sy = top ? y + 6 : y; for (let j = 0; j < len; j++) { px(g, sx + (j % 3 === 1 ? 1 : 0), sy + j, '#3b6354'); if (j % 2 === 0) px(g, sx + (j % 3 === 1 ? 2 : -1), sy + j, '#4d7a65'); } px(g, sx, sy + len, '#e8707c'); }
      if (bot) { r(g, x, y + 12, T, 4, '#a89b8a'); r(g, x, y + 12, T, 1, '#8f8373'); }
    }
    else if (t === 13) { // a flight of stairs, climbing north
      let u = 0; while (same(tx, ty - u - 1, 13)) u++;
      let n = 1; while (same(tx, ty + n, 13)) n++;
      const total = (u + n) * 4, mix = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
      for (let i = 0; i < 4; i++) {
        const fromBottom = total - 1 - (u * 4 + i), k = fromBottom / (total - 1);
        r(g, x, y + i * 4, T, 3, mix('#ddd1c1', '#fbf6ec', k)); r(g, x, y + i * 4, T, 1, mix('#efe6d8', '#ffffff', k)); r(g, x, y + i * 4 + 3, T, 1, mix('#6f6254', '#a39484', k));
      }
      if (!same(tx - 1, ty, 13)) { r(g, x, y, 3, T, '#8a6150'); r(g, x, y, 1, T, '#c19478'); r(g, x + 3, y, 1, T, '#9a8c7c'); r(g, x, y + 1, 4, 3, '#5b3f38'); r(g, x, y + 9, 4, 3, '#5b3f38'); }
      if (!same(tx + 1, ty, 13)) { r(g, x + 13, y, 3, T, '#8a6150'); r(g, x + 15, y, 1, T, '#c19478'); r(g, x + 12, y, 1, T, '#9a8c7c'); r(g, x + 12, y + 1, 4, 3, '#5b3f38'); r(g, x + 12, y + 9, 4, 3, '#5b3f38'); }
    }
    else if (t === 14) { // terrace flagstones
      const o = (tx + ty) % 2, M = '#d6cabb';
      r(g, x, y, T, T, '#ece4d9'); r(g, x, y + 7, T, 1, M); r(g, x, y + 15, T, 1, M); r(g, x + (o ? 3 : 11), y, 1, 7, M); r(g, x + (o ? 11 : 3), y + 8, 1, 7, M);
      sp(x, y, 5, '#f8f2e8'); sp(x, y, 3, '#dccfbf');
      if (gr() < 0.2) { const bw = 4 + (gr() * 5 | 0), bx = x + (gr() * (16 - bw) | 0), by = y + 1 + (gr() * 12 | 0); r(g, bx, by + 1, bw, 2, '#d5deec'); r(g, bx, by, bw, 2, '#ffffff'); }
    }
    else if (t === 20) { // a little pond: grass underneath, a pale icy rim, soft blue water
      const wn = (dx, dy) => same(tx + dx, ty + dy, 20), Lf = !wn(-1, 0), Rt = !wn(1, 0), Up = !wn(0, -1), Dn = !wn(0, 1);
      r(g, x, y, T, T, '#a6d08a'); sp(x, y, 6, '#98c47c');
      const x0 = Lf ? 1 : 0, x1 = Rt ? 15 : 16, y0 = Up ? 1 : 0, y1 = Dn ? 15 : 16;
      r(g, x + x0, y + y0, x1 - x0, y1 - y0, '#e3eef8');
      const ix0 = Lf ? 3 : 0, ix1 = Rt ? 13 : 16, iy0 = Up ? 3 : 0, iy1 = Dn ? 13 : 16;
      r(g, x + ix0, y + iy0, ix1 - ix0, iy1 - iy0, '#86bfdc');
      r(g, x + ix0, y + iy0, ix1 - ix0, Math.min(2, iy1 - iy0), '#6fa8c8');
      for (let i = 0; i < 4; i++) { const hx = hash2(tx * 16 + i, ty * 7 + i * 3), hy = hash2(ty * 16 + i, tx * 5 + i * 11), rx = x + ix0 + 1 + Math.floor(hx * (ix1 - ix0 - 5)), ry = y + iy0 + 2 + Math.floor(hy * (iy1 - iy0 - 4)); r(g, rx, ry, 3 + (i % 2), 1, '#b6dcef'); }
      if (hash2(tx * 31, ty * 17) > 0.45) { const lx = x + 4 + Math.floor(hash2(tx, ty * 3) * 6), ly = y + 5 + Math.floor(hash2(ty, tx * 3) * 5); r(g, lx, ly, 4, 2, '#6fae7a'); r(g, lx + 1, ly - 1, 2, 1, '#6fae7a'); px(g, lx + 2, ly, '#f4d9e0'); }
      if (Lf && Up) { px(g, x, y, '#a6d08a'); } if (Rt && Up) { px(g, x + 15, y, '#a6d08a'); } if (Lf && Dn) { px(g, x, y + 15, '#a6d08a'); } if (Rt && Dn) { px(g, x + 15, y + 15, '#a6d08a'); }
    }
    else if (t >= 16 && t <= 19) { // the little street in front of the wall
      const low = t >= 18;
      r(g, x, y, T, T, '#8f8ba3'); sp(x, y, 8, '#837f98'); sp(x, y, 5, '#9d99b1'); sp(x, y, 3, '#d9dff0');
      if (low) { r(g, x, y + 12, T, 4, '#d4d8e6'); r(g, x, y + 12, T, 1, '#f3f5fb'); r(g, x, y + 15, T, 1, '#a9aec2'); }
    }
    else if (t === 21) { // interior stone wall (church, station hall)
      const o = (tx + ty) % 2, M = '#c9bba6';
      r(g, x, y, T, T, '#e8dfce'); r(g, x, y + 7, T, 1, M); r(g, x, y + 15, T, 1, M); r(g, x + (o ? 4 : 11), y, 1, 7, M); r(g, x + (o ? 11 : 4), y + 8, 1, 7, M);
      sp(x, y, 5, '#f2eadc'); sp(x, y, 4, '#d8cbb6');
      if (!same(tx, ty + 1, 21)) { r(g, x, y + 11, T, 5, '#b9a98f'); r(g, x, y + 11, T, 1, '#d6c7ad'); r(g, x, y + 15, T, 1, '#8f806a'); }
    }
    else if (t === 22) { // checkered stone floor
      const a = (tx + ty) % 2;
      r(g, x, y, T, T, a ? '#d6cfe0' : '#e6e0ee'); sp(x, y, 5, a ? '#ccc4d8' : '#dad4e4'); sp(x, y, 3, a ? '#e3ddec' : '#f3eff8');
      r(g, x, y, T, 1, a ? '#c4bcd2' : '#d6d0e0'); r(g, x, y, 1, T, a ? '#c4bcd2' : '#d6d0e0');
    }
    else if (t === 28) { // garage floor: grey concrete with cracks and an oil stain
      r(g, x, y, T, T, '#9a98a8'); sp(x, y, 6, '#a8a6b6'); sp(x, y, 5, '#8a889a');
      if ((tx * 7 + ty * 3) % 5 === 0) { r(g, x + 3, y + 9, 5, 1, '#7a788a'); r(g, x + 7, y + 10, 4, 1, '#7a788a'); }
      if (tx === 5 && ty === 7) { r(g, x + 2, y + 4, 11, 7, '#7d7b8c'); r(g, x + 4, y + 3, 7, 9, '#7d7b8c'); r(g, x + 5, y + 6, 4, 3, '#6e6c7e'); }
      r(g, x, y, T, 1, '#8e8c9e');
    }
    else if (t === 29) { // garage wall: whitewashed bricks
      const o = ty % 2, M = '#b9b3c4';
      r(g, x, y, T, T, '#ddd8e4'); r(g, x, y + 7, T, 1, M); r(g, x, y + 15, T, 1, M); r(g, x + (o ? 4 : 11), y, 1, 7, M); r(g, x + (o ? 11 : 4), y + 8, 1, 7, M);
      sp(x, y, 4, '#e8e4ee');
      if (!same(tx, ty + 1, 29)) { r(g, x, y + 12, T, 4, '#a8a2b4'); r(g, x, y + 12, T, 1, '#c8c2d2'); r(g, x, y + 15, T, 1, '#7a748a'); }
    }
    else if (t === 23) { // studio carpet
      r(g, x, y, T, T, '#4d4b6e'); sp(x, y, 9, '#575580'); sp(x, y, 7, '#434162'); sp(x, y, 2, '#6a6794');
    }
    else if (t === 24) { // studio wall: dark acoustic foam
      r(g, x, y, T, T, '#38364f');
      for (let i = 0; i < T; i += 4) for (let j = 0; j < T; j += 4) { r(g, x + i, y + j, 4, 4, ((i + j) / 4 + tx + ty) % 2 ? '#413f5c' : '#33314a'); px(g, x + i + 1, y + j + 1, '#4c4a6a'); }
      if (!same(tx, ty + 1, 24)) { r(g, x, y + 12, T, 4, '#2a2840'); r(g, x, y + 12, T, 1, '#565378'); r(g, x, y + 15, T, 1, '#1b1a2a'); }
      if (!same(tx, ty - 1, 24)) r(g, x, y, T, 2, '#5a577e');
    }
    else if (t === 25) { // cobblestones with a little frost in the cracks
      r(g, x, y, T, T, '#a8a3b8');
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
        const ox = (j % 2) * 2, sx = x + i * 4 + ox - (ox ? 0 : 0), sy = y + j * 4, hh = hash2(tx * 4 + i, ty * 4 + j);
        r(g, sx, sy, 4, 4, hh < 0.33 ? '#bdb8cb' : hh < 0.66 ? '#b2adc2' : '#c6c1d4'); r(g, sx, sy, 4, 1, '#d4d0e2'); r(g, sx, sy + 3, 4, 1, '#8f8aa2'); r(g, sx + 3, sy, 1, 4, '#9a95ae');
      }
      sp(x, y, 4, '#eef2fb');
      if (hash2(tx * 13, ty * 7) > 0.7) { const bx = x + 2 + (hash2(tx, ty) * 8 | 0), by = y + 3 + (hash2(ty, tx) * 8 | 0); r(g, bx, by + 1, 5, 2, '#d9e2f2'); r(g, bx, by, 5, 2, '#ffffff'); }
    }
    else if (t === 26) { // red church carpet with golden edges
      r(g, x, y, T, T, '#b04a58'); sp(x, y, 6, '#bb5866'); sp(x, y, 4, '#9e3f4d');
      if (!same(tx - 1, ty, 26)) { r(g, x, y, 2, T, '#e6c36a'); r(g, x + 2, y, 1, T, '#8d3a46'); }
      if (!same(tx + 1, ty, 26)) { r(g, x + 14, y, 2, T, '#e6c36a'); r(g, x + 13, y, 1, T, '#8d3a46'); }
      for (let j = 4; j < T; j += 8) px(g, x + 8, y + j, '#e6c36a');
    }
    else if (t === 27) { // gravel and dirt of the building site
      r(g, x, y, T, T, '#a79a8c'); sp(x, y, 10, '#968a7d'); sp(x, y, 8, '#b8ac9e'); sp(x, y, 4, '#7d7166'); sp(x, y, 2, '#d5cabc');
    }
    else if (t === 10 || t === 15) {
      r(g, x, y, T, T, '#cfd3e0'); sp(x, y, 6, '#bfc4d4'); sp(x, y, 4, '#e2e5ee');
      for (let i = 0; i < 4; i++) r(g, x + 2 + i * 4, y + 10, 2, 1, '#b0b6c8');
      if (t === 10) { r(g, x, y + 13, T, 2, '#f3d98a'); r(g, x, y + 15, T, 1, '#b79c52'); r(g, x, y + 12, T, 1, '#aeb4c6'); }
    }
  }
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) {
    const t = ground[I(tx, ty)];
    if ((t === 12 || t === 13) && ty + 1 < MH && ground[I(tx, ty + 1)] !== 12 && ground[I(tx, ty + 1)] !== 13) {
      g.fillStyle = 'rgba(60,50,110,' + (t === 12 ? 0.22 : 0.14) + ')'; g.fillRect(tx * T, (ty + 1) * T, T, 5); g.fillStyle = 'rgba(60,50,110,0.1)'; g.fillRect(tx * T, (ty + 1) * T + 5, T, 3);
    }
  }
  ents.forEach(e => {
    if (e.kind === 'tree') blob(g, e.cx, e.base - 3, 16, 6, 0.28);
    else if (e.kind === 'house') blob(g, e.cx, e.base + 1, e.w * 0.9, 8, 0.25);
    else if (e.kind === 'soft') blob(g, e.cx, e.base - 1, e.w, 5, 0.22);
    else if (e.kind === 'decal') g.drawImage(e.spr, e.x, e.top); // (Dec 15) flat things on the ground (snow on the pavers): baked in
  });
  return w;
}

export { I, MH, MW, actors, addEnt, beginMap, cur, endMap, ents, fill, ground, hash2, hs, interact, solid, useMap, vnoise, world };
