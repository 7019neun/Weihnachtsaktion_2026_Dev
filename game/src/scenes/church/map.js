/* The church map. */
import { Cat } from '../../game/objects/Cat.js';
import { T } from '../../engine/canvas.js';
import { I, MH, MW, actors, addEnt, beginMap, endMap, fill, ground, hs, interact, solid } from '../../engine/tilemap.js';
import { CAT_LIGHT, PLANT } from '../garden/sprites.js';
import { XMAS_HALF, placeXmas } from '../../sprites/trees.js';
import { ALTAR, CANDLE, CH_DOOR, GLASS, PEW, ROPE } from './sprites.js';

function buildChurch() {
  beginMap(20, 17);
  fill(0, 0, 20, 17, 22); fill(0, 0, 20, 4, 21); fill(0, 15, 20, 2, 21); fill(0, 4, 1, 11, 21); fill(19, 4, 1, 11, 21); fill(9, 4, 2, 11, 26);
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) if (ground[I(tx, ty)] === 21) hs[I(tx, ty)] = Infinity;
  [48, 96, 160, 224, 272].forEach(cx => addEnt(GLASS, cx - 12, 8, 4 * T - 2, 'wall'));
  addEnt(ALTAR, 10 * T - 26, 6 * T - 32, 6 * T - 4, 'soft'); solid(8, 5, 4, 1, Infinity);
  placeXmas(addEnt, XMAS_HALF, 6 * T + 8, 6 * T); hs[I(6, 5)] = Infinity; placeXmas(addEnt, XMAS_HALF, 13 * T + 8, 6 * T, true); hs[I(13, 5)] = Infinity; // (Dec 14) Nico's tree
  addEnt(CANDLE, 7 * T + 4, 6 * T - 20, 6 * T - 2, 'soft'); addEnt(CANDLE, 12 * T + 4, 6 * T - 20, 6 * T - 2, 'soft');
  [8, 10, 12].forEach(ty => { addEnt(PEW, 5 * T, (ty + 1) * T - 15, (ty + 1) * T - 1, 'soft'); solid(5, ty, 4, 1, 8); addEnt(PEW, 11 * T, (ty + 1) * T - 15, (ty + 1) * T - 1, 'soft'); solid(11, ty, 4, 1, 8); });
  addEnt(ROPE, 17 * T + 4, 12, 6 * T + 6, 'soft');
  addEnt(CH_DOOR, 10 * T - 17, 15 * T - 10, 15 * T - 1, 'wall');
  [[2, 6], [2, 13], [17, 13], [16, 6]].forEach(([x, y]) => { addEnt(PLANT, x * T + 1, (y + 1) * T - 22, (y + 1) * T, 'soft'); hs[I(x, y)] = Infinity; });
  const ccat = new Cat({ set: CAT_LIGHT, x: 16 * T + 4, y: 10 * T + 6, dir: 'l', state: 'sit', t: Math.random() * 5, wait: 2, tx: null, ty: null, react: 0, freeze: 0, leash: { x0: 15 * T + 8, x1: 18 * T, y0: 7 * T, y1: 14 * T } });
  actors.push(ccat); interact.push({ id: 'cat', ref: ccat, r: 20 });
  interact.push({ id: 'rope', x: 17 * T + 8, y: 6 * T + 14, r: 26 });
  interact.push({ id: 'altar', x: 10 * T, y: 7 * T + 4, r: 28 });
  interact.push({ id: 'leave', x: 10 * T, y: 15 * T + 2, r: 22 });
  return endMap('church', { x: 10 * T, y: 13 * T + 8, dir: 'u' });
}

export { buildChurch };
