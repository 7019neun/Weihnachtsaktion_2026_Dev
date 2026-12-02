/* The Klangerfinder logo, hand-pixelled in two sizes. */
import { mk, px } from '../engine/gfx.js';

const KF_LOGO_PATHS = ["M 1183.20 580.42 L 1028.15 580.42 L 810.08 361.52 L 750.38 421.22 L 750.38 580.42 L 626.00 580.42 L 626.00 0.00 L 750.38 0.00 L 750.38 266.99 L 1016.54 0.00 L 1171.59 0.00 L 887.19 284.41 Z", "M 42.58 39.3 L 32.02 49.85 L 32.02 51.67 L 17.47 65.87 L 17.47 67.69 L 4.37 80.42 L 4.37 82.24 L 0 85.88 L 0 86.97 L 308.59 394.83 L 308.59 398.11 L 232.9 473.8 L 435.95 474.16 L 436.32 271.11 L 435.59 270.74 L 357.35 349.34 L 355.53 349.34 L 240.9 234.35 L 239.08 234.35 L 44.4 39.3 Z", "M 199.42 525.84 L 199.42 580.42 L 487.26 580.42 L 487.26 525.84 L 486.9 525.47 L 199.78 525.47 Z"];
// the mark hand-pixelled at 13 x 8 (rasterizing the SVG this small breaks up the arrow); used on the door sign and the arcade marquee
const KF_LOGO_13x8 = ['#.......##....##', '.#......##...###', '..#.....##..###.', '...#.#..##.###..', '....##..#####...', '...###..###.##..', '........##...##.', '..#####.##....##']; // 16 x 8, from assets/ke_16x8.png (Nov 10)
function kfLogoSmall(g, x0, y0, col) { KF_LOGO_13x8.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] === '#') px(g, x0 + x, y0 + y, col); }); }
// the mark hand-pixelled at 32 x 16 (title screen, end card, arcade screen): a clean arrowhead with the shaft aimed at its corner,
// a straight 2-px underline, a 3-px K stem with 2-px diagonals
const KF_LOGO_32x16 = ['................................', '..#.............###.......####..', '.###............###......####...', '..###...........###.....####....', '...###..........###....####.....', '....###.........###...####......', '.....###........###..####.......', '......###...#...###.####........', '.......###.##...#######.........', '........#####...########........', '.........####...#####.###.......', '........#####...####...###......', '.......######...###.....###.....', '................###......###....', '......########..###.......###...', '......########..###........###..']; // from assets/ke_32x16.png (Nov 10)
const kfLogo32 = () => { const on = []; KF_LOGO_32x16.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] === '#') on.push([x, y]); }); return on; };
// draws the mark into a canvas element, pixel-crisp (32 x 16 uses the hand-pixelled version)
function kfLogoCanvas(el, w, h, col) { el.width = w; el.height = h; const g = el.getContext('2d'); g.fillStyle = col; for (const [x, y] of (w === 32 && h === 16 ? kfLogo32() : kfLogoMask(w, h))) g.fillRect(x, y, 1, 1); }
function kfLogoMask(w, h) {
  const [c, g] = mk(w, h); g.scale(w / 1183.2, h / 580.79); g.fillStyle = '#fff';
  for (const d of KF_LOGO_PATHS) g.fill(new Path2D(d), 'evenodd');
  const im = g.getImageData(0, 0, w, h).data, on = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (im[(y * w + x) * 4 + 3] > 110) on.push([x, y]);
  return on;
}

export { kfLogo32, kfLogoCanvas, kfLogoSmall };
