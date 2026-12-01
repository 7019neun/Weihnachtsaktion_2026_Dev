/* Church sprites: pews, altar, glass, rope, candles, doors, facades. */
import { px, r, sprite } from '../../engine/gfx.js';
import { NOTE_COL } from '../garden/sprites.js';
import { WD } from '../../sprites/signs.js';

/* ---------- church ---------- */
const PEW = sprite(64, 15, g => {
  r(g, 0, 0, 64, 6, '#6a4a40'); r(g, 0, 0, 64, 1, WD.l); r(g, 0, 5, 64, 1, '#4a3434');
  for (let x = 4; x < 62; x += 6) r(g, x, 1, 1, 4, WD.d);
  r(g, 0, 6, 64, 5, WD.l); r(g, 0, 6, 64, 1, WD.h); r(g, 0, 10, 64, 1, '#7d5545');
  r(g, 0, 11, 3, 4, WD.d); r(g, 61, 11, 3, 4, WD.d);
  r(g, 10, 7, 6, 2, '#e8707c'); r(g, 11, 7, 4, 1, '#f6a0a8'); r(g, 40, 7, 7, 2, '#8fb8e8'); r(g, 41, 7, 5, 1, '#c3dcf4');
});
const ALTAR = sprite(52, 32, g => {
  r(g, 25, 0, 2, 13, '#e6c36a'); r(g, 21, 4, 10, 2, '#e6c36a'); r(g, 25, 0, 1, 13, '#fff0b0'); r(g, 21, 4, 10, 1, '#fff0b0');
  [8, 42].forEach(x => { r(g, x, 9, 3, 6, '#f6ecd9'); r(g, x + 1, 6, 1, 3, '#ffd45e'); px(g, x + 1, 5, '#fff6c0'); r(g, x - 1, 15, 5, 1, '#e6c36a'); });
  r(g, 0, 15, 52, 2, '#e6c36a'); r(g, 2, 17, 48, 15, '#f6ecd9'); r(g, 2, 17, 48, 1, '#ffffff'); r(g, 2, 30, 48, 2, '#d9ccb4');
  r(g, 2, 22, 48, 2, '#e6c36a'); r(g, 2, 23, 48, 1, '#b8923a'); for (let x = 7; x < 48; x += 8) r(g, x, 24, 1, 6, '#e3d6bf');
});
function glassSpr() {
  return sprite(22, 46, g => {
    const inArch = (x, y, ins) => { const Rr = 11 - ins; if (y < 11) { const dy = 11 - y - 0.5; if (dy > Rr) return false; return Math.abs(x + 0.5 - 11) <= Math.sqrt(Rr * Rr - dy * dy); } return y < 46 - ins && Math.abs(x + 0.5 - 11) <= Rr; };
    for (let y = 0; y < 46; y++) for (let x = 0; x < 22; x++) {
      if (!inArch(x, y, 0)) continue;
      if (!inArch(x, y, 3)) { px(g, x, y, y > 40 ? '#a39478' : '#d3c4a8'); continue; }
      const lead = x % 5 === 0 || y % 7 === 0 || Math.abs(x - y * 0.5) % 11 < 0.6;
      px(g, x, y, lead ? '#4a3f55' : NOTE_COL[((x / 5 | 0) + (y / 7 | 0) * 2) % 7]);
    }
    r(g, 0, 43, 22, 3, '#b9a98f'); r(g, 0, 43, 22, 1, '#e6dcc8');
  });
}
const GLASS = glassSpr();
const ROPE = sprite(8, 84, g => {
  r(g, 3, 0, 2, 84, '#d9c4a0'); for (let y = 1; y < 84; y += 3) px(g, 3 + (y % 2), y, '#b59c78');
  r(g, 1, 48, 6, 16, '#e8404a'); for (let y = 49; y < 64; y += 3) r(g, 1, y, 6, 1, '#f6ecd9'); r(g, 1, 48, 1, 16, '#f2707a');
  r(g, 2, 79, 4, 5, '#d9c4a0'); px(g, 3, 82, '#b59c78');
});
const CANDLE = sprite(8, 22, g => {
  r(g, 3, 8, 2, 12, '#e6c36a'); r(g, 1, 19, 6, 3, '#e6c36a'); r(g, 0, 21, 8, 1, '#b8923a'); r(g, 1, 5, 6, 3, '#e6c36a');
  [[1, 0], [5, 0]].forEach(([x]) => { r(g, x, 2, 2, 3, '#f6ecd9'); px(g, x, 0, '#ffd45e'); px(g, x, 1, '#ffd45e'); });
});
function doorSpr() {
  return sprite(34, 44, g => {
    for (let y = 0; y < 44; y++) { const hw = y < 12 ? Math.round(17 * Math.sqrt(1 - Math.pow((12 - y) / 12, 2))) : 17; r(g, 17 - hw, y, hw * 2, 1, '#b9a98f'); }
    for (let y = 3; y < 44; y++) { const hw = y < 12 ? Math.round(14 * Math.sqrt(1 - Math.pow((12 - y) / 11, 2))) : 14; if (hw > 0) r(g, 17 - hw, y, hw * 2, 1, '#6a4a40'); }
    r(g, 16, 3, 2, 41, '#3b2a30'); for (let y = 8; y < 44; y += 7) { r(g, 5, y, 10, 1, '#8a6150'); r(g, 19, y, 10, 1, '#8a6150'); }
    r(g, 13, 24, 2, 3, '#e6c36a'); r(g, 19, 24, 2, 3, '#e6c36a'); r(g, 0, 42, 34, 2, '#8f806a');
  });
}
const CH_DOOR = doorSpr();

export { ALTAR, CANDLE, CH_DOOR, GLASS, PEW, ROPE };
