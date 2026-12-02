/* Scaled sprites and the extra glyphs used on signs. */
import { INK, R, ramp } from '../engine/palette.js';
import { mk } from '../engine/gfx.js';
import { GLYPH } from '../engine/pixelfont.js';

/* ---------- extra glyphs for signs ---------- */
Object.assign(GLYPH, {
  H: ['101','101','111','101','101'], O: ['111','101','101','101','111'], T: ['111','010','010','010','010'], C: ['011','100','100','100','011'],
  M: ['101','111','111','101','101'], W: ['101','101','111','111','101'], V: ['101','101','101','101','010'], Y: ['101','101','010','010','010'],
  J: ['001','001','001','101','010'], X: ['101','101','010','101','101'], Z: ['111','001','010','100','111'], '2': ['111','001','111','100','111'],
  '3': ['111','001','011','001','111'], '0': ['111','101','101','101','111'], '-': ['000','000','111','000','000'], '.': ['000','000','000','000','010']
});
R.rock = ramp([[0, INK], [3, '#7d7890'], [6, '#a8a3ba'], [9, '#dcd9e8'], [10, '#ffffff']]);
function scaled(s, k) { const [c, g] = mk(s.width * k, s.height * k); g.imageSmoothingEnabled = false; g.drawImage(s, 0, 0, s.width * k, s.height * k); c.pad = (s.pad || 0) * k; return c; }
const WD = { d: '#5b3f38', m: '#8a6150', l: '#a8795f', h: '#c19478', t: '#e2c3a8' };

export { WD, scaled };
