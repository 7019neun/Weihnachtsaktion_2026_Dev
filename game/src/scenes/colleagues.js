/* Two colleagues with their own little scenes (Dec 9):
   Dome stands smoking (Dec 15: a joint) next to the office door until the meeting (scenes/garden/map.js). Using the office door, or talking
   to him, the first time: "Hi, everyone's already here. Let's go in." (SCENES.dome), and you go in. After the meeting he
   is gone from the garden; later he sits at his desk in the studio (scenes/studio/map.js, NPC_TALK.dome).
   Swobi sits on the second chair at the studio's mixing desk; when you first come into the studio to make the jingle,
   once your own thought has gone, he says his line (SCENES.swobi); talk to him for it again (NPC_TALK.swobi). */
import { ctx } from '../engine/canvas.js';
import { Emitter } from '../engine/fx/Emitter.js';
import { Smoke3D } from '../engine/fx/Smoke3D.js';
import { SMOKE_RAMP } from '../engine/fx/pixels.js';
import { fogState, fogVolume } from '../engine/fx/volume-fog.js';
import { actors, cur, hs } from '../engine/tilemap.js';
import { RM } from '../engine/i18n.js';
import { SCENES } from '../data/dialogue.js';
import { maps, story } from '../game/state.js';
import { registerActorKind } from '../game/actor-kinds.js';
import { registerUseHandler } from '../game/interact.js';
import { dlg, say } from '../game/dialog.js';
import { changeMap } from '../game/world.js';

const shadow = (x, y) => { ctx.globalAlpha = 0.3; ctx.fillStyle = '#3c3270'; ctx.fillRect(Math.round(x) - 3, Math.round(y) - 3, 6, 1); ctx.fillRect(Math.round(x) - 5, Math.round(y) - 2, 10, 1); ctx.fillRect(Math.round(x) - 3, Math.round(y) - 1, 6, 1); ctx.globalAlpha = 1; };

/* ---------- Dome ---------- */
const domeHere = () => story.stage < 7 && !story.meet;
function updateDome(n, dt) {
  const gone = !domeHere();
  if (gone !== !!n.gone) { n.gone = gone; if (cur.name === 'garden') hs[n.tile] = gone ? n.hs0 : Infinity; } // his tile: blocked while he stands there
  if (gone) return;
  n.t += dt;
}
/* (Dec 15) his joint: a fat cone of paper in his hand, thin at the roach (left) and thick at the glowing tip (right), as pixels
   [dx, dy] from his feet; and the smoke: small soft clouds puffing up from the tip, drifting right as they grow and fade */
const JOINT = [[4, -12], [5, -12], [6, -12], [6, -13], [7, -12], [7, -13], [8, -12], [8, -13], [9, -12], [9, -13], [9, -14]];
// (Dec 16) the smoke as single pixels (engine/fx/Emitter.js): a little puff from the tip every ~0.55 s, spreading as it rises and drifts
// right, white at first and thinning out grey. Drawn on g (the screen, or the window light's mask to leave it out of it: domeShape)
function jointSmoke(n, x, y, g = ctx, mask = false) {
  if (!n.smokeE) n.smokeE = new Emitter({ max: 160, life: [1.8, 2.8], vx: [0, 4], vy: [-10, -6], wind: 2.5, sway: 1.6, swayF: 1.6, drag: 0.25, diffuse: 6,
    spread: 0.7, s0: [3, 4.2], s1: [0, 1.4], fadeIn: 0.05, fadeOut: 0.5, ramp: SMOKE_RAMP });
  const E = n.smokeE, cx = n.x - x, cy = n.y - y;                 // back to the map: the emitter works in the map's coordinates
  if (mask) { E.drawAt(cx, cy, g, true); return; }
  const dt = E.tick();
  if (!RM) { n.puffT = (n.puffT || 0) - dt; if (n.puffT <= 0) { n.puffT = 0.45 + Math.random() * 0.25; E.puff(n.x + 11, n.y - 15, 14); } }
  E.step(dt); E.drawAt(cx, cy, g);
}
/* (Dec 16) his smoke in 3D, live (he may walk about later): puffs from the joint's tip, and every few seconds he draws on it (the tip
   glows) and breathes the smoke out towards you, a bigger cloud from his mouth. Splatted into a small volume round him that the
   GPU's air marches through (engine/fx/volume-fog.js): lit by the torch and the windows, hidden behind what stands in front of it. Without
   WebGL2 the pixel smoke above (jointSmoke). BREATH: the cycle (s); MOUTH: [dx, z] from his feet */
