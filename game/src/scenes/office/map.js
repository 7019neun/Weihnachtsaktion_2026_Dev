/* The office map and the team. (Dec 16) The rooms are the inside of Nico's house (scenes/office/sprites.js): the main room as wide
   as the house's main part, its front door and windows where the house has them, and the wing (Anbau) on the left with the two
   desks and their colleagues; the sun shines in through the front windows and the wing's front window, lamps light the table
   and the desks, the back window looks out on the snowy forest (scenes/office/window.js), the garden lies round the house and
   below the wing (scenes/office/outside.js). Its light: map.lights and map.indoor, drawn by game/render/indoor-light.js. */
import { Person } from '../../game/objects/NPC.js';
import { Cat } from '../../game/objects/Cat.js';
import { T } from '../../engine/canvas.js';
import { mkPal } from '../../sprites/player.js';
import { teamFrames, teamHolds } from '../../sprites/team.js';
import { I, MH, MW, actors, addEnt, beginMap, endMap, fill, ground, hs, interact, solid } from '../../engine/tilemap.js';
import { mk, px, r, sprite } from '../../engine/gfx.js';
import { kfLogoCanvas } from '../../sprites/logo.js';
import { BED, CAT_LIGHT, CHAIR, DESK, GIFT1, GIFT3, PLANT, TABLE } from '../garden/sprites.js';
import { XMAS_HALF, placeXmas } from '../../sprites/trees.js';
import { Light, LightSet } from '../../engine/gfx/LightSet.js';
import { ANNEX_FRONT, ANNEX_SIDE, ANNEX_WIN, CAP_TOP, DESK_LAMP, FLOOR_LAMP, FRONT_DOOR, FRONT_WINDOWS, PENDANT, ROOM, backWallSpr, carpetSpr, frontCapSpr, sideCapSpr } from './sprites.js';
import { ForestWindow } from './window.js';
import { OutsideSnow, makeOutside, yardSpr } from './outside.js';
import { BUSHES, WINTER_SET } from '../../sprites/trees.js';

/* ---------- the office ---------- */
/* (Dec 16) Ari, Nico, Joel, Jonathan, Fabio and Florian are drawn (assets/characters/, sprites/team.js teamFrames): their palettes
   below only make the frames nobody drew (other directions and poses); Valentin is still generated from his. */
const mkTeam = o => mkPal(Object.assign({ pom: null, pat: null, scarfStripe: null, cuff: null }, o));
const TEAM = [
  { name: 'florian', pal: mkTeam({ style: 'long', hair: '#9a5a44', shirt: '#7f9cc8', stripe: '#f6ecd9', arm: '#7f9cc8', pants: '#4f5a7e', scarf: '#f6ecd9' }), x: 192, y: 126, dir: 'd' },
  { name: 'valentin', pal: mkTeam({ style: 'beanie', hat: '#e8707c', band: '#f6ecd9', hair: '#6a4a3e', shirt: '#79b08e', stripe: '#f6ecd9', arm: '#79b08e', pants: '#4f5a7e', scarf: '#f0d98a' }), x: 164, y: 126, dir: 'd' },
  { name: 'ari', pal: mkTeam({ style: 'long', hair: '#e8cf8a', skin: '#f6d9c2', shirt: '#c79bd0', stripe: '#f6ecd9', arm: '#c79bd0', pants: '#4a3a5a', scarf: '#7f9cc8' }), x: 220, y: 126, dir: 'd' },
  { name: 'nico', pal: mkTeam({ style: 'cap', hat: '#7f9cc8', band: '#f6ecd9', hair: '#3f2f2f', shirt: '#f0b26a', stripe: '#f6ecd9', arm: '#f0b26a', pants: '#4f5a7e', scarf: '#e8707c' }), x: 176, y: 174, dir: 'u' },
  { name: 'joel', pal: mkTeam({ style: 'bald', skin: '#e8b999', beard: '#8a6150', hair: '#8a6150', shirt: '#6a7d9a', stripe: '#cbd6e4', arm: '#6a7d9a', pants: '#5c5a6e', scarf: '#d3b070' }), x: 208, y: 174, dir: 'u' },
  { name: 'jonathan', pal: mkTeam({ style: 'hair', hair: '#4a2f26', shirt: '#c9884a', stripe: '#f6ecd9', arm: '#c9884a', pants: '#3a4a6a', scarf: '#8fb8e8' }), x: 132, y: 150, dir: 'r' },
  { name: 'fabio', pal: mkTeam({ style: 'beanie', hat: '#5a7ab8', band: '#f6ecd9', hair: '#2f2f3f', shirt: '#8a6aa8', stripe: '#f6ecd9', arm: '#8a6aa8', pants: '#4f5a7e', scarf: '#f0d98a' }), x: 252, y: 150, dir: 'l' }
];
/* colleagues working at desks (Dec 8): two here, two in the studio. Each sits on a chair in front of a desk
   (the screens face the room), back to the camera, like the team at the table. Talk to them: data/dialogue.js NPC_TALK.
   Their look: the same palette options as the team (style: long, beanie, cap, bald, hair).
   (Dec 16) Marion and Alec (were office1 and office2) are drawn (sprites/team.js); Marion only from the front so far, so she stands
   turned to the room (dir) until her back is drawn. */
