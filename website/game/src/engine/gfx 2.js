/* Pixel helpers: off-screen canvases, rectangles, pixels, outlines, sprites and blitting. */
import { ctx } from './canvas.js';
import { INK, RAMP, remap } from './palette.js';

/* ---------- pixel helpers ---------- */
function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false; return [c, g]; }
function r(g, x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); }
function px(g, x, y, col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
function outline(c) {
  const w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data;
  const [o, og] = mk(w, h); og.drawImage(c, 0, 0); og.fillStyle = INK;
  const A = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
    if (!A(x, y) && (A(x - 1, y) || A(x + 1, y) || A(x, y - 1) || A(x, y + 1))) og.fillRect(x, y, 1, 1);
  return o;
}
function sprite(w, h, fn) { const [c, g] = mk(w + 2, h + 2); g.translate(1, 1); fn(g); g.setTransform(1, 0, 0, 1, 0, 0); const o = outline(c); if (RAMP) remap(o, RAMP); o.pad = 1; return o; }
function blit(s, x, y) { ctx.drawImage(s, Math.round(x) - s.pad, Math.round(y) - s.pad); }

const tgR = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

export { mk, px, r, sprite, tgR };
