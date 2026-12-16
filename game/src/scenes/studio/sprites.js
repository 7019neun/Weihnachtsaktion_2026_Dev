/* Studio sprites: desk, speakers, sofa, microphone, golden records; (Dec 16) the back wall in the house's materials. */
import { mk, px, r, sprite } from '../../engine/gfx.js';
import { rng } from '../../engine/fx/pixels.js';
import { HOUSE_COL as C } from '../office/sprites.js';
import { WD } from '../../sprites/signs.js';

const DESKPC = sprite(80, 40, g => {
  [[4, 'a'], [43, 'b']].forEach(([x, k]) => {
    r(g, x, 0, 32, 20, '#1c1c24'); r(g, x + 1, 1, 30, 18, '#2b4a7a'); r(g, x + 1, 1, 30, 1, '#4a76b0'); r(g, x + 13, 20, 6, 3, '#4a4658'); r(g, x + 9, 22, 14, 1, '#4a4658');
    for (let i = 0; i < 26; i++) { const h = 1 + Math.round(5 * Math.abs(Math.sin(i * (k === 'a' ? 0.7 : 0.45)))); r(g, x + 3 + i, 9 - h + 3, 1, h * 2 - 2, i % 7 === 3 ? '#e8707c' : '#8fe3a8'); }
    r(g, x + 2, 15, 28, 1, '#3a5a9a');
  });
  r(g, 0, 24, 80, 16, WD.m); r(g, 0, 24, 80, 3, WD.h); r(g, 0, 24, 80, 1, WD.t); r(g, 0, 39, 80, 1, WD.d);
  r(g, 6, 28, 30, 7, '#25232e'); for (let i = 0; i < 8; i++) r(g, 8 + i * 3, 30, 2, 3, i % 2 ? '#8f8aa3' : '#c7c3d3');
  r(g, 40, 28, 34, 8, '#3a384a'); [[44, 31], [50, 31], [56, 31], [62, 31], [68, 31]].forEach(([x, y], i) => { r(g, x, y - 2, 3, 3, ['#e8707c', '#f3d98a', '#8fc79a', '#7fb8d8', '#d69ac8'][i]); r(g, x, y + 1, 3, 3, '#6a6680'); });
});
const SPK = sprite(14, 26, g => { r(g, 0, 0, 14, 26, '#2a2833'); r(g, 0, 0, 14, 1, '#5a566b'); r(g, 3, 3, 8, 3, '#15131b'); r(g, 4, 4, 6, 1, '#6a6680'); r(g, 2, 9, 10, 11, '#15131b'); r(g, 3, 10, 8, 9, '#3a384a'); r(g, 5, 12, 4, 5, '#15131b'); px(g, 6, 13, '#8f8aa3'); r(g, 4, 22, 6, 1, '#4a4658'); });
const SOFA = sprite(48, 22, g => { r(g, 0, 0, 48, 10, '#3a6a78'); r(g, 0, 0, 48, 1, '#5a8c9a'); r(g, 0, 8, 48, 14, '#4a8090'); r(g, 0, 8, 48, 1, '#7ab0be'); r(g, 0, 21, 48, 1, '#2a4a54'); r(g, 22, 8, 1, 13, '#3a6a78'); r(g, 0, 4, 4, 18, '#3a6a78'); r(g, 44, 4, 4, 18, '#3a6a78'); r(g, 6, 11, 8, 7, '#e8707c'); r(g, 6, 11, 8, 1, '#f6a0a8'); r(g, 3, 20, 4, 2, '#25232e'); r(g, 41, 20, 4, 2, '#25232e'); });
const MIC = sprite(12, 34, g => { r(g, 5, 14, 2, 18, '#4a4658'); r(g, 2, 32, 8, 2, '#25232e'); r(g, 3, 31, 6, 1, '#4a4658'); r(g, 4, 4, 4, 10, '#8f8aa3'); r(g, 4, 4, 4, 2, '#c7c3d3'); r(g, 3, 1, 6, 6, '#25232e'); for (let i = 0; i < 3; i++) r(g, 4, 2 + i * 2, 4, 1, '#4a4658'); r(g, 1, 10, 10, 1, '#f6ecd9'); r(g, 0, 8, 12, 6, 'rgba(246,236,217,0.0)'); });
const GOLD = sprite(18, 18, g => { r(g, 0, 0, 18, 18, '#3b2a30'); r(g, 1, 1, 16, 16, '#f6ecd9'); for (let y = 0; y < 14; y++) { const dy = y - 6.5, hw = Math.round(Math.sqrt(Math.max(0, 6.5 * 6.5 - dy * dy))); r(g, 9 - hw, 2 + y, hw * 2, 1, '#e6c36a'); } r(g, 7, 7, 4, 4, '#b8923a'); px(g, 9, 9, '#f6ecd9'); r(g, 5, 4, 3, 1, '#fff0b0'); });

/* (Dec 16) the studio's back wall, W x F, in the style of the office (scenes/office/sprites.js): the house's dark blue trim as its
   cap, dark acoustic fabric in panels framed by strips of the gable's wood, a wooden wainscot below, the skirting, a soft shadow
   on the floor (a decal: baked into the floor) */
function studioWallSpr(W, F) {
  const [c, g] = mk(W, F + 5), q = rng(919), w0 = F - 18;
  r(g, 0, 0, W, F, '#262a3d');
  for (let x = 0; x < W; x += 24) for (let y = 6; y < w0 - 2; y += 18) {            // the panels: fabric, a fine weave, a wood frame
    r(g, x + 1, y, 22, 16, '#2f3550'); r(g, x + 1, y, 22, 1, '#3c4364');
    for (let i = 0; i < 22; i += 2) for (let j = 1; j < 16; j += 2) if (q() < 0.35) px(g, x + 1 + i + (j & 2 ? 1 : 0), y + j, '#363d5a');
    r(g, x, y - 1, 24, 1, C.woodDark); r(g, x, y + 16, 24, 1, C.woodDark); r(g, x, y - 1, 1, 18, C.woodDark);
  }
  r(g, 0, 0, W, 4, C.trim); r(g, 0, 3, W, 1, C.trimHi); r(g, 0, 4, W, 1, '#1c2031');
  r(g, 0, w0, W, F - w0, C.wood);
  for (let x = 0; x < W; x += 6) { r(g, x, w0 + 2, 1, F - w0 - 5, C.woodLo); r(g, x + 1, w0 + 2, 1, F - w0 - 5, C.woodHi); }
  r(g, 0, w0, W, 2, C.woodDark); r(g, 0, w0, W, 1, '#9a6a52');
  r(g, 0, F - 3, W, 3, '#4a2f2a'); r(g, 0, F - 3, W, 1, '#6a4438');
  for (let y = 0; y < 5; y++) { g.fillStyle = `rgba(20,14,30,${0.24 - y * 0.045})`; g.fillRect(0, F + y, W, 1); }
  c.pad = 0; return c;
}

export { DESKPC, GOLD, MIC, SOFA, SPK, studioWallSpr };
