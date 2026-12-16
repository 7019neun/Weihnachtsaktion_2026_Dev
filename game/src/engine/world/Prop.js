/* (Dec 16) A thing placed in a map that stands still (trees, fences, lanterns, the house, presents): a sprite drawn with its top left
   at (x, top), sorted by where it stands (base). Made by the map builders through addEnt (engine/tilemap.js). Optional fields:
     frames, ph   wind frames (the trees sway: a frame by the clock and its own phase)
     clip         clipped to the map (the train coming in from beyond its edge)
     hidden       not drawn
     after(cx, cy)  drawn right after it (smoke from the chimney, the hammock's sleeper)
     hBase        where its front really stands when that is not its sort line (the height map: engine/world/HeightMap.js) */
import { T, VH, VW } from '../canvas.js';
import { MH, MW } from '../tilemap.js';
import { GameObject } from './GameObject.js';

class Prop extends GameObject {
  /** @param {CanvasRenderingContext2D} g  @param {number} cx  @param {number} cy  @param {number} wind the wind frame clock (-1: still) */
  draw(g, cx, cy, wind = -1) {
    if (this.hidden) return;
    const sx = this.x - cx, sy = this.top - cy;
    if (sx > VW || sx + this.w < 0 || sy > VH || sy + this.h < 0) return;
    const spr = this.frames && wind >= 0 ? this.frames[Math.floor(wind + (this.ph || 0)) % this.frames.length] : this.spr;
    if (this.clip) { g.save(); g.beginPath(); g.rect(-cx, -cy, MW * T, MH * T); g.clip(); g.drawImage(spr, Math.round(sx) - spr.pad, Math.round(sy) - spr.pad); g.restore(); }
    else g.drawImage(spr, Math.round(sx) - spr.pad, Math.round(sy) - spr.pad);
    if (this.after) this.after(cx, cy);
  }
}

export { Prop };
