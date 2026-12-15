/* Garden scenery: fences, hen house, nest, sign, snowman, the car, the Stadtbahn, archway, garages, hammock, roost, lamps, cats. */
import { T } from '../../engine/canvas.js';
import { K0, K1, K10, K2, K3, K4, K5, K6, K7, K8, K9, R, tint } from '../../engine/palette.js';
import { mk, px, r, sprite } from '../../engine/gfx.js';
import { FR } from '../../sprites/player.js';
import { pixText } from '../../engine/pixelfont.js';
import { gateSpr } from '../../sprites/story.js';
import { boardSpr, chairSpr, deskSpr, giftSpr, plantSpr, shelfSpr, tableSpr, winSpr } from '../../sprites/interior.js';
import { HOUSE_AL, HOUSE_ART, HOUSE_SIGN, HOUSE_WINDOWS } from '../../sprites/house-data.js';
import { kfLogoSmall } from '../../sprites/logo.js';
import { FENCE_AL, FENCE_ART, FENCE_PAL } from '../../sprites/fence-data.js';
import { benchSpr, fenceSpr } from '../../sprites/objects.js';

/* ---------- scenery sprites ---------- */
function fenceVSpr(n) {
  const h = n * 16;
  return sprite(6, h, g => {
    r(g, 2, 0, 2, h, K8); r(g, 3, 0, 1, h, K6);
    for (let i = 0; i <= n; i++) { const y = Math.min(h - 3, i * 16); r(g, 0, y, 6, 3, K9); r(g, 0, y, 6, 1, K10); }
  });
}
function henhouseSpr() {
  return sprite(44, 32, g => {
    r(g, 2, 12, 40, 20, K8); for (let x = 5; x < 42; x += 5) r(g, x, 12, 1, 20, K7);
    r(g, 0, 4, 44, 10, K4); r(g, 4, 0, 36, 6, K4); r(g, 0, 4, 44, 3, K10); r(g, 4, 0, 36, 2, K10); r(g, 0, 13, 44, 2, K2);
    r(g, 16, 17, 12, 15, K2); r(g, 18, 19, 8, 13, K1); r(g, 16, 28, 12, 2, K6);
    r(g, 5, 17, 7, 7, K2); r(g, 6, 18, 5, 5, K10); r(g, 33, 17, 7, 7, K2); r(g, 34, 18, 5, 5, K10);
    r(g, 0, 30, 44, 2, K6);
  });
}
function nestSpr() { return sprite(14, 8, g => { r(g, 1, 2, 12, 5, K6); r(g, 0, 3, 14, 3, K7); r(g, 3, 3, 8, 3, K8); for (let i = 0; i < 6; i++) r(g, 1 + i * 2, 2 + (i % 2), 2, 1, K9); r(g, 6, 4, 2, 1, K10); }); }
function signSpr(text) { const w = text.length * 4 + 4; return sprite(w, 14, g => { r(g, w / 2 - 1, 8, 2, 6, K4); r(g, 0, 0, w, 9, K2); r(g, 1, 1, w - 2, 7, K10); pixText(g, 2, 2, text, K0); }); }
function snowmanSpr() {
  return sprite(16, 24, g => {
    const c = (x, y, rr, col) => { for (let j = -rr; j <= rr; j++) { const hw = Math.round(Math.sqrt(rr * rr - j * j)); r(g, x - hw, y + j, hw * 2, 1, col); } };
    c(8, 17, 6, K9); c(8, 10, 5, K10); c(8, 4, 4, K10);
    r(g, 3, 0, 10, 2, K2); r(g, 5, -1 < 0 ? 0 : 0, 6, 1, K2); px(g, 6, 4, K0); px(g, 10, 4, K0); r(g, 8, 5, 4, 1, K4);
    px(g, 8, 9, K2); px(g, 8, 12, K2); px(g, 8, 15, K2); r(g, 0, 8, 3, 1, K3); r(g, 13, 9, 3, 1, K3);
    r(g, 2, 3, 2, 4, K2); r(g, 12, 3, 2, 4, K2); r(g, 3, 2, 10, 1, K3);
  });
}
/* the white company car (an electric SUV, shown simply as "the car") parked beside the front gate; side view, nose pointing left. Plain colours, no brand marks. */
function enyaqSpr() {
  const W = 74, H = 37, BODY = '#f3f6fb', LIGHT = '#ffffff', SHADE = '#dbe1ec', CREASE = '#bfc7d9', CLAD = '#434961', GLASS = '#4a6285', GLASS2 = '#86a6c9', PILLAR = '#2c3142', TYRE = '#262833', DISC = '#4a5066', SPOKE = '#cdd3e0', DARK = '#343849', RAIL = '#9aa3b8';
  // tall SUV profile (nose at the left): high short bonnet, steep windscreen, long flat roof, almost upright tailgate
  const top = x => x < 1 ? 17 : x < 20 ? 16 - (x - 1) * 0.16 : x < 32 ? 13 - (x - 20) * 0.875 : x < 62 ? 2.5 + (x - 32) * 0.01 : x < 72 ? 2.8 + (x - 62) * 0.75 : 10.3;
  return sprite(W, H, g => {
    for (let x = 0; x < W; x++) {
      const t = Math.round(top(x));
      for (let y = t; y <= 27; y++) px(g, x, y, y === t ? LIGHT : y >= 25 ? CLAD : y >= 21 ? SHADE : BODY);
    }
    // roof rails, character line along the flank, chrome strip under the windows
    r(g, 34, 1, 26, 1, RAIL); px(g, 36, 2, RAIL); px(g, 58, 2, RAIL);
    r(g, 7, 18, 63, 1, CREASE); r(g, 21, 15, 51, 1, LIGHT);
    // windows: tall dark band, black b-pillar, soft sheen
    for (let x = 22; x < 72; x++) {
      const t = Math.round(top(x)) + 2;
      for (let y = t; y <= 14; y++) px(g, x, y, (x >= 45 && x <= 47) ? PILLAR : (y === t || (x + y) % 11 === 0) ? GLASS2 : GLASS);
    }
    // wing mirror, door seams and flush handles
    r(g, 18, 12, 5, 3, LIGHT); r(g, 18, 14, 5, 1, CREASE);
    for (const x of [24, 46, 65]) r(g, x, 16, 1, 8, CREASE);
    r(g, 36, 17, 5, 1, CREASE); r(g, 55, 17, 5, 1, CREASE);
    // nose: closed black front with the slim LED light, tail: light bar and bumper
    r(g, 0, 18, 5, 10, DARK); r(g, 0, 16, 9, 1, '#ffe9a0'); r(g, 0, 17, 5, 1, '#fff6d0'); r(g, 1, 22, 3, 1, '#59607a');
    r(g, 72, 10, 2, 5, '#e8707c'); r(g, 72, 15, 2, 8, SHADE); r(g, 71, 23, 3, 5, CLAD);
    // wheel arches (dark flares) and big aero wheels
    for (const cx of [15, 59]) {
      for (let j = -11; j <= 0; j++) { const hw = Math.round(Math.sqrt(121 - j * j)); r(g, cx - hw, 28 + j, hw * 2 + 1, 1, DARK); }
      for (let j = -8; j <= 8; j++) { const hw = Math.round(Math.sqrt(64 - j * j)); r(g, cx - hw, 28 + j, hw * 2 + 1, 1, TYRE); }
      for (let j = -6; j <= 6; j++) { const hw = Math.round(Math.sqrt(37 - j * j)); r(g, cx - hw, 28 + j, hw * 2 + 1, 1, DISC); }
      for (let k = 0; k < 5; k++) { const a = k * 1.2566 + 0.3; for (let q = 1; q <= 6; q++) px(g, cx + Math.round(Math.cos(a) * q), 28 + Math.round(Math.sin(a) * q), SPOKE); }
      r(g, cx - 1, 27, 3, 3, SPOKE); px(g, cx, 28, DARK);
    }
  });
}
/* (Dec 14) Nico's new office house (ke_haus.png), drawn as he drew it: a palette and two characters per pixel */
function houseSpr() {
  const n = HOUSE_AL.length, h = HOUSE_ART.rows.length, w = HOUSE_ART.rows[0].length / 2;
  const [c, g] = mk(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = HOUSE_ART.rows[y][2 * x], b = HOUSE_ART.rows[y][2 * x + 1]; if (a === '.') continue;
    g.fillStyle = HOUSE_ART.pal[HOUSE_AL.indexOf(a) * n + HOUSE_AL.indexOf(b)]; g.fillRect(x, y, 1, 1);
  }
  if (HOUSE_SIGN) { // (Dec 15) the company nameplate on the spot Nico marked: as on the old office, a dark plate with the white Klangerfinder mark
    const [sx, sy, sw, sh] = HOUSE_SIGN;
    r(g, sx, sy, sw, sh, '#1f1a28'); r(g, sx + 1, sy + 1, sw - 2, sh - 2, '#2b2233'); r(g, sx, sy, sw, 1, '#4b4060'); r(g, sx, sy + sh - 1, sw, 1, '#16121d');
    [[1, 1], [sw - 2, 1], [1, sh - 2], [sw - 2, sh - 2]].forEach(([dx, dy]) => px(g, sx + dx, sy + dy, '#6a6a7e')); // screws
    kfLogoSmall(g, sx + ((sw - 16) >> 1), sy + ((sh - 8) >> 1), '#fff6e6');
  }
  c.pad = 0; return c;
}
/* (Dec 15) ke_haus_3, at 2x: 204 x 168. In the sprite: the red door's middle and the bottom of the walls (the snow below them lies on the terrace).
   In the garden it stands in the middle of level 4 with its roof at the top of the map; GARDEN_DOOR: the 'door' spot in front of it
   (also where you come out of the office and where the drive home ends). */
