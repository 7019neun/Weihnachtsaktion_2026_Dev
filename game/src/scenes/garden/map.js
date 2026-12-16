/* The garden map. */
import { T, VH, VW, ctx } from '../../engine/canvas.js';
import { buildAtmos, drawAtmos, drawAtmosGL, gpu } from './atmos.js';
import { Emitter } from '../../engine/fx/Emitter.js';
import { SMOKE_RAMP } from '../../engine/fx/pixels.js';
import { Light, LightSet } from '../../engine/gfx/LightSet.js';
import { Vehicle } from '../../engine/world/Vehicle.js';
import { Hen } from '../../game/objects/Hen.js';
import { Cat } from '../../game/objects/Cat.js';
import { Dome } from './Dome.js';
import { RM } from '../../engine/i18n.js';
import { mk } from '../../engine/gfx.js';
import { I, MH, MW, actors, addEnt, beginMap, endMap, ents, fill, ground, hs, interact, solid } from '../../engine/tilemap.js';
import { tree } from '../../sprites/objects.js';
import { HOUSE_SIGN } from '../../sprites/house-data.js';
import { BIG_PINE, GRASS, HAMMOCK_TREES, POTTED, UNDER, XMAS_HALF, placeBush, placePlant, placeXmas } from '../../sprites/trees.js';
import { HOUSE_GLOWS, penFence, penFenceV, penGateOpen, penGateShut } from './sprites.js';
import { BENCH, CAT_DARK, ENYAQ, GARAGE1, GARAGE2, GATE_C, GIFT1, GIFT2, CHIMNEY, GARDEN_DOOR, HOUSE_WALL_Y, snowPatch, HAMMOCK, HOUSE_TOP, HOUSE_X, HAMMOCK_CLOTH, HENHOUSE, LAMP, LIE, MOUNDS, OFFICE, PERCH_Y, REEDS, ROOST, ROOST_TOP, ROOST_X, SLOT_X, SNOWMAN, TRAIN_S, mkFence, mkFenceV } from './sprites.js';
import { p } from '../../game/player.js';
import { teamFrames } from '../../sprites/team.js';
import { DOME_PAL } from '../office/map.js';
import { drawRoostExtras } from './finale.js';
import { story } from '../../game/state.js';
import { sbCollect, sbDraw, sbGot, sbPoof, sbPrepare } from '../../game/silver-bells.js';

/* (Dec 15/16) smoke from the house's chimney, made of single pixels (engine/fx/Emitter.js): a steady stream from the flue pipe plus a
   puff now and then, rising and drifting right; the pixels start big and white and thin out small and grey as the smoke spreads.
   Drawn right after the house. None with reduced motion. */
const CHIMNEY_SMOKE = new Emitter({ max: 520, life: [3.2, 4.6], vx: [-2, 4], vy: [-16, -10], wind: 5, sway: 2.5, swayF: 1.1, drag: 0.12, diffuse: 9,
  spread: 1.2, s0: [3, 4.4], s1: [0, 1.4], fadeIn: 0.06, fadeOut: 0.45, ramp: SMOKE_RAMP });
let chimneyPuff = 0;
function chimneyEmit(dt) {
  CHIMNEY_SMOKE.stream(CHIMNEY.x + 2, CHIMNEY.y - 3, 70, dt);
  chimneyPuff -= dt; if (chimneyPuff <= 0) { chimneyPuff = 0.5 + Math.random() * 0.4; CHIMNEY_SMOKE.puff(CHIMNEY.x + 2, CHIMNEY.y - 4, 26); }
}
function chimneySmoke(cx, cy) {
  if (gpu()) return;   // (Dec 16) with WebGL2 the chimney's smoke is a baked 3D plume in the GPU's air (engine/fx/volume-fog.js)
  const dt = CHIMNEY_SMOKE.tick();
  if (!RM) chimneyEmit(dt);
  CHIMNEY_SMOKE.step(dt);
  CHIMNEY_SMOKE.drawAt(cx, cy);
}

/* ---------- the garden ---------- */
let enyaq = null, gate = null, train = null, roostEnt = null, penOpenEnt = null, penClosedEnt = null;
/* (Dec 15) the lanterns beside the three flights of stairs: the middle of their glass, lit in the dark night (game/effects.js) */
const STAIR_LAMPS = [];
/* (Dec 15) the house's lit windows, in the map's coordinates: their glow at night like the lanterns' (game/effects.js) */
const HOUSE_LIGHTS = [];

