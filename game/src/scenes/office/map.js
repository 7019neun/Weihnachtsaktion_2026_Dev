/* The office map and the team. */
import { Person } from '../../game/objects/NPC.js';
import { Cat } from '../../game/objects/Cat.js';
import { T } from '../../engine/canvas.js';
import { buildFrames, mkPal } from '../../sprites/player.js';
import { I, MH, MW, actors, addEnt, beginMap, endMap, fill, ground, hs, interact, solid } from '../../engine/tilemap.js';
import { px, r, sprite } from '../../engine/gfx.js';
import { kfLogoCanvas } from '../../sprites/logo.js';
import { BED, CAT_LIGHT, CHAIR, DESK, GIFT1, GIFT3, PLANT, TABLE, WIN } from '../garden/sprites.js';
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
/* ---------- the back wall (Dec 15): everything is measured against the window (WIN, 28 x 30, top at y 14) ----------
   - the door to the studio (Dec 10): its frame starts at the window's top and goes down to the floor, the red ON AIR
     lamp above it; it stands where a window and a shelf were, its middle at STUDIO_DOOR_AT
   - two square pictures of the same size, their middles level with the window's: the Klangerfinder signet in black on
     white in a dark frame, and a vinyl record on a white panel (after a photo of the one in the studio)
   - door, signet, vinyl and window are spaced evenly along the wall */
