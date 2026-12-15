/* The garden map. */
import { T, ctx } from '../../engine/canvas.js';
import { I, MH, MW, actors, addEnt, beginMap, endMap, ents, fill, ground, hs, interact, solid } from '../../engine/tilemap.js';
import { tree } from '../../sprites/objects.js';
import { BIG_PINE, GRASS, HAMMOCK_TREES, POTTED, UNDER, XMAS_HALF, placeBush, placePlant, placeXmas } from '../../sprites/trees.js';
import { BENCH, CAT_DARK, ENYAQ, GARAGE1, GARAGE2, GATE_C, GIFT1, GIFT2, HAMMOCK, HAMMOCK_CLOTH, HENHOUSE, LAMP, LIE, MOUNDS, OFFICE, PERCH_Y, REEDS, ROOST, ROOST_TOP, ROOST_X, SLOT_X, SNOWMAN, TRAIN_S, mkFence, mkFenceV } from './sprites.js';
import { p } from '../../game/player.js';
import { buildFrames } from '../../sprites/player.js';
import { DOME_PAL } from '../office/map.js';
import { drawRoostExtras } from './finale.js';
import { story } from '../../game/state.js';
import { sbCollect, sbDraw, sbGot, sbPoof, sbPrepare } from '../../game/silver-bells.js';

/* ---------- the garden ---------- */
let enyaq = null, gate = null, train = null, roostEnt = null, penOpenEnt = null, penClosedEnt = null;
/* (Dec 15) the lanterns beside the three flights of stairs: the middle of their glass, lit in the dark night (game/effects.js) */
const STAIR_LAMPS = [];

