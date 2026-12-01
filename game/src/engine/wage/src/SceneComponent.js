/**
 * Base class of everything a Scene owns (Soundtrack, FxBank, StingerBank, Sampler).
 * Gives each component access to its scene, the engine, the AudioContext and the buffer cache.
 */
export class SceneComponent {
  constructor(scene) {
    this.scene = scene;
    this.engine = scene.engine;
  }
  get ctx() { return this.engine.ctx; }
  get cache() { return this.engine.cache; }

  /** Fetch + decode assets. */
  async load() {}
  /** Stop all sound of this component. */
  stop() {}
  /** Release buffers. Does not stop playing sounds (they keep their buffers until they end). */
  unload() {}
}