const WIN_X = 17 * T, WIN_TOP = 14, WIN_W = 28, WIN_H = 30, WALL_FOOT = 4 * T; // the window's place and size; the wall's foot
const DOOR_W = 30, DOOR_H = WALL_FOOT - WIN_TOP, LAMP_H = 8;                    // the door: from the window's top to the floor
const STUDIO_DOOR = sprite(DOOR_W, LAMP_H + DOOR_H, g => {
  const y0 = LAMP_H, m = DOOR_W / 2;
  r(g, m - 8, 0, 16, 6, '#3a2a3c'); r(g, m - 7, 1, 14, 4, '#d4333f'); r(g, m - 6, 1, 5, 1, '#ff8a8a');                   // ON AIR
  r(g, 0, y0, DOOR_W, DOOR_H, '#b9a98f'); r(g, 0, y0, DOOR_W, 1, '#d8cbb2');                                             // the frame
  r(g, 3, y0 + 3, DOOR_W - 6, DOOR_H - 3, '#7a5238'); r(g, 3, y0 + 3, DOOR_W - 6, 1, '#9a6a48');                         // the door
  const ph = Math.floor((DOOR_H - 12) / 2);
  r(g, 6, y0 + 6, DOOR_W - 12, ph - 2, '#8a6150'); r(g, 6, y0 + 6 + ph, DOOR_W - 12, ph - 2, '#8a6150');              // two panels
  r(g, 7, y0 + 7, DOOR_W - 14, 1, '#a07454'); r(g, 7, y0 + 7 + ph, DOOR_W - 14, 1, '#a07454');
  r(g, DOOR_W - 9, y0 + 4 + ph, 3, 2, '#e6c36a'); r(g, 0, y0 + DOOR_H - 2, DOOR_W, 2, '#8f806a');                       // the handle, the threshold
});
const PIC = 34;                                                     // both pictures: PIC x PIC, a little larger than the window
const LOGO_FRAME = sprite(PIC, PIC, g => {
  r(g, 0, 0, PIC, PIC, '#d9d6cf');                                                                                        // only the outline as a frame, like the vinyl panel (Dec 15)
  r(g, 1, 1, PIC - 2, PIC - 2, '#f7f5f0'); r(g, 1, 1, PIC - 2, 1, '#ffffff');                                         // white inside
  const c = document.createElement('canvas'); kfLogoCanvas(c, 24, 12, '#1d1a22'); g.drawImage(c, (PIC - 24) / 2, (PIC - 12) / 2); // the signet, black
});
const VINYL = sprite(PIC, PIC, g => {
  r(g, 0, 0, PIC, PIC, '#d9d6cf'); r(g, 1, 1, PIC - 2, PIC - 2, '#f1efea'); r(g, 1, 1, PIC - 2, 1, '#ffffff'); r(g, PIC - 2, 1, 1, PIC - 2, '#d0ccc4'); // the panel
  const cx = PIC / 2, cy = PIC / 2, R = PIC / 2 - 2;
  for (let y = 0; y < PIC; y++) for (let x = 0; x < PIC; x++) {
    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy); if (d > R) continue;
    let c = '#7fb2c4';                                             // the record, pale blue
    if (d > R - 1) c = '#2f3f4a';                                  // its rim
    else if (d < 5.6) c = d < 0.9 ? '#ffffff' : d > 4.9 ? '#262329' : '#3a3540'; // the label, its edge, the hole
    else if ([7.5, 9.5, 11.5, 13.5].some(k => Math.abs(d - k) < 0.45)) c = '#557f90'; // grooves between the tracks
    else if (x + y < 26 && d > 7 && d < 13.5 && (x - y + PIC) % 7 === 0) c = '#a6d0de'; // a little shine top left
    px(g, x, y, c);
  }
});
const STUDIO_DOOR_AT = { x: 5 * T, y: 4 * T + 8 };    // the door's middle (where you use it; coming out of the studio you stand just below it)
/* the pictures' places: the gaps door | signet | vinyl | window are all the same */
const WALL_GAP = (WIN_X - (STUDIO_DOOR_AT.x + DOOR_W / 2) - 2 * PIC) / 3;
const LOGO_X = Math.round(STUDIO_DOOR_AT.x + DOOR_W / 2 + WALL_GAP), VINYL_X = Math.round(LOGO_X + PIC + WALL_GAP), PIC_TOP = WIN_TOP + WIN_H / 2 - PIC / 2;
/* Dome (Dec 9): smoking in front of the office door until the meeting (scenes/garden/map.js), later at his desk in the studio */
const DOME_PAL = mkTeam({ style: 'beanie', hat: '#f0d98a', band: '#5a4a6a', hair: '#6a4a3e', shirt: '#4a6a9a', stripe: '#f6ecd9', arm: '#4a6a9a', pants: '#2f2f3f', scarf: '#f0b26a' });
/* a desk at tile (tx, ty) (2 tiles wide), unless the room has it already, and a colleague working at it */
function deskWorker(o, withDesk) {
  const [tx, ty] = o.desk, x = tx * T + T, y = (ty + 1) * T + 14;
  if (withDesk) { addEnt(DESK, tx * T, (ty + 1) * T - 26, (ty + 1) * T, 'soft'); solid(tx, ty, 2, 1, Infinity); }
  addEnt(CHAIR, x - 5, y - 10, y, 'soft', x);
  const n = new Person({ team: o.name, x, y, dir: 'u', home: 'u', sit: true, set: buildFrames(o.pal), keyAdd: 0 });
  actors.push(n); hs[I(tx, ty + 1)] = Infinity; hs[I(tx + 1, ty + 1)] = Infinity; // the chair: not walked through
  interact.push({ id: 'npc', ref: n, r: 24 });
}
function buildOffice() {
  beginMap(22, 15);
  fill(0, 0, 22, 15, 6); fill(0, 0, 22, 4, 7); fill(6, 6, 10, 7, 8); fill(10, 13, 2, 1, 8);
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) if (tx === 0 || tx === MW - 1 || ty < 4 || ty === MH - 1) hs[I(tx, ty)] = Infinity;
  ground[I(10, 14)] = 7; ground[I(11, 14)] = 7;
  addEnt(WIN, WIN_X, WIN_TOP, WIN_TOP + WIN_H, 'wall'); // (Dec 10) the left window and the left shelf made way for the door to the studio
  addEnt(LOGO_FRAME, LOGO_X, PIC_TOP, 42, 'wall'); addEnt(VINYL, VINYL_X, PIC_TOP, 43, 'wall'); // (Dec 15) were the whiteboard and the record shelf
  addEnt(STUDIO_DOOR, STUDIO_DOOR_AT.x - DOOR_W / 2, WIN_TOP - LAMP_H, WALL_FOOT, 'wall');
  // table with chairs and the team
  [[148, 127], [176, 127], [204, 127], [160, 175], [192, 175], [116, 151], [236, 151]].forEach(([x, y]) => addEnt(CHAIR, x - 5, y - 10, y, 'soft', x));
  addEnt(TABLE, 8 * T, 10 * T - 44, 10 * T, 'soft'); solid(8, 8, 6, 2, Infinity);
  TEAM.forEach(t => actors.push(new Person({ team: t.name, x: t.x, y: t.y, dir: t.dir, home: t.dir, sit: true, set: buildFrames(t.pal), keyAdd: 0 })));
  // furniture
  const desk = (tx, ty) => { addEnt(DESK, tx * T, (ty + 1) * T - 26, (ty + 1) * T, 'soft'); solid(tx, ty, 2, 1, Infinity); };
  desk(1, 6); desk(1, 10); desk(18, 10);
  [[2, 12], [19, 7], [1, 4]].forEach(([x, y]) => { addEnt(PLANT, x * T + 1, (y + 1) * T - 22, (y + 1) * T, 'soft'); hs[I(x, y)] = Infinity; });
  placeXmas(addEnt, XMAS_HALF, 19 * T + 8, 6 * T + 16); // (Dec 14) Nico's decorated tree, half size (sprites/trees.js)
  hs[I(19, 5)] = Infinity; hs[I(19, 6)] = Infinity;
  addEnt(GIFT1, 18 * T + 4, 6 * T + 8, 7 * T - 2, 'soft'); addEnt(GIFT3, 20 * T - 4, 6 * T + 12, 7 * T, 'soft');
  addEnt(BED, 4 * T, 11 * T - 2, 11 * T + 9, 'soft'); solid(4, 11, 2, 1, Infinity);
  const ocat = new Cat({ set: CAT_LIGHT, x: 4 * T + 13, y: 11 * T + 11, dir: 'r', state: 'sleep', sleeper: true, t: 0, wait: 0, react: 0, freeze: 0, zt: 1 });
  actors.push(ocat); interact.push({ id: 'cat', ref: ocat, r: 22 });
  interact.push({ id: 'exit', x: 11 * T, y: 13 * T + 8, r: 24 });
  interact.push({ id: 'studiodoor', x: STUDIO_DOOR_AT.x, y: STUDIO_DOOR_AT.y, r: 22 }); // game/extras.js
  interact.push({ id: 'board', x: LOGO_X + PIC / 2, y: 4 * T + 10, r: 22 }); // the signet (data/dialogue.js SCENES.board)
  interact.push({ id: 'shelf', x: VINYL_X + PIC / 2, y: 4 * T + 10, r: 22 }); // the vinyl picture (SCENES.shelf)
  actors.filter(a => a.kind === 'person').forEach(a => interact.push({ id: 'team', ref: a, r: 24 }));
  OFFICE_NPCS.forEach(o => deskWorker(o, false)); // at the desks that are already there
  return endMap('office', { x: 11 * T, y: 13 * T + 4, dir: 'u' });
}

export { DOME_PAL, STUDIO_DOOR_AT, buildOffice, deskWorker, mkTeam };
