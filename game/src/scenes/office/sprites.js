/* (Dec 16) The office as the inside of Nico's house (sprites/house-data.js, the garden's OFFICE), its materials taken from the
   drawing: the dark window frames, the gable's wood, the grey stone of the wing, the dark blue trim, the red front door.
   Two parts, as the house has them:
     the main room   as wide as the house's main part (13 tiles, 208 px), from the back wall to the front door
     the wing        (Anbau) on the left, 6 tiles wide, open to the main room, along the lower two thirds of the house (from a
                     third of the way back to the front), with a back wall of its own, lower than the main room's; the snowy
                     garden behind it
   Walls that face the camera are only hinted at from above (a thin cap, like the side walls), with the windows as glass in it;
   the front door and windows of the main room are where the house has them, scaled to the room. The sun shines in through the
   front windows and the wing's front window (game/render/indoor-light.js).

   ROOM            sizes and lines (map px): X where the main room starts, W its width, TW the whole width, the wing's ANNEX
   FRONT_WINDOWS   the main room's front windows (x from, x to; their panes), FRONT_DOOR its front door
   ANNEX_FRONT     the wing's front window, ANNEX_SIDE its window in the left wall (y from, y to), ANNEX_WIN its back window
   backWallSpr()   a back wall, w x h: the dark blue cap, light plaster, a wainscot of the gable's wood (a decal: baked into the floor)
   sideCapSpr()    a side wall's cap (optionally with windows);  frontCapSpr() a front wall's cap with its windows (and the door,
                   the doormat); carpetSpr() the dark carpet under the table
   PENDANT, DESK_LAMP, FLOOR_LAMP   the lamps (their light: the map's lights) */
import { T } from '../../engine/canvas.js';
import { mk, px, r, sprite } from '../../engine/gfx.js';
import { rng } from '../../engine/fx/pixels.js';

const ROOM = { X: 6 * T, W: 13 * T, TW: 19 * T, H: 15 * T, WALL_FOOT: 4 * T, SIDE: 7, CAP: 5, FRONT_Y: 15 * T - 6, ANNEX: { W: 6 * T, Y: 5 * T, FOOT: 8 * T } };
// ANNEX.Y: where the wing's back wall starts (a third of the way into the house), FOOT: where it meets the floor (3 tiles high)
// the house's front, ground floor (sprite x 37-52, 97-113, the door 121-143, 151-179 of 204), at the main room's width
const HX = x => ROOM.X + Math.round(x * ROOM.W / 204);
const panes2 = (x0, x1) => { const m = Math.round((x0 + x1) / 2); return [[x0 + 1, m], [m + 1, x1 - 1]]; };
const FRONT_WINDOWS = [[37, 53], [97, 113], [151, 179]].map(([a, b]) => ({ x0: HX(a), x1: HX(b), panes: panes2(HX(a), HX(b)) }));
const FRONT_DOOR = { x0: HX(121), x1: HX(143) };
// the wing: its wide four-pane window (as on the house) in front, a window in its left wall
const ANNEX_FRONT = { x0: 26, x1: 70, panes: [[27, 37], [38, 48], [49, 59], [60, 69]] };
const ANNEX_SIDE = { y0: 9 * T + 6, y1: 12 * T - 2 };
const ANNEX_WIN = { x: 28, y: ROOM.ANNEX.Y + 7, w: 40, h: 22 };
// the house's colours
const C = {
  frame: '#2b1616', frameHi: '#542f28', trim: '#323b57', trimHi: '#4a5373', trimLo: '#202b45',
  wood: '#a4775c', woodLo: '#8a5f48', woodHi: '#b98a6b', woodDark: '#7a4434',
  stone: '#8d8a95', stoneHi: '#b4b3bd', stoneLo: '#6f6c78', door: '#99371f', doorHi: '#ac492f', doorGlass: '#e0b79b',
  plaster: '#f1e9df', plasterLo: '#e6dccf', plasterHi: '#faf5ee', glassSun: '#fff1d6', glassSunHi: '#ffffff', glassSky: '#d8e8f4',
};
const shade = (g, x, y, w, h, a) => { g.fillStyle = `rgba(40,24,40,${a})`; g.fillRect(x, y, w, h); };

