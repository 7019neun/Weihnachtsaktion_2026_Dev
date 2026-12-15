/* (Dec 15) light bloom for the dark levels: a soft round glow round a light, fading out the way the garden's lanterns do
   (game/effects.js: full at the centre, 55 % at 0.3 R, 18 % at 0.65 R, nothing at R). Each level gives its lights a radius that
   fits its scale. The glow sprites are made once per radius and colour and kept, so a bloom costs one drawImage.
   Only for dark scenes: the market at night, the forest where it is dark (by its sky), the night race; the garden has its own. */
import { ctx } from '../engine/canvas.js';
import { mk } from '../engine/gfx.js';

const WARM = '255,200,82';                     // the lanterns' cosy yellow
const cache = new Map();
function bloomSpr(R, col) {
  R = Math.max(2, Math.round(R));
  const key = R + '|' + col; let c = cache.get(key); if (c) return c;
  if (cache.size > 400) cache.clear();         // the race's lamps come in every size: keep the cache small
  const [cv, g] = mk(2 * R, 2 * R), gr = g.createRadialGradient(R, R, 0, R, R, R);
  gr.addColorStop(0, 'rgba(' + col + ',1)'); gr.addColorStop(0.3, 'rgba(' + col + ',0.55)'); gr.addColorStop(0.65, 'rgba(' + col + ',0.18)'); gr.addColorStop(1, 'rgba(' + col + ',0)');
  g.fillStyle = gr; g.fillRect(0, 0, 2 * R, 2 * R);
  cache.set(key, cv); return cv;
}
// a bloom of radius R round (x, y) on the screen, a: its strength (0..1), col: 'r,g,b'
function bloom(x, y, R, a, col = WARM) {
  if (!(a > 0.005) || R < 1) return;
  const s = bloomSpr(R, col);
  ctx.globalAlpha = Math.min(1, a); ctx.drawImage(s, Math.round(x - s.width / 2), Math.round(y - s.height / 2)); ctx.globalAlpha = 1;
}

export { WARM, bloom };
