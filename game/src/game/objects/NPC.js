/* (Dec 16) A person who is not you (game/objects/Character.js): the team, the trumpeter, the visitors, Dome, Swobi. Drawn from its
   sprite set (set[dir][pose]), sitting or standing, with a soft shadow when standing. team: who it is (dialogue, speech bubbles). */
import { ctx } from '../../engine/canvas.js';
import { shadow } from '../draw.js';
import { Character } from './Character.js';

class NPC extends Character {
  /** the pose's name this frame (sprites/player.js frames) */
  poseName() { return this.sit ? 'sit' : 'stand'; }
  pose() { return { spr: this.set[this.dir][this.poseName()], x: Math.round(this.x) - 9, y: Math.round(this.y) - 25, fx: this.x, fy: this.y }; }
  draw(cx, cy) {
    if (!this.sit) shadow(this.x - cx, this.y - cy, 0);
    const P = this.pose(); ctx.drawImage(P.spr, Math.round(P.x - cx), Math.round(P.y - cy));
    this.drawComponents(Math.round(this.x - cx), Math.round(this.y - cy)); // (Dec 16) what it carries: Alec's trumpet (Holding)
  }
}
/* the team at the office table and at their desks, the trumpeter at the market: they stay where they are */
class Person extends NPC {
  constructor(o) { super(o); this.kind = 'person'; }
}

export { NPC, Person };
