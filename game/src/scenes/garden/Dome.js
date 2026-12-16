/* (Dec 16) Dome (game/objects/NPC.js), smoking a joint (hasCigarette: game/objects/components/Smoking.js) next to the office door
   until the meeting; then he is gone from the garden (his tile is free again). He stands in front of a lit window but is not lit
   by it: glowMask gives his shape for the window glow to leave out (game/effects.js). His line and the door: scenes/colleagues.js.
   (Dec 16) While he stands outside, the joint's glowing tip is a small light in the garden's lights (Smoking.shine); gone, it is out. */
import { ctx } from '../../engine/canvas.js';
import { cur, hs } from '../../engine/tilemap.js';
import { story } from '../../game/state.js';
import { NPC } from '../../game/objects/NPC.js';
import { Smoking } from '../../game/objects/components/Smoking.js';

const domeHere = () => story.stage < 7 && !story.meet;
// his own shadow (a little narrower than the shared one, on whole pixels)
const shadow = (x, y) => { ctx.globalAlpha = 0.3; ctx.fillStyle = '#3c3270'; ctx.fillRect(Math.round(x) - 3, Math.round(y) - 3, 6, 1); ctx.fillRect(Math.round(x) - 5, Math.round(y) - 2, 10, 1); ctx.fillRect(Math.round(x) - 3, Math.round(y) - 1, 6, 1); ctx.globalAlpha = 1; };

class Dome extends NPC {
  constructor(o) { super(Object.assign({ hasCigarette: true, isStatic: true }, o)); this.kind = 'dome'; }
  update(dt) {
    super.update(dt);
    const gone = !domeHere();
    if (gone !== !!this.gone) { this.gone = gone; if (cur.name === 'garden') hs[this.tile] = gone ? this.hs0 : Infinity; } // his tile: blocked while he stands there
    const s = this.get(Smoking); if (s) { if (!gone && cur.name === 'garden' && cur.lights) s.shine(cur.lights); else s.out(); } // the tip's light
    if (gone) return;
    this.t += dt;
  }
  pose() { return this.gone ? null : { spr: this.set[this.dir].stand, x: Math.round(this.x) - 9, y: Math.round(this.y) - 25, fx: this.x, fy: this.y }; }
  draw(cx, cy) {
    if (this.gone) return;
    const x = Math.round(this.x - cx), y = Math.round(this.y - cy);
    shadow(x, y);
    ctx.drawImage(this.set[this.dir].stand, x - 9, y - 25);
    this.drawComponents(x, y); // the joint and its smoke
  }
  /* his silhouette (sprite and joint) on g, for the house's window glow to leave him out */
  glowMask(g, cx, cy) {
    if (this.gone) return;
    const x = Math.round(this.x - cx), y = Math.round(this.y - cy);
    g.drawImage(this.set[this.dir].stand, x - 9, y - 25);
    const s = this.get(Smoking); if (s) s.mask(g, this, x, y);
  }
}

export { Dome, domeHere };
