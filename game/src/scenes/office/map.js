/* The office map and the team. */
import { T } from '../../engine/canvas.js';
import { buildFrames, mkPal } from '../../sprites/player.js';
import { I, MH, MW, actors, addEnt, beginMap, endMap, fill, ground, hs, interact, solid } from '../../engine/tilemap.js';
import { r, sprite } from '../../engine/gfx.js';
import { BED, BOARD, CAT_LIGHT, CHAIR, DESK, GIFT1, GIFT3, PLANT, SHELF, TABLE, WIN } from '../garden/sprites.js';
import { XMAS_HALF, placeXmas } from '../../sprites/trees.js';

/* ---------- the office ---------- */
const mkTeam = o => mkPal(Object.assign({ pom: null, pat: null, scarfStripe: null, cuff: null }, o));
const TEAM = [
  { name: 'florian', pal: mkTeam({ style: 'long', hair: '#9a5a44', shirt: '#7f9cc8', stripe: '#f6ecd9', arm: '#7f9cc8', pants: '#4f5a7e', scarf: '#f6ecd9' }), x: 176, y: 126, dir: 'd' },
  { name: 'valentin', pal: mkTeam({ style: 'beanie', hat: '#e8707c', band: '#f6ecd9', hair: '#6a4a3e', shirt: '#79b08e', stripe: '#f6ecd9', arm: '#79b08e', pants: '#4f5a7e', scarf: '#f0d98a' }), x: 148, y: 126, dir: 'd' },
  { name: 'ari', pal: mkTeam({ style: 'long', hair: '#e8cf8a', skin: '#f6d9c2', shirt: '#c79bd0', stripe: '#f6ecd9', arm: '#c79bd0', pants: '#4a3a5a', scarf: '#7f9cc8' }), x: 204, y: 126, dir: 'd' },
  { name: 'nico', pal: mkTeam({ style: 'cap', hat: '#7f9cc8', band: '#f6ecd9', hair: '#3f2f2f', shirt: '#f0b26a', stripe: '#f6ecd9', arm: '#f0b26a', pants: '#4f5a7e', scarf: '#e8707c' }), x: 160, y: 174, dir: 'u' },
  { name: 'joel', pal: mkTeam({ style: 'bald', skin: '#e8b999', beard: '#8a6150', hair: '#8a6150', shirt: '#6a7d9a', stripe: '#cbd6e4', arm: '#6a7d9a', pants: '#5c5a6e', scarf: '#d3b070' }), x: 192, y: 174, dir: 'u' },
  { name: 'jonathan', pal: mkTeam({ style: 'hair', hair: '#4a2f26', shirt: '#c9884a', stripe: '#f6ecd9', arm: '#c9884a', pants: '#3a4a6a', scarf: '#8fb8e8' }), x: 116, y: 150, dir: 'r' },
  { name: 'fabio', pal: mkTeam({ style: 'beanie', hat: '#5a7ab8', band: '#f6ecd9', hair: '#2f2f3f', shirt: '#8a6aa8', stripe: '#f6ecd9', arm: '#8a6aa8', pants: '#4f5a7e', scarf: '#f0d98a' }), x: 236, y: 150, dir: 'l' }
];
/* colleagues working at desks (Dec 8): two here, two in the studio. Each sits on a chair in front of a desk
   (the screens face the room), back to the camera, like the team at the table. Talk to them: data/dialogue.js NPC_TALK.
   Their look: the same palette options as the team (style: long, beanie, cap, bald, hair). */
const OFFICE_NPCS = [
  { name: 'office1', desk: [1, 6], pal: mkTeam({ style: 'long', hair: '#3f2f2f', shirt: '#e0a0b0', stripe: '#f6ecd9', arm: '#e0a0b0', pants: '#3a4a6a', scarf: '#79b08e' }) },
  { name: 'office2', desk: [18, 10], pal: mkTeam({ style: 'hair', hair: '#c9a25a', shirt: '#5a8a7a', stripe: '#f6ecd9', arm: '#5a8a7a', pants: '#4f4a5e', scarf: '#e8707c' }) }
];
/* (Dec 10) the door to the studio, in the left of the back wall (where a window and a shelf were): a wooden door in a
   light frame, the red ON AIR lamp above it. 26 x 42, standing on the foot of the wall */
