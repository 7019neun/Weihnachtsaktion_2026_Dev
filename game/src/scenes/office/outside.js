/* (Dec 16) Round the office: the garden round the house. The rooms (scenes/office/sprites.js ROOM) leave snow showing on the
   screen's edges and below the wing, so:
     makeOutside()   the map's `around` (the Around pass, before the rooms: game/render/walk-passes.js): snow lit by the low sun,
                     the garden's bushes and pines along the walls, the house's shadow on the snow
     yardSpr(...)    the same snow as a decal, for the part of the map behind the wing (baked into the floor), with the main
                     room's shadow falling on it from the right and the wing's from below
     OutsideSnow     snow falling outside only, never in the rooms: a Snowfall (engine/fx/Snowfall.js) as a particle effect of the
                     map (map.effects, the Particles pass), clipped to what is not a room */
import { VH, VW } from '../../engine/canvas.js';
import { mk, px, r } from '../../engine/gfx.js';
import { ParticleEffect } from '../../engine/fx/ParticleEffect.js';
import { Snowfall } from '../../engine/fx/Snowfall.js';
import { rng } from '../../engine/fx/pixels.js';
import { BUSHES, WINTER_SET } from '../../sprites/trees.js';
import { ROOM } from './sprites.js';

const TILE = 64;
let TILE_CV = null;
function snowTile() {
  if (TILE_CV) return TILE_CV;
  const [c, g] = mk(TILE, TILE), q = rng(4242);
  r(g, 0, 0, TILE, TILE, '#f3f6fb');
  for (let i = 0; i < 260; i++) px(g, Math.floor(q() * TILE), Math.floor(q() * TILE), q() < 0.55 ? '#e6edf6' : q() < 0.5 ? '#ffffff' : '#d9e2ee');
  for (let i = 0; i < 6; i++) { const x = Math.floor(q() * TILE), y = Math.floor(q() * TILE), w = 5 + Math.floor(q() * 8); r(g, x, y, w, 1, '#dbe4f0'); r(g, x + 1, y - 1, w - 2, 1, '#ffffff'); }
  return (TILE_CV = c);
}
/* snow (in map px from x0, y0, so it lines up with the snow round the map) w x h; shadowR, shadowB: the house's shadow falling on
   it from its right edge and its bottom edge (the sun is low in front of the house, a little to the right) */
function yardSpr(x0, y0, w, h, shadowR = 0, shadowB = 0) {
  const [c, g] = mk(w, h), t = snowTile();
  for (let y = -(y0 % TILE); y < h; y += TILE) for (let x = -(x0 % TILE); x < w; x += TILE) g.drawImage(t, x, y);
  for (let i = 0; i < shadowR; i++) { g.fillStyle = `rgba(80,88,150,${0.26 * (1 - i / shadowR)})`; g.fillRect(w - 1 - i, 0, 1, h); }
  for (let i = 0; i < shadowB; i++) { g.fillStyle = `rgba(80,88,150,${0.26 * (1 - i / shadowB)})`; g.fillRect(0, h - 1 - i, w - Math.round(shadowR * (1 - i / shadowB)), 1); }
  c.pad = 0; return c;
}

function makeOutside() {
  const tile = snowTile(), q = rng(808), W = ROOM.TW;
  // bushes and pines along the walls, outside (map px: x < 0 on the left, > W on the right), sorted by where they stand
  const things = [];
  const add = (t, x, base, flip) => things.push({ spr: flip ? t.flip : t.spr, x: Math.round(x - t.spr.width / 2), y: Math.round(base - t.spr.height), base });
  for (let y = 70; y < ROOM.H + 40; y += 34) {
    add(BUSHES[Math.floor(q() * BUSHES.length)], -18 - q() * 6, y + q() * 10, q() < 0.5);
    add(BUSHES[Math.floor(q() * BUSHES.length)], W + 18 + q() * 6, y + 12 + q() * 10, q() < 0.5);
    if (q() < 0.7) add(WINTER_SET[Math.floor(q() * WINTER_SET.length)], -44 - q() * 12, y + 18, q() < 0.5);
    if (q() < 0.7) add(WINTER_SET[Math.floor(q() * WINTER_SET.length)], W + 44 + q() * 12, y + 2, q() < 0.5);
  }
  things.sort((a, b) => a.base - b.base);
  return f => {
    const { ctx, cx, cy } = f;
    const ox = -(((cx % TILE) + TILE) % TILE), oy = -(((cy % TILE) + TILE) % TILE);
    for (let y = oy; y < VH; y += TILE) for (let x = ox; x < VW; x += TILE) ctx.drawImage(tile, x, y);
    // the house's shadow on the snow: the sun is low in front of it, a little to the right, so it falls back and to the left
    for (let i = 0; i < 16; i++) { ctx.fillStyle = `rgba(80,88,150,${0.26 * (1 - i / 16)})`; ctx.fillRect(-cx - 1 - i, ROOM.ANNEX.Y - cy - 1 - i, 1, ROOM.H - ROOM.ANNEX.Y - 10); ctx.fillRect(-cx - 1 - i, -cy - 1 - i, W + 1, 1); ctx.fillRect(-cx - 1 - i, -cy - 1 - i, 1, ROOM.ANNEX.Y); }
    for (const t of things) if (t.x - cx < VW && t.x + t.spr.width - cx > 0 && t.y - cy < VH && t.y + t.spr.height - cy > 0) ctx.drawImage(t.spr, t.x - cx, t.y - cy);
  };
}

/* snow falling round the house, not in its rooms (rects: the rooms, map px) */
class OutsideSnow extends ParticleEffect {
  constructor(rects) { super(); this.rects = rects; this.snow = new Snowfall(44, 70); }
  update(dt, f) { this.snow.step(dt, f.cx, f.cy, VW, VH, null, f.still); }
  draw(f) {
    const g = f.ctx; g.save(); g.beginPath(); g.rect(0, 0, VW, VH);
    for (const R of this.rects) g.rect(R.x - f.cx, R.y - f.cy, R.w, R.h);
    g.clip('evenodd'); this.snow.drawAt(f.cx, f.cy, g); g.restore();
  }
}

export { OutsideSnow, makeOutside, yardSpr };
