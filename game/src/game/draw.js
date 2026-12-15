/* Drawing helpers for the walking scenes: the view (camera offset), shadows, the player and the actors. */
import { VH, VW, ctx } from '../engine/canvas.js';
import { FR } from '../sprites/player.js';
import { HEART, HEN } from '../sprites/story.js';
import { RM } from '../engine/i18n.js';
import { story } from './state.js';
import { ACTOR_KINDS } from './actor-kinds.js';
import { lowAt, p } from './player.js';

/* ---------- drawing ---------- */
const view = { cx: 0, cy: 0 };
function shadow(x, y, z) {
  const w = z > 10 ? 6 : z > 4 ? 8 : 10;
  ctx.globalAlpha = 0.3; ctx.fillStyle = '#3c3270';
  ctx.fillRect(Math.round(x - (w - 4) / 2), Math.round(y) - 3, w - 4, 1); ctx.fillRect(Math.round(x - w / 2), Math.round(y) - 2, w, 1); ctx.fillRect(Math.round(x - (w - 4) / 2), Math.round(y) - 1, w - 4, 1);
  ctx.globalAlpha = 1;
}
function poseName() {
  if (p.air || p.z > lowAt(p.x, p.y) + 0.5) return 'jump';
  const i = Math.floor(p.anim) % 4;
  if (p.duck || p.land > 0) return p.moving && p.land <= 0 ? ['duckW1', 'duck', 'duckW3', 'duck'][i] : 'duck';
  return p.moving ? ['stand', 'walk1', 'stand', 'walk3'][i] : 'stand';
}
function drawPlayer(cx, cy) {
  if (p.hide) return;
  if (p.rest) { if (p.rest.kind === 'bench') { shadow(p.x - cx, p.y - cy, 0); ctx.drawImage(FR.d.sit, Math.round(p.x - cx) - 9, Math.round(p.y - cy) - 28); } return; }
  if (p.clipX != null) { ctx.save(); ctx.beginPath(); ctx.rect(Math.round(p.clipX - cx), 0, VW, VH); ctx.clip(); }
  const fl = lowAt(p.x, p.y); shadow(p.x - cx, p.y - fl - cy, p.z - fl);
  ctx.drawImage(FR[p.dir][poseName()], Math.round(p.x - cx) - 9, Math.round(p.y - p.z - cy) - 25);
  if (p.clipX != null) ctx.restore();
}
/* (Dec 15) an actor's picture this frame: its sprite, where it is drawn (x, y: the sprite's top left, in the map) and its feet
   (fx, fy), or null (not drawn, or drawn by its own kind without a pose). drawActor draws it; the torch's shadows (game/effects.js)
   cast it, so the two always match. Kinds with their own drawing can give a pose(n) too (Dome: scenes/colleagues.js) */
function actorPose(n) {
  if (n.kind === 'hen') {
    const lift = n.lift || 0, loose = n.st === 'loose';
    const s = HEN[n.dir === 'r' ? 'r' : 'l'][n.pecking ? 1 : 0];
    let hy = (n.tx != null && loose && !(n.freeze > 0) && !RM && Math.abs(Math.sin(n.t * 16)) > 0.6) ? 1 : 0, sw = 0;
    if (n.st === 'carried' && !RM) { hy = p.moving ? (Math.floor(story.t * 10 + n.id) % 2) : 0; sw = (p.moving ? 0 : (Math.floor(story.t * 3) % 2)); }
    if (n.react > 0) { const k = 1.4 - n.react; hy = RM ? 0 : Math.round(Math.abs(Math.sin(k * 9)) * 4 * Math.min(1, n.react * 1.5)); sw = RM ? 0 : Math.round(Math.sin(k * 26) * 1); }
    return { spr: s, x: Math.round(n.x) - 8 + sw, y: Math.round(n.y) - 12 - hy - Math.round(lift), fx: n.x, fy: n.y, sw, hy, lift };
  }
  if (n.kind === 'cat') {
    const st = n.state || 'sit', fr = st === 'walk' ? Math.floor(n.t * 6) % 2 : st === 'sleep' ? Math.floor(n.t * 0.8) % 2 : Math.floor(n.t * 1.4) % 2;
    const s = n.set[n.dir === 'r' ? 'r' : 'l'][st][fr];
    const sw = n.react > 0 && !RM ? Math.round(Math.sin((1.6 - n.react) * 24)) : 0;
    return { spr: s, x: Math.round(n.x) - 8 + sw, y: Math.round(n.y) - s.height + 1, fx: n.x, fy: n.y };
  }
  const K = ACTOR_KINDS[n.kind];
  if (K && K.draw) return K.pose ? K.pose(n) : null; // the bird: none
  const pose = n.sit ? 'sit' : (n.kind === 'visitor' && n.walking) ? ['stand', 'walk1', 'stand', 'walk3'][Math.floor(n.t * 7) % 4] : 'stand';
  return { spr: n.set[n.dir][pose], x: Math.round(n.x) - 9, y: Math.round(n.y) - 25, fx: n.x, fy: n.y };
}
function drawActor(n, cx, cy) {
  if (n.kind === 'hen') {
    const P = actorPose(n);
    if (n.st === 'loose') shadow(n.x - cx, n.y - cy, 0);
    ctx.drawImage(P.spr, Math.round(P.x - cx), Math.round(P.y - cy));
    if (n.react > 0.4 && n.st === 'perched') ctx.drawImage(HEART, Math.round(n.x - cx) - 3 + P.sw, Math.round(n.y - cy) - 21 - P.hy - Math.round(P.lift));
    return;
  }
  if (n.kind === 'cat') {
    const P = actorPose(n);
    if ((n.state || 'sit') !== 'sleep') shadow(n.x - cx, n.y - cy, 0);
    ctx.drawImage(P.spr, Math.round(P.x - cx), Math.round(P.y - cy));
    return;
  }
  if (ACTOR_KINDS[n.kind] && ACTOR_KINDS[n.kind].draw) { ACTOR_KINDS[n.kind].draw(n, cx, cy); return; } // the bird
  if (!n.sit) shadow(n.x - cx, n.y - cy, 0);
  const P = actorPose(n); ctx.drawImage(P.spr, Math.round(P.x - cx), Math.round(P.y - cy));
}

export { actorPose, drawActor, drawPlayer, view };
