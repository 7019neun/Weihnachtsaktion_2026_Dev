/* The little silver bells (Dec 10): 30 of them, hidden in four places, the same silver bell Santa gives you at the end
   (sprites/bell.js), small. They are a challenge on top of the story, never needed to finish it:
     garden   5   behind trees and in the pond nook (scenes/garden/map.js)
     market  11   off the easy path of the jump and run, one in a gift block (scenes/market/jumprun-level.js)
     station  6   in the dead ends of the building-site maze, where the guard is close behind (scenes/station/maze.js)
     forest   8   above the side branches of the TV tower climb (scenes/forest/tree-climb.js)
   A bell found stays found for the rest of the run (story.sbells, ids like 'market:3'), also when a level is played again
   or the player is sent back to a lantern; a reload starts over, like everything else in the game.
   Collecting one plays the pickup sound (engine/audio/sounds.js pickupSound: the sleighbell sampler) and shows the count
   in a toast; there is no counter on screen. The end card's time line says how many were found (game/ui/ending.js).
   All 30: the achievement "Dedicated Bell Ringer" (game/achievements.js). */
import { RM, tr } from '../engine/i18n.js';
import { pickupSound, preparePickup } from '../engine/audio/sounds.js';
import { smallBellSprite } from '../sprites/bell.js';
import { story } from './state.js';
import { toast } from './hud.js';

const SB_PLACES = { garden: 5, market: 11, station: 6, forest: 8 };
const SB_TOTAL = Object.values(SB_PLACES).reduce((a, b) => a + b, 0); // 30
story.sbells = new Set();

const sbGot = id => story.sbells.has(id);
const sbCount = place => { let n = 0; for (const id of story.sbells) if (!place || id.startsWith(place + ':')) n++; return n; };

/* a bell picked up: false if it was found before */
function sbCollect(id) {
  if (story.sbells.has(id)) return false;
  story.sbells.add(id);
  pickupSound();
  const n = story.sbells.size;
  toast(n >= SB_TOTAL ? tr({ en: 'All ' + SB_TOTAL + ' silver bells found!', de: 'Alle ' + SB_TOTAL + ' Silberglöckchen gefunden!' })
    : tr({ en: 'Silver bell ' + n + ' of ' + SB_TOTAL, de: 'Silberglöckchen ' + n + ' von ' + SB_TOTAL }), 1.8);
  return true;
}
/* the sleighbell sampler, loaded once the game runs (the levels load it too when they start) */
let prepared = false;
function sbPrepare() { if (!prepared) { prepared = true; preparePickup(); } }

/* a little bell (9 x 12), centred on x and standing on y (screen pixels), bobbing a little, with a glint now and then */
function sbDraw(g, x, y, t, seed) {
  const s = smallBellSprite(), bob = RM ? 0 : Math.round(Math.sin(t * 3 + (seed || 0)) * 1.2);
  const bx = Math.round(x - s.width / 2), by = Math.round(y - s.height) + bob;
  g.drawImage(s, bx, by);
  if (!RM) { const k = (t * 0.7 + (seed || 0) * 0.37) % 1; if (k < 0.16) { const a = Math.sin(k / 0.16 * Math.PI); g.globalAlpha = a; g.fillStyle = '#ffffff'; g.fillRect(bx + 2, by + 4, 1, 1); g.fillRect(bx + 1, by + 5, 3, 1); g.fillRect(bx + 2, by + 6, 1, 1); g.fillRect(bx, by + 5, 1, 1); g.fillRect(bx + 4, by + 5, 1, 1); g.globalAlpha = 1; } }
}
/* a little sparkle where a bell was taken (screen pixels; age in seconds, gone after 0.5) */
function sbPoof(g, x, y, age) {
  if (age > 0.5) return; const k = age / 0.5, r = 2 + k * 6; g.globalAlpha = 1 - k; g.fillStyle = '#fff6d8';
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + k; g.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), 1, 1); }
  g.globalAlpha = 1;
}
export { SB_PLACES, SB_TOTAL, sbCollect, sbCount, sbDraw, sbGot, sbPoof, sbPrepare };
