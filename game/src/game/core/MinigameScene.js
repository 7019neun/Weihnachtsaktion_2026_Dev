/* (Dec 16) A mini-game or cutscene (engine/core/Scene.js), made from what it registers (game/minigames.js registerMinigame;
   game/core/scenes.js makes the scene the first time it runs):
     { key, update(dt), render(), pad(m), audio, layers(m), minVW, maxVH, cutscene }
   key: the flag on story.mg that says it runs (story.mg.rw, …; none: the market's jump and run, the default). It draws itself
   (the 'minigame' pipeline: its render, then the rhythm strip and Ari's phone). */
import { Scene } from '../../engine/core/Scene.js';
import { perfMark } from '../../engine/perf.js';
import { setUseEdge } from '../../engine/input.js';
import { story } from '../state.js';
import { setQuest } from '../quest.js';
import { rhUpdate } from '../../minigames/rhythm.js';
import { renderMinigame } from '../render/pipelines.js';

class MinigameScene extends Scene {
  constructor(def) {
    super(def.key || 'jumprun');
    this.def = def; /** @type {string|null} */ this.key = def.key || null; this.cutscene = !!def.cutscene;
    /** its own audio layers by its state, or undefined (game/audio.js) */ this.layers = def.layers;
  }
  get audioScene() { return this.def.audio || null; }
  get minVW() { return this.def.minVW || 0; }
  get maxVH() { return this.def.maxVH || 0; }
  /** the on-screen buttons it needs (game/controls.js) */
  pad(m) { return this.def.pad(m); }
  /** whether story.mg says it runs */
  runs(m) { return !!(this.key && m[this.key]); }
  update(dt) { this.def.update(dt); rhUpdate(dt); }
  /** its own drawing; the step outside the shared pipeline is renderMinigame (game/render/pipelines.js) */
  draw() { this.def.render(); }
  render() { renderMinigame(); setQuest(); }
  /* the key that went on stays consumed while a mini-game runs; it may have ended in this step: then nothing is drawn */
  frame(dt, paused) { if (!paused) this.update(dt); perfMark('update'); setUseEdge(false); if (story.mg) this.render(); }
}

export { MinigameScene };
