/* The christmas market map. */
import { Person } from '../../game/objects/NPC.js';
import { T } from '../../engine/canvas.js';
import { buildFrames, mkPal } from '../../sprites/player.js';
import { actors, addEnt, beginMap, endMap, fill, interact, solid } from '../../engine/tilemap.js';
import { tree } from '../../sprites/objects.js';
import { LAMP } from '../garden/sprites.js';
import { BARREL, FACADES, PODIUM, STALLS, TRUMPET } from './sprites.js';
import { XMAS_FULL, placeXmas } from '../../sprites/trees.js';
import { Light, LightSet } from '../../engine/gfx/LightSet.js';
import { VISITORS, addWalker } from '../../game/visitors.js';

function buildMarket() {
  beginMap(24, 18);
  fill(0, 0, 24, 18, 25); solid(0, 0, 24, 5, Infinity); solid(0, 5, 1, 13, Infinity); solid(23, 5, 1, 13, Infinity); solid(0, 17, 11, 1, Infinity); solid(13, 17, 11, 1, Infinity);
  FACADES.forEach((f, i) => addEnt(f, i * 64, 0, 5 * T - 1, 'house'));
  for (let ty = 6; ty < 17; ty += 3) { tree(0, ty, ty % 2); tree(23, ty, (ty + 1) % 2); }
  placeXmas(addEnt, XMAS_FULL, 12 * T, 9 * T); solid(11, 8, 2, 1, Infinity);
  [['ginger', 2], ['wine', 6]].forEach(([k, tx]) => { addEnt(STALLS[k], tx * T, 8 * T - 42, 8 * T - 1, 'soft'); solid(tx, 7, 3, 1, Infinity); });
  [['wood', 15], ['nuts', 19]].forEach(([k, tx]) => { addEnt(STALLS[k], tx * T, 8 * T - 42, 8 * T - 1, 'soft'); solid(tx, 7, 3, 1, Infinity); });
  addEnt(STALLS.wine, 3 * T, 14 * T - 42, 14 * T - 1, 'soft'); solid(3, 13, 3, 1, Infinity);
  addEnt(STALLS.ginger, 18 * T, 14 * T - 42, 14 * T - 1, 'soft'); solid(18, 13, 3, 1, Infinity);
  [[1, 13], [9, 14], [14, 14], [22, 13]].forEach(([x, y]) => addEnt(BARREL, x * T + 3, (y + 1) * T - 13, (y + 1) * T - 1, 'soft'));
  LAMP_TILES.forEach(([x, y]) => addEnt(LAMP, x * T + 5, (y + 1) * T - 26, (y + 1) * T - 3, 'fence'));
  addEnt(PODIUM, 12 * T - 14, 12 * T - 9, 12 * T - 12, 'soft');
  const trump = new Person({ team: 'trumpeter', x: 12 * T, y: 12 * T - 8, dir: 'l', sit: false, set: buildFrames(TRUMPETER_PAL), keyAdd: 0 });
  actors.push(trump); addEnt(TRUMPET, 12 * T - 17, 12 * T - 24, 12 * T - 4, 'fence');
  interact.push({ id: 'trumpet', x: 12 * T, y: 12 * T + 8, r: 30 });
  [[5, 9, 'stallA'], [8, 9, 'stallB']].forEach(() => {});
  interact.push({ id: 'stall1', x: 3 * T + 24, y: 8 * T + 6, r: 24 }, { id: 'stall2', x: 7 * T + 24, y: 8 * T + 6, r: 24 }, { id: 'stall3', x: 16 * T + 24, y: 8 * T + 6, r: 24 }, { id: 'stall4', x: 20 * T + 24, y: 8 * T + 6, r: 24 });
  interact.push({ id: 'leave', x: 12 * T, y: 17 * T, r: 24 });
  const L = { x0: 2 * T, y0: 9 * T + 4, x1: 22 * T, y1: 16 * T };
  VISITORS.forEach((set, i) => addWalker(set, (4 + i * 3.4) * T, (10 + (i % 3) * 2) * T, L));
  const m = endMap('market', { x: 12 * T, y: 15 * T + 8, dir: 'u' });
  // (Dec 16) its lights (engine/gfx/LightSet.js): the lanterns' glass, 20.5 px above where they stand
  m.lights = new LightSet();
  LAMP_TILES.forEach(([x, y]) => m.lights.add(new Light({ kind: 'lantern', x: x * T + 5 + 3.5, y: (y + 1) * T - 26 + 5.5 + 20.5, z: 20.5, R: 44, col: [0.95, 0.68, 0.30] })));
  return m;
}

/* the trumpeter by his stage (Dec 16: his look, in one place) */
const TRUMPETER_PAL = mkPal({ style: 'beanie', hat: '#b0303c', band: '#f6ecd9', pom: '#f6ecd9', hair: '#3f2f2f', shirt: '#2f4a7a', stripe: '#f2c744', arm: '#2f4a7a', pants: '#25232e', scarf: '#f2c744' });
/* the lanterns (tiles), and (Dec 16) the centres of their glass: they glow like the garden's stair lanterns (game/effects.js) */
const LAMP_TILES = [[1, 6], [22, 6], [9, 10], [14, 10], [10, 16], [13, 16]];
export { TRUMPETER_PAL, buildMarket };
