/* (Dec 16) The render passes of the walking scenes (the garden, the office, the market, …), in the order the 'walk' pipeline runs
   them (game/render/pipelines.js). Each pass is one step of today's picture, moved here unchanged from game/render.js and
   game/effects.js drawFX:

     Clear        the background colour
     Around       what is round a map that is smaller than the screen (the office: the snow round the house): map.around
     Ground       the baked map, and the strip above its top edge (the garden's forest)
     GroundFx     a map's animated things on the floor, under everyone (the studio's desk light): map.onGround
     Objects      the entities and actors, sorted by where they stand; the trees sway; e.after hooks (smoke, …)
     CarryBadge   how many hens you carry
     Sprites2D    small sprite particles (Zzz, hearts) and the dust pixels
     IndoorLight  light indoors (map.indoor): the room's light map from its lights, sun shafts with shadows, lamps, dust in the sun
                  (game/render/indoor-light.js)
     AirFallback  the pixel fog where there is no WebGL2: map.onAir
     Phone        Ari's phone next to your head
     Night        the dark beginning: darkness, torch, its shadows, the lanterns and windows cut out
     Air          the GPU fog and smoke: map.afterNight; tells the frame f.fogged
     Gloom        the violet gloom and its mist bands (not where the GPU fog is)
     Glow         lanterns glowing on their own (the market; the garden after the night)
     Weather      snow, in the world
     Particles    the map's own particle effects (map.effects: engine/fx/ParticleEffect.js), moved and drawn
     Rainbow      the rainbow (story.rainbow)
     Gift         Santa's bell at the ending
     Gear         the gear notice
     Debug        hit boxes (developer menu)
     Fade         the black fade between places

   The frame f (game/render/pipelines.js frameFor): ctx, cx, cy, map, lights, heights, player, still, dt, fogged. */
import { T, VH, VW } from '../../engine/canvas.js';
import { INK, K10, K3 } from '../../engine/palette.js';
import { I, MH, MW, actors, cur, ents, hs, interact, world } from '../../engine/tilemap.js';
import { RM } from '../../engine/i18n.js';
import { FnPass, RenderPass } from '../../engine/gfx/RenderPass.js';
import { drawGear } from '../gear.js';
import { story } from '../state.js';
import { HB_H, HB_W, lowAt, p, parts, showHB } from '../player.js';
import { drawActor, drawPlayer } from '../draw.js';
import { MAX_CARRY, carriedList } from '../hens.js';
import { drawCallPhone, drawGloom, drawLateGlow, drawNight, drawRainbow, drawWeather } from '../effects.js';
import { drawGift } from '../gift.js';
import { IndoorLight } from './indoor-light.js';

const WIND_FPS = 3; // the trees' sway: frames per second (a loop of sprites/trees.js WIND_FRAMES)

class Clear extends RenderPass {
  static id = 'Clear';
  draw(f) { f.ctx.fillStyle = INK; f.ctx.fillRect(0, 0, VW, VH); }
}
class Ground extends RenderPass {
  static id = 'Ground';
  draw({ ctx, cx, cy, map }) {
    ctx.drawImage(world, -cx, -cy);
    if (cy < 0 && map.above) ctx.drawImage(map.above, -cx, -cy - map.above.height); // (Dec 15) above the map's top edge (the garden: forest)
  }
}
/* everything that stands on the map, back to front: the map's entities (sorted once, by base) merged with the player and the
   actors (sorted each frame by where they stand) */