const HOUSE_DOOR_X = 132, HOUSE_BASE_Y = 158, HOUSE_X = 74, HOUSE_WALL_Y = 138;   // (Dec 15) ke_haus_v5: its walls end on the grass just behind the pavement
const HOUSE_TOP = HOUSE_WALL_Y - HOUSE_BASE_Y;                                   // -20: the chimney stands above the map's top edge (the camera pans up there)
const CHIMNEY = { x: HOUSE_X + 86, y: HOUSE_TOP };                                // the top of the flue pipe, where the smoke comes out
const GARDEN_DOOR = { x: HOUSE_X + HOUSE_DOOR_X, y: 9 * T + 8 };   // on terrace row 9, the one row left in front of the house
const OFFICE = houseSpr(), GATE_C = tint(R.wood, () => gateSpr(false)), GATE_O = tint(R.wood, () => gateSpr(true)),
  HENHOUSE = tint(R.house, henhouseSpr), NEST = tint(R.straw, nestSpr), SNOWMAN = tint(R.snowman, snowmanSpr),
  TABLE = tint(R.wood, tableSpr), CHAIR = tint(R.house, chairSpr), DESK = tint(R.wood, deskSpr), PLANT = tint(R.green, plantSpr),
  BOARD = tint(R.wood, boardSpr), SHELF = tint(R.shelf, shelfSpr), WIN = tint(R.win, winSpr),
  GIFT1 = tint(R.gift, () => giftSpr(9, 8, K5)), GIFT2 = tint(R.gift, () => giftSpr(7, 6, K8)), GIFT3 = tint(R.gift, () => giftSpr(8, 7, K3)),
  BENCH = tint(R.wood, benchSpr), ENYAQ = enyaqSpr();
