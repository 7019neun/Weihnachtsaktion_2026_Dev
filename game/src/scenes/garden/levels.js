/* The hill in the garden: which level the player is on (Dec 8: the stair arrows are gone). */
import { cur } from '../../engine/tilemap.js';
import { story } from '../../game/state.js';
import { tone } from '../../engine/audio/synth.js';
import { floorOf, frozen, p } from '../../game/player.js';

/* ---------- the hill: which level the player is on ---------- */
const LEVEL_NAME = [null, { en: 'U-Bahn & front gate', de: 'U-Bahn & Gartentor' }, { en: 'Hen pen', de: 'Hühnerstall' }, { en: 'Garden', de: 'Garten' }, { en: 'Office terrace', de: 'Büroterrasse' }];
const LVL_WORD = { en: 'Level', de: 'Ebene' };
story.lvl = 0;
function levelHud() {}
function lvlTick() {
  if (cur.name !== 'garden' || frozen) return;
  const k = floorOf(p.y);
  if (k && k !== story.lvl) {
    story.lvl = k; levelHud();
    tone(k > 1 ? 523.25 : 392, 0.18, 'sine', 0.05); tone(k > 1 ? 659.25 : 523.25, 0.22, 'sine', 0.05, 0.1);
  }
}

export { levelHud, lvlTick };