const OFFICE_NPCS = [
  { name: 'marion', dir: 'd', desk: [0.75, 8], pal: mkTeam({ style: 'long', hair: '#3f2f2f', shirt: '#e0a0b0', stripe: '#f6ecd9', arm: '#e0a0b0', pants: '#3a4a6a', scarf: '#79b08e' }) },
  { name: 'alec', desk: [3.25, 8], pal: mkTeam({ style: 'hair', hair: '#c9a25a', shirt: '#5a8a7a', stripe: '#f6ecd9', arm: '#5a8a7a', pants: '#4f4a5e', scarf: '#e8707c' }) }
];
/* ---------- the back wall (Dec 15): everything is measured against the window (Dec 16: the see-through ForestWindow, 58 x 30, top at y 14) ----------
   - the door to the studio (Dec 10): its frame starts at the window's top and goes down to the floor, the red ON AIR
     lamp above it; it stands where a window and a shelf were, its middle at STUDIO_DOOR_AT
   - two square pictures of the same size, their middles level with the window's: the Klangerfinder signet in black on
     white in a dark frame, and a vinyl record on a white panel (after a photo of the one in the studio)
   - door, signet, vinyl and window are spaced evenly along the wall */
const WIN_TOP = 14, WIN_W = 58, WIN_H = 30, WALL_FOOT = ROOM.WALL_FOOT;          // the window's size; the wall's foot (its place: below)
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
const STUDIO_DOOR_AT = { x: ROOM.X + 26, y: 4 * T + 8 };      // the door's middle (where you use it; coming out of the studio you stand just below it)
/* (Dec 16) the places along the back wall: door | signet | window | vinyl, the gaps between them and to the right wall all the same */
const WALL_GAP = (ROOM.X + ROOM.W - ROOM.SIDE - (STUDIO_DOOR_AT.x + DOOR_W / 2) - 2 * PIC - WIN_W) / 4;
const LOGO_X = Math.round(STUDIO_DOOR_AT.x + DOOR_W / 2 + WALL_GAP), WIN_X = Math.round(LOGO_X + PIC + WALL_GAP), VINYL_X = Math.round(WIN_X + WIN_W + WALL_GAP), PIC_TOP = WIN_TOP + WIN_H / 2 - PIC / 2;
/* (Dec 16) the table (TABLE, 96 x 44) on tiles 9-14, rows 8-9 (the main room's 3-8); the lamps' light colours (0..1, engine/gfx/LightSet.js) */
const MX = ROOM.X / T, TABLE_X = ROOM.X + 3 * T, TABLE_BASE = 10 * T, WARM = [1, 0.74, 0.42], EXIT_X = Math.round((FRONT_DOOR.x0 + FRONT_DOOR.x1) / 2);
/* Dome (Dec 9): smoking in front of the office door until the meeting (scenes/garden/map.js), later at his desk in the studio */
const DOME_PAL = mkTeam({ style: 'beanie', hat: '#f0d98a', band: '#5a4a6a', hair: '#6a4a3e', shirt: '#4a6a9a', stripe: '#f6ecd9', arm: '#4a6a9a', pants: '#2f2f3f', scarf: '#f0b26a' });
/* a desk at tile (tx, ty) (2 tiles wide), unless the room has it already, and a colleague working at it: on a chair, or (stand,
   Dec 16: the office) standing at it */
