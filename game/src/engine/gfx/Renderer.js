/* (Dec 16) Draws a frame by running a pipeline (engine/gfx/Pipeline.js) pass by pass. It holds the pipelines by name ('walk',
   'minigame', …); the game defines them (game/render/pipelines.js) and a scene picks one. */

import { Pipeline } from './Pipeline.js';

class Renderer {
  constructor() { /** @type {Map<string, Pipeline>} */ this.pipelines = new Map(); }
  /** a new pipeline under a name, from its passes in order */
  define(name, passes) { const p = new Pipeline(name, passes); this.pipelines.set(name, p); return p; }
  /** @returns {Pipeline} */
  pipeline(name) { const p = this.pipelines.get(name); if (!p) throw new Error(`renderer: no pipeline ${name}`); return p; }
  /** draws one frame: every enabled pass of the pipeline, in order @param {string} name  @param {object} f the frame */
  render(name, f) {
    for (const p of this.pipeline(name).passes) if (p.enabled(f)) p.draw(f);
  }
}

export { Renderer };
