/* (Dec 16) Anything that is placed in a scene: the base of props (engine/world/Prop.js), vehicles, characters (game/objects/).
   It stands at x, y on the ground (z: how high above it), is drawn back to front by where it stands, and carries components
   (engine/world/Component.js). The fields a subclass gives in its config (o) are copied onto it, setters included, so a
   character's attributes (emitsBreath, hasCigarette, …) can be given right there.

     update(dt)      its components, then (in subclasses) its own logic
     draw(cx, cy)    draw at camera cx, cy                         (must be implemented)
     pose()          its sprite and where it is drawn this frame ({ spr, x, y, fx, fy }), for torch shadows and masks; null: none */
import { abstract } from '../core/abstract.js';

class GameObject {
  /** @param {object} [o] its fields */
  constructor(o) { /** @type {import('./Component.js').Component[]} */ this.components = []; if (o) Object.assign(this, o); }
  /** @template {import('./Component.js').Component} C  @param {C} c  @returns {C} */
  add(c) { this.components.push(c); c.attach(this); return c; }
  /** the first component of a class, or null */
  get(Type) { return this.components.find(c => c instanceof Type) || null; }
  /** takes the first component of a class off */
  remove(Type) { const i = this.components.findIndex(c => c instanceof Type); if (i >= 0) { const [c] = this.components.splice(i, 1); c.detach(this); } }
  /** @param {number} dt seconds */
  update(dt) { for (const c of this.components) c.update(dt, this); }
  /** draws its components after itself (x, y: its feet on the screen) */
  drawComponents(x, y) { for (const c of this.components) c.draw(this, x, y); }
  draw(cx, cy) { abstract(this, 'draw'); }
  pose() { return null; }
}

export { GameObject };