const STUDIO_DOOR = sprite(26, 42, g => {
  r(g, 6, 0, 14, 5, '#3a2a3c'); r(g, 7, 1, 12, 3, '#d4333f'); r(g, 8, 1, 4, 1, '#ff8a8a');         // ON AIR
  r(g, 0, 7, 26, 35, '#b9a98f'); r(g, 0, 7, 26, 1, '#d8cbb2');                                        // the frame
  r(g, 3, 10, 20, 32, '#7a5238'); r(g, 3, 10, 20, 1, '#9a6a48');                                      // the door
  r(g, 6, 13, 14, 11, '#8a6150'); r(g, 6, 27, 14, 12, '#8a6150'); r(g, 7, 14, 12, 1, '#a07454'); r(g, 7, 28, 12, 1, '#a07454'); // panels
  r(g, 18, 25, 3, 2, '#e6c36a'); r(g, 0, 40, 26, 2, '#8f806a');                                       // the handle, the threshold
});
const STUDIO_DOOR_AT = { x: 5 * T, y: 4 * T + 8 }; // where you use it; coming out of the studio you stand just below it
/* Dome (Dec 9): smoking in front of the office door until the meeting (scenes/garden/map.js), later at his desk in the studio */
const DOME_PAL = mkTeam({ style: 'beanie', hat: '#f0d98a', band: '#5a4a6a', hair: '#6a4a3e', shirt: '#4a6a9a', stripe: '#f6ecd9', arm: '#4a6a9a', pants: '#2f2f3f', scarf: '#f0b26a' });
/* a desk at tile (tx, ty) (2 tiles wide), unless the room has it already, and a colleague working at it */
function deskWorker(o, withDesk) {
  const [tx, ty] = o.desk, x = tx * T + T, y = (ty + 1) * T + 14;
  if (withDesk) { addEnt(DESK, tx * T, (ty + 1) * T - 26, (ty + 1) * T, 'soft'); solid(tx, ty, 2, 1, Infinity); }
  addEnt(CHAIR, x - 5, y - 10, y, 'soft', x);
  const n = { kind: 'person', team: o.name, x, y, dir: 'u', home: 'u', sit: true, set: buildFrames(o.pal), keyAdd: 0 };
  actors.push(n); hs[I(tx, ty + 1)] = Infinity; hs[I(tx + 1, ty + 1)] = Infinity; // the chair: not walked through
  interact.push({ id: 'npc', ref: n, r: 24 });
}
function buildOffice() {
  beginMap(22, 15);
  fill(0, 0, 22, 15, 6); fill(0, 0, 22, 4, 7); fill(6, 6, 10, 7, 8); fill(10, 13, 2, 1, 8);
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) if (tx === 0 || tx === MW - 1 || ty < 4 || ty === MH - 1) hs[I(tx, ty)] = Infinity;
  ground[I(10, 14)] = 7; ground[I(11, 14)] = 7;
  addEnt(WIN, 17 * T, 14, 44, 'wall'); // (Dec 10) the left window and the left shelf made way for the door to the studio
  addEnt(BOARD, 9 * T - 4, 12, 42, 'wall'); addEnt(SHELF, 14 * T + 4, 18, 44, 'wall');
  addEnt(STUDIO_DOOR, STUDIO_DOOR_AT.x - 13, 4 * T - 42, 4 * T, 'wall');
  // table with chairs and the team
  [[148, 127], [176, 127], [204, 127], [160, 175], [192, 175], [116, 151], [236, 151]].forEach(([x, y]) => addEnt(CHAIR, x - 5, y - 10, y, 'soft', x));
  addEnt(TABLE, 8 * T, 10 * T - 44, 10 * T, 'soft'); solid(8, 8, 6, 2, Infinity);
  TEAM.forEach(t => actors.push({ kind: 'person', team: t.name, x: t.x, y: t.y, dir: t.dir, home: t.dir, sit: true, set: buildFrames(t.pal), keyAdd: 0 }));
  // furniture
  const desk = (tx, ty) => { addEnt(DESK, tx * T, (ty + 1) * T - 26, (ty + 1) * T, 'soft'); solid(tx, ty, 2, 1, Infinity); };
  desk(1, 6); desk(1, 10); desk(18, 10);
  [[2, 12], [19, 7], [1, 4]].forEach(([x, y]) => { addEnt(PLANT, x * T + 1, (y + 1) * T - 22, (y + 1) * T, 'soft'); hs[I(x, y)] = Infinity; });
  placeXmas(addEnt, XMAS_HALF, 19 * T + 8, 6 * T + 16); // (Dec 14) Nico's decorated tree, half size (sprites/trees.js)
  hs[I(19, 5)] = Infinity; hs[I(19, 6)] = Infinity;
  addEnt(GIFT1, 18 * T + 4, 6 * T + 8, 7 * T - 2, 'soft'); addEnt(GIFT3, 20 * T - 4, 6 * T + 12, 7 * T, 'soft');
  addEnt(BED, 4 * T, 11 * T - 2, 11 * T + 9, 'soft'); solid(4, 11, 2, 1, Infinity);
  const ocat = { kind: 'cat', set: CAT_LIGHT, x: 4 * T + 13, y: 11 * T + 11, dir: 'r', state: 'sleep', sleeper: true, t: 0, wait: 0, react: 0, freeze: 0, zt: 1 };
  actors.push(ocat); interact.push({ id: 'cat', ref: ocat, r: 22 });
  interact.push({ id: 'exit', x: 11 * T, y: 13 * T + 8, r: 24 });
  interact.push({ id: 'studiodoor', x: STUDIO_DOOR_AT.x, y: STUDIO_DOOR_AT.y, r: 22 }); // game/extras.js
  interact.push({ id: 'board', x: 11 * T, y: 4 * T + 10, r: 26 });
  interact.push({ id: 'shelf', x: 16 * T + 8, y: 4 * T + 10, r: 22 });
  actors.filter(a => a.kind === 'person').forEach(a => interact.push({ id: 'team', ref: a, r: 24 }));
  OFFICE_NPCS.forEach(o => deskWorker(o, false)); // at the desks that are already there
  return endMap('office', { x: 11 * T, y: 13 * T + 4, dir: 'u' });
}

export { DOME_PAL, STUDIO_DOOR_AT, buildOffice, deskWorker, mkTeam };