/* (Dec 15) the house's lit windows at night, like the stair lanterns (game/effects.js): for each window (its panes and mullions,
   HOUSE_WINDOWS) a soft glow in the window's own shape, a rectangle with rounded corners fading out over WIN_R px the way a
   lantern's glow does (white, by its alpha: the effects tint it and also cut the night out with it), and the panes alone, to make
   them shine. In the sprite's coordinates */
const WIN_R = 18, WIN_CORNER = 5;
function windowGlow(w, h) {
  const W = w + 2 * WIN_R, H = h + 2 * WIN_R, [c, g] = mk(W, H), im = g.createImageData(W, H), rr = Math.min(WIN_CORNER, w / 2, h / 2);
  const stops = [[0, 1], [0.3, 0.55], [0.65, 0.18], [1, 0]];        // the lanterns' fall-off, from the window's edge outwards
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const qx = Math.abs(x + 0.5 - W / 2) - (w / 2 - rr), qy = Math.abs(y + 0.5 - H / 2) - (h / 2 - rr);
    const d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - rr; // distance outside the rounded rectangle
    const t = Math.max(0, d) / WIN_R; if (t >= 1) continue;
    let a = 0; for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) { const [t0, a0] = stops[i - 1], [t1, a1] = stops[i]; a = a0 + (a1 - a0) * (t - t0) / (t1 - t0); break; }
    const o = (y * W + x) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = 255; im.data[o + 3] = Math.round(a * 255);
  }
  g.putImageData(im, 0, 0); return c;
}
const HOUSE_GLOWS = HOUSE_WINDOWS.map(([x, y, w, h]) => {
  const [pc, pg] = mk(w, h), src = OFFICE.getContext('2d').getImageData(x, y, w, h).data;
  for (let i = 0; i < w * h; i++) { const r = src[i * 4], gg = src[i * 4 + 1], b = src[i * 4 + 2]; if (src[i * 4 + 3] && r > 235 && gg > 180 && gg < 216 && b > 135 && b < 179) px(pg, i % w, i / w | 0, '#ffe08a'); }
  return { x, y, w, h, R: WIN_R, glow: windowGlow(w, h), panes: pc };
});
const mkFence = n => tint(R.wood, () => fenceSpr(n)), mkFenceV = n => tint(R.wood, () => fenceVSpr(n));
/* (Dec 15) the hen pen's new fence: Nico's fence_set_3 pieces (sprites/fence-data.js), halved, as drawn */
function fencePiece(k) {
  const rows = FENCE_ART[k], n = FENCE_AL.length, h = rows.length, w = rows[0].length / 2, [c, g] = mk(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = rows[y][2 * x], b = rows[y][2 * x + 1]; if (a !== '.') px(g, x, y, FENCE_PAL[FENCE_AL.indexOf(a) * n + FENCE_AL.indexOf(b)]); }
  c.pad = 0; return c;
}
const FP_ = {}; ['POST', 'BRACE', 'LATCH', 'GATE', 'VSIDE', 'VGATE'].forEach(k => { FP_[k] = fencePiece(k); });
// a run along x: posts centred on x = 0 and x = len (the corners) and evenly between, about 21 px apart (Nico's section), the braced
// section stretched to fit between them; 25 px tall, its foot on the sprite's bottom; the sprite starts half a post left of x = 0
function penFence(len) {
  const P = FP_.POST, n = Math.max(1, Math.round(len / 21)), w = len + P.width, [c, g] = mk(w, P.height), half = P.width >> 1;
  for (let i = 0; i < n; i++) { const a = Math.round(i * len / n) + P.width, b = Math.round((i + 1) * len / n); g.drawImage(FP_.BRACE, a - 1, 0, b - a + 2, P.height); }
  for (let i = 0; i <= n; i++) g.drawImage(P, Math.round(i * len / n), 0);
  c.half = half; c.pad = 0; return c;
}
// (Dec 15) a run along y, seen from the side: Nico's side piece as drawn (a post with the rails above it) repeated close together,
// about every 16 px down to foot y1, each one in front of the one behind it; none on the corner post at y0 (Dec 15: its rails stuck
// out above the run along x there). Returns the sprite and its top (y of the map)
const SIDE_STEP = 16;
function penFenceV(y0, y1) {
  const P = FP_.VSIDE, n = Math.max(1, Math.round((y1 - y0) / SIDE_STEP)), top = Math.round(y0 + (y1 - y0) / n) - P.height, [c, g] = mk(P.width, y1 - top);
  const feet = []; for (let i = 1; i <= n; i++) { const f = Math.round(y0 + (y1 - y0) * i / n); feet.push(f); g.drawImage(P, 0, f - P.height - top); }
  c.pad = 0; return { spr: c, top, feet, post: P };
}
// the pen's gate in its east side, shut: Nico's side piece of the gate as drawn, the gate edge-on above its latch post (foot y)
function penGateShut() { return FP_.VGATE; }
// ...and open: swung out east into the yard, so you see its front: the hinge post and the picket gate
function penGateOpen() { const c = FP_.GATE; return c; }

