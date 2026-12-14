/* Christmas market sprites: stalls, the big tree, podium, trumpet, barrels. */
import { px, r, sprite } from '../../engine/gfx.js';
import { XMAS_FULL } from '../../sprites/trees.js';
import { WD } from '../../sprites/signs.js';

/* ---------- christmas market ---------- */
function facadeSpr(W, H, wall, roof, trim) {
  return sprite(W, H, g => {
    r(g, 0, 8, W, 14, roof); for (let y = 10; y < 22; y += 3) for (let x = (y % 6 ? 0 : 3); x < W; x += 6) r(g, x, y, 5, 1, '#9a4a43');
    r(g, 0, 8, W, 5, '#f6f9fe'); for (let x = 0; x < W; x += 5) r(g, x, 13, 3, 1 + ((x * 7) % 3), '#e3ebf7'); r(g, 0, 8, W, 1, '#ffffff');
    r(g, 3, 4, W - 6, 5, '#f6f9fe'); r(g, 3, 4, W - 6, 1, '#ffffff');
    r(g, 2, 22, W - 4, H - 22, wall); r(g, 2, 22, W - 4, 2, trim); r(g, 2, H - 5, W - 4, 5, '#b9ab9b'); r(g, 2, H - 5, W - 4, 1, '#d6cbbd');
    const cols = Math.floor((W - 8) / 20);
    for (let i = 0; i < cols; i++) {
      const x = 6 + i * 20 + ((W - 8) % 20) / 2;
      r(g, x - 1, 28, 14, 20, '#7a5648'); r(g, x, 29, 12, 18, '#ffe6a0'); r(g, x + 5, 29, 2, 18, '#7a5648'); r(g, x, 37, 12, 2, '#7a5648'); r(g, x + 1, 30, 3, 5, '#fff6d0');
      r(g, x - 2, 48, 16, 3, trim);
      r(g, x - 3, 29, 2, 18, '#4d7a65'); r(g, x + 13, 29, 2, 18, '#4d7a65');
    }
    for (let x = 6; x < W - 6; x += 7) { px(g, x, 24, '#ffe9a6'); px(g, x + 1, 24, '#ffd45e'); }
    r(g, W / 2 - 7, H - 24, 14, 19, '#6a4a40'); r(g, W / 2 - 6, H - 23, 12, 18, '#8a6150'); r(g, W / 2 - 1, H - 23, 2, 18, '#4a3434'); px(g, W / 2 + 3, H - 13, '#e6c36a');
  });
}
const FACADES = [
  facadeSpr(64, 80, '#f0d9b8', '#b4604f', '#c9a37a'), facadeSpr(64, 78, '#f2c4c0', '#8a6a8a', '#c98a8a'), facadeSpr(64, 82, '#bfdcc8', '#b4604f', '#8fb89c'),
  facadeSpr(64, 78, '#c9d6ee', '#7a6a90', '#95a8cc'), facadeSpr(64, 80, '#f4e2a8', '#b4604f', '#d0b668'), facadeSpr(64, 78, '#e8c9b0', '#6a7a98', '#c09a7c')
];
function stallSpr(A, B, kind) {
  return sprite(48, 42, g => {
    r(g, 2, 12, 3, 28, WD.m); r(g, 43, 12, 3, 28, WD.m);
    r(g, 5, 12, 38, 22, '#5b3f38'); r(g, 5, 12, 38, 1, '#3b2a30');
    r(g, 6, 22, 36, 1, WD.m);
    for (let i = 0; i < 6; i++) {
      const x = 8 + i * 6;
      if (kind === 'ginger') { r(g, x, 16, 4, 4, '#a8693f'); px(g, x + 1, 17, '#f6ecd9'); r(g, x, 26, 4, 4, '#c98a52'); px(g, x + 2, 27, '#e8707c'); }
      else if (kind === 'wine') { r(g, x, 15, 4, 5, '#f6ecd9'); r(g, x + 1, 16, 2, 3, '#b0303c'); r(g, x, 25, 4, 5, '#8fb8e8'); }
      else if (kind === 'wood') { r(g, x, 15, 4, 5, i % 2 ? '#e8707c' : '#7fb8d8'); r(g, x, 25, 4, 5, i % 2 ? '#f3d98a' : '#8fc79a'); }
      else { r(g, x, 16, 4, 4, '#e8c06a'); r(g, x, 26, 4, 4, '#d09a52'); px(g, x + 1, 25, '#fff0b0'); }
    }
    r(g, 0, 31, 48, 8, WD.l); r(g, 0, 31, 48, 2, WD.h); r(g, 0, 38, 48, 1, '#7d5545'); r(g, 0, 39, 48, 3, WD.d);
    for (let x = 1; x < 47; x += 8) r(g, x, 34, 1, 4, '#8a6150');
    for (let i = 0; i < 8; i++) r(g, i * 6, 3, 6, 10, i % 2 ? B : A);
    r(g, 0, 0, 48, 4, '#f6f9fe'); r(g, 0, 0, 48, 1, '#ffffff'); for (let x = 0; x < 48; x += 4) r(g, x, 4, 3, 1 + ((x * 5) % 3), '#e3ebf7');
    for (let x = 3; x < 46; x += 6) { px(g, x, 13, '#ffe9a6'); px(g, x, 14, '#ffd45e'); }
    r(g, 20, 14, 8, 3, '#f6ecd9'); r(g, 21, 14, 6, 1, '#e8707c');
  });
}
const STALLS = { ginger: stallSpr('#c4565f', '#f6ecd9', 'ginger'), wine: stallSpr('#4f7a5f', '#f6ecd9', 'wine'), wood: stallSpr('#4d6fae', '#f6ecd9', 'wood'), nuts: stallSpr('#d08a3c', '#f6ecd9', 'nuts') };
const BIGTREE = XMAS_FULL.spr; // (Dec 14) Nico's decorated tree at full size (sprites/trees.js); before: the old one at 2x
const PODIUM = sprite(28, 10, g => { r(g, 0, 0, 28, 3, WD.h); r(g, 0, 0, 28, 1, WD.t); r(g, 1, 3, 26, 7, '#b0303c'); r(g, 1, 3, 26, 1, '#d24a56'); r(g, 1, 8, 26, 2, '#7d2a34'); r(g, 3, 5, 22, 1, '#e6c36a'); });
const TRUMPET = sprite(12, 6, g => { r(g, 3, 2, 6, 2, '#f2c744'); r(g, 3, 2, 6, 1, '#fff0a0'); r(g, 0, 0, 3, 6, '#f2c744'); r(g, 0, 0, 1, 6, '#fff0a0'); r(g, 9, 1, 3, 4, '#d9a52c'); px(g, 5, 4, '#b8892a'); });
const BARREL = sprite(10, 13, g => { r(g, 0, 1, 10, 11, WD.l); r(g, 0, 3, 10, 1, '#4a3f55'); r(g, 0, 9, 10, 1, '#4a3f55'); r(g, 2, 1, 1, 11, WD.h); r(g, 0, 0, 10, 2, WD.t); r(g, 1, 0, 8, 1, '#f6f9fe'); });

export { BARREL, BIGTREE, FACADES, PODIUM, STALLS, TRUMPET };