const BREATH = 5.2, MOUTH = [1, 18];
const inhaling = n => !RM && n.t % BREATH < 0.9;
function domeSmoke(n, x, y) {
  if (!n.s3) n.s3 = new Smoke3D({ max: 260, life: [1.6, 2.6], r0: [1.2, 1.8], r1: [3.0, 4.4], d: [0.5, 0.75], wind: 2.5, drag: 0.8, diffuse: 4, lift: 1.5 });
  const S = n.s3, dt = S.tick();
  if (!RM) {
    const ph = n.t % BREATH, ex = ph >= 1.25 && ph < 2.45, rate = ex ? 34 : ph >= 0.9 ? 12 : 0;
    n.acc3 = (n.acc3 || 0) + dt * rate; const k = Math.floor(n.acc3); n.acc3 -= k;
    if (k && ex) S.emit(n.x + MOUTH[0] + 2, n.y + 1, MOUTH[1], k, [7, 2, 3.5], [2.6, 2.2, 1.8], 1.1, 1.9);   // out of his mouth, blown to the side
    else if (k) S.emit(n.x + 10.5, n.y + 1, 13.5, k, [0.5, 0, 6], [0.8, 0.6, 1], 1);                 // a thin stream from the tip
  }
  S.step(dt);
  if (!fogVolume(S, n.x - 16, n.y - 16, 4)) jointSmoke(n, x, y);
}
// (Dec 15) his silhouette (sprite and cigarette), for the house's window glow to leave him out (game/effects.js): he stands in front
// of a lit window but is not lit by it
function domeShape(g, n, cx, cy) {
  if (n.gone) return;
  const x = Math.round(n.x - cx), y = Math.round(n.y - cy);
  g.drawImage(n.set[n.dir].stand, x - 9, y - 25); for (const [dx, dy] of JOINT) g.fillRect(x + dx, y + dy, 1, 1); g.fillRect(x + 10, y - 14, 1, 2);
  if (!fogState.active()) jointSmoke(n, x, y, g, true);   // (the GPU's smoke is lit on its own: not in the mask)
}
function drawDome(n, cx, cy) {
  if (n.gone) return;
  if (!n.glowMask) n.glowMask = (g, cx, cy) => domeShape(g, n, cx, cy);
  const x = Math.round(n.x - cx), y = Math.round(n.y - cy);
  shadow(x, y);
  ctx.drawImage(n.set[n.dir].stand, x - 9, y - 25);
  // (Dec 15) the joint in his hand (right side of the picture): white paper, a brown roach, the tip glowing; the clouds rising from it
  ctx.fillStyle = '#f6ecd9'; for (const [dx, dy] of JOINT) ctx.fillRect(x + dx, y + dy, 1, 1);
  ctx.fillStyle = '#c9a77c'; ctx.fillRect(x + 4, y - 12, 1, 1); ctx.fillStyle = '#d8ccb8'; ctx.fillRect(x + 7, y - 12, 3, 1);
  const glow = RM || Math.floor(n.t * 2.5) % 3; ctx.fillStyle = glow ? '#e8707c' : '#f0b26a'; ctx.fillRect(x + 10, y - 14, 1, 2); ctx.fillStyle = glow ? '#f0b26a' : '#ffe08a'; ctx.fillRect(x + 10, y - 13, 1, 1);
  if (inhaling(n)) { ctx.fillStyle = '#ffb347'; ctx.fillRect(x + 10, y - 14, 1, 2); ctx.fillStyle = '#fff2b0'; ctx.fillRect(x + 10, y - 13, 1, 1); ctx.fillRect(x + 11, y - 14, 1, 1); } // (Dec 16) he draws on it: the tip glows up
  domeSmoke(n, x, y);
}
registerActorKind('dome', { update: updateDome, draw: drawDome, pose: n => n.gone ? null : { spr: n.set[n.dir].stand, x: Math.round(n.x) - 9, y: Math.round(n.y) - 25, fx: n.x, fy: n.y } }); // pose: his torch shadow (game/draw.js actorPose)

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
