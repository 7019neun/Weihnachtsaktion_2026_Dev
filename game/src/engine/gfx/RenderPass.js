/* (Dec 16) One step of drawing a frame: the ground, the objects, the night, the fog, the snow, the fade… A scene's picture is an
   ordered list of passes (engine/gfx/Pipeline.js), run by the Renderer (engine/gfx/Renderer.js).

   Subclass it and implement draw(f); enabled(f) may skip the pass for a frame. f is the frame: what every pass may read (the
   canvas context, the camera, the scene, the time), plus anything an earlier pass leaves for a later one in this frame
   (f.fogged: the GPU fog was drawn). A pass never imports another pass: what they share goes through f. */
import { abstract } from '../core/abstract.js';

class RenderPass {
  /** @param {string} id how the pipeline finds it (insertAfter('Air', …)); by default the class's static id */
  constructor(id) { /** @type {string} */ this.id = id || /** @type {any} */ (this.constructor).id || this.constructor.name; }
  /** whether to draw this frame (default: always) @param {object} f the frame */
  enabled(f) { return true; }
  /** draw into f.ctx @param {object} f the frame */
  draw(f) { abstract(this, 'draw'); }
}

/* a pass made from a function, for a step too small for a class of its own: new FnPass('Gear', f => drawGear()) */
class FnPass extends RenderPass {
  /** @param {string} id  @param {(f: object) => void} draw  @param {(f: object) => boolean} [enabled] */
  constructor(id, draw, enabled) { super(id); this.drawFn = draw; if (enabled) this.enabled = enabled; }
  draw(f) { this.drawFn(f); }
}

export { FnPass, RenderPass };