/* a back wall, w wide and F high (the main room's: 4 tiles), a soft shadow on the floor below it */
function backWallSpr(W = ROOM.W, F = ROOM.WALL_FOOT, seed = 1612) {
  const [c, g] = mk(W, F + 5), q = rng(seed);
  r(g, 0, 0, W, F, C.plaster);
  const w0 = F - 20;                                                                               // the wainscot's top
  for (let i = 0; i < W * 3; i++) px(g, Math.floor(q() * W), 4 + Math.floor(q() * (w0 - 6)), q() < 0.6 ? C.plasterLo : C.plasterHi);
  r(g, 0, 0, W, 4, C.trim); r(g, 0, 3, W, 1, C.trimHi); r(g, 0, 4, W, 1, '#d9cfc2');            // the cap (the house's dark blue trim), its shadow
  r(g, 0, w0, W, F - w0, C.wood);                                                                 // the wainscot: vertical planks of the gable's wood
  for (let x = 0; x < W; x += 6) { r(g, x, w0 + 2, 1, F - w0 - 5, C.woodLo); r(g, x + 1, w0 + 2, 1, F - w0 - 5, C.woodHi); if (q() < 0.5) px(g, x + 3, w0 + 5 + Math.floor(q() * 8), C.woodLo); }
  r(g, 0, w0, W, 2, C.woodDark); r(g, 0, w0, W, 1, '#9a6a52');                                    // its rail
  r(g, 0, F - 3, W, 3, '#4a2f2a'); r(g, 0, F - 3, W, 1, '#6a4438');                               // the skirting
  for (let y = 0; y < 5; y++) shade(g, 0, F + y, W, 1, 0.2 - y * 0.04);                         // on the floor
  c.pad = 0; return c;
}
/* a side wall's cap, h px long, seen from above: the dark blue trim; windows (y from, y to, in the sprite) as glass in it; a thin
   shadow on the floor on the room's side (left: a left wall, the room to its right) */
function sideCapSpr(left, h, windows = []) {
  const S = ROOM.SIDE, [c, g] = mk(S + 3, h), x0 = left ? 0 : 3;
  r(g, x0, 0, S, h, C.trim); r(g, left ? x0 + S - 1 : x0, 0, 1, h, C.trimHi); r(g, left ? x0 : x0 + S - 1, 0, 1, h, C.trimLo);
  for (const [a, b] of windows) {
    r(g, x0, a, S, b - a, C.frame); r(g, x0 + 2, a + 1, S - 4, b - a - 2, C.glassSky); r(g, x0 + 2, a + 2, 1, Math.max(1, (b - a) >> 2), C.glassSunHi);
    r(g, x0 + 1, a + ((b - a) >> 1), S - 2, 1, C.frame);
    r(g, left ? x0 + S : x0 - 1, a - 1, 1, b - a + 2, C.wood);                                       // the sill on the room's side
  }
  for (let i = 0; i < 3; i++) shade(g, left ? S + i : 2 - i, 0, 1, h, 0.16 - i * 0.05);
  c.pad = 0; return c;
}
/* a front wall's cap, w px long, seen from above (the wall itself hidden, as the camera looks down past it): the dark blue trim,
   the windows as sunlit glass in it with a wooden sill on the room's side, the door (red, its two leaves) and the doormat in front
   of it; a shadow on the floor above it. x0: where the sprite starts on the map (windows and door are given in map px); a door
   may bring its own colours (col, hi: an inner door of wood instead of the red front door).
   The cap starts TOP px below the sprite's top */
