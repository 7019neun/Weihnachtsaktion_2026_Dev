/* The studio map. (Dec 16) Reworked in the style of the office (scenes/office/map.js): the inside of Nico's house, its back wall in
   the house's materials (scenes/studio/sprites.js studioWallSpr), the walls that face the camera only hinted at as thin caps
   (scenes/office/sprites.js), parquet and the office's dark rug, the snowy garden round the house. Its light comes from its gear and
   its lamps (game/render/indoor-light.js): a dim room, the two monitors' cool glow (their screens left as bright as they are), a
   pendant over the rug with dust drifting in its light, a floor lamp by the sofa, Dome's desk lamp. */
import { Swobi } from './Swobi.js';
import { T, VH, VW } from '../../engine/canvas.js';
import { I, MH, MW, actors, addEnt, beginMap, endMap, fill, hs, interact, solid } from '../../engine/tilemap.js';
import { CHAIR, PLANT, SHELF } from '../garden/sprites.js';
import { DESKPC, GOLD, MIC, SOFA, SPK, studioWallSpr } from './sprites.js';
import { studioFx } from './fx.js';
import { DOME_PAL, deskWorker, mkTeam } from '../office/map.js';
import { CAP_TOP, DESK_LAMP, FLOOR_LAMP, PENDANT, ROOM, carpetSpr, frontCapSpr, sideCapSpr } from '../office/sprites.js';
import { yardSpr } from '../office/outside.js';
import { Light, LightSet } from '../../engine/gfx/LightSet.js';
import { teamFrames } from '../../sprites/team.js';

/* Dome at his own desk (Dec 9: was a placeholder colleague, the second one is gone); the same look as in front of the
   office (scenes/garden/map.js DOME_PAL; Dec 16: both drawn, sprites/team.js). Swobi (drawn too) sits on a second chair at the mixing desk, next to the player's. */
const STUDIO_NPCS = [{ name: 'dome', desk: [1, 10], pal: DOME_PAL }];
const SWOBI_PAL = mkTeam({ style: 'cap', hat: '#2f2f3f', band: '#e8707c', hair: '#2f2f2f', skin: '#c99a7a', shirt: '#b0506a', stripe: '#f6ecd9', arm: '#b0506a', pants: '#3a3a4a', scarf: '#7f9cc8' });
const W = 18 * T, H = 14 * T, FOOT = 4 * T, FRONT_Y = H - 6, DOOR = { x0: 9 * T - 12, x1: 9 * T + 12, col: '#7a5238', hi: '#9a6a48' }; // the door back to the office: wood

