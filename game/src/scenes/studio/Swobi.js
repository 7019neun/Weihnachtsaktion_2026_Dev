/* (Dec 16) Swobi (game/objects/NPC.js) on the second chair at the studio's mixing desk: when you first come into the studio to make
   the jingle, once your own thought has gone, he says his line (SCENES.swobi); talk to him for it again (NPC_TALK.swobi).
   No torch shadow (pose: none). */
import { ctx } from '../../engine/canvas.js';
import { cur } from '../../engine/tilemap.js';
import { SCENES } from '../../data/dialogue.js';
import { story } from '../../game/state.js';
import { dlg, say } from '../../game/dialog.js';
import { NPC } from '../../game/objects/NPC.js';

class Swobi extends NPC {
  constructor(o) { super(Object.assign({ isStatic: true }, o)); this.kind = 'swobi'; }
  update(dt) {
    super.update(dt);
    const n = this;
    if (story.swobiSaid || cur.name !== 'studio' || story.stage !== 9) return;
    if (dlg.open || story.fadeDir !== 0 || story.think > 0 || story.busy) return;
    n.wait = (n.wait || 0) + dt; if (n.wait < 0.6) return; // a moment after your own thought
    story.swobiSaid = true; say(SCENES.swobi);
  }
  pose() { return null; }
  draw(cx, cy) { ctx.drawImage(this.set[this.dir].sit, Math.round(this.x - cx) - 9, Math.round(this.y - cy) - 25); }
}

export { Swobi };