function buildGarden() {
  beginMap(22, 44);
  // forest frame: top two rows, the left and right columns beside all four terraces, and the bottom edge
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) {
    const frame = ty < 2 || ty === 43 || ((tx < 2 || tx >= 20) && ty < 38);
    if (frame) { ground[I(tx, ty)] = 3; hs[I(tx, ty)] = Infinity; }
  }
  // the hill: three stone retaining walls, each with a flight of stairs on the right
  [10, 22, 34].forEach(r0 => { // (Dec 15) the top wall one row higher (was 11): a shallower terrace in front of the house
    fill(2, r0, 18, 3, 12); solid(2, r0, 18, 3, Infinity);
    fill(17, r0, 2, 3, 13); solid(17, r0, 2, 3, 0);
    [16, 19].forEach(lx => { addEnt(LAMP, lx * T + 5, r0 * T + 6 - 26, r0 * T + 6, 'fence'); STAIR_LAMPS.push({ x: lx * T + 5 + 3.5, y: r0 * T + 6 - 26 + 5.5 }); });
    // (Dec 14) the pots on the walls: Nico's plants in terracotta pots (sprites/trees.js), a different one on each spot
    [3, 6, 10, 13].forEach((px0, i) => { const t = POTTED[(i + r0) % POTTED.length]; addEnt(t.spr, px0 * T + 8 + (i % 2) - Math.round(t.w / 2), r0 * T + 6 - t.h, r0 * T + 6, 'fence'); });
  });
  // ground: terrace pavers on level 4, paths on the others
  fill(2, 8, 18, 2, 14);
  fill(17, 13, 2, 9, 1); fill(7, 18, 10, 1, 1);
  fill(17, 25, 2, 9, 1); fill(10, 29, 7, 1, 1);
  // level 1 is only the platform: the wall runs on down to the sidewalk, and the front gate stands at the foot of the stairs
  fill(2, 37, 18, 1, 12); solid(2, 37, 18, 1, Infinity); fill(17, 37, 2, 1, 13); solid(17, 37, 2, 1, 0);
  fill(0, 38, MW, 1, 16); fill(0, 39, MW, 1, 18);
  // level 1: tracks, platform and the front gate
  fill(0, 40, MW, 1, 10); fill(0, 41, MW, 2, 9); solid(0, 41, MW, 2, Infinity);
  for (let tx = 0; tx < MW; tx++) { tree(tx, 1); placeBush(addEnt, tx, 43); } // (Dec 14) Nico's bushes (sprites/trees.js)
  for (let ty = -2; ty <= 0; ty++) for (let tx = 0; tx < MW; tx++) tree(tx, ty, undefined, true); // (Dec 15) more forest up to above the map's top edge (the camera pans up to the chimney)
  for (let ty = 2; ty < 38; ty++) {
    tree(0, ty); tree(MW - 1, ty);
    if (ty % 2) { tree(1, ty); tree(MW - 2, ty); }
  }
  addEnt(GARAGE2, 4 * T, 38 * T - 46, 38 * T - 1, 'fence'); addEnt(GARAGE1, 4 * T + 76 + 10, 38 * T - 46, 38 * T - 1, 'fence');
  gate = addEnt(GATE_C, 17 * T, 37 * T - 2, 38 * T, 'fence'); solid(17, 37, 2, 1, Infinity);
  // car, the white Skoda car, parked on the pavement beside the gate (needed again in a later level)
  enyaq = addEnt(ENYAQ, 12 * T + 3, 38 * T - 19, 38 * T + 14, 'car', undefined, Vehicle); enyaq.name = 'Car'; /* players see 'car' / 'Auto', not the model name */ solid(12, 38, 5, 1, Infinity);
  // the Stadtbahn that brings the player in
  train = addEnt(TRAIN_S, MW * T + 24, 39 * T, 39 * T + 54, 'train', undefined, Vehicle); train.clip = true;

  // level 2: the hen pen with the roost, and the yard beside it
  // (Dec 15) Nico's new fence (fence_set_3): the runs along x with their corner posts on the side runs' lines, the sides seen from
  // the side; collision as before
  const vx = x => x * T + 8 - 3;                                                    // a side run's posts centred on the tile
  { const FP = penFence(7 * T); [27, 32].forEach(r => addEnt(FP, 2 * T + 8 - FP.half, r * T - FP.height + 1, r * T, 'fence')); }
  solid(2, 26, 8, 1, Infinity); solid(2, 31, 8, 1, Infinity);
  // the side runs: Nico's side piece repeated close together, from corner post to corner post (feet on 27 and 32); the east side with
  // the gate: the side run up to the hinge post (foot on 28), the gate shut edge-on above its latch post (foot 35 px further down, so
  // the gate's edge reaches back to the hinge post), the side run on from the latch post
  const HINGE = 28 * T, LATCH = HINGE + 35;
  const sideRun = (x, y0, y1) => { const V = penFenceV(y0, y1), sx = vx(x) + 1, e = addEnt(V.spr, sx, V.top, y1 - 1, 'fence');
    e.shadows = V.feet.map(f => ({ spr: V.post, x: sx, top: f - V.post.height, base: f, cx: sx + (V.post.width >> 1) })); }; // (Dec 15) each post casts its own shadow (game/effects.js)
  sideRun(2, 27 * T, 32 * T); solid(2, 26, 1, 6, Infinity);
  sideRun(9, 27 * T, HINGE); sideRun(9, LATCH, 32 * T); solid(9, 26, 1, 2, Infinity); solid(9, 30, 1, 2, Infinity);
  fill(3, 27, 6, 4, 5);
  addEnt(HENHOUSE, 3 * T + 2, 28 * T - 18, 29 * T - 2, 'soft'); solid(3, 27, 3, 2, Infinity);
  roostEnt = addEnt(ROOST, ROOST_X, ROOST_TOP, ROOST_TOP + 12, 'fence', ROOST_X + 48); roostEnt.after = (cx, cy) => drawRoostExtras(cx, cy); solid(3, 30, 6, 1, Infinity);
  { const O = penGateOpen(), C = penGateShut();                                    // (Dec 15) the pen's gate (east side, rows 28-29), Nico's pieces
    penOpenEnt = addEnt(O, vx(9) - 1, HINGE - O.height, HINGE + 1, 'fence');          // swung wide open into the yard: its front, the log on its right too
    penClosedEnt = addEnt(C, vx(9) + 1, LATCH - C.height, 32 * T, 'fence'); penClosedEnt.hidden = true; } // ...and shut: edge-on, over the latch post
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
  // (Dec 15) Nico's new house (2x): in the middle, its walls ending on the grass right behind the pavement (y 138), the chimney above the
  // map's top edge. Sorted from row 9 on, so you stand in front of it on terrace row 9; rows 2..8 under its walls (tiles 5..16) are solid
  const house = addEnt(OFFICE, HOUSE_X, HOUSE_TOP, 9 * T, 'house', HOUSE_X + Math.round(OFFICE.width / 2)); solid(5, 2, 12, 7, Infinity);
  house.hBase = HOUSE_WALL_Y; // (Dec 16) its walls stand on 138 (the fog's height map); 9 * T is only where it sorts
  house.after = chimneySmoke;
  HOUSE_LIGHTS.length = 0; HOUSE_GLOWS.forEach(L => HOUSE_LIGHTS.push({ ...L, x: HOUSE_X + L.x, y: HOUSE_TOP + L.y }));
  // (Dec 15) snow blown onto the pavers around the house: [x, y (its middle, px), w, h]
  [[76, 150, 24, 9], [62, 155, 14, 5], [100, 155, 12, 4], [248, 155, 16, 5], [276, 148, 20, 9], [294, 154, 12, 5], [268, 136, 16, 7], [80, 136, 14, 6], [302, 140, 10, 5], [132, 156, 8, 3], [228, 157, 7, 3]]
    .forEach(([x, y, w, h], i) => { const s = snowPatch(w, h, i * 1.7 + 0.4); addEnt(s, x - (w >> 1), y - (h >> 1), y, 'decal'); });
  // the right tree on the lawn beside the house; (Dec 15) the left one right in front of the house, next to the KE nameplate (left of it),
  // standing in the snow at the foot of the wall: no collision there, row 9 in front of the house is the only way along the terrace
  placeXmas(addEnt, XMAS_HALF, 18 * T + 8, 9 * T, true); hs[I(18, 8)] = Infinity;
  { const sx = HOUSE_X + HOUSE_SIGN[0], tx = sx - Math.round(XMAS_HALF.w / 2) + 4; placeXmas(addEnt, XMAS_HALF, tx, HOUSE_WALL_Y + 12, false); // its branches just reach the sign
    addEnt(GIFT1, tx - 22, HOUSE_WALL_Y + 14 - GIFT1.height, HOUSE_WALL_Y + 14, 'soft', tx - 16); } // its present
  addEnt(GIFT2, 19 * T + 4, 9 * T - GIFT2.height + 2, 9 * T, 'soft', 19 * T + 8); // (Dec 14) one present under each tree

  // a little pond in the north-west corner of level 3 curls around a grassy nook where a hen is sitting: jump over the water
  [[4, 14], [4, 15], [4, 16], [5, 16], [3, 16], [2, 16], [3, 17], [4, 17], [5, 17]].forEach(([x, y]) => { ground[I(x, y)] = 20; hs[I(x, y)] = 7; });
  [[2, 18], [6, 17]].forEach(([x, y]) => addEnt(REEDS, x * T + 3, (y + 1) * T - 17, (y + 1) * T - 1, 'soft'));
  // a few snow piles heaped on the grass
  [[5, 33], [14, 32], [16, 27], [4, 19], [9, 21], [15, 19], [8, 19], [13, 18], [10, 10], [3, 12], [2, 29]].forEach(([x, y], i) => {
    if (ground[I(x, y)] !== 0 || hs[I(x, y)] || x < 2 || x > 19) return;
    if (interact.some(it => it.x != null && Math.hypot(it.x - (x * T + 8), it.y - (y * T + 8)) < 20)) return;
    const m = MOUNDS[i % 3]; addEnt(m, x * T + (16 - m.width + 2) / 2 | 0, (y + 1) * T - m.height + 2, (y + 1) * T, 'soft'); // no collision: you walk through snow piles
  });

  // hens: seven homes. Four of them end up on the roost (see below), three stay loose on levels 3 and 4.
  const HOMES = [[70, 140, 40, 118, 110, 166], [150, 414, 56, 409, 262, 420], [200, 264, 170, 240, 232, 290], [48, 242, 36, 230, 58, 250], [216, 148, 196, 134, 250, 168], [262, 300, 236, 284, 290, 336], [54, 108, 38, 64, 72, 140]]; // (Dec 15) id 6: on the lawn left of the house (was behind it, at 250, 80)
  HOMES.forEach(([x, y, x0, y0, x1, y1], i) => actors.push(new Hen({ id: i, x, y, dir: i % 2 ? 'r' : 'l', leash: { x0, y0, x1, y1 }, pecking: false, t: Math.random() * 2, wait: Math.random() * 2, tx: null, ty: null, petted: false, freeze: 0, st: 'loose', lift: 0, flee: 0, fcd: 0, slot: -1 })));
  // four hens are already on the roost in the pen (slots 0-3); the other three stay loose: one in the nook behind the pond (id 3), one on level 3 (id 1) and one on the office terrace, on the lawn left of the house (id 6)
  [0, 2, 4, 5].forEach((id, k) => { const h = actors.find(a => a.kind === 'hen' && a.id === id); Object.assign(h, { st: 'perched', slot: k, x: SLOT_X[k], y: PERCH_Y, dir: k % 2 ? 'r' : 'l', lift: 0, petted: true, tx: null, ty: null }); });
  // behaviours of the three loose hens: id 3 (pond nook) is unchanged; id 6 (office terrace) is skittish and only lets you creep up slowly ('creep'); id 1 runs along the narrow strip between the pen and the top wall of level 2 and can only be caught by sprinting after her ('chase')
  actors.find(a => a.kind === 'hen' && a.id === 6).mode = 'creep';
  actors.find(a => a.kind === 'hen' && a.id === 1).mode = 'chase';
  // the garden cat lives on level 3
  const gcat = new Cat({ set: CAT_DARK, x: 12 * T + 8, y: 19 * T, dir: 'l', state: 'sit', t: Math.random() * 5, wait: 2, tx: null, ty: null, react: 0, freeze: 0, leash: { x0: 8 * T, x1: 15 * T, y0: 14 * T + 10, y1: 21 * T - 2 } });
  actors.push(gcat);
  // things you can use
  interact.push({ id: 'cat', ref: gcat, r: 20 });
  interact.push({ id: 'gate', x: 18 * T, y: 38 * T + 4, r: 30 });
  interact.push({ id: 'garage', x: 4 * T + 76 + 10 + 20, y: 38 * T + 6, r: 20 }); // the small garage (part_j.js)
  interact.push({ id: 'enyaq', x: 14 * T + 8, y: 39 * T + 10, r: 26 }); // the car: replay the drive (part_j.js)
  interact.push({ id: 'door', x: GARDEN_DOOR.x, y: GARDEN_DOOR.y, r: 24 });
  // Dome, smoking by the office until the meeting (scenes/garden/Dome.js). (Dec 15) Right of the door, in front of the
  // lower right window, in the snow at the foot of the wall (its tile is the house's already, so the walkway in front stays free);
  // keyAdd: drawn in front of the house (sorted from y 144)
  { const win = HOUSE_LIGHTS.reduce((a, b) => (b.y > a.y || (b.y === a.y && b.x > a.x) ? b : a)), x = Math.round(win.x + win.w / 2), y = HOUSE_WALL_Y + 4;
    const dome = new Dome({ team: 'dome', x, y, dir: 'd', home: 'd', set: teamFrames('dome', DOME_PAL), keyAdd: 9 * T + 1 - y, t: 0, smoke: 0.5, tile: I(x / T | 0, y / T | 0) }); // (Dec 15) by the house's right corner, off the walkway
    dome.hs0 = hs[dome.tile]; hs[dome.tile] = Infinity; actors.push(dome); interact.push({ id: 'npc', ref: dome, r: 24 }); }
  interact.push({ id: 'pengate', x: 9 * T + 8, y: 29 * T, r: 24 });
  interact.push({ id: 'roost', x: 6 * T + 8, y: 29 * T + 8, r: 56 });
  interact.push({ id: 'snowman', x: 9 * T + 8, y: 17 * T + 8, r: 20 });
  actors.filter(a => a.kind === 'hen').forEach(a => interact.push({ id: 'hen', ref: a, r: 20 }));
  gardenBells();
  forestEdge(); lawnPlants();
  const m = endMap('garden', { x: 11 * T, y: 40 * T + 13, dir: 'u' });
  // (Dec 15) the forest floor above the map's top edge (48 px), for when the camera pans up to the chimney: the top rows' ground, repeated
  { const [c, g] = mk(m.world.width, 48); for (let y = 48 - 32; y > -32; y -= 32) g.drawImage(m.world, 0, 0, m.world.width, 32, 0, y, m.world.width, 32); m.above = c; }
  // (Dec 16) the opening scene's mist: clouds and haze made now, ground fog live (scenes/garden/atmos.js)
  // (Dec 16) the garden's lights (engine/gfx/LightSet.js), read by the night, the glow and the GPU fog: the stair lanterns' glass
  // and the house's lit windows, on the ground (x, y) at their height (z); a window keeps its rectangle and glow sprites (rect)
  m.lights = new LightSet();
  STAIR_LAMPS.forEach(L => m.lights.add(new Light({ kind: 'lantern', x: L.x, y: L.y + 20.5, z: 20.5, R: 44, col: [0.95, 0.68, 0.30] })));
  HOUSE_LIGHTS.forEach(W => m.lights.add(new Light({ kind: 'window', x: W.x + W.w / 2, y: HOUSE_WALL_Y + 3, z: HOUSE_WALL_Y - (W.y + W.h / 2), R: Math.max(W.w, W.h) * 0.6 + 26, col: [0.62, 0.45, 0.20], rect: W })));
  // the height map (engine/world/HeightMap.js) the fog, the smoke and the snow use; the air (scenes/garden/atmos.js)
  m.heights = buildAtmos(MW * T, MH * T, m.ents, m.lights, { x: CHIMNEY.x + 2, y: HOUSE_WALL_Y, z: HOUSE_WALL_Y - (CHIMNEY.y - 3) });
  m.onAir = (cx, cy) => drawAtmos(cx, cy, VW, VH); m.afterNight = drawAtmosGL;
  if (!gpu() && !RM && !CHIMNEY_SMOKE.n) CHIMNEY_SMOKE.prewarm(4, chimneyEmit); // (Dec 16) without WebGL2: the pixel smoke, already going when you arrive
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
  [3, 7],   // terrace: on the lawn left of the house (Dec 15; was behind the Christmas tree left of the office door)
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

export { buildGarden, enyaq, gardenBellTick, gate, penClosedEnt, penOpenEnt, train };