function buildGarden() {
  beginMap(22, 44);
  // forest frame: top two rows, the left and right columns beside all four terraces, and the bottom edge
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) {
    const frame = ty < 2 || ty === 43 || ((tx < 2 || tx >= 20) && ty < 38);
    if (frame) { ground[I(tx, ty)] = 3; hs[I(tx, ty)] = Infinity; }
  }
  // the hill: three stone retaining walls, each with a flight of stairs on the right
  [11, 22, 34].forEach(r0 => {
    fill(2, r0, 18, 3, 12); solid(2, r0, 18, 3, Infinity);
    fill(17, r0, 2, 3, 13); solid(17, r0, 2, 3, 0);
    [16, 19].forEach(lx => { addEnt(LAMP, lx * T + 5, r0 * T + 6 - 26, r0 * T + 6, 'fence'); STAIR_LAMPS.push({ x: lx * T + 5 + 3.5, y: r0 * T + 6 - 26 + 5.5 }); });
    // (Dec 14) the pots on the walls: Nico's plants in terracotta pots (sprites/trees.js), a different one on each spot
    [3, 6, 10, 13].forEach((px0, i) => { const t = POTTED[(i + r0) % POTTED.length]; addEnt(t.spr, px0 * T + 8 + (i % 2) - Math.round(t.w / 2), r0 * T + 6 - t.h, r0 * T + 6, 'fence'); });
  });
  // ground: terrace pavers on level 4, paths on the others
  fill(2, 8, 18, 3, 14);
  fill(17, 14, 2, 8, 1); fill(7, 18, 10, 1, 1);
  fill(17, 25, 2, 9, 1); fill(10, 29, 7, 1, 1);
  // level 1 is only the platform: the wall runs on down to the sidewalk, and the front gate stands at the foot of the stairs
  fill(2, 37, 18, 1, 12); solid(2, 37, 18, 1, Infinity); fill(17, 37, 2, 1, 13); solid(17, 37, 2, 1, 0);
  fill(0, 38, MW, 1, 16); fill(0, 39, MW, 1, 18);
  // level 1: tracks, platform and the front gate
  fill(0, 40, MW, 1, 10); fill(0, 41, MW, 2, 9); solid(0, 41, MW, 2, Infinity);
  for (let tx = 0; tx < MW; tx++) { tree(tx, 1); placeBush(addEnt, tx, 43); } // (Dec 14) Nico's bushes (sprites/trees.js)
  for (let ty = 2; ty < 38; ty++) {
    tree(0, ty); tree(MW - 1, ty);
    if (ty % 2) { tree(1, ty); tree(MW - 2, ty); }
  }
  addEnt(GARAGE2, 4 * T, 38 * T - 46, 38 * T - 1, 'fence'); addEnt(GARAGE1, 4 * T + 76 + 10, 38 * T - 46, 38 * T - 1, 'fence');
  gate = addEnt(GATE_C, 17 * T, 37 * T - 2, 38 * T, 'fence'); solid(17, 37, 2, 1, Infinity);
  // car, the white Skoda car, parked on the pavement beside the gate (needed again in a later level)
  enyaq = addEnt(ENYAQ, 12 * T + 3, 38 * T - 19, 38 * T + 14, 'car'); enyaq.name = 'Car'; /* players see 'car' / 'Auto', not the model name */ solid(12, 38, 5, 1, Infinity);
  // the Stadtbahn that brings the player in
  train = addEnt(TRAIN_S, MW * T + 24, 39 * T, 39 * T + 54, 'train'); train.clip = true;

  // level 2: the hen pen with the roost, and the yard beside it
  const FP = mkFence(8); addEnt(FP, 2 * T, 26 * T + 2, 27 * T, 'fence'); solid(2, 26, 8, 1, Infinity);
  addEnt(FP, 2 * T, 31 * T + 2, 32 * T, 'fence'); solid(2, 31, 8, 1, Infinity);
  addEnt(mkFenceV(6), 2 * T + 5, 26 * T, 32 * T, 'fence'); solid(2, 26, 1, 6, Infinity);
  addEnt(mkFenceV(2), 9 * T + 5, 26 * T, 28 * T, 'fence'); addEnt(mkFenceV(2), 9 * T + 5, 30 * T, 32 * T, 'fence'); solid(9, 26, 1, 2, Infinity); solid(9, 30, 1, 2, Infinity);
  fill(3, 27, 6, 4, 5);
  addEnt(HENHOUSE, 3 * T + 2, 28 * T - 18, 29 * T - 2, 'soft'); solid(3, 27, 3, 2, Infinity);
  roostEnt = addEnt(ROOST, ROOST_X, ROOST_TOP, ROOST_TOP + 12, 'fence', ROOST_X + 48); roostEnt.after = (cx, cy) => drawRoostExtras(cx, cy); solid(3, 30, 6, 1, Infinity);
  penOpenEnt = addEnt(mkFence(1), 9 * T + 8, 28 * T - 8, 28 * T + 3, 'fence'); // the pen's little gate, swung wide open
  penClosedEnt = addEnt(mkFenceV(2), 9 * T + 5, 28 * T, 30 * T, 'fence'); penClosedEnt.hidden = true; // ...and the same gate shut
  placeXmas(addEnt, XMAS_HALF, 14 * T + 8, 28 * T); hs[I(14, 27)] = Infinity; // (Dec 14) Nico's decorated tree (sprites/trees.js)
  [[11, 26], [15, 31], [11, 32]].forEach(([x, y]) => placeBush(addEnt, x, y)); // no collision: you walk through bushes (Dec 14: Nico's)

  // level 3: the garden
  addEnt(SNOWMAN, 9 * T, 17 * T - 20, 17 * T + 4, 'soft'); hs[I(9, 16)] = Infinity;
  tree(14, 15, BIG_PINE); tree(3, 20, HAMMOCK_TREES[0]); // (Dec 14) a big pine at the top of the path (a bell hides behind it)
  tree(7, 20, HAMMOCK_TREES[1]); // (Dec 14) the hammock's trees: Nico's two big leafy trees (sprites/trees.js)
  // a hammock between the two new trees
  const hamE = addEnt(HAMMOCK, 58, 21 * T - 24, 21 * T - 1, 'fence'); solid(4, 20, 3, 1, Infinity);
  hamE.after = (cx, cy) => { if (!(p.rest && p.rest.kind === 'hammock')) return; ctx.drawImage(LIE, 88 - cx - 13, 21 * T - 27 - cy); ctx.drawImage(HAMMOCK_CLOTH, 58 - cx - 1, 21 * T - 24 - cy - 1); };
  interact.push({ id: 'hammock', x: 88, y: 21 * T + 4, r: 26, rest: { sx: 88, sy: 21 * T - 4, ex: 88, ey: 21 * T + 10 } });
  interact.push({ id: 'hammock', x: 88, y: 20 * T - 6, r: 22, rest: { sx: 88, sy: 21 * T - 4, ex: 88, ey: 20 * T - 1 } });
  // a bench to sit on beside the hen pen
  [[12, 30]].forEach(([bx, by]) => {
    addEnt(BENCH, bx * T + 1, (by + 1) * T - 15, (by + 1) * T - 1, 'soft'); hs[I(bx, by)] = Infinity; hs[I(bx + 1, by)] = Infinity;
    interact.push({ id: 'bench', x: (bx + 1) * T, y: (by + 1) * T + 8, r: 24, rest: { sx: (bx + 1) * T, sy: (by + 1) * T + 1, ex: (bx + 1) * T, ey: (by + 1) * T + 9 } });
  });
  [[7, 15], [12, 19], [15, 17], [10, 20]].forEach(([x, y]) => placeBush(addEnt, x, y)); // no collision: you walk through bushes (Dec 14: Nico's)
  [[GIFT1, 11, 16]].forEach(([s, x, y]) => addEnt(s, x * T + 4, (y + 1) * T - s.height + 2, (y + 1) * T, 'soft', x * T + 8));

  // level 4: the terrace in front of the office
  addEnt(OFFICE, 6 * T, 2 * T, 8 * T, 'house', 6 * T + 56); solid(6, 2, 7, 6, Infinity);
  [[4, 7], [14, 7]].forEach(([x, y], i) => { placeXmas(addEnt, XMAS_HALF, x * T + 8, (y + 1) * T, i === 1); hs[I(x, y)] = Infinity; }); // a mirrored pair
  [[GIFT1, 3, 7], [GIFT2, 15, 7]].forEach(([s, x, y]) => { addEnt(s, x * T + 4, (y + 1) * T - s.height + 2, (y + 1) * T, 'soft', x * T + 8); }); // (Dec 14) one present under each tree (was two)

  // a little pond in the north-west corner of level 3 curls around a grassy nook where a hen is sitting: jump over the water
  [[4, 14], [4, 15], [4, 16], [5, 16], [3, 16], [2, 16], [3, 17], [4, 17], [5, 17]].forEach(([x, y]) => { ground[I(x, y)] = 20; hs[I(x, y)] = 7; });
  [[2, 18], [6, 17]].forEach(([x, y]) => addEnt(REEDS, x * T + 3, (y + 1) * T - 17, (y + 1) * T - 1, 'soft'));
  // a few snow piles heaped on the grass
  [[5, 33], [14, 32], [16, 27], [4, 19], [9, 21], [15, 19], [8, 19], [13, 18], [4, 4], [16, 3], [15, 6], [10, 10], [3, 12], [2, 29]].forEach(([x, y], i) => {
    if (ground[I(x, y)] !== 0 || hs[I(x, y)] || x < 2 || x > 19) return;
    if (interact.some(it => it.x != null && Math.hypot(it.x - (x * T + 8), it.y - (y * T + 8)) < 20)) return;
    const m = MOUNDS[i % 3]; addEnt(m, x * T + (16 - m.width + 2) / 2 | 0, (y + 1) * T - m.height + 2, (y + 1) * T, 'soft'); // no collision: you walk through snow piles
  });

  // hens: seven homes. Four of them end up on the roost (see below), three stay loose on levels 3 and 4.
  const HOMES = [[70, 140, 40, 118, 110, 166], [150, 414, 56, 409, 262, 420], [200, 264, 170, 240, 232, 290], [48, 242, 36, 230, 58, 250], [216, 148, 196, 134, 250, 168], [262, 300, 236, 284, 290, 336], [250, 80, 216, 50, 310, 120]];
  HOMES.forEach(([x, y, x0, y0, x1, y1], i) => actors.push({ kind: 'hen', id: i, x, y, dir: i % 2 ? 'r' : 'l', leash: { x0, y0, x1, y1 }, pecking: false, t: Math.random() * 2, wait: Math.random() * 2, tx: null, ty: null, petted: false, freeze: 0, st: 'loose', lift: 0, flee: 0, fcd: 0, slot: -1 }));
  // four hens are already on the roost in the pen (slots 0-3); the other three stay loose: one in the nook behind the pond (id 3), one on level 3 (id 1) and one on the office terrace (id 6)
  [0, 2, 4, 5].forEach((id, k) => { const h = actors.find(a => a.kind === 'hen' && a.id === id); Object.assign(h, { st: 'perched', slot: k, x: SLOT_X[k], y: PERCH_Y, dir: k % 2 ? 'r' : 'l', lift: 0, petted: true, tx: null, ty: null }); });
  // behaviours of the three loose hens: id 3 (pond nook) is unchanged; id 6 (office terrace) is skittish and only lets you creep up slowly ('creep'); id 1 runs along the narrow strip between the pen and the top wall of level 2 and can only be caught by sprinting after her ('chase')
  actors.find(a => a.kind === 'hen' && a.id === 6).mode = 'creep';
  actors.find(a => a.kind === 'hen' && a.id === 1).mode = 'chase';
  // the garden cat lives on level 3
  const gcat = { kind: 'cat', set: CAT_DARK, x: 12 * T + 8, y: 19 * T, dir: 'l', state: 'sit', t: Math.random() * 5, wait: 2, tx: null, ty: null, react: 0, freeze: 0, leash: { x0: 8 * T, x1: 15 * T, y0: 14 * T + 10, y1: 21 * T - 2 } };
  actors.push(gcat);
  // things you can use
  interact.push({ id: 'cat', ref: gcat, r: 20 });
  interact.push({ id: 'gate', x: 18 * T, y: 38 * T + 4, r: 30 });
  interact.push({ id: 'garage', x: 4 * T + 76 + 10 + 20, y: 38 * T + 6, r: 20 }); // the small garage (part_j.js)
  interact.push({ id: 'enyaq', x: 14 * T + 8, y: 39 * T + 10, r: 26 }); // the car: replay the drive (part_j.js)
  interact.push({ id: 'door', x: 10 * T, y: 8 * T + 6, r: 24 });
  // Dome, smoking next to the office door until the meeting (kind 'dome': scenes/colleagues.js)
  { const dome = { kind: 'dome', team: 'dome', x: 12 * T + 4, y: 8 * T + 14, dir: 'd', home: 'd', set: buildFrames(DOME_PAL), keyAdd: 0, t: 0, smoke: 0.5, tile: I(12, 8) };
    dome.hs0 = hs[dome.tile]; hs[dome.tile] = Infinity; actors.push(dome); interact.push({ id: 'npc', ref: dome, r: 24 }); }
  interact.push({ id: 'pengate', x: 9 * T + 8, y: 29 * T, r: 24 });
  interact.push({ id: 'roost', x: 6 * T + 8, y: 29 * T + 8, r: 56 });
  interact.push({ id: 'snowman', x: 9 * T + 8, y: 17 * T + 8, r: 20 });
  actors.filter(a => a.kind === 'hen').forEach(a => interact.push({ id: 'hen', ref: a, r: 20 }));
  gardenBells();
  forestEdge(); lawnPlants();
  const m = endMap('garden', { x: 11 * T, y: 40 * T + 13, dir: 'u' });
  return m;
}

