/* Forest sprites: stumps and the bird. */
import { R, tint } from '../../engine/palette.js';
import { mk, px, r, sprite } from '../../engine/gfx.js';
import { logSpr, rockSpr, stumpSpr } from '../../sprites/objects.js';

/* ---------- forest and studio ---------- */
const STUMP = tint(R.wood, stumpSpr), LOGS = tint(R.wood, logSpr), ROCKS = [tint(R.rock, () => rockSpr(16)), tint(R.rock, () => rockSpr(12))];
function birdSpr(pose, flip) {
  const s = sprite(11, 10, g => {
    const BLU = '#6fa0d8', YEL = '#f2d45c', WH = '#fff6e6', OR = '#f0a030';
    const dy = pose === 'down' ? 1 : 0;
    if (pose === 'fly1') { r(g, 3, 0, 4, 3, BLU); r(g, 4, 0, 2, 1, '#9cc0ee'); }
    if (pose === 'fly2') { r(g, 3, 7, 5, 2, BLU); }
    r(g, 3, 3 + dy, 6, 4, YEL); r(g, 3, 3 + dy, 6, 2, BLU); r(g, 4, 6 + dy, 4, 1, '#e8b83c');
    r(g, 1, 2 + dy, 4, 4, WH); r(g, 1, 1 + dy, 4, 2, BLU); px(g, 2, 3 + dy, '#1c1c1c'); r(g, 1, 4 + dy, 3, 1, '#f6f9fe');
    px(g, 0, 3 + dy, OR); if (pose === 'sing') { px(g, 0, 5, OR); }
    r(g, 8, 4 + dy, 3, 1, BLU); r(g, 9, 5 + dy, 2, 1, '#4d7ab8');
    if (pose !== 'fly1' && pose !== 'fly2') { px(g, 4, 7 + dy, '#8a6150'); px(g, 6, 7 + dy, '#8a6150'); }
  });
  if (!flip) return s;
  const [c, g2] = mk(s.width, s.height); g2.translate(s.width, 0); g2.scale(-1, 1); g2.drawImage(s, 0, 0); c.pad = 1; return c;
}
const BIRD = { l: {}, r: {} };
['stand', 'sing', 'down', 'fly1', 'fly2'].forEach(k => { BIRD.l[k] = birdSpr(k, false); BIRD.r[k] = birdSpr(k, true); });

export { BIRD, LOGS, ROCKS, STUMP };