/* ---------- the Stadtbahn ---------- */
function trainSpr() { // a two-car Stuttgart Stadtbahn, yellow, black window band, grey roof. Tall enough to hide the player standing on the platform behind it
  const W = 208, H = 54, Y = '#f2b90f', YH = '#ffd84d', YS = '#d49a00', GL = '#171d28', GR = '#37465c', RF = '#6b717b', SK = '#3e4149';
  const car = g => { // the left car, drawn 0..98 with its cab on the left
    r(g, 2, 1, 94, 6, RF); r(g, 2, 1, 94, 1, '#9aa0aa'); r(g, 2, 6, 94, 1, '#4d525b'); [14, 40, 64].forEach(x => { r(g, x, 0, 16, 2, '#8b919b'); r(g, x, 0, 16, 1, '#b3b8c2'); });
    r(g, 0, 7, 98, 41, Y); r(g, 0, 8, 98, 1, YH); r(g, 0, 43, 98, 4, YS); r(g, 0, 47, 98, 3, SK); r(g, 0, 47, 98, 1, '#5a5e68');
    r(g, 0, 12, 98, 19, GL); r(g, 0, 13, 98, 1, GR); r(g, 0, 14, 98, 1, '#232c3b'); r(g, 0, 30, 98, 1, '#0d1118');
    for (let x = 29; x < 98; x += 12) if (x < 28 || (x > 44 && x < 62) || x > 76) r(g, x, 12, 2, 19, Y);
    // nose: slanted windscreen
    for (let y = 12; y < 31; y++) { const o = Math.round((y - 12) * 0.22); r(g, 0, y, o, 1, Y); }
    r(g, 11, 9, 5, 38, Y); r(g, 11, 12, 1, 19, YS);
    r(g, 0, 40, 3, 2, '#fff3c4'); r(g, 0, 47, 3, 3, SK);
    // two double doors
    [30, 64].forEach(x => {
      r(g, x, 9, 14, 38, Y); r(g, x, 9, 14, 1, YH); r(g, x, 9, 1, 38, YS); r(g, x + 13, 9, 1, 38, YS); r(g, x, 46, 14, 1, YS);
      r(g, x + 2, 12, 4, 30, GL); r(g, x + 8, 12, 4, 30, GL); r(g, x + 2, 13, 4, 1, GR); r(g, x + 8, 13, 4, 1, GR); r(g, x + 6, 12, 2, 30, YS);
      r(g, x + 5, 36, 4, 2, '#8a6a00');
    });
    r(g, 18, 36, 8, 5, YS); r(g, 46, 36, 14, 5, YS); r(g, 78, 36, 16, 5, YS);
    // bogies
    [8, 70].forEach(x => { r(g, x, 50, 22, 4, '#2a2c32'); r(g, x + 2, 51, 4, 3, '#8b8f99'); r(g, x + 16, 51, 4, 3, '#8b8f99'); });
  };
  return sprite(W, H, g => {
    car(g);
    g.save(); g.translate(W, 0); g.scale(-1, 1); car(g); g.restore();
    // articulation joint
    r(g, 98, 3, 12, 46, '#25262b'); for (let x = 99; x < 110; x += 2) r(g, x, 7, 1, 41, '#3b3d46'); r(g, 98, 1, 12, 5, '#4d525b'); r(g, 98, 47, 12, 3, '#15161a');
  });
}
const TRAIN_S = tint(R.train, trainSpr);
const TRAIN_X = 56, TRAIN_W = 208;
const STOP = sprite(12, 26, g => { r(g, 5, 10, 2, 16, '#8a86a0'); r(g, 0, 0, 12, 12, '#ffffff'); r(g, 1, 1, 10, 10, '#4d6fae'); pixText(g, 4, 3, 'U', '#ffffff'); });