/* (Dec 14) undergrowth along the forest's edge: Nico's big plants on the lawn's outermost tiles, nudged in among the
   trees, on about one free tile in five (walk-through) */
function forestEdge() {
  for (let ty = 2; ty < 38; ty++) for (const [tx, out] of [[2, -6], [MW - 3, 6]]) {
    if (ground[I(tx, ty)] !== 0 || hs[I(tx, ty)]) continue;
    const h = (tx * 31 + ty * 17) % 10; if (h >= 2) continue;
    placePlant(addEnt, UNDER[(tx + ty * 3) % UNDER.length], tx, ty, h % 2 === 1, out + (h % 3) - 1);
  }
}

/* (Dec 14) Nico's small plants scattered on the lawn: on about one lawn tile in four that is free all round (no path,
   wall, fence or anything placed near it) and away from the silver bells' hiding spots; walk-through. */
function lawnPlants() {
  const busy = new Set();
  for (const e of ents) {   // everything placed so far keeps a tile of room round its foot
    const tx = Math.floor(e.cx / T), ty = Math.floor((e.base - 1) / T);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) busy.add(I(tx + dx, ty + dy));
  }
  for (const [bx, by] of GARDEN_BELLS) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) busy.add(I(bx + dx, by + dy));
  const lawn = (x, y) => x >= 2 && x < MW - 2 && y >= 2 && y < 38 && ground[I(x, y)] === 0 && !hs[I(x, y)];
  for (let ty = 2; ty < 38; ty++) for (let tx = 2; tx < MW - 2; tx++) {
    if (busy.has(I(tx, ty)) || !lawn(tx, ty) || !lawn(tx - 1, ty) || !lawn(tx + 1, ty) || !lawn(tx, ty - 1) || !lawn(tx, ty + 1)) continue;
    const h = ((tx * 73856093) ^ (ty * 19349663)) >>> 0;
    if (h % 4) continue;
    placePlant(addEnt, GRASS[(h >>> 3) % GRASS.length], tx, ty, ((h >>> 7) & 1) === 1, ((h >>> 9) % 7) - 3);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) busy.add(I(tx + dx, ty + dy));
  }
}

