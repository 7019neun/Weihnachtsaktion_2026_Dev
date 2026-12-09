/* Two colleagues with their own little scenes (Dec 9):
   Dome stands smoking next to the office door until the meeting (scenes/garden/map.js). Using the office door, or talking
   to him, the first time: "Hi, everyone's already here. Let's go in." (SCENES.dome), and you go in. After the meeting he
   is gone from the garden; later he sits at his desk in the studio (scenes/studio/map.js, NPC_TALK.dome).
   Swobi sits on the second chair at the studio's mixing desk; when you first come into the studio to make the jingle,
   once your own thought has gone, he says his line (SCENES.swobi); talk to him for it again (NPC_TALK.swobi). */
import { ctx } from '../engine/canvas.js';
import { actors, cur, hs } from '../engine/tilemap.js';
import { RM } from '../engine/i18n.js';
import { SCENES } from '../data/dialogue.js';
import { maps, story } from '../game/state.js';
import { registerActorKind } from '../game/actor-kinds.js';
import { registerUseHandler } from '../game/interact.js';
import { dlg, say } from '../game/dialog.js';
import { parts } from '../game/player.js';
import { changeMap } from '../game/world.js';

const shadow = (x, y) => { ctx.globalAlpha = 0.3; ctx.fillStyle = '#3c3270'; ctx.fillRect(Math.round(x) - 3, Math.round(y) - 3, 6, 1); ctx.fillRect(Math.round(x) - 5, Math.round(y) - 2, 10, 1); ctx.fillRect(Math.round(x) - 3, Math.round(y) - 1, 6, 1); ctx.globalAlpha = 1; };

/* ---------- Dome ---------- */
const domeHere = () => story.stage < 7 && !story.meet;
function updateDome(n, dt) {
  const gone = !domeHere();
  if (gone !== !!n.gone) { n.gone = gone; if (cur.name === 'garden') hs[n.tile] = gone ? n.hs0 : Infinity; } // his tile: blocked while he stands there
  if (gone) return;
  n.t += dt;
  // the cigarette: a puff of smoke now and then, drifting up from his hand
  if (!RM) { n.smoke -= dt; if (n.smoke <= 0) { n.smoke = 0.7 + Math.random() * 0.6; parts.push({ x: n.x + 6, y: n.y - 15, vx: 2 + Math.random() * 3, vy: -7 - Math.random() * 3, life: 1.5, max: 1.5, g: 0 }); } }
}
function drawDome(n, cx, cy) {
  if (n.gone) return;
  const x = Math.round(n.x - cx), y = Math.round(n.y - cy);
  shadow(x, y);
  ctx.drawImage(n.set[n.dir].stand, x - 9, y - 25);
  // the cigarette in his hand (right side of the picture): white with a glowing tip
  ctx.fillStyle = '#f6ecd9'; ctx.fillRect(x + 4, y - 12, 3, 1);
  ctx.fillStyle = (RM || Math.floor(n.t * 2.5) % 3) ? '#e8707c' : '#f0b26a'; ctx.fillRect(x + 7, y - 12, 1, 1);
}
registerActorKind('dome', { update: updateDome, draw: drawDome });

/* the office door (or Dome himself), the first time while he is there: his line, then in you go */
registerUseHandler(it => {
  if (cur.name !== 'garden' || !domeHere()) return false;
  const isDome = it.id === 'npc' && it.ref && it.ref.team === 'dome';
  if (!isDome && !(it.id === 'door' && !story.domeSaid)) return false;
  const n = actors.find(a => a.team === 'dome'); if (n) n.dir = 'd';
  story.domeSaid = true;
  say(SCENES.dome, () => changeMap('office', maps.office.start));
  return true;
});

/* ---------- Swobi ---------- */
function updateSwobi(n, dt) {
  if (story.swobiSaid || cur.name !== 'studio' || story.stage !== 9) return;
  if (dlg.open || story.fadeDir !== 0 || story.think > 0 || story.busy) return;
  n.wait = (n.wait || 0) + dt; if (n.wait < 0.6) return; // a moment after your own thought
  story.swobiSaid = true; say(SCENES.swobi);
}
function drawSwobi(n, cx, cy) { ctx.drawImage(n.set[n.dir].sit, Math.round(n.x - cx) - 9, Math.round(n.y - cy) - 25); }
registerActorKind('swobi', { update: updateSwobi, draw: drawSwobi });
