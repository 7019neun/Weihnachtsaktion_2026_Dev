/* Draws a walking scene: ground, entities sorted by depth, the player, effects, the carry badge, the fade. */
import { T, VH, VW, ctx } from '../engine/canvas.js';
import { INK, K10, K3 } from '../engine/palette.js';
import { I, MH, MW, actors, cur, ents, hs, interact, world } from '../engine/tilemap.js';
import { RM } from '../engine/i18n.js';
import { drawGear } from './gear.js';
import { story } from './state.js';
import { HB_H, HB_W, cam, lowAt, p, parts, showHB } from './player.js';
import { drawActor, drawPlayer, view } from './draw.js';
import { MAX_CARRY, carriedList } from './hens.js';
import { drawFX } from './effects.js';

const WIND_FPS = 3; // the trees' sway: frames per second (a loop of sprites/trees.js WIND_FRAMES)
function render() {
  const cx = Math.round(cam.x), cy = Math.round(cam.y); view.cx = cx; view.cy = cy;
  ctx.fillStyle = INK; ctx.fillRect(0, 0, VW, VH);
  ctx.drawImage(world, -cx, -cy);
  if (cy < 0 && cur.above) ctx.drawImage(cur.above, -cx, -cy - cur.above.height); // (Dec 15) above the map's top edge (the garden: forest)
  if (cur.onGround) cur.onGround(cx, cy); // (Dec 15) a map's animated things on the floor, under everyone (the studio: the light in front of its desk)
  const dyn = [{ k: p.y + (lowAt(p.x, p.y) > 0 ? 16 : 0), f: () => drawPlayer(cx, cy) }];
  for (const n of actors) dyn.push({ k: n.y + (n.keyAdd || 0), f: () => drawActor(n, cx, cy) });
  dyn.sort((a, b) => a.k - b.k);
  let di = 0;
  // (Dec 14) entities with wind frames (the trees, sprites/trees.js): a frame by the clock and their own phase; still with reduced motion
  const wind = RM ? -1 : performance.now() / 1000 * WIND_FPS;
  for (const e of ents) {
    while (di < dyn.length && dyn[di].k < e.base) dyn[di++].f();
    if (e.hidden) continue;
    const sx = e.x - cx, sy = e.top - cy;
    if (sx > VW || sx + e.w < 0 || sy > VH || sy + e.h < 0) continue;
    const spr = e.frames && wind >= 0 ? e.frames[Math.floor(wind + (e.ph || 0)) % e.frames.length] : e.spr;
    if (e.clip) { ctx.save(); ctx.beginPath(); ctx.rect(-cx, -cy, MW * T, MH * T); ctx.clip(); ctx.drawImage(spr, Math.round(sx) - spr.pad, Math.round(sy) - spr.pad); ctx.restore(); }
    else ctx.drawImage(spr, Math.round(sx) - spr.pad, Math.round(sy) - spr.pad);
    if (e.after) e.after(cx, cy);
  }
  while (di < dyn.length) dyn[di++].f();
  drawCarryBadge(cx, cy);
  for (const q of parts) {
    if (q.spr) { ctx.globalAlpha = Math.min(1, q.life / q.max * 2); ctx.drawImage(q.spr, Math.round(q.x - cx) - 3, Math.round(q.y - cy)); ctx.globalAlpha = 1; }
    else { ctx.fillStyle = q.life > q.max * 0.5 ? '#ffffff' : '#dfe8f4'; const s = q.life > 0.2 ? 2 : 1; ctx.fillRect(Math.round(q.x - cx), Math.round(q.y - cy), s, s); }
  }
  if (cur.onAir) cur.onAir(cx, cy); // (Dec 16) a map's air over everyone, under the night (the garden's opening: mist, scenes/garden/atmos.js)
  drawFX(cx, cy);
  drawGear();
  if (showHB) drawDebug(cx, cy);
  if (story.fade > 0) { ctx.globalAlpha = Math.min(1, story.fade); ctx.fillStyle = INK; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1; }
}
const DIG = { '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '/': '001001010100100' };
let badgeN = 0, badgeT = -9;
function drawCarryBadge(cx, cy) {
  const n = (typeof carriedList === 'function') ? carriedList().length : 0;
  if (n !== badgeN) { badgeN = n; badgeT = story.t; }
  if (!n || cur.name !== 'garden') return;
  const txt = n + '/' + MAX_CARRY;
  const pop = (!RM && story.t - badgeT < 0.25) ? -Math.round(Math.sin((story.t - badgeT) / 0.25 * Math.PI) * 2) : 0;
  const bx = Math.round(p.x - cx) + 10, by = Math.round(p.y - cy) - 27 - (p.duck ? 5 : 0) - Math.round(Math.max(0, p.z || 0)) + pop;
  const pts = [];
  for (let i = 0; i < txt.length; i++) { const g = DIG[txt[i]]; for (let k = 0; k < 15; k++) if (g[k] === '1') pts.push([bx + i * 4 + (k % 3), by + Math.floor(k / 3)]); }
  ctx.fillStyle = INK;
  for (const [x, y] of pts) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) ctx.fillRect(x + dx, y + dy, 1, 1);
  ctx.fillStyle = n >= MAX_CARRY ? '#ffd0c4' : '#ffffff';
  for (const [x, y] of pts) ctx.fillRect(x, y, 1, 1);
}
function drawDebug(cx, cy) {
  ctx.lineWidth = 1; ctx.strokeStyle = K10;
  const tx0 = Math.floor(cx / T), ty0 = Math.floor(cy / T);
  for (let ty = ty0; ty <= ty0 + 12; ty++) for (let tx = tx0; tx <= tx0 + 20; tx++) {
    if (tx < 0 || ty < 0 || tx >= MW || ty >= MH) continue; const h = hs[I(tx, ty)]; if (!h) continue;
    ctx.setLineDash(h === Infinity ? [] : [1, 2]); ctx.strokeStyle = h === Infinity ? K3 : K10; ctx.strokeRect(tx * T - cx + 0.5, ty * T - cy + 0.5, T - 1, T - 1);
  }
  ctx.setLineDash([2, 3]); ctx.strokeStyle = K10;
  for (const it of interact) { ctx.beginPath(); ctx.arc(it.x - cx, it.y - cy, it.r, 0, 6.2832); ctx.stroke(); }
  ctx.setLineDash([]);
  ctx.strokeRect(Math.round(p.x - HB_W / 2 - cx) + 0.5, Math.round(p.y - HB_H - cy) + 0.5, HB_W - 1, HB_H - 1);
}

export { render };
