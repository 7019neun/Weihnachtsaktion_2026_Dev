/* The hill in the garden: stair arrows, level banner and level meter. */
import { T, ctx } from '../../engine/canvas.js';
import { cur } from '../../engine/tilemap.js';
import { ARROW_DN, ARROW_UP } from './sprites.js';
import { RM } from '../../engine/i18n.js';
import { story } from '../../game/state.js';
import { tone } from '../../engine/audio/synth.js';
import { LV, cam, floorOf, frozen, p } from '../../game/player.js';

/* ---------- the hill: stair arrows, level banner and level meter ---------- */
const LEVEL_NAME = [null, { en: 'U-Bahn & front gate', de: 'U-Bahn & Gartentor' }, { en: 'Hen pen', de: 'Hühnerstall' }, { en: 'Garden', de: 'Garten' }, { en: 'Office terrace', de: 'Büroterrasse' }];
const LVL_WORD = { en: 'Level', de: 'Ebene' };
story.lvl = 0;
function drawStairHints(cx, cy) {
  if (story.arr.phase < 3) return;
  const k = Math.max(1, Math.min(4, Math.round(cam.f))), bob = RM ? 0 : Math.round(Math.sin(story.t * 4.5) * 2), x = Math.round(18 * T - cx) - 5;
  const show = (spr, y) => { if (Math.hypot(p.x - 18 * T, p.y - y) < 14) return; ctx.drawImage(spr, x, Math.round(y - cy) - 5); };
  if (k < 4) { show(ARROW_UP, LV[k].t + 9 - bob); }
  if (k > 1) { show(ARROW_DN, LV[k].b - 11 + bob); }
}
function levelHud() {}
function lvlTick() {
  if (cur.name !== 'garden' || frozen) return;
  const k = floorOf(p.y);
  if (k && k !== story.lvl) {
    story.lvl = k; levelHud();
    tone(k > 1 ? 523.25 : 392, 0.18, 'sine', 0.05); tone(k > 1 ? 659.25 : 523.25, 0.22, 'sine', 0.05, 0.1);
  }
}

export { drawStairHints, levelHud, lvlTick };
