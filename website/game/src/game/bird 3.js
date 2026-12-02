/* The bird in the forest and the visitors at the market: how they move and how the bird is drawn. */
import { ctx } from '../engine/canvas.js';
import { cur } from '../engine/tilemap.js';
import { NOTES } from '../scenes/garden/sprites.js';
import { BIRD } from '../scenes/forest/sprites.js';
import { story } from './state.js';
import { registerActorKind } from './actor-kinds.js';
import { tip } from './hud.js';
import { blocked, frozen, p, parts } from './player.js';
import { dlg } from './dialog.js';
import { pickTarget } from './actors.js';
import { birdCall, sweep } from '../engine/audio/sounds.js';

/* ---------- the bird and the market crowd ---------- */
function fleeBird(n) {
  let best = -1, bd = -1;
  n.perches.forEach((q, i) => { if (i === n.pi) return; const d = Math.hypot(q.x - p.x, q.y - p.y); if (d > bd) { bd = d; best = i; } });
  const q = n.perches[best], d = Math.hypot(q.x - n.x, q.y - n.y);
  n.pi = best; n.st = 'fly'; n.sing = 0; n.hop = { t: 0, dur: 0.5 + Math.min(0.5, d / 140), x0: n.x, y0: n.y, x1: q.x, y1: q.y };
  sweep(3600, 5200, 0.12, 'sine', 0.04, 0); sweep(5200, 3800, 0.1, 'sine', 0.035, 0.12);
  tip('sneak', { en: 'Birds are shy. Hold CMD / C to creep closer without scaring it.', de: 'Vögel sind scheu. Halte CMD / C, um dich leise anzuschleichen.' }, 6);
}
function updateBird(n, dt) {
  n.t += dt;
  if (n.st === 'fly') {
    const H = n.hop; H.t += dt; const k = Math.min(1, H.t / H.dur), e = k * k * (3 - 2 * k);
    n.x = H.x0 + (H.x1 - H.x0) * e; n.y = H.y0 + (H.y1 - H.y0) * e; n.lift = Math.sin(Math.PI * k) * 16; n.keyAdd = 60;
    if (k >= 1) { n.st = 'perch'; n.x = H.x1; n.y = H.y1; n.lift = 0; n.keyAdd = 12; n.nextSing = 0.8 + Math.random() * 1.2; }
    return;
  }
  n.keyAdd = 12; n.lift = 0;
  if (cur.name !== 'forest') return;
  n.nextSing -= dt;
  if (n.sing > 0) n.sing -= dt;
  else if (n.nextSing <= 0 && !story.recording) {
    n.sing = 1.5; n.nextSing = 3 + Math.random() * 2.5;
    const d = Math.hypot(p.x - n.x, p.y - n.y); if (d < 170) birdCall(0, Math.max(0.012, 0.05 * (1 - d / 190))); // closer = louder (bird sampler, else synth)
    parts.push({ x: n.x + 2, y: n.y - 16, vx: 6, vy: -10, life: 1.3, max: 1.3, spr: NOTES[(Math.random() * 7) | 0], g: 0 });
  }
  const d = Math.hypot(n.x - p.x, n.y - (p.y - 4));
  if (!story.recording && !dlg.open && !frozen && p.moving && d < (p.duck ? 11 : p.sprint ? 60 : 36)) fleeBird(n);
}
function drawBird(n, cx, cy) {
  const flying = n.st === 'fly', t = n.t;
  const pose = flying ? (Math.floor(t * 16) % 2 ? 'fly1' : 'fly2') : (n.sing > 0 ? (Math.floor(t * 9) % 2 ? 'sing' : 'stand') : (Math.floor(t * 0.9 + n.pi) % 5 === 0 ? 'down' : 'stand'));
  const s = BIRD[p.x < n.x ? 'l' : 'r'][pose];
  if (flying) { ctx.globalAlpha = 0.25; ctx.fillStyle = '#3c3270'; ctx.fillRect(Math.round(n.x - cx) - 3, Math.round(n.y - cy) + 1, 6, 1); ctx.globalAlpha = 1; }
  ctx.drawImage(s, Math.round(n.x - cx) - 6, Math.round(n.y - cy) - 9 - Math.round(n.lift || 0));
}
function updateVisitor(n, dt) {
  n.t += dt;
  if (n.tx == null) { n.walking = false; n.wait -= dt; if (n.wait > 0) return; pickTarget(n); n.walking = true; }
  const ex = n.tx - n.x, ey = n.ty - n.y, d = Math.hypot(ex, ey);
  if (d < 1.5) { n.tx = null; n.wait = 0.8 + Math.random() * 3; n.walking = false; return; }
  const step = 22 * dt, nx = n.x + ex / d * step, ny = n.y + ey / d * step; let moved = false;
  if (!blocked(nx, n.y, 0)) { n.x = nx; moved = true; }
  if (!blocked(n.x, ny, 0)) { n.y = ny; moved = true; }
  n.dir = Math.abs(ex) >= Math.abs(ey) ? (ex > 0 ? 'r' : 'l') : (ey > 0 ? 'd' : 'u');
  if (!moved) { n.stuck += dt; if (n.stuck > 0.4) { n.tx = null; n.wait = 0.5; n.walking = false; } }
}

registerActorKind('visitor', { update: updateVisitor });
registerActorKind('bird', { update: updateBird, draw: drawBird });
