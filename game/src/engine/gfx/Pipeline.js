/* (Dec 16) An ordered list of render passes (engine/gfx/RenderPass.js): the recipe of a scene's picture. Passes are found by
   id, so a module can slot itself in without knowing the rest:  pipeline.insertAfter('Air', new Fireflies()). */

class Pipeline {
  /** @param {string} name  @param {import('./RenderPass.js').RenderPass[]} [passes] */
  constructor(name, passes = []) { this.name = name; /** @type {import('./RenderPass.js').RenderPass[]} */ this.passes = []; passes.forEach(p => this.add(p)); }
  /** the index of a pass by id (-1: none) */
  indexOf(id) { return this.passes.findIndex(p => p.id === id); }
  get(id) { return this.passes[this.indexOf(id)] || null; }
  /** at the end */
  add(pass) { if (this.indexOf(pass.id) >= 0) throw new Error(`pipeline ${this.name}: pass ${pass.id} is there already`); this.passes.push(pass); return this; }
  insertAfter(id, pass) { return this.insertAt(this.must(id) + 1, pass); }
  insertBefore(id, pass) { return this.insertAt(this.must(id), pass); }
  remove(id) { const i = this.indexOf(id); if (i >= 0) this.passes.splice(i, 1); return this; }
  /** the passes' ids in order (developer menu, tests) */
  ids() { return this.passes.map(p => p.id); }
  /** @private */ must(id) { const i = this.indexOf(id); if (i < 0) throw new Error(`pipeline ${this.name}: no pass ${id}`); return i; }
  /** @private */ insertAt(i, pass) { if (this.indexOf(pass.id) >= 0) throw new Error(`pipeline ${this.name}: pass ${pass.id} is there already`); this.passes.splice(i, 0, pass); return this; }
}

export { Pipeline };
