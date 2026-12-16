/* The studio map. */
import { Swobi } from './Swobi.js';
import { T } from '../../engine/canvas.js';
import { I, MH, MW, actors, addEnt, beginMap, endMap, fill, ground, hs, interact, solid } from '../../engine/tilemap.js';
import { CHAIR, PLANT, SHELF } from '../garden/sprites.js';
import { CH_DOOR } from '../church/sprites.js';
import { DESKPC, GOLD, MIC, SOFA, SPK } from './sprites.js';
import { studioFx } from './fx.js';
import { DOME_PAL, deskWorker, mkTeam } from '../office/map.js';
import { teamFrames } from '../../sprites/team.js';

/* Dome at his own desk (Dec 9: was a placeholder colleague, the second one is gone); the same look as in front of the
   office (scenes/garden/map.js DOME_PAL; Dec 16: both drawn, sprites/team.js). Swobi (drawn too) sits on a second chair at the mixing desk, next to the player's. */
const STUDIO_NPCS = [{ name: 'dome', desk: [1, 10], pal: DOME_PAL }];
const SWOBI_PAL = mkTeam({ style: 'cap', hat: '#2f2f3f', band: '#e8707c', hair: '#2f2f2f', skin: '#c99a7a', shirt: '#b0506a', stripe: '#f6ecd9', arm: '#b0506a', pants: '#3a3a4a', scarf: '#7f9cc8' });

function buildStudio() {
  beginMap(18, 14);
  fill(0, 0, 18, 14, 23); fill(0, 0, 18, 4, 24); fill(0, 13, 18, 1, 24); fill(0, 4, 1, 9, 24); fill(17, 4, 1, 9, 24); fill(4, 7, 10, 5, 8);
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) if (ground[I(tx, ty)] === 24) hs[I(tx, ty)] = Infinity;
  addEnt(SHELF, 2 * T + 4, 18, 44, 'wall'); addEnt(SHELF, 13 * T - 4, 18, 44, 'wall'); addEnt(GOLD, 8 * T - 8 - 20, 14, 38, 'wall'); addEnt(GOLD, 10 * T + 10, 14, 38, 'wall');
  const desk = addEnt(DESKPC, 9 * T - 40, 3 * T + 10, 6 * T - 1, 'soft'); solid(6, 4, 6, 2, Infinity);
  const spk = [addEnt(SPK, 5 * T - 6, 4 * T + 6, 6 * T - 6, 'soft'), addEnt(SPK, 12 * T + 8, 4 * T + 6, 6 * T - 6, 'soft')]; hs[I(5, 5)] = Infinity; hs[I(12, 5)] = Infinity;
  addEnt(CHAIR, 9 * T - 5, 7 * T - 4, 7 * T + 4, 'soft', 9 * T);
  addEnt(SOFA, 13 * T, 11 * T - 6, 11 * T + 4, 'soft'); solid(13, 10, 3, 1, Infinity);
  addEnt(MIC, 2 * T + 4, 9 * T - 22, 9 * T + 4, 'soft'); hs[I(2, 8)] = Infinity;
  [[1, 4], [16, 8]].forEach(([x, y]) => { addEnt(PLANT, x * T + 1, (y + 1) * T - 22, (y + 1) * T, 'soft'); hs[I(x, y)] = Infinity; });
  addEnt(CH_DOOR, 9 * T - 17 + 8, 13 * T - 14, 13 * T - 1, 'wall');
  STUDIO_NPCS.forEach(o => deskWorker(o, true));
  // Swobi: a second chair at the mixing desk, right of the player's (scenes/studio/Swobi.js)
  { const x = 11 * T + 4, y = 7 * T + 4; addEnt(CHAIR, x - 5, y - 10, y, 'soft', x); hs[I(11, 7)] = Infinity;
    const n = new Swobi({ team: 'swobi', x, y, dir: 'u', home: 'u', sit: true, set: teamFrames('swobi', SWOBI_PAL), keyAdd: 0 });
    actors.push(n); interact.push({ id: 'npc', ref: n, r: 22 }); }
  interact.push({ id: 'pc', x: 9 * T, y: 6 * T + 10, r: 30 });
  interact.push({ id: 'leave', x: 9 * T, y: 13 * T + 2, r: 28 });
  const m = endMap('studio', { x: 9 * T, y: 12 * T, dir: 'u' });
  studioFx(m, desk, spk); // (Dec 15) the desk lit up, its screens and LEDs running, the speakers pushing with the beat (scenes/studio/fx.js)
  return m;
}

export { buildStudio };
