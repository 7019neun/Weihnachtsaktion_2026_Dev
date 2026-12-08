/* The studio map. */
import { T } from '../../engine/canvas.js';
import { I, MH, MW, addEnt, beginMap, endMap, fill, ground, hs, interact, solid } from '../../engine/tilemap.js';
import { CHAIR, PLANT, SHELF } from '../garden/sprites.js';
import { CH_DOOR } from '../church/sprites.js';
import { DESKPC, GOLD, MIC, SOFA, SPK } from './sprites.js';
import { deskWorker, mkTeam } from '../office/map.js';

/* two colleagues at their own desks (Dec 8), see OFFICE_NPCS in scenes/office/map.js */
const STUDIO_NPCS = [
  { name: 'studio1', desk: [1, 10], pal: mkTeam({ style: 'beanie', hat: '#f0d98a', band: '#5a4a6a', hair: '#6a4a3e', shirt: '#4a6a9a', stripe: '#f6ecd9', arm: '#4a6a9a', pants: '#2f2f3f', scarf: '#f0b26a' }) },
  { name: 'studio2', desk: [14, 6], pal: mkTeam({ style: 'cap', hat: '#2f2f3f', band: '#e8707c', hair: '#2f2f2f', skin: '#c99a7a', shirt: '#b0506a', stripe: '#f6ecd9', arm: '#b0506a', pants: '#3a3a4a', scarf: '#7f9cc8' }) }
];

function buildStudio() {
  beginMap(18, 14);
  fill(0, 0, 18, 14, 23); fill(0, 0, 18, 4, 24); fill(0, 13, 18, 1, 24); fill(0, 4, 1, 9, 24); fill(17, 4, 1, 9, 24); fill(4, 7, 10, 5, 8);
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) if (ground[I(tx, ty)] === 24) hs[I(tx, ty)] = Infinity;
  addEnt(SHELF, 2 * T + 4, 18, 44, 'wall'); addEnt(SHELF, 13 * T - 4, 18, 44, 'wall'); addEnt(GOLD, 8 * T - 8 - 20, 14, 38, 'wall'); addEnt(GOLD, 10 * T + 10, 14, 38, 'wall');
  addEnt(DESKPC, 9 * T - 40, 3 * T + 10, 6 * T - 1, 'soft'); solid(6, 4, 6, 2, Infinity);
  addEnt(SPK, 5 * T - 6, 4 * T + 6, 6 * T - 6, 'soft'); addEnt(SPK, 12 * T + 8, 4 * T + 6, 6 * T - 6, 'soft'); hs[I(5, 5)] = Infinity; hs[I(12, 5)] = Infinity;
  addEnt(CHAIR, 9 * T - 5, 7 * T - 4, 7 * T + 4, 'soft', 9 * T);
  addEnt(SOFA, 13 * T, 11 * T - 6, 11 * T + 4, 'soft'); solid(13, 10, 3, 1, Infinity);
  addEnt(MIC, 2 * T + 4, 9 * T - 22, 9 * T + 4, 'soft'); hs[I(2, 8)] = Infinity;
  [[1, 4], [16, 8]].forEach(([x, y]) => { addEnt(PLANT, x * T + 1, (y + 1) * T - 22, (y + 1) * T, 'soft'); hs[I(x, y)] = Infinity; });
  addEnt(CH_DOOR, 9 * T - 17 + 8, 13 * T - 14, 13 * T - 1, 'wall');
  STUDIO_NPCS.forEach(o => deskWorker(o, true));
  interact.push({ id: 'pc', x: 9 * T, y: 6 * T + 10, r: 30 });
  interact.push({ id: 'leave', x: 9 * T, y: 13 * T + 2, r: 28 });
  return endMap('studio', { x: 9 * T, y: 12 * T, dir: 'u' });
}

export { buildStudio };
