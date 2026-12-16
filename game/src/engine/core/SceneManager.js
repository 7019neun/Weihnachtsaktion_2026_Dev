/* (Dec 16) Keeps the game's scenes (engine/core/Scene.js) by id, loads each once, and answers which one is active.
   Which one is active is the game's rule (a running mini-game wins over the map you are on), so the game gives it as a
   function: scenes.setRule(() => …). */

class SceneManager {
  constructor() { /** @type {Map<string, import('./Scene.js').Scene>} */ this.scenes = new Map(); this.rule = null; }
  /** @param {import('./Scene.js').Scene} s */
  register(s) { if (this.scenes.has(s.id)) throw new Error(`scene ${s.id} is registered already`); this.scenes.set(s.id, s); return s; }
  has(id) { return this.scenes.has(id); }
  get(id) { const s = this.scenes.get(id); if (!s) throw new Error(`no scene ${id}`); return s; }
  /** the scene, loaded (its load() runs on the first call only) */
  load(id) { const s = this.get(id); if (!s.loaded) { s.loaded = true; s.load(); } return s; }
  /** @param {() => import('./Scene.js').Scene|null} fn */
  setRule(fn) { this.rule = fn; }
  /** the scene that runs this frame */
  active() { return this.rule ? this.rule() : null; }
}

export { SceneManager };
