/* Story sprites: hens, drops, hearts, the garden gate. */
import { K0, K10, K2, K3, K4, K5, K7, K8, K9, R, tint } from '../engine/palette.js';
import { mk, px, r, sprite } from '../engine/gfx.js';

function henSpr(pose, flip) {
  const s = sprite(14, 12, g => {
    const peck = pose === 'peck';
    r(g, 3, peck ? 4 : 3, 9, 6, K10); r(g, 4, peck ? 3 : 2, 7, 1, K10); r(g, 4, peck ? 9 : 8, 7, 1, K8); r(g, 5, peck ? 6 : 5, 4, 2, K9);
    r(g, 10, peck ? 2 : 1, 4, 4, K8); r(g, 11, peck ? 1 : 0, 2, 1, K9);
    if (peck) { r(g, 1, 6, 4, 4, K10); px(g, 0, 8, K4); px(g, 0, 9, K4); px(g, 2, 7, K0); r(g, 1, 5, 2, 1, K3); px(g, 2, 10, K3); }
    else { r(g, 1, 1, 4, 5, K10); px(g, 0, 3, K4); px(g, 0, 4, K4); px(g, 2, 3, K0); r(g, 2, 0, 3, 1, K3); px(g, 1, 6, K3); }
    r(g, 5, 9, 1, 3, K4); r(g, 8, 9, 1, 3, K4); px(g, 4, 11, K4); px(g, 7, 11, K4);
  });
  if (!flip) return s;
  const [c, g2] = mk(s.width, s.height); g2.translate(s.width, 0); g2.scale(-1, 1); g2.drawImage(s, 0, 0); c.pad = 1; return c;
}
const HEN = tint(R.hen, () => ({ l: [henSpr('stand', false), henSpr('peck', false)], r: [henSpr('stand', true), henSpr('peck', true)] }));
function dropSpr() { return sprite(3, 5, g => { px(g, 1, 0, K10); r(g, 0, 2, 3, 2, K10); px(g, 1, 4, K10); px(g, 1, 2, K8); }); }
function heartSpr() { return sprite(7, 6, g => { r(g, 1, 0, 2, 2, K10); r(g, 4, 0, 2, 2, K10); r(g, 0, 1, 7, 2, K10); r(g, 1, 3, 5, 1, K10); r(g, 2, 4, 3, 1, K10); px(g, 3, 5, K10); }); }
const DROP = tint(R.drop, dropSpr), HEART = tint(R.heart, heartSpr);

function gateSpr(open) {
  return sprite(32, 20, g => {
    r(g, 0, 0, 3, 20, K8); r(g, 29, 0, 3, 20, K8); r(g, 0, 0, 3, 1, K10); r(g, 29, 0, 3, 1, K10);
    if (!open) {
      [[3, 13], [16, 13]].forEach(([x, w]) => {
        r(g, x, 4, w, 14, K7); for (let i = x + 2; i < x + w; i += 3) r(g, i, 4, 1, 14, K5);
        r(g, x, 5, w, 2, K9); r(g, x, 14, w, 2, K9);
      });
      r(g, 14, 9, 4, 3, K2);
    } else { r(g, 3, 4, 3, 14, K7); r(g, 26, 4, 3, 14, K7); r(g, 3, 4, 3, 1, K9); r(g, 26, 4, 3, 1, K9); }
  });
}
/* the Klangerfinder mark (from the brand SVG, updated K, viewBox 1183.2 x 580.79; assets/klangerfinder-logo.svg), rasterized into crisp pixels for the office sign */

export { HEART, HEN, gateSpr };
