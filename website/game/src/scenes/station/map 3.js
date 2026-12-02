/* The station map (Stuttgart Hauptbahnhof). */
import { T } from '../../engine/canvas.js';
import { I, MH, MW, addEnt, beginMap, endMap, fill, ground, hs, interact, solid } from '../../engine/tilemap.js';
import { BENCH, TRAIN_S } from '../garden/sprites.js';
import { CH_DOOR } from '../church/sprites.js';
import { BARR2, BARRV, CONE, DIRT, EXITSIGN, FLAP, JACK, PILLAR, SIGNBLUE, TICKET } from './sprites.js';
import { VISITORS, addWalker } from '../../game/visitors.js';

function buildStation() {
  beginMap(26, 15);
  fill(0, 0, 26, 15, 15); fill(0, 0, 26, 4, 21); fill(0, 11, 26, 1, 10); fill(0, 12, 26, 3, 9);
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) if (ground[I(tx, ty)] === 21 || ground[I(tx, ty)] === 9) hs[I(tx, ty)] = Infinity;
  solid(0, 4, 1, 7, Infinity); solid(25, 4, 1, 7, Infinity);
  [3, 9, 15, 21].forEach(tx => addEnt(PILLAR, tx * T + 1, 2 * T - 26, 5 * T - 1, 'soft'));
  addEnt(FLAP, 12 * T - 20, 10, 4 * T - 2, 'wall'); addEnt(SIGNBLUE, 4 * T, 14, 4 * T - 2, 'wall'); addEnt(SIGNBLUE, 20 * T, 14, 4 * T - 2, 'wall');
  addEnt(EXITSIGN, 1 * T + 2, 18, 4 * T - 2, 'wall'); addEnt(CH_DOOR, 1 * T, 3 * T - 6, 4 * T - 1, 'wall');
  addEnt(TRAIN_S, 3 * T, 162, 14 * T, 'train');
  addEnt(TICKET, 6 * T + 1, 5 * T - 30, 5 * T + 2, 'soft'); hs[I(6, 4)] = Infinity; addEnt(TICKET, 8 * T + 1, 5 * T - 30, 5 * T + 2, 'soft'); hs[I(8, 4)] = Infinity;
  addEnt(BENCH, 12 * T, 9 * T - 14, 9 * T - 1, 'soft'); hs[I(12, 8)] = 8; hs[I(13, 8)] = 8;
  // the building site: gravel, a ring of barriers you have to jump over, and a jackhammer in the middle
  fill(17, 5, 8, 6, 27);
  addEnt(BARR2, 18 * T, 7 * T - 13, 7 * T - 1, 'fence'); addEnt(BARR2, 20 * T, 7 * T - 13, 7 * T - 1, 'fence'); addEnt(BARR2, 22 * T, 7 * T - 13, 7 * T - 1, 'fence'); solid(18, 6, 6, 1, 8);
  addEnt(BARR2, 18 * T, 10 * T - 13, 10 * T - 1, 'fence'); addEnt(BARR2, 20 * T, 10 * T - 13, 10 * T - 1, 'fence'); addEnt(BARR2, 22 * T, 10 * T - 13, 10 * T - 1, 'fence'); solid(18, 9, 6, 1, 8);
  addEnt(BARRV, 18 * T + 4, 7 * T, 9 * T - 1, 'fence'); addEnt(BARRV, 18 * T + 4, 8 * T, 9 * T, 'fence'); solid(18, 7, 1, 2, 8);
  addEnt(BARRV, 23 * T + 4, 7 * T, 9 * T - 1, 'fence'); addEnt(BARRV, 23 * T + 4, 8 * T, 9 * T, 'fence'); solid(23, 7, 1, 2, 8);
  addEnt(DIRT, 20 * T + 6, 8 * T + 6, 9 * T, 'soft'); addEnt(JACK, 21 * T + 10, 8 * T - 18, 8 * T + 10, 'soft'); addEnt(DIRT, 22 * T - 2, 7 * T + 10, 8 * T - 2, 'soft');
  [[17, 5], [24, 5], [17, 10], [24, 10], [16, 8]].forEach(([x, y]) => addEnt(CONE, x * T + 4, y * T + 4, y * T + 14, 'soft'));
  addEnt(SIGNBLUE, 19 * T, 4 * T + 2, 5 * T + 6, 'soft');
  interact.push({ id: 'ticket', x: 6 * T + 16, y: 5 * T + 10, r: 26 });
  interact.push({ id: 'flap', x: 12 * T, y: 4 * T + 14, r: 28 });
  interact.push({ id: 'drill', x: 21 * T + 16, y: 8 * T + 6, r: 14 });
  interact.push({ id: 'leave', x: 2 * T, y: 4 * T + 10, r: 26 });
  const L = { x0: 2 * T, y0: 5 * T + 4, x1: 16 * T, y1: 10 * T + 8 };
  [VISITORS[0], VISITORS[4], VISITORS[2]].forEach((set, i) => addWalker(set, (5 + i * 4) * T, (6 + i * 1.3) * T, L));
  return endMap('station', { x: 4 * T, y: 8 * T, dir: 'r' });
}

export { buildStation };
