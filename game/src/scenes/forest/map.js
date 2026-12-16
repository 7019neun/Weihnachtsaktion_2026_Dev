/* The forest map. */
import { Bird } from '../../game/objects/Bird.js';
import { T } from '../../engine/canvas.js';
import { I, MH, MW, actors, addEnt, beginMap, endMap, fill, ground, hs, interact } from '../../engine/tilemap.js';
import { tree } from '../../sprites/objects.js';
import { MOUNDS } from '../garden/sprites.js';
import { placeBush } from '../../sprites/trees.js';
import { WALDSIGN } from '../station/sprites.js';
import { LOGS, ROCKS, STUMP } from './sprites.js';

function buildForest() {
  beginMap(26, 20);
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) { if (ty < 2 || ty >= 18 || tx < 2 || tx >= 24) { ground[I(tx, ty)] = 3; hs[I(tx, ty)] = Infinity; } }
  fill(3, 18, 2, 2, 1); [[3, 18], [4, 18], [3, 19], [4, 19]].forEach(([x, y]) => { hs[I(x, y)] = 0; });
  fill(3, 13, 2, 5, 1); fill(3, 12, 9, 2, 1); fill(11, 9, 8, 2, 1); fill(11, 10, 2, 3, 1);
  for (let tx = 0; tx < MW; tx++) { if (!(tx === 3 || tx === 4)) { tree(tx, 1); tree(tx, 19, 1); } }
  for (let ty = 2; ty < 19; ty++) { tree(0, ty); tree(MW - 1, ty); if (ty % 2) { tree(1, ty); tree(MW - 2, ty); } }
  [[6, 5], [7, 8], [5, 9], [13, 3], [19, 4], [21, 7], [22, 12], [20, 15], [16, 16], [11, 16], [8, 16], [7, 3], [4, 4], [12, 5], [14, 4], [20, 9], [22, 4], [18, 17], [14, 17], [6, 17], [8, 9], [14, 8], [5, 11], [21, 13], [9, 14], [16, 14]].forEach(([x, y], i) => { if (!hs[I(x, y)]) tree(x, y, i % 3); });
  [[9, 11], [19, 10], [14, 14], [6, 14], [18, 14]].forEach(([x, y]) => { if (!hs[I(x, y)] && ground[I(x, y)] === 0) { placeBush(addEnt, x, y); hs[I(x, y)] = Infinity; } });
  [[9, 4, 0], [20, 12, 1]].forEach(([x, y, k]) => { addEnt(ROCKS[k], x * T, (y + 1) * T - 11, (y + 1) * T, 'soft'); hs[I(x, y)] = Infinity; });
  addEnt(LOGS, 21 * T - 4, 5 * T + 4, 5 * T + 15, 'soft'); hs[I(20, 5)] = 7; hs[I(21, 5)] = 7;
  addEnt(WALDSIGN, 5 * T + 4, 17 * T - 12, 17 * T + 2, 'soft');
  const PERCH = [[9, 7], [16, 7], [10, 11], [17, 11]].map(([tx, ty]) => {
    addEnt(STUMP, tx * T + 1, (ty + 1) * T - 12, (ty + 1) * T, 'soft'); hs[I(tx, ty)] = Infinity;
    return { x: tx * T + 8, y: ty * T + 7 };
  });
  const bird = new Bird({ perches: PERCH, pi: 1, x: PERCH[1].x, y: PERCH[1].y, st: 'perch', t: 0, dir: 'l', flee: 0, sing: 0, hop: null, lift: 0, nextSing: 0.5 });
  actors.push(bird); interact.push({ id: 'bird', ref: bird, r: 24 });
  interact.push({ id: 'leave', x: 4 * T, y: 19 * T, r: 28 });
  [[7, 15], [13, 17], [15, 4], [22, 17], [3, 6]].forEach(([x, y], i) => { if (ground[I(x, y)] === 0 && !hs[I(x, y)]) { const m = MOUNDS[i % 3]; addEnt(m, x * T + (16 - m.width + 2) / 2 | 0, (y + 1) * T - m.height + 2, (y + 1) * T, 'soft'); hs[I(x, y)] = Infinity; } });
  return endMap('forest', { x: 4 * T, y: 16 * T, dir: 'u' });
}

export { buildForest };