const CAP_TOP = 12;
function frontCapSpr(x0, w, windows = [], door = null) {
  const K = ROOM.CAP, [c, g] = mk(w, CAP_TOP + K);
  for (let y = 0; y < 3; y++) shade(g, 0, CAP_TOP - 1 - y, w, 1, 0.16 - y * 0.05);
  r(g, 0, CAP_TOP, w, K, C.trim); r(g, 0, CAP_TOP, w, 1, C.trimHi); r(g, 0, CAP_TOP + K - 1, w, 1, C.trimLo);
  for (const win of windows) {
    const a = win.x0 - x0, b = win.x1 - x0;
    r(g, a, CAP_TOP, b - a, K, C.frame); r(g, a + 1, CAP_TOP + 1, b - a - 2, K - 2, C.glassSun); r(g, a + 2, CAP_TOP + 1, Math.max(1, (b - a) >> 2), 1, C.glassSunHi);
    for (const [p0] of (win.panes || []).slice(1)) r(g, p0 - x0 - 1, CAP_TOP + 1, 1, K - 2, C.frame);
    r(g, a - 1, CAP_TOP - 1, b - a + 2, 1, C.wood);                                                // the sill
  }
  if (door) {
    const a = door.x0 - x0, dw = door.x1 - door.x0, m = a + (dw >> 1);
    r(g, a, CAP_TOP, dw, K, C.frame); r(g, a + 1, CAP_TOP + 1, dw - 2, K - 2, door.col || C.door); r(g, a + 1, CAP_TOP + 1, dw - 2, 1, door.hi || C.doorHi); r(g, m, CAP_TOP + 1, 1, K - 2, C.frame);
    px(g, m - 2, CAP_TOP + 2, '#e6c36a'); px(g, m + 2, CAP_TOP + 2, '#e6c36a');
    const mw = dw - 2, mx = a + 1, my = CAP_TOP - 11;                                                 // the doormat
    r(g, mx, my, mw, 9, '#6e3d46'); r(g, mx + 1, my + 1, mw - 2, 7, '#b9666f');
    for (let i = 3; i < mw - 3; i += 5) { r(g, mx + i, my + 2, 2, 5, '#a4565f'); px(g, mx + i, my + 3, '#e6b9a8'); }
  }
  c.pad = 0; return c;
}
/* the carpet under the table: dark (the house's night blue), a fine pattern, a thin warm border, w x h */
function carpetSpr(w, h) {
  const [c, g] = mk(w, h);
  r(g, 0, 0, w, h, '#232637'); r(g, 2, 2, w - 4, h - 4, '#6b4a46'); r(g, 3, 3, w - 6, h - 6, '#2c3044'); r(g, 6, 6, w - 12, h - 12, '#33384e');
  for (let y = 9; y < h - 8; y += 6) for (let x = 9 + ((y / 6) % 2) * 3; x < w - 8; x += 6) { px(g, x, y, '#454b63'); px(g, x + 1, y, '#3b4057'); }
  r(g, 6, 6, w - 12, 1, '#3d4359'); for (let x = 1; x < w - 1; x += 3) { px(g, x, 0, '#3a3e52'); px(g, x, h - 1, '#3a3e52'); } // fringe
  c.pad = 0; return c;
}
/* a pendant lamp over the table, seen from above at an angle: a short bit of its cord, a wide dark shade, its warm rim, 13 x 9 */
const PENDANT = sprite(13, 9, g => {
  r(g, 6, 0, 1, 3, '#6a6a7e');
  r(g, 4, 3, 5, 1, C.trimHi); r(g, 2, 4, 9, 1, C.trim); r(g, 1, 5, 11, 2, C.trim); r(g, 3, 4, 3, 1, '#6a7396'); r(g, 2, 5, 2, 1, C.trimHi);
  r(g, 0, 7, 13, 1, '#d9a85a'); r(g, 1, 8, 11, 1, '#ffe3a0'); r(g, 4, 8, 5, 1, '#fff8e6');
});
/* a desk lamp, its arm reaching over the desk, the bulb under its red shade (bottom right), 9 x 11 */
const DESK_LAMP = sprite(9, 11, g => {
  r(g, 0, 9, 5, 2, '#3a3a48'); r(g, 0, 9, 5, 1, '#5a5a6a'); r(g, 2, 4, 1, 5, '#5a5a6a'); px(g, 3, 3, '#5a5a6a');
  r(g, 3, 0, 6, 3, '#e8707c'); r(g, 4, 0, 4, 1, '#f29aa2'); r(g, 3, 3, 6, 1, '#b9505c'); r(g, 4, 4, 4, 1, '#fff2c2'); r(g, 5, 4, 2, 1, '#ffffff');
});
/* a floor lamp: a round foot, a thin pole, a cream fabric shade lit from inside, 10 x 34 */
const FLOOR_LAMP = sprite(10, 34, g => {
  r(g, 1, 32, 8, 2, '#3a3a48'); r(g, 2, 32, 6, 1, '#5a5a6a'); r(g, 4, 7, 2, 25, '#5a5a6a'); r(g, 4, 7, 1, 25, '#7a7a8a');
  r(g, 1, 0, 8, 1, '#e3d2b4'); r(g, 0, 1, 10, 6, '#efe0c4'); r(g, 0, 1, 1, 6, '#f8eedb'); r(g, 9, 1, 1, 6, '#d6c3a2'); r(g, 0, 6, 10, 1, '#ffe9b0');
});

export { ANNEX_FRONT, ANNEX_SIDE, ANNEX_WIN, CAP_TOP, C as HOUSE_COL, DESK_LAMP, FLOOR_LAMP, FRONT_DOOR, FRONT_WINDOWS, PENDANT, ROOM, backWallSpr, carpetSpr, frontCapSpr, sideCapSpr };
