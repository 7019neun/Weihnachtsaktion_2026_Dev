/* Sprites of everyday objects (trees, bushes, rocks, logs, fences, hedges, houses, benches, stumps, ripples) and tree() to plant a tree on a map. */
import { T } from '../engine/canvas.js';
import { K1, K10, K2, K3, K4, K5, K6, K7, K8, K9 } from '../engine/palette.js';
import { rnd, rngOf } from '../engine/random.js';
import { mk, px, r, sprite } from '../engine/gfx.js';
import { I, addEnt, hs } from '../engine/tilemap.js';
import { FOREST_SET, WINTER_SET } from './trees.js';

/* ---------- object sprites ---------- */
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

/* (Dec 14) the trees are Nico's (sprites/trees.js): mostly his snowy pines, some of his forest set. v = 0: a round tree,
   1: a pine, none: any of them (a pine seven times out of thirteen), every other one mirrored; or a tree of trees.js
   itself ({ spr, flip, w, h, fx: its trunk's foot }, as drawn: the hammock's). A tree stands on its tile: its trunk's foot at the
   middle of the tile's lower edge, whatever its size; it blocks that one tile. */
const TREE_POOL = [...WINTER_SET, ...WINTER_SET, ...WINTER_SET, WINTER_SET[0], ...FOREST_SET];
function tree(tx, ty, v, free) {
  const own = typeof v === 'object' && v;
  const t = own ? v : v === 0 ? FOREST_SET[1] : v === 1 ? WINTER_SET[(tx + ty) % 2] : v != null ? TREE_POOL[v % TREE_POOL.length] : TREE_POOL[rnd() * TREE_POOL.length | 0];
  const flip = !own && (tx * 3 + ty * 7) % 2 === 1;   // every other tree mirrored, for variety
  const fx = t.fx != null ? (flip ? t.w - 1 - t.fx : t.fx) : Math.round(t.w / 2);   // the trunk's foot in the sprite
  addEnt(flip ? t.flip : t.spr, tx * T + 8 - fx, (ty + 1) * T - t.h, (ty + 1) * T, 'tree', tx * T + 8);
  if (!free) hs[I(tx, ty)] = Infinity; // free: no collision tile (the rows above the map's top edge)
}

/* the trumpet (12 x 6, its bell on the left): the market's on its stage, (Dec 16) Alec's in his hand (sprites/team.js TEAM_HOLDS) */
const TRUMPET = sprite(12, 6, g => { r(g, 3, 2, 6, 2, '#f2c744'); r(g, 3, 2, 6, 1, '#fff0a0'); r(g, 0, 0, 3, 6, '#f2c744'); r(g, 0, 0, 1, 6, '#fff0a0'); r(g, 9, 1, 3, 4, '#d9a52c'); px(g, 5, 4, '#b8892a'); });

export { TRUMPET, benchSpr, fenceSpr, logSpr, rockSpr, stumpSpr, tree };