/* ---------- the entrance archway ---------- */
function archSpr() {
  const W = 80, H = 66, cx = 39.5;
  return sprite(W, H, g => {
    [2, 71].forEach(x => {
      r(g, x, 24, 7, 42, '#a8795f'); r(g, x, 24, 2, 42, '#c19478'); r(g, x + 5, 24, 2, 42, '#7d5545');
      r(g, x - 1, 60, 9, 6, '#cfd3e0'); r(g, x - 1, 60, 9, 1, '#f4f6fb'); r(g, x - 1, 65, 9, 1, '#a9aec0');
      r(g, x - 1, 22, 9, 3, '#f4f8ff');
    });
    g.translate(0, 14);
    r(g, 10, 14, 60, 14, '#f6ecd9'); r(g, 10, 14, 60, 1, '#ffffff'); r(g, 10, 27, 60, 1, '#d9c6a4');
    r(g, 11, 15, 58, 1, '#c4565f'); r(g, 11, 26, 58, 1, '#c4565f');
    for (let x = 4; x < 76; x++) {
      const k = Math.abs(x - cx) / 36, y = Math.round(12 - 11 * (1 - k * k));
      r(g, x, y, 1, 4, '#a8795f'); px(g, x, y, '#c19478'); px(g, x, y + 3, '#7d5545');
      px(g, x, y - 1, '#ffffff'); if (x % 3 !== 2) px(g, x, y - 2, '#f4f8ff');
    }
    for (let x = 5; x < 75; x += 2) {
      const k = Math.abs(x - cx) / 36, y = Math.round(12 - 11 * (1 - k * k));
      px(g, x, y + 4, '#4d7a65'); px(g, x + 1, y + 5, '#6a977a'); px(g, x, y + 5, '#3b6354');
      if (x % 6 === 5) px(g, x, y + 6, '#e8707c'); else if (x % 6 === 1) px(g, x, y + 6, '#f7dd8c');
    }
    pixText(g, 15, 19, 'KLANGERFINDER', '#3a2a3c');
  });
}
const ARCH = archSpr();
function garageSpr(L) {
  const W = 6 + L, H = 46;
  return sprite(W, H, g => {
    r(g, 0, 0, W, H, '#7d5545'); r(g, 0, 0, W, 3, '#4b4857'); r(g, 0, 0, W, 1, '#625e72'); r(g, 0, 3, W, 1, '#3b2a30');
    r(g, 3, 5, L, H - 5, '#a8795f');
    for (let y = 9; y < H - 3; y += 8) { r(g, 3, y, L, 1, '#7d5545'); r(g, 3, y + 1, L, 1, '#c19478'); }
    r(g, 3, 5, L, 1, '#c19478');
    r(g, 0, H - 2, W, 2, '#b9ab9b');
    const hx = Math.round(W / 2) - 4;
    r(g, hx, 33, 8, 3, '#4b4857'); r(g, hx, 33, 8, 1, '#7a768a'); r(g, hx, 36, 8, 1, '#8a6150');
  });
}
function hammockSpr(ropes) {
  const W = 60, H = 22, yT = x => 3 + Math.round(8 * Math.sin(Math.PI * (x - 1) / 58));
  return sprite(W, H, g => {
    if (ropes) { for (let k = 0; k < 6; k++) { px(g, 1 + k, 0 + Math.round(k * 0.6), '#d8c4a8'); px(g, 58 - k, 0 + Math.round(k * 0.6), '#d8c4a8'); } for (let y = 0; y < 4; y++) { px(g, 0, y, '#d8c4a8'); px(g, 59, y, '#d8c4a8'); } }
    for (let x = 1; x < 59; x++) { const y = yT(x), s = (x >> 2) % 2; r(g, x, y, 1, 3, s ? '#f6ecd9' : '#e8707c'); px(g, x, y, s ? '#ffffff' : '#f2a0a8'); px(g, x, y + 2, s ? '#cbbfae' : '#b94f5c'); }
    if (ropes) { for (let k = 0; k < 6; k++) { const x = 1 + k, y = yT(x) - 1; if (y > Math.round(k * 0.6)) px(g, x, y, '#d8c4a8'); const x2 = 58 - k, y2 = yT(x2) - 1; if (y2 > Math.round(k * 0.6)) px(g, x2, y2, '#d8c4a8'); } }
  });
}
const HAMMOCK = hammockSpr(true), HAMMOCK_CLOTH = hammockSpr(false), ZZ = sprite(5, 5, g => pixText(g, 0, 0, 'Z', '#ffffff'));
const LIE = (() => { const s = FR.d.stand, [cc, g] = mk(s.height, s.width); g.translate(0, s.width); g.rotate(-Math.PI / 2); g.drawImage(s, 0, 0); cc.pad = 1; return cc; })();
function moundSpr(w, h) {
  return sprite(w, h, g => {
    for (let x = 0; x < w; x++) {
      const k = Math.sin(Math.PI * (x + 0.5) / w), top = h - Math.max(2, Math.round((h - 1) * Math.pow(k, 0.6)));
      r(g, x, top, 1, h - top, '#f6f9fe'); px(g, x, top, '#ffffff');
      r(g, x, h - 2, 1, 2, '#c3cfe4'); if (x > w * 0.62 && top < h - 3) r(g, x, top + 2, 1, h - top - 4, '#e3ebf7');
      if ((x * 7 + w) % 5 === 0 && top + 3 < h - 2) px(g, x, top + 3, '#ffffff');
    }
  });
}
const MOUNDS = [moundSpr(16, 11), moundSpr(15, 10), moundSpr(16, 12)];
/* (Dec 15) chimney smoke: soft round puffs, sizes 3..11 px, a cool grey that reads against the snowy forest (drawn with fading alpha by the house) */
const SMOKE = [3, 4, 5, 7, 8, 9, 11].map(d => {
  const [c, g] = mk(d, d), m = (d - 1) / 2;
  for (let y = 0; y < d; y++) for (let x = 0; x < d; x++) {
    const q = ((x - m) ** 2 + (y - m) ** 2) / ((d / 2) ** 2); if (q > 1) continue;
    px(g, x, y, q > 0.72 ? '#565d70' : y > m + d * 0.15 && q > 0.3 ? '#6e7588' : (x < m && y < m && q > 0.3) ? '#b4bac7' : '#8c93a5');
  }
  return c;
});
const smokePuff = k => SMOKE[Math.max(0, Math.min(SMOKE.length - 1, k))];
/* (Dec 15) a flat patch of snow lying on the pavers (kind 'decal': baked into the ground), a ragged blob with a soft blue shade along its lower edge */
function snowPatch(w, h, seed) {
  const [c, g] = mk(w, h), cx = (w - 1) / 2, cy = (h - 1) / 2;
  const n = (x, y) => { const v = Math.sin((x * 12.9898 + y * 78.233 + seed * 37.719) * 1.0) * 43758.5453; return v - Math.floor(v); };
  const inside = (x, y) => { const a = Math.atan2((y - cy) / h, (x - cx) / w), rr = 1 + 0.18 * Math.sin(3 * a + seed) + 0.12 * Math.sin(5 * a + seed * 2.3);
    return ((x - cx) / (w / 2)) ** 2 + ((y - cy) / (h / 2)) ** 2 <= rr * rr * 0.92 - (n(x, y) < 0.18 ? 0.12 : 0); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!inside(x, y)) continue;
    const edgeDown = !inside(x, y + 1), edgeUp = !inside(x, y - 1);
    const edge2 = edgeDown || !inside(x, y + 2);
    px(g, x, y, edgeDown ? '#bccbe2' : edge2 ? '#d9e3f1' : edgeUp ? '#ffffff' : n(x, y) < 0.1 ? '#ffffff' : n(x, y) > 0.88 ? '#e2eaf6' : '#eff4fb');
  }
  return c;
}
const REEDS = sprite(13, 17, g => { [[1, 8, 5], [4, 3, 10], [7, 6, 7], [10, 10, 4]].forEach(([x, top, h]) => { r(g, x, top + 2, 2, 17 - top - 2, '#8fbf79'); r(g, x, top, 2, 4, '#b07a58'); r(g, x, top, 1, 4, '#c99572'); }); });
const GARAGE2 = garageSpr(70), GARAGE1 = garageSpr(34);

