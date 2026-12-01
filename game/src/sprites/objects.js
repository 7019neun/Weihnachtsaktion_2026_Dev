/* Sprites of everyday objects (trees, bushes, rocks, logs, fences, hedges, houses, benches, stumps, ripples) and tree() to plant a tree on a map. */
import { T } from '../engine/canvas.js';
import { K1, K10, K2, K3, K4, K5, K6, K7, K8, K9, R, tint } from '../engine/palette.js';
import { rnd, rngOf } from '../engine/random.js';
import { mk, px, r, sprite } from '../engine/gfx.js';
import { I, addEnt, hs } from '../engine/tilemap.js';

/* ---------- object sprites ---------- */
function treeRound() {
  return sprite(16, 32, g => {
    r(g, 6, 20, 4, 12, '#8a6150'); r(g, 6, 20, 1, 12, '#a8795f'); r(g, 9, 20, 1, 12, '#6a4a40'); r(g, 5, 29, 6, 3, '#8a6150'); r(g, 5, 31, 6, 1, '#6a4a40');
    for (let y = 0; y < 20; y++) {
      const dy = (y - 9.5) / 10, hw = Math.round(Math.sqrt(Math.max(0, 1 - dy * dy)) * 8);
      for (let x = 8 - hw; x < 8 + hw; x++) {
        const l = -((x - 8) * 0.6 + (y - 10) * 0.8) / 10 + (rnd() - 0.5) * 0.5;
        px(g, x, y, l > 0.35 ? K7 : l > 0 ? K6 : l > -0.35 ? K5 : K4);
      }
    }
    for (let i = 0; i < 7; i++) px(g, 4 + (rnd() * 8 | 0), 13 + (rnd() * 6 | 0), K3);
  });
}
function treePine() {
  return sprite(16, 32, g => {
    r(g, 7, 24, 3, 8, '#8a6150'); r(g, 7, 24, 1, 8, '#a8795f'); r(g, 6, 30, 5, 2, '#6a4a40');
    [[0, 8, 16], [5, 8, 12], [10, 8, 8], [14, 8, 4]].forEach(([y, c, w], i) => {
      for (let k = 0; k < 8; k++) {
        const hw = Math.round(w / 2 * (k + 1) / 8 + 1);
        r(g, c - hw, y + k * (i < 3 ? 1 : 1) + i * 3, hw * 2, 1, k < 3 ? K5 : K4);
        px(g, c - hw, y + k + i * 3, K6); px(g, c + hw - 1, y + k + i * 3, K3);
      }
    });
  });
}
function bushSpr() {
  return sprite(14, 11, g => {
    for (let y = 0; y < 11; y++) { const dy = (y - 5.5) / 5.5, hw = Math.round(Math.sqrt(1 - dy * dy) * 7); r(g, 7 - hw, y, hw * 2, 1, y < 4 ? K5 : y < 8 ? K4 : K3); }
    [[3, 3], [8, 2], [10, 6], [5, 7]].forEach(([x, y]) => px(g, x, y, K9));
    r(g, 2, 5, 3, 1, K6);
  });
}
function rockSpr(w) {
  return sprite(w, 11, g => {
    const c = w / 2;
    for (let y = 0; y < 11; y++) { const dy = (y - 5.5) / 5.5, hw = Math.round(Math.sqrt(1 - dy * dy) * c); r(g, Math.round(c - hw), y, hw * 2, 1, y < 4 ? K8 : y < 8 ? K6 : K4); }
    r(g, 3, 2, 3, 1, K10); px(g, 3, 3, K10); r(g, 6, 5, 3, 1, K3); px(g, 8, 6, K3);
  });
}
function logSpr() {
  return sprite(30, 12, g => {
    r(g, 4, 1, 26, 10, K5); r(g, 4, 1, 26, 2, K7); r(g, 4, 9, 26, 2, K3);
    for (let x = 8; x < 30; x += 5) r(g, x, 3, 1, 6, K4);
    r(g, 1, 1, 6, 10, K8); r(g, 0, 3, 8, 6, K8); r(g, 2, 3, 3, 6, K9); r(g, 3, 5, 1, 2, K6);
  });
}
function fenceSpr(n) {
  const w = n * 16;
  return sprite(w, 14, g => {
    r(g, 0, 4, w, 2, K8); r(g, 0, 5, w, 1, K6); r(g, 0, 9, w, 2, K8); r(g, 0, 10, w, 1, K6);
    for (let i = 0; i <= n; i++) {
      const x = Math.min(w - 3, i * 16);
      r(g, x, 1, 3, 13, K9); r(g, x, 1, 3, 1, K10); r(g, x + 2, 2, 1, 12, K7);
    }
  });
}
function hedgeSpr(n, tun) {
  const w = n * 16;
  return sprite(w, 20, g => {
    r(g, 0, 0, w, 20, K3); r(g, 0, 0, w, 6, K5); r(g, 0, 5, w, 1, K4); r(g, 0, 17, w, 3, K2);
    for (let i = 0; i < w * 3; i++) {
      const x = rnd() * w | 0, y = rnd() * 17 | 0;
      px(g, x, y, y < 6 ? (rnd() < .5 ? K6 : K4) : (rnd() < .6 ? K4 : K2));
    }
    if (tun >= 0) {
      const x = tun * 16 + 3;
      g.clearRect(x, 8, 10, 12);
      px(g, x, 8, K3); px(g, x + 9, 8, K3); px(g, x + 1, 8, K3); px(g, x + 8, 8, K3);
    }
  });
}
function houseSpr() {
  return sprite(80, 80, g => {
    r(g, 54, 0, 9, 24, K4); r(g, 54, 0, 9, 2, K7); r(g, 60, 2, 3, 22, K3); r(g, 55, 6, 2, 1, K3); r(g, 55, 12, 2, 1, K3);
    r(g, 0, 10, 80, 38, K3);
    for (let y = 12; y < 44; y += 4) {
      r(g, 0, y, 80, 1, K2);
      for (let x = ((y / 4) % 2) * 4; x < 80; x += 8) r(g, x, y, 1, 4, K2);
      r(g, 0, y + 1, 80, 1, K4);
    }
    r(g, 0, 10, 80, 2, K6); r(g, 0, 44, 80, 4, K1); r(g, 0, 44, 80, 1, K4);
    r(g, 5, 48, 70, 32, K9);
    for (let x = 9; x < 75; x += 5) r(g, x, 48, 1, 32, K8);
    r(g, 5, 48, 70, 4, K6); r(g, 5, 74, 70, 6, K6);
    for (let x = 5; x < 75; x += 7) { r(g, x, 74, 1, 6, K4); r(g, x + 3, 77, 3, 1, K4); }
    // door
    r(g, 33, 53, 14, 27, K2); r(g, 35, 55, 10, 25, K4); r(g, 36, 57, 8, 9, K3); r(g, 36, 68, 8, 10, K3);
    r(g, 36, 57, 8, 1, K5); r(g, 36, 68, 8, 1, K5); r(g, 42, 66, 2, 2, K10); r(g, 32, 77, 16, 3, K7);
    // windows
    [12, 56].forEach(x => {
      r(g, x - 3, 55, 3, 12, K5); r(g, x + 12, 55, 3, 12, K5);
      r(g, x - 1, 54, 14, 14, K2); r(g, x, 55, 12, 12, K6);
      r(g, x + 1, 56, 4, 4, K9); px(g, x + 1, 61, K8); r(g, x, 60, 12, 1, K2); r(g, x + 5, 55, 1, 12, K2);
      r(g, x - 2, 68, 16, 3, K4); for (let i = 0; i < 4; i++) px(g, x + i * 4, 67, K9);
    });
  });
}
function benchSpr() {
  return sprite(30, 14, g => {
    r(g, 1, 0, 28, 5, K7); for (let x = 4; x < 28; x += 6) r(g, x, 0, 1, 5, K5); r(g, 1, 0, 28, 1, K9);
    r(g, 3, 5, 2, 3, K4); r(g, 25, 5, 2, 3, K4);
    r(g, 0, 7, 30, 4, K8); r(g, 0, 7, 30, 1, K10); r(g, 0, 10, 30, 1, K5);
    r(g, 2, 11, 3, 3, K4); r(g, 25, 11, 3, 3, K4);
  });
}
function stumpSpr() {
  return sprite(14, 11, g => {
    r(g, 0, 3, 14, 8, K4); [3, 7, 10].forEach(x => r(g, x, 5, 1, 6, K3)); r(g, 0, 9, 14, 2, K3);
    for (let y = 0; y < 6; y++) { const dy = (y - 2.5) / 2.7, hw = Math.round(Math.sqrt(Math.max(0, 1 - dy * dy)) * 7); r(g, 7 - hw, y, hw * 2, 1, K8); }
    r(g, 5, 2, 4, 1, K6); r(g, 6, 3, 2, 1, K7);
  });
}
function rippleSpr(f, v) {
  const [c, g] = mk(16, 16);
  const a = rngOf(40 + v);
  for (let i = 0; i < 3; i++) { const x = (a() * 11 | 0) + 1 + (f ? 1 : 0), y = (a() * 13 | 0) + 1; r(g, x, y, 3, 1, K4); }
  c.pad = 0; return c;
}

const TREES = tint(R.green, () => [treeRound(), treePine(), treeRound()]);
function tree(tx, ty, v) { addEnt(TREES[v == null ? (rnd() * 3 | 0) : v], tx * T, (ty - 1) * T, (ty + 1) * T, 'tree', tx * T + 8); hs[I(tx, ty)] = Infinity; }

export { benchSpr, bushSpr, fenceSpr, logSpr, rockSpr, stumpSpr, tree };
