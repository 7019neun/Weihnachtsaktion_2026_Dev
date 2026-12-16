/* Drawing helpers for the walking scenes: the view (camera offset), shadows, the player and the actors. */
import { ctx } from '../engine/canvas.js';
import { p } from './player.js';

/* ---------- drawing ---------- */
const view = { cx: 0, cy: 0 };
function shadow(x, y, z) {
  const w = z > 10 ? 6 : z > 4 ? 8 : 10;
  ctx.globalAlpha = 0.3; ctx.fillStyle = '#3c3270';
  ctx.fillRect(Math.round(x - (w - 4) / 2), Math.round(y) - 3, w - 4, 1); ctx.fillRect(Math.round(x - w / 2), Math.round(y) - 2, w, 1); ctx.fillRect(Math.round(x - (w - 4) / 2), Math.round(y) - 1, w - 4, 1);
  ctx.globalAlpha = 1;
}
/* (Dec 16) you: game/objects/Player.js */
function drawPlayer(cx, cy) { p.draw(cx, cy); }
/* (Dec 15) an actor's picture this frame: its sprite, where it is drawn (x, y: the sprite's top left, in the map) and its feet
   (fx, fy), or null (not drawn, or no torch shadow). drawActor draws it; the torch's shadows (game/effects.js) cast it, so the two
   always match. (Dec 16) Each kind's own pose() and draw() (game/objects/: Hen, Cat, Bird, NPC, …; scenes/garden/Dome.js) */
const actorPose = n => n.pose();
function drawActor(n, cx, cy) { n.draw(cx, cy); }

export { actorPose, drawActor, drawPlayer, shadow, view };