/* ---------- the hen roost: seven spots, seven notes ---------- */
const NOTE_COL = ['#e8707c', '#f0a86a', '#f3d98a', '#8fc79a', '#7fb8d8', '#9b8fd4', '#d69ac8'];
const ROOST_X = 3 * T + 2, ROOST_TOP = 30 * T + 4, PERCH_Y = ROOST_TOP + 1;
const SLOT_X = [0, 1, 2, 3, 4, 5, 6].map(i => ROOST_X + 8 + Math.round(i * 13.5));
const ROOST = tint(R.wood, () => sprite(96, 12, g => {
  [0, 93].forEach(x => { r(g, x, 0, 3, 12, K5); r(g, x, 0, 1, 12, K7); });
  r(g, 0, 0, 96, 4, K9); r(g, 0, 0, 96, 1, K10); r(g, 0, 3, 96, 1, K6);
  r(g, 2, 4, 92, 8, K7); r(g, 2, 4, 92, 1, K8); r(g, 2, 11, 92, 1, K5);
}));
function featherSpr(big, flip) {
  const s = big
    ? sprite(11, 6, g => { r(g, 1, 4, 8, 1, '#e5b13c'); r(g, 2, 3, 7, 1, '#f7dd8c'); r(g, 3, 2, 6, 1, '#f7dd8c'); r(g, 5, 1, 4, 1, '#fff0b0'); r(g, 7, 0, 3, 1, '#fff0b0'); r(g, 0, 5, 2, 1, '#c98f2a'); })
    : sprite(7, 4, g => { r(g, 1, 3, 4, 1, '#e5b13c'); r(g, 2, 2, 4, 1, '#f7dd8c'); r(g, 4, 1, 3, 1, '#f7dd8c'); px(g, 5, 0, '#fff0b0'); px(g, 0, 3, '#c98f2a'); });
  if (!flip) return s;
  const [c, g2] = mk(s.width, s.height); g2.translate(s.width, 0); g2.scale(-1, 1); g2.drawImage(s, 0, 0); c.pad = 1; return c;
}
const FEATHER = [featherSpr(false, false), featherSpr(false, true)], FEATHER_L = featherSpr(true, false);
const SPARK = (() => { const [c, g] = mk(5, 5); r(g, 2, 0, 1, 5, '#fff2b8'); r(g, 0, 2, 5, 1, '#fff2b8'); px(g, 2, 2, '#ffffff'); c.pad = 0; return c; })();
const NOTES = NOTE_COL.map(c => sprite(5, 7, g => { r(g, 3, 0, 1, 5, c); r(g, 4, 1, 1, 2, c); r(g, 0, 4, 3, 2, c); px(g, 1, 3, c); }));

