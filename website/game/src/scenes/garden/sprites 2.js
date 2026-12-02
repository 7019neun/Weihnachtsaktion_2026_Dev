/* Garden scenery: fences, hen house, nest, sign, snowman, the car, the Stadtbahn, archway, garages, hammock, roost, lamps, cats. */
import { T } from '../../engine/canvas.js';
import { K0, K1, K10, K2, K3, K4, K5, K6, K7, K8, K9, R, tint } from '../../engine/palette.js';
import { mk, px, r, sprite } from '../../engine/gfx.js';
import { FR } from '../../sprites/player.js';
import { pixText } from '../../engine/pixelfont.js';
import { gateSpr } from '../../sprites/story.js';
import { boardSpr, chairSpr, deskSpr, giftSpr, officeSpr, plantSpr, shelfSpr, tableSpr, winSpr, xmasTreeSpr } from '../../sprites/interior.js';
import { benchSpr, bushSpr, fenceSpr } from '../../sprites/objects.js';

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
const XMAS = tint(R.xmas, xmasTreeSpr), OFFICE = tint(R.house, officeSpr), GATE_C = tint(R.wood, () => gateSpr(false)), GATE_O = tint(R.wood, () => gateSpr(true)),
  HENHOUSE = tint(R.house, henhouseSpr), NEST = tint(R.straw, nestSpr), SNOWMAN = tint(R.snowman, snowmanSpr),
  TABLE = tint(R.wood, tableSpr), CHAIR = tint(R.house, chairSpr), DESK = tint(R.wood, deskSpr), PLANT = tint(R.green, plantSpr),
  BOARD = tint(R.wood, boardSpr), SHELF = tint(R.shelf, shelfSpr), WIN = tint(R.win, winSpr), BUSH = tint(R.bush, bushSpr),
  GIFT1 = tint(R.gift, () => giftSpr(9, 8, K5)), GIFT2 = tint(R.gift, () => giftSpr(7, 6, K8)), GIFT3 = tint(R.gift, () => giftSpr(8, 7, K3)),
  BENCH = tint(R.wood, benchSpr), ENYAQ = enyaqSpr();
const mkFence = n => tint(R.wood, () => fenceSpr(n)), mkFenceV = n => tint(R.wood, () => fenceVSpr(n));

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

/* ---------- the hanging garden: lamps, planters and the stair arrows ---------- */
const LAMP = sprite(7, 26, g => {
  r(g, 3, 9, 2, 17, '#5b4a63'); r(g, 3, 9, 1, 17, '#7a6682'); r(g, 1, 24, 6, 2, '#5b4a63');
  r(g, 0, 0, 7, 2, '#5b4a63'); r(g, 1, 2, 5, 7, '#5b4a63'); r(g, 2, 3, 3, 5, '#ffe9a6'); px(g, 3, 4, '#fffbe6'); r(g, 1, 9, 5, 1, '#7a6682');
});
const PLANTER = sprite(14, 11, g => {
  r(g, 0, 5, 14, 6, '#a8795f'); r(g, 0, 5, 14, 1, '#c19478'); r(g, 0, 10, 14, 1, '#7d5545'); r(g, 4, 5, 1, 6, '#8a6150'); r(g, 9, 5, 1, 6, '#8a6150');
  r(g, 1, 2, 12, 4, '#4d7a65'); r(g, 2, 1, 4, 2, '#6a977a'); r(g, 8, 1, 4, 2, '#6a977a');
  r(g, 2, 0, 3, 2, '#e8707c'); r(g, 8, 0, 3, 2, '#e8707c'); r(g, 6, 2, 2, 2, '#fff6e6'); px(g, 3, 1, '#f7dd8c'); px(g, 9, 1, '#f7dd8c');
});
const ARROW_UP = sprite(9, 9, g => { for (let i = 0; i < 5; i++) r(g, 4 - i, i, 1 + 2 * i, 1, '#fff1b8'); r(g, 3, 5, 3, 4, '#fff1b8'); r(g, 4, 1, 1, 3, '#ffffff'); });
const ARROW_DN = sprite(9, 9, g => { for (let i = 0; i < 5; i++) r(g, 4 - i, 8 - i, 1 + 2 * i, 1, '#ffd9dc'); r(g, 3, 0, 3, 4, '#ffd9dc'); r(g, 4, 5, 1, 3, '#ffffff'); });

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

export { ARROW_DN, ARROW_UP, BED, BENCH, BOARD, BUSH, CAT_DARK, CAT_LIGHT, CHAIR, DESK, ENYAQ, GARAGE1, GARAGE2, GATE_C, GATE_O, GIFT1, GIFT2, GIFT3, HAMMOCK, HAMMOCK_CLOTH, HENHOUSE, LAMP, LIE, MOUNDS, NOTES, NOTE_COL, OFFICE, PERCH_Y, PLANT, PLANTER, REEDS, ROOST, ROOST_TOP, ROOST_X, SHELF, SLOT_X, SNOWMAN, TABLE, TRAIN_S, TRAIN_W, TRAIN_X, WIN, XMAS, ZSPR, ZZ, mkFence, mkFenceV };
