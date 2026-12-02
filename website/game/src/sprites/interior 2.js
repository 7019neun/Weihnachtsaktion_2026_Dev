/* Interior sprites: the office building, christmas tree, gifts, furniture, boards, shelves, windows. */
import { K0, K1, K10, K2, K3, K4, K5, K6, K7, K8, K9 } from '../engine/palette.js';
import { px, r, sprite } from '../engine/gfx.js';
import { pixText } from '../engine/pixelfont.js';
import { kfLogoSmall } from './logo.js';

function officeSpr() {
  return sprite(112, 96, g => {
    r(g, 84, 2, 10, 22, K4); r(g, 84, 2, 10, 2, K10); r(g, 90, 4, 4, 20, K3);
    r(g, 0, 14, 112, 40, K3);
    for (let y = 18; y < 52; y += 4) { r(g, 0, y, 112, 1, K2); for (let x = ((y / 4) % 2) * 4; x < 112; x += 8) r(g, x, y, 1, 4, K2); r(g, 0, y + 1, 112, 1, K4); }
    r(g, 0, 14, 112, 6, K10); for (let x = 0; x < 112; x += 6) r(g, x, 20, 4, 2 + (x % 12 === 0 ? 1 : 0), K10);
    r(g, 0, 50, 112, 4, K1);
    r(g, 5, 54, 102, 42, K9);
    for (let x = 9; x < 107; x += 5) r(g, x, 54, 1, 42, K8);
    r(g, 5, 54, 102, 4, K6); r(g, 5, 90, 102, 6, K6);
    for (let x = 5; x < 107; x += 7) { r(g, x, 90, 1, 6, K4); r(g, x + 3, 93, 3, 1, K4); }
    // door
    r(g, 50, 62, 28, 34, K2); r(g, 52, 64, 11, 32, K4); r(g, 65, 64, 11, 32, K4);
    r(g, 54, 66, 7, 11, K3); r(g, 67, 66, 7, 11, K3); r(g, 54, 80, 7, 12, K3); r(g, 67, 80, 7, 12, K3);
    r(g, 60, 79, 2, 2, K10); r(g, 66, 79, 2, 2, K10); r(g, 48, 93, 32, 3, K7);
    // sign
    // christmas wreath on the door instead of a sign
    for (let yy = -6; yy <= 6; yy++) for (let xx = -6; xx <= 6; xx++) { const d = Math.hypot(xx, yy); if (d <= 5.6 && d >= 3) px(g, 64 + xx, 56 + yy, ((xx * 3 + yy * 5) & 3) ? '#4d7a65' : '#6a977a'); }
    [[-4, -2], [3, -4], [4, 2], [-2, 4], [0, -5]].forEach(([xx, yy]) => px(g, 64 + xx, 56 + yy, '#e8707c'));
    r(g, 62, 61, 5, 2, '#e8707c'); px(g, 64, 60, '#f6ecd9');
    // warm windows
    [11, 87].forEach(x => {
      r(g, x - 1, 62, 18, 20, K2); r(g, x, 63, 16, 18, '#fbe7a6'); r(g, x + 7, 63, 2, 18, K2); r(g, x, 71, 16, 2, K2);
      r(g, x + 1, 64, 5, 6, K9); r(g, x - 2, 82, 20, 3, K4); for (let i = 0; i < 5; i++) px(g, x + i * 4, 81, i % 2 ? K10 : K7);
    });
    // the company sign on the wall next to the door (left): a dark nameplate with the white Klangerfinder mark
    r(g, 30, 64, 18, 14, '#1f1a28'); r(g, 31, 65, 16, 12, '#2b2233'); r(g, 30, 64, 18, 1, '#4b4060'); r(g, 30, 77, 18, 1, '#16121d'); // one row taller: a free row under the logo
    px(g, 31, 65, '#6a6a7e'); px(g, 46, 65, '#6a6a7e'); px(g, 31, 76, '#6a6a7e'); px(g, 46, 76, '#6a6a7e'); // screws
    // the mark, hand-pixelled at 13 x 8 (rasterizing the SVG this small breaks up the arrow): the 45° arrow with its square head
    // and the bar below it, then the K (stem, arm, leg)
    kfLogoSmall(g, 31, 67, '#fff6e6');
    // fairy lights along the roof edge
    for (let x = 4; x < 110; x += 8) { px(g, x, 23, K10); px(g, x + 1, 23, K10); px(g, x, 24, K8); }
  });
}
function xmasTreeSpr() {
  return sprite(24, 38, g => {
    r(g, 10, 32, 4, 6, '#8a6150'); r(g, 10, 32, 1, 6, '#a8795f');
    [[2, 14, 10], [9, 18, 14], [17, 22, 18], [24, 26, 24]].forEach(([y, w, h], i) => {
      for (let k = 0; k < h / 2; k++) {
        const hw = Math.round(w / 2 * (k + 1) / (h / 2));
        r(g, 12 - hw, y + k * 2, hw * 2, 2, i % 2 ? K4 : K3); px(g, 12 - hw, y + k * 2, K10);
      }
    });
    r(g, 11, 0, 2, 3, K10); r(g, 10, 1, 4, 1, K10);
    [[8, 10], [15, 12], [11, 17], [6, 22], [17, 24], [10, 28], [14, 30], [5, 29]].forEach(([x, y], i) => { r(g, x, y, 2, 2, i % 2 ? K10 : K8); });
  });
}
function giftSpr(w, h, c1) { return sprite(w, h, g => { r(g, 0, 0, w, h, c1); r(g, Math.floor(w / 2) - 1, 0, 2, h, K10); r(g, 0, Math.floor(h / 2) - 1, w, 2, K10); px(g, Math.floor(w / 2) - 2, 0, K10); px(g, Math.floor(w / 2) + 1, 0, K10); }); }
function tableSpr() {
  return sprite(96, 44, g => {
    r(g, 4, 4, 88, 34, K6); r(g, 2, 8, 92, 26, K6); r(g, 0, 14, 96, 14, K6);
    r(g, 4, 4, 88, 2, K8); r(g, 2, 8, 2, 26, K7);
    r(g, 4, 34, 88, 4, K4); r(g, 2, 32, 92, 2, K4);
    r(g, 12, 38, 6, 6, K3); r(g, 78, 38, 6, 6, K3);
    r(g, 36, 12, 24, 14, K9); r(g, 38, 14, 20, 1, K6); r(g, 38, 17, 14, 1, K6); r(g, 38, 20, 18, 1, K6);
    r(g, 14, 16, 4, 5, K10); r(g, 70, 18, 4, 5, K10); r(g, 24, 10, 4, 4, K8);
  });
}
function chairSpr() { return sprite(10, 10, g => { r(g, 0, 0, 10, 4, K4); r(g, 1, 4, 8, 5, K5); r(g, 1, 8, 2, 2, K3); r(g, 7, 8, 2, 2, K3); }); }
function deskSpr() {
  return sprite(34, 26, g => {
    r(g, 0, 10, 34, 5, K8); r(g, 0, 10, 34, 1, K10); r(g, 1, 15, 32, 9, K6); r(g, 2, 24, 3, 2, K3); r(g, 29, 24, 3, 2, K3);
    r(g, 10, 0, 14, 9, K2); r(g, 11, 1, 12, 7, K9); r(g, 12, 3, 5, 1, K6); r(g, 12, 5, 8, 1, K6); r(g, 15, 9, 4, 1, K3);
    r(g, 4, 6, 4, 4, K7); r(g, 26, 7, 5, 3, K10);
  });
}
function plantSpr() {
  return sprite(14, 22, g => {
    r(g, 3, 14, 8, 8, '#c8785a'); r(g, 3, 14, 8, 2, '#e3a07c'); r(g, 4, 20, 6, 2, '#a85f48');
    [[7, 0], [3, 3], [10, 3], [1, 7], [12, 7], [5, 7], [9, 7]].forEach(([x, y]) => { r(g, x - 1, y, 3, 8 - (y > 5 ? 0 : 0), K4); px(g, x, y, K7); });
    r(g, 6, 8, 2, 7, K3);
  });
}
function boardSpr() {
  return sprite(48, 30, g => {
    r(g, 0, 0, 48, 30, K4); r(g, 2, 2, 44, 26, K10);
    // doodled hen with a question mark
    r(g, 8, 10, 10, 7, K6); r(g, 6, 8, 4, 4, K6); px(g, 7, 9, K0); px(g, 5, 10, K3); r(g, 16, 8, 3, 3, K6); r(g, 10, 17, 1, 3, K4); r(g, 14, 17, 1, 3, K4);
    pixText(g, 26, 6, 'P?', K0); pixText(g, 26, 14, '?', K3);
    r(g, 24, 20, 20, 1, K7); r(g, 24, 23, 14, 1, K7);
    r(g, 4, 28, 40, 2, K6);
  });
}
function shelfSpr() {
  return sprite(40, 26, g => {
    r(g, 0, 0, 40, 26, K3); r(g, 1, 1, 38, 24, K2); r(g, 0, 12, 40, 2, K4);
    for (let i = 0; i < 9; i++) { const h = 8 + (i * 5) % 4; r(g, 2 + i * 4, 12 - h, 3, h, i % 3 === 0 ? K9 : i % 3 === 1 ? K7 : K5); }
    for (let i = 0; i < 6; i++) { r(g, 3 + i * 6, 15, 5, 9, i % 2 ? K8 : K6); r(g, 5 + i * 6, 18, 1, 1, K1); }
  });
}
function winSpr() {
  return sprite(28, 30, g => {
    r(g, 0, 0, 28, 30, K2); r(g, 2, 2, 24, 26, K8); r(g, 13, 2, 2, 26, K2); r(g, 2, 14, 24, 2, K2);
    for (let i = 0; i < 14; i++) px(g, 3 + (i * 7) % 22, 3 + (i * 11) % 24, K10);
    r(g, 0, 28, 28, 2, K5);
  });
}

export { boardSpr, chairSpr, deskSpr, giftSpr, officeSpr, plantSpr, shelfSpr, tableSpr, winSpr, xmasTreeSpr };
