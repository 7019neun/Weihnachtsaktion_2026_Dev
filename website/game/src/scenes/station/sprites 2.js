/* Station sprites: building site, barriers, cones, pillars, signs. */
import { px, r, sprite } from '../../engine/gfx.js';
import { pixText } from '../../engine/pixelfont.js';
import { WD } from '../../sprites/signs.js';

/* ---------- Hauptbahnhof: a building site and a station hall ---------- */
const FLAP = sprite(72, 30, g => {
  r(g, 0, 0, 72, 30, '#25232e'); r(g, 0, 0, 72, 2, '#4d4a5c'); r(g, 0, 28, 72, 2, '#15131b');
  r(g, 2, 3, 68, 6, '#f2b90f'); pixText(g, 4, 4, 'HBF', '#25232e'); pixText(g, 20, 4, '21', '#25232e');
  for (let row = 0; row < 4; row++) for (let c = 0; c < 15; c++) {
    const x = 3 + c * 4.4 | 0, y = 11 + row * 4.6 | 0, on = ((c * 7 + row * 5) % 9) > 2;
    r(g, x, y, 3, 3, on ? (c < 3 ? '#f2b90f' : '#f2f2f2') : '#3a3848'); r(g, x, y + 1, 3, 1, on ? '#15131b' : '#2e2c3a');
  }
});
const TICKET = sprite(14, 28, g => {
  r(g, 1, 0, 12, 28, '#3a5a9a'); r(g, 1, 0, 12, 1, '#5a7ac0'); r(g, 0, 2, 14, 5, '#f6f9fe'); pixText(g, 2, 2, 'DB', '#e8404a');
  r(g, 3, 9, 8, 7, '#15131b'); r(g, 4, 10, 6, 5, '#9fd3ee'); r(g, 4, 10, 6, 1, '#d4eefa'); r(g, 3, 18, 8, 2, '#e8c06a'); r(g, 4, 22, 6, 2, '#15131b'); r(g, 1, 26, 12, 2, '#25305a');
});
const JACK = sprite(14, 30, g => {
  r(g, 0, 0, 14, 2, '#4a4658'); r(g, 3, 2, 8, 2, '#4a4658'); r(g, 4, 4, 6, 10, '#f0a030'); r(g, 4, 4, 2, 10, '#ffc860'); r(g, 4, 12, 6, 2, '#b86a10');
  r(g, 5, 14, 4, 4, '#8f8aa3'); r(g, 6, 18, 2, 10, '#c7c3d3'); r(g, 6, 28, 2, 2, '#e6e3ee'); r(g, 3, 8, 8, 1, '#4a4658');
});
const DIRT = sprite(24, 10, g => { for (let x = 0; x < 24; x++) { const k = Math.sin(Math.PI * (x + 0.5) / 24), top = 10 - Math.max(2, Math.round(9 * Math.pow(k, 0.7))); r(g, x, top, 1, 10 - top, '#8a6a54'); px(g, x, top, '#a8836a'); if (x % 3 === 1) px(g, x, top + 3, '#6d5242'); } });
function barrierSpr(n) { return sprite(n * 16, 13, g => { r(g, 2, 6, 3, 7, '#8f8aa3'); r(g, n * 16 - 5, 6, 3, 7, '#8f8aa3'); r(g, 0, 0, n * 16, 7, '#f6f9fe'); for (let x = -2; x < n * 16; x += 8) r(g, x, 0, 4, 7, '#e8503a'); r(g, 0, 0, n * 16, 1, '#ffffff'); r(g, 0, 6, n * 16, 1, '#b9bccb'); r(g, 0, 7, n * 16, 1, '#6a6680'); }); }
const BARR2 = barrierSpr(2);
const BARRV = sprite(8, 16, g => { r(g, 1, 0, 6, 16, '#f6f9fe'); for (let y = -2; y < 16; y += 8) r(g, 1, y, 6, 4, '#e8503a'); r(g, 3, 12, 2, 4, '#8f8aa3'); });
const CONE = sprite(8, 10, g => { r(g, 3, 0, 2, 2, '#f08a3a'); r(g, 2, 2, 4, 4, '#f08a3a'); r(g, 2, 4, 4, 1, '#f6f9fe'); r(g, 1, 6, 6, 2, '#f08a3a'); r(g, 0, 8, 8, 2, '#4a4658'); });
const PILLAR = sprite(14, 62, g => { r(g, 1, 0, 12, 62, '#cfcad8'); r(g, 1, 0, 3, 62, '#e8e4f0'); r(g, 10, 0, 3, 62, '#aaa5b8'); r(g, 0, 0, 14, 3, '#b9b4c6'); r(g, 0, 56, 14, 6, '#8f8aa3'); r(g, 0, 56, 14, 1, '#cfcad8'); });
const SIGNBLUE = sprite(34, 16, g => { r(g, 0, 0, 34, 14, '#2c5aa0'); r(g, 1, 1, 32, 12, '#3a6ab8'); r(g, 0, 0, 34, 1, '#6a94d4'); pixText(g, 11, 4, 'HBF', '#ffffff'); r(g, 6, 14, 2, 2, '#8f8aa3'); r(g, 26, 14, 2, 2, '#8f8aa3'); });
const EXITSIGN = sprite(26, 10, g => { r(g, 0, 0, 26, 10, '#2e8a5a'); r(g, 1, 1, 24, 8, '#3aa870'); pixText(g, 2, 2, 'EXIT', '#ffffff'); });
const WALDSIGN = sprite(22, 14, g => { r(g, 9, 8, 3, 6, WD.m); r(g, 0, 0, 22, 9, WD.l); r(g, 0, 0, 22, 1, WD.h); r(g, 0, 8, 22, 1, '#7d5545'); pixText(g, 2, 2, 'WALD', '#3b2a30'); });

export { BARR2, BARRV, CONE, DIRT, EXITSIGN, FLAP, JACK, PILLAR, SIGNBLUE, TICKET, WALDSIGN };