function deskWorker(o, withDesk, stand = false) {
  const [tx, ty] = o.desk, x = Math.round(tx * T + T), y = (ty + 1) * T + 14, t0 = Math.floor(tx), t1 = Math.ceil(tx + 2); // tx may be between tiles
  if (withDesk) { addEnt(DESK, Math.round(tx * T), (ty + 1) * T - 26, (ty + 1) * T, 'soft'); solid(t0, ty, t1 - t0, 1, Infinity); }
  if (!stand) addEnt(CHAIR, x - 5, y - 10, y, 'soft', x);
  const dir = o.dir || 'u';                                                // facing the desk, unless the colleague says otherwise
  const n = new Person({ team: o.name, x, y, dir, home: dir, sit: !stand, set: teamFrames(o.name, o.pal), holds: teamHolds(o.name), keyAdd: 0 }); // (Dec 16) Alec: his trumpet
  actors.push(n); for (let i = t0; i < t1; i++) hs[I(i, ty + 1)] = Infinity; // the chair (or where they stand): not walked through
  interact.push({ id: 'npc', ref: n, r: 24 });
}
function buildOffice() {
  beginMap(19, 15);                                                       // (Dec 16) the wing (6 tiles) and the main room (13: as wide as the house's main part)
  const A = ROOM.ANNEX, AW = A.W / T, AT = A.Y / T, AF = A.FOOT / T;      // the wing: tiles 0-5; the garden above row AT, its back wall down to row AF
  fill(0, 0, MW, MH, 6);
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) {
    const wing = tx < AW;
    if ((wing && ty < AF) || ty < 4 || ty === MH - 1 || tx === 0 || tx === MW - 1 || (tx === MX && ty < AF)) hs[I(tx, ty)] = Infinity;
  }
  // the walls: baked into the floor (decals), the back walls first, the caps over them; the walls facing the camera only as caps
  addEnt(yardSpr(0, 0, A.W + 1, A.Y, 18, 12), 0, 0, 0, 'decal');                             // the garden behind the wing
  addEnt(carpetSpr(6 * T, 4 * T), TABLE_X, 7 * T, 7 * T, 'decal');                            // the dark carpet under the table
  addEnt(backWallSpr(), ROOM.X, 0, 1, 'decal');
  addEnt(backWallSpr(A.W, A.FOOT - A.Y, 77), 0, A.Y, 1, 'decal');                             // the wing's back wall: lower than the main room's
  { const [c, g] = mk(A.W, 4); r(g, 0, 0, A.W, 4, '#323b57'); r(g, 0, 3, A.W, 1, '#4a5373'); c.pad = 0; addEnt(c, 0, A.Y - 1, 2, 'decal'); } // its cap
  addEnt(sideCapSpr(true, ROOM.H - A.Y, [[ANNEX_SIDE.y0 - A.Y, ANNEX_SIDE.y1 - A.Y]]), 0, A.Y - 1, 3, 'decal'); // the wing's left wall, its window
  addEnt(sideCapSpr(true, A.FOOT), ROOM.X, 0, 3, 'decal');                                    // the main room's left wall, beside the wing's back wall
  addEnt(sideCapSpr(false, ROOM.H), ROOM.TW - ROOM.SIDE - 3, 0, 3, 'decal');
  addEnt(frontCapSpr(0, ROOM.TW, [ANNEX_FRONT, ...FRONT_WINDOWS], FRONT_DOOR), 0, ROOM.FRONT_Y - CAP_TOP, ROOM.FRONT_Y, 'decal'); // the front wall: only its cap
  // the garden behind the wing: bushes and a pine in the snow
  [[0, 2, 0], [2, 1, 1], [4, 3, 2], [5, 1, 0]].forEach(([tx, ty, i]) => { const b = BUSHES[i % BUSHES.length], base = (ty + 1) * T; addEnt((tx + ty) % 2 ? b.flip : b.spr, tx * T + 8 - Math.round(b.w / 2), base - b.h, base, 'soft'); });
  { const t = WINTER_SET[0], base = 4 * T - 4; addEnt(t.spr, 2 * T - Math.round(t.w / 2), base - t.h, base, 'soft'); }
  // the wing's back window: the forest behind the house too, with its snow and mist
  const awin = new ForestWindow(ANNEX_WIN);
  addEnt(awin.view, awin.glass.x, awin.glass.y, A.Y + 40, 'wall').after = (cx, cy) => awin.draw(cx, cy);
  // the back wall: the door to the studio, the signet, the window to the forest, the vinyl
  const win = new ForestWindow({ x: WIN_X, y: WIN_TOP, w: WIN_W, h: WIN_H }), G = win.glass;
  addEnt(win.view, G.x, G.y, WIN_TOP + WIN_H, 'wall').after = (cx, cy) => win.draw(cx, cy);
  addEnt(LOGO_FRAME, LOGO_X, PIC_TOP, 42, 'wall'); addEnt(VINYL, VINYL_X, PIC_TOP, 43, 'wall'); // (Dec 15) were the whiteboard and the record shelf
  addEnt(STUDIO_DOOR, STUDIO_DOOR_AT.x - DOOR_W / 2, WIN_TOP - LAMP_H, WALL_FOOT, 'wall');
  // the table and the team round it (TEAM), standing (Dec 16: no chairs in the office)
  addEnt(TABLE, TABLE_X, TABLE_BASE - 44, TABLE_BASE, 'soft').shadowH = 12; solid(MX + 3, 8, 6, 2, Infinity);
  TEAM.forEach(t => actors.push(new Person({ team: t.name, x: t.x, y: t.y, dir: t.dir, home: t.dir, sit: false, set: teamFrames(t.name, t.pal), keyAdd: 0 })));
  // furniture: plants, Nico's tree with its presents (Dec 14) in the front right corner, the cat's bed under the left window
  [[MX + 1, 7], [MX + 11, 7], [MX + 11, 4]].forEach(([x, y]) => { addEnt(PLANT, x * T + 1, (y + 1) * T - 22, (y + 1) * T, 'soft'); hs[I(x, y)] = Infinity; });
  const treeX = ROOM.X + 11 * T + 2, treeBase = 13 * T - 2;
  placeXmas(addEnt, XMAS_HALF, treeX, treeBase); hs[I(MX + 11, 11)] = Infinity; hs[I(MX + 11, 12)] = Infinity;
  addEnt(GIFT1, treeX - 22, treeBase - 7, treeBase + 1, 'soft').shadowH = 8; addEnt(GIFT3, treeX - 13, treeBase - 4, treeBase + 3, 'soft').shadowH = 7;
  const bedX = ROOM.X + 1 * T + 6;
  addEnt(BED, bedX, 12 * T - 2, 12 * T + 9, 'soft').shadowH = 5; solid(MX + 1, 12, 2, 1, Infinity);
  const ocat = new Cat({ set: CAT_LIGHT, x: bedX + 13, y: 12 * T + 11, dir: 'r', state: 'sleep', sleeper: true, t: 0, wait: 0, react: 0, freeze: 0, zt: 1 });
  actors.push(ocat); interact.push({ id: 'cat', ref: ocat, r: 22 });
  // the lamps: a reading lamp by the table, a lamp on each desk
  const floorLamp = { x: ROOM.X + 1 * T + 6, base: 10 * T - 1 };
  addEnt(FLOOR_LAMP, floorLamp.x - 5, floorLamp.base - 34, floorLamp.base, 'soft').shadowH = 30; hs[I(MX + 1, 9)] = Infinity;
  interact.push({ id: 'exit', x: EXIT_X, y: 13 * T + 8, r: 24 });
  interact.push({ id: 'studiodoor', x: STUDIO_DOOR_AT.x, y: STUDIO_DOOR_AT.y, r: 22 }); // game/extras.js
  interact.push({ id: 'board', x: LOGO_X + PIC / 2, y: 4 * T + 10, r: 22 }); // the signet (data/dialogue.js SCENES.board)
  interact.push({ id: 'shelf', x: VINYL_X + PIC / 2, y: 4 * T + 10, r: 22 }); // the vinyl picture (SCENES.shelf)
  actors.filter(a => a.kind === 'person').forEach(a => interact.push({ id: 'team', ref: a, r: 24 }));
  OFFICE_NPCS.forEach(o => deskWorker(o, true, true));                    // (Dec 16) in the wing, at its back wall, standing
  const deskLamps = OFFICE_NPCS.map(o => { const [tx, ty] = o.desk, x = Math.round(tx * T) + 3, base = (ty + 1) * T - 12; addEnt(DESK_LAMP, x - 1, base - 11, (ty + 1) * T + 0.5, 'soft', x + 3).noShadow = true; return { x: x + 5, y: (ty + 1) * T + 8, z: 26 }; });
  const m = endMap('office', { x: EXIT_X, y: 13 * T + 4, dir: 'u' });
  // (Dec 16) its light (game/render/indoor-light.js): cool, dim rooms without their lights; the low winter sun comes in through the
  // front windows from the front right (shafts and shadows towards the back left); the daylight of the back window and of the
  // wing's left window; the lamps
  m.indoor = { rects: [{ x: 0, y: A.Y - 1, w: ROOM.X, h: ROOM.H - A.Y + 1 }, { x: ROOM.X, y: 0, w: ROOM.W, h: ROOM.H }], ambient: '#b6add0', sun: { dir: [-0.42, -1], len: 92, off: 3, k: 1.15, col: [1, 0.8, 0.52], glow: 0.34 }, dust: 9 };
  m.lights = new LightSet();
  const sunIn = (w, y, len) => m.lights.add(new Light({ kind: 'sun', x: (w.x0 + w.x1) / 2, y, len, rect: { x: w.x0, y, w: w.x1 - w.x0, h: 0 }, glassRect: { x: w.x0 + 1, y: y + 1, w: w.x1 - w.x0 - 2, h: ROOM.CAP - 2 }, panes: w.panes }));
  FRONT_WINDOWS.forEach(w => sunIn(w, ROOM.FRONT_Y));
  sunIn(ANNEX_FRONT, ROOM.FRONT_Y, 80);                                                       // the wing's front window: its shafts reach the desks
  m.lights.add(new Light({ kind: 'sky', x: G.x + G.w / 2, y: WALL_FOOT + 10, z: WALL_FOOT + 10 - (G.y + G.h / 2), R: 54, col: [0.42, 0.5, 0.62], rect: G, glow: 34 }));
  { const y0 = ANNEX_SIDE.y0, y1 = ANNEX_SIDE.y1, g = awin.glass;                             // the wing's left and back windows: daylight
    m.lights.add(new Light({ kind: 'sky', x: g.x + g.w / 2, y: A.FOOT + 8, z: A.FOOT + 8 - (g.y + g.h / 2), R: 40, col: [0.42, 0.5, 0.62], rect: g, glow: 24 }));
    m.lights.add(new Light({ kind: 'sky', x: ROOM.SIDE + 10, y: (y0 + y1) / 2 + 6, z: 6, R: 40, col: [0.42, 0.5, 0.62], rect: { x: 2, y: y0 + 1, w: ROOM.SIDE - 4, h: y1 - y0 - 2 }, glow: 18 })); }
  [TABLE_X + 30, TABLE_X + 66].forEach((x, i) => m.lights.add(new Light({ kind: 'lamp', x, y: TABLE_BASE - 14, z: 30, R: 56, col: WARM, a: 0.42, spr: PENDANT, sprY: PENDANT.height - 1, glow: 16, ph: i })));
  m.lights.add(new Light({ kind: 'lamp', x: floorLamp.x, y: floorLamp.base, z: 27, R: 48, col: WARM, a: 0.5, glow: 15 }));
  deskLamps.forEach(d => m.lights.add(new Light({ kind: 'lamp', x: d.x, y: d.y, z: d.z, R: 34, col: [1, 0.78, 0.5], a: 0.6, glow: 12, bloom: 0.7 })));
  m.lights.add(new Light({ kind: 'lamp', x: STUDIO_DOOR_AT.x, y: WALL_FOOT + 2, z: WALL_FOOT + 2 - (WIN_TOP - LAMP_H + 3), R: 20, col: [1, 0.25, 0.25], a: 0.35, glow: 10, bloom: 0.5, bulb: false, flat: 1 })); // ON AIR
  // the tree's fairy lights twinkle (its sprite's lights: a few points on its branches)
  [[-8, -38], [5, -30], [-3, -22], [9, -14], [-10, -12], [1, -44]].forEach(([dx, dy], i) => m.lights.add(new Light({ kind: 'lamp', x: treeX + dx, y: treeBase, z: -dy, R: 12, col: [[1, 0.5, 0.45], [1, 0.85, 0.4], [0.55, 0.75, 1]][i % 3], a: 0.3, glow: 6, bloom: 0.5, bulb: false, flicker: 0.7, ph: i * 1.37 })));
  m.around = makeOutside();
  m.effects = [new OutsideSnow(m.indoor.rects)];                         // snow falling in the garden round the house and below the wing
  return m;
}

export { DOME_PAL, OFFICE_NPCS, STUDIO_DOOR_AT, TEAM, buildOffice, deskWorker, mkTeam };