/* ---------- the hanging garden: lamps and planters ---------- */
const LAMP = sprite(7, 26, g => {
  r(g, 3, 9, 2, 17, '#5b4a63'); r(g, 3, 9, 1, 17, '#7a6682'); r(g, 1, 24, 6, 2, '#5b4a63');
  r(g, 0, 0, 7, 2, '#5b4a63'); r(g, 1, 2, 5, 7, '#5b4a63'); r(g, 2, 3, 3, 5, '#ffe9a6'); px(g, 3, 4, '#fffbe6'); r(g, 1, 9, 5, 1, '#7a6682');
});

/* ---------- cats ---------- */
function catSpr(pose, frame, flip, P) {
  const { c, a, e } = P;
  const w = pose === 'sit' ? 14 : pose === 'walk' ? 14 : 14, h = pose === 'sit' ? 12 : pose === 'walk' ? 10 : 8;
  const s = sprite(w, h, g => {
    if (pose === 'sit') {
      r(g, 4, 5, 6, 6, c); r(g, 3, 4, 4, 7, c); r(g, 1, 1, 5, 5, c); r(g, 1, 0, 1, 1, c); r(g, 5, 0, 1, 1, c);
      px(g, 2, 3, e); px(g, 4, 3, e); px(g, 3, 4, a);
      px(g, 6, 6, a); px(g, 8, 6, a); px(g, 6, 8, a); px(g, 8, 8, a);
      r(g, 3, 11, 3, 1, a); r(g, 7, 11, 3, 1, a); r(g, 10, 10, 3, 2, c);
      if (frame) { r(g, 12, 8, 1, 3, c); px(g, 13, 7, c); } else { r(g, 12, 5, 1, 6, c); }
    } else if (pose === 'walk') {
      r(g, 4, 3, 8, 4, c); r(g, 0, 1, 5, 4, c); r(g, 0, 0, 1, 1, c); r(g, 3, 0, 1, 1, c); px(g, 1, 2, e);
      px(g, 7, 3, a); px(g, 9, 3, a); px(g, 11, 3, a);
      r(g, 12, 0, 1, 4, c); px(g, 13, 0, c);
      if (frame) { r(g, 4, 7, 1, 3, a); r(g, 6, 7, 1, 2, a); r(g, 9, 7, 1, 2, a); r(g, 11, 7, 1, 3, a); }
      else { r(g, 4, 7, 1, 2, a); r(g, 6, 7, 1, 3, a); r(g, 9, 7, 1, 3, a); r(g, 11, 7, 1, 2, a); }
    } else {
      r(g, 2, frame ? 2 : 3, 10, frame ? 6 : 5, c); r(g, 0, 4, 4, 4, c); r(g, 0, 3, 1, 1, c); r(g, 3, 3, 1, 1, c);
      r(g, 1, 6, 2, 1, e); r(g, 10, 6, 4, 2, a);
      px(g, 5, frame ? 2 : 3, a); px(g, 7, frame ? 2 : 3, a); px(g, 9, frame ? 2 : 3, a);
    }
  });
  if (!flip) return s;
  const [cv2, g2] = mk(s.width, s.height); g2.translate(s.width, 0); g2.scale(-1, 1); g2.drawImage(s, 0, 0); cv2.pad = s.pad == null ? 1 : s.pad; return cv2;
}
function catSet(P) {
  const o = { l: {}, r: {} };
  ['l', 'r'].forEach(d => { const f = d === 'r'; o[d].sit = [catSpr('sit', 0, f, P), catSpr('sit', 1, f, P)]; o[d].walk = [catSpr('walk', 0, f, P), catSpr('walk', 1, f, P)]; o[d].sleep = [catSpr('sleep', 0, f, P), catSpr('sleep', 1, f, P)]; });
  return o;
}
const CAT_DARK = tint(R.catDark, () => catSet({ c: K2, a: K4, e: K10 })), CAT_LIGHT = tint(R.catLight, () => catSet({ c: K9, a: K6, e: K1 }));
const ZSPR = sprite(5, 5, g => { r(g, 0, 0, 4, 1, K10); px(g, 3, 1, K10); px(g, 2, 2, K10); px(g, 1, 3, K10); r(g, 0, 4, 4, 1, K10); });
const BED = tint(R.bed, () => sprite(28, 14, g => { r(g, 2, 4, 24, 9, K4); r(g, 4, 2, 20, 3, K4); r(g, 4, 4, 20, 7, K7); r(g, 2, 11, 24, 2, K3); r(g, 4, 2, 20, 1, K8); px(g, 6, 7, K6); px(g, 12, 8, K6); px(g, 18, 7, K6); }));

export { HOUSE_GLOWS, penFence, penFenceV, penGateOpen, penGateShut, CHIMNEY, HOUSE_WALL_Y, smokePuff, snowPatch, GARDEN_DOOR, HOUSE_BASE_Y, HOUSE_TOP, HOUSE_X, BED, BENCH, BOARD, CAT_DARK, CAT_LIGHT, CHAIR, DESK, ENYAQ, GARAGE1, GARAGE2, GATE_C, GATE_O, GIFT1, GIFT2, GIFT3, HAMMOCK, HAMMOCK_CLOTH, HENHOUSE, LAMP, LIE, MOUNDS, NOTES, NOTE_COL, OFFICE, PERCH_Y, PLANT, REEDS, ROOST, ROOST_TOP, ROOST_X, SHELF, SLOT_X, SNOWMAN, TABLE, TRAIN_S, TRAIN_W, TRAIN_X, WIN, ZSPR, ZZ, mkFence, mkFenceV };
