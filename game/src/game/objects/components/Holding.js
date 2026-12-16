/* (Dec 16) Something a character holds in one hand (engine/world/Component.js; Character.holds): Alec's trumpet. Drawn after the
   character, then the hand's pixels are drawn again over it, so the hand closes round it. Where it goes depends on the way the
   character faces: at[dir] = { x, y, flip, grip }
     x, y   the item's sprite's top left corner in the character's sprite (which is drawn with the feet at 9, 25)
     flip   mirrored (the item pointing the other way)
     grip   [x, y, w, h]: the hand in the character's sprite, drawn again over the item
   A direction without an entry shows nothing held (a view nobody drew it for). The layout of a drawn character's item:
   sprites/team.js TEAM_HOLDS.

     const alec = new Person({ …, holds: teamHolds('alec') });   alec.holds = null;   // the trumpet is gone */
import { ctx } from '../../../engine/canvas.js';
import { mk } from '../../../engine/gfx.js';
import { Component } from '../../../engine/world/Component.js';

class Holding extends Component {
  /** @param {{ spr: HTMLCanvasElement, at: Record<string, { x: number, y: number, flip?: boolean, grip: number[] }> }} o */
  constructor(o) { super(); this.spr = o.spr; this.at = o.at; this.flipped = null; }
  /** the item pointing the other way (made once) */
  mirror() {
    if (!this.flipped) { const s = this.spr, [c, g] = mk(s.width, s.height); g.translate(s.width, 0); g.scale(-1, 1); g.drawImage(s, 0, 0); this.flipped = c; }
    return this.flipped;
  }
  draw(n, x, y) {
    const A = this.at[n.dir], P = A && n.pose(); if (!P || !P.spr) return;
    const ox = x - 9, oy = y - 25, [gx, gy, gw, gh] = A.grip;
    ctx.drawImage(A.flip ? this.mirror() : this.spr, ox + A.x, oy + A.y);
    ctx.drawImage(P.spr, gx, gy, gw, gh, ox + gx, oy + gy, gw, gh);      // the hand over it
  }
}

export { Holding };