class Objects extends RenderPass {
  static id = 'Objects';
  draw({ ctx, cx, cy }) {
    const dyn = [{ k: p.y + (lowAt(p.x, p.y) > 0 ? 16 : 0), f: () => drawPlayer(cx, cy) }];
    for (const n of actors) dyn.push({ k: n.y + (n.keyAdd || 0), f: () => drawActor(n, cx, cy) });
    dyn.sort((a, b) => a.k - b.k);
    let di = 0;
    // (Dec 14) entities with wind frames (the trees, sprites/trees.js): a frame by the clock and their own phase; still with reduced motion
    const wind = RM ? -1 : performance.now() / 1000 * WIND_FPS;
    for (const e of ents) {
      while (di < dyn.length && dyn[di].k < e.base) dyn[di++].f();
      e.draw(ctx, cx, cy, wind); // a prop (engine/world/Prop.js): culled, its wind frame, clipped, its after hook
    }
    while (di < dyn.length) dyn[di++].f();
  }
}
class Sprites2D extends RenderPass {
  static id = 'Sprites2D';
  draw({ ctx, cx, cy }) {
    for (const q of parts) {
      if (q.spr) { ctx.globalAlpha = Math.min(1, q.life / q.max * 2); ctx.drawImage(q.spr, Math.round(q.x - cx) - 3, Math.round(q.y - cy)); ctx.globalAlpha = 1; }
      else { ctx.fillStyle = q.life > q.max * 0.5 ? '#ffffff' : '#dfe8f4'; const s = q.life > 0.2 ? 2 : 1; ctx.fillRect(Math.round(q.x - cx), Math.round(q.y - cy), s, s); }
    }
  }
}
class Air extends RenderPass {
  static id = 'Air';
  draw(f) { f.fogged = !!(f.map.afterNight && f.map.afterNight(f.cx, f.cy)); }
}
/* the map's particle effects (falling leaves, sparks, …): each moved by the frame's dt, then drawn */
class Particles extends RenderPass {
  static id = 'Particles';
  enabled(f) { return !!(f.map.effects && f.map.effects.length); }
  draw(f) { for (const e of f.map.effects) { e.update(f.dt, f); e.draw(f); } }
}
class Fade extends RenderPass {
  static id = 'Fade';
  enabled() { return story.fade > 0; }
  draw({ ctx }) { ctx.globalAlpha = Math.min(1, story.fade); ctx.fillStyle = INK; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1; }
}

/* the walk pipeline's passes, in order (a new list each call: every pipeline owns its passes) */
function walkPasses() {
  return [
    new Clear(),
    new FnPass('Around', f => f.map.around(f), f => !!f.map.around),                // (Dec 16) the office: the snowy garden round the house
    new Ground(),
    new FnPass('GroundFx', f => f.map.onGround(f.cx, f.cy), f => !!f.map.onGround), // (Dec 15) the studio: the light in front of its desk
    new Objects(),
    new FnPass('CarryBadge', f => drawCarryBadge(f.ctx, f.cx, f.cy)),
    new Sprites2D(),
    new IndoorLight(),                                                                // (Dec 16) the office: its lamps, the sun through the windows
    new FnPass('AirFallback', f => f.map.onAir(f.cx, f.cy), f => !!f.map.onAir),     // (Dec 16) the garden's pixel fog without WebGL2
    new FnPass('Phone', f => drawCallPhone(f.cx, f.cy)),
    new FnPass('Night', f => drawNight(f.cx, f.cy)),
    new Air(),
    new FnPass('Gloom', f => drawGloom(f.cx, f.cy, f.fogged)),
    new FnPass('Glow', f => drawLateGlow(f.cx, f.cy)),
    new FnPass('Weather', f => drawWeather(f.cx, f.cy)),
    new Particles(),
    new FnPass('Rainbow', f => drawRainbow(f.cx, f.cy)),
    new FnPass('Gift', f => drawGift(f.cx, f.cy)),
    new FnPass('Gear', () => drawGear()),
    new FnPass('Debug', f => drawDebug(f.ctx, f.cx, f.cy), () => showHB),
    new Fade(),
  ];
}

/* the number of hens you carry, over your head (only in the garden) */
const DIG = { '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '/': '001001010100100' };
let badgeN = 0, badgeT = -9;
function drawCarryBadge(ctx, cx, cy) {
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
function drawDebug(ctx, cx, cy) {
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


export { Fade, walkPasses };