function buildStudio() {
  beginMap(18, 14);
  fill(0, 0, MW, MH, 6);                                                  // (Dec 16) parquet, as in the office
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) if (ty < 4 || ty === MH - 1 || tx === 0 || tx === MW - 1) hs[I(tx, ty)] = Infinity;
  // the walls (decals, baked into the floor): the back wall, the side walls' caps, the front wall's cap with the door; the rug
  addEnt(carpetSpr(10 * T, 5 * T), 4 * T, 7 * T, 7 * T, 'decal');
  addEnt(studioWallSpr(W, FOOT), 0, 0, 1, 'decal');
  addEnt(sideCapSpr(true, H), 0, 0, 2, 'decal'); addEnt(sideCapSpr(false, H), W - ROOM.SIDE - 3, 0, 2, 'decal');
  addEnt(frontCapSpr(0, W, [], DOOR), 0, FRONT_Y - CAP_TOP, FRONT_Y, 'decal');
  addEnt(SHELF, 2 * T + 4, 18, 44, 'wall'); addEnt(SHELF, 13 * T - 4, 18, 44, 'wall'); addEnt(GOLD, 8 * T - 8 - 20, 14, 38, 'wall'); addEnt(GOLD, 10 * T + 10, 14, 38, 'wall');
  const desk = addEnt(DESKPC, 9 * T - 40, 3 * T + 10, 6 * T - 1, 'soft'); desk.shadowH = 14; solid(6, 4, 6, 2, Infinity);
  const spk = [addEnt(SPK, 5 * T - 6, 4 * T + 6, 6 * T - 6, 'soft'), addEnt(SPK, 12 * T + 8, 4 * T + 6, 6 * T - 6, 'soft')]; hs[I(5, 5)] = Infinity; hs[I(12, 5)] = Infinity;
  addEnt(CHAIR, 9 * T - 5, 7 * T - 4, 7 * T + 4, 'soft', 9 * T);
  addEnt(SOFA, 13 * T, 11 * T - 6, 11 * T + 4, 'soft').shadowH = 10; solid(13, 10, 3, 1, Infinity);
  addEnt(MIC, 2 * T + 4, 9 * T - 22, 9 * T + 4, 'soft'); hs[I(2, 8)] = Infinity;
  [[1, 4], [16, 8]].forEach(([x, y]) => { addEnt(PLANT, x * T + 1, (y + 1) * T - 22, (y + 1) * T, 'soft'); hs[I(x, y)] = Infinity; });
  const floorLamp = { x: 16 * T + 6, base: 12 * T - 2 };                 // by the sofa
  addEnt(FLOOR_LAMP, floorLamp.x - 5, floorLamp.base - 34, floorLamp.base, 'soft').shadowH = 30; hs[I(16, 11)] = Infinity;
  STUDIO_NPCS.forEach(o => deskWorker(o, true));
  const dl = { x: 1 * T + 3, base: 11 * T - 12 }; addEnt(DESK_LAMP, dl.x - 1, dl.base - 11, 11 * T + 0.5, 'soft', dl.x + 3).noShadow = true;
  // Swobi: a second chair at the mixing desk, right of the player's (scenes/studio/Swobi.js)
  { const x = 11 * T + 4, y = 7 * T + 4; addEnt(CHAIR, x - 5, y - 10, y, 'soft', x); hs[I(11, 7)] = Infinity;
    const n = new Swobi({ team: 'swobi', x, y, dir: 'u', home: 'u', sit: true, set: teamFrames('swobi', SWOBI_PAL), keyAdd: 0 });
    actors.push(n); interact.push({ id: 'npc', ref: n, r: 22 }); }
  interact.push({ id: 'pc', x: 9 * T, y: 6 * T + 10, r: 30 });
  interact.push({ id: 'leave', x: 9 * T, y: 13 * T + 2, r: 28 });
  const m = endMap('studio', { x: 9 * T, y: 12 * T, dir: 'u' });
  studioFx(m, desk, spk); // (Dec 15) the desk lit up, its screens and LEDs running, the speakers pushing with the beat (scenes/studio/fx.js)
  // (Dec 16) its light (game/render/indoor-light.js): a dim studio, lit by its gear and its lamps
  m.indoor = { rect: { x: 0, y: 0, w: W, h: H }, ambient: '#8a80aa', dust: 6 };
  m.lights = new LightSet();
  const dx = desk.x, dy = desk.top;                                       // the monitors (DESKPC: two screens, 30 x 18, at x 5 and 44)
  [5, 44].forEach(sx => m.lights.add(new Light({ kind: 'lamp', x: dx + sx + 15, y: 6 * T + 10, z: 6 * T + 10 - (dy + 10), R: 58, col: [0.42, 0.6, 1], a: 0.42, glow: 18, bloom: 0.3, bulb: false, keep: [{ x: dx + sx, y: dy + 1, w: 30, h: 18 }] })));
  m.lights.add(new Light({ kind: 'lamp', x: 9 * T, y: 11 * T + 4, z: 30, R: 74, col: [1, 0.74, 0.42], a: 0.4, spr: PENDANT, sprY: PENDANT.height - 1, glow: 16, dust: true }));
  m.lights.add(new Light({ kind: 'lamp', x: floorLamp.x, y: floorLamp.base, z: 27, R: 52, col: [1, 0.74, 0.42], a: 0.5, glow: 15 }));
  m.lights.add(new Light({ kind: 'lamp', x: dl.x + 5, y: 11 * T + 8, z: 26, R: 34, col: [1, 0.78, 0.5], a: 0.6, glow: 12, bloom: 0.7 }));
  // the snowy garden round the house, where the screen is wider or taller than the room
  const yard = yardSpr(0, 0, 64, 64);
  m.around = ({ ctx, cx, cy }) => { const ox = -(((cx % 64) + 64) % 64), oy = -(((cy % 64) + 64) % 64); for (let y = oy; y < VH; y += 64) for (let x = ox; x < VW; x += 64) ctx.drawImage(yard, x, y); };
  return m;
}

export { buildStudio };