/* ---------- the garden's five silver bells (Dec 10, game/silver-bells.js) ----------
   Tiles; each bell stands on the tile's lower part and is drawn in depth order like everything else, so the ones behind a
   tree are hidden by it (only the little loop on top may peek out). 'garden:0' … 'garden:4'. */
const GARDEN_BELLS = [
  [4, 6],   // terrace: behind the Christmas tree left of the office door
  [2, 14],  // level 3: in the hen's nook behind the pond (jump over the water)
  [14, 14], // level 3: behind the pine at the top of the path
  [7, 19],  // level 3: behind the right hammock tree
  [14, 26]  // level 2: behind the Christmas tree
];
const SB_BLANK = (() => { const c = document.createElement('canvas'); c.width = 9; c.height = 12; c.pad = 0; return c; })();
const gardenBellAt = i => ({ x: GARDEN_BELLS[i][0] * T + 8, y: GARDEN_BELLS[i][1] * T + 13 });
const gardenTaken = [];
function gardenBells() {
  GARDEN_BELLS.forEach((_, i) => {
    const { x, y } = gardenBellAt(i), e = addEnt(SB_BLANK, x - 5, y - 12, y, 'soft');
    e.after = (cx, cy) => { if (!sbGot('garden:' + i)) sbDraw(ctx, x - cx, y - cy, story.t, i * 1.9); else if (gardenTaken[i] != null) sbPoof(ctx, x - cx, y - 6 - cy, story.t - gardenTaken[i]); };
  });
}
/* every frame while walking in the garden (game/loop.js): walking into a bell picks it up */
function gardenBellTick() {
  sbPrepare();
  if (p.hide || story.cut) return;
  for (let i = 0; i < GARDEN_BELLS.length; i++) {
    const { x, y } = gardenBellAt(i);
    if (Math.abs(p.x - x) < 9 && p.y > y - 12 && p.y < y + 9 && sbCollect('garden:' + i)) gardenTaken[i] = story.t;
  }
}

export { STAIR_LAMPS, buildGarden, enyaq, gardenBellTick, gate, penClosedEnt, penOpenEnt, train };
