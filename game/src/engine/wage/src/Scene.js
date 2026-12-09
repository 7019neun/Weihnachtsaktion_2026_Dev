import { Soundtrack } from './Soundtrack.js';
import { FxBank, StingerBank } from './SoundBank.js';
import { SceneSampler } from './SceneSampler.js';
import { Ambience } from './Ambience.js';
import { LoopBank } from './LoopBank.js';
import { ID_RE } from './naming.js';
import { SceneDefinitionError, SceneLoadError } from './errors.js';

/**
 * All audio of one game scene. Created and loaded by the engine (engine.preload / engine.enter).
 *
 *   scene.soundtrack  Soundtrack   up to 4 synced, loopable layers
 *   scene.fx          FxBank       up to 16 one-shots
 *   scene.stingers    StingerBank  win/lose jingles
 *   scene.sampler     SceneSampler pitched sampler (optional)
 *   scene.ambience    Ambience     a looping atmosphere under the music (optional)
 *   scene.loops       LoopBank     held loops with live pitch / volume / tone (car engine)
 *
 * Definition: { name, layers?, bars?, bpm?, beatsPerBar?, volume?, fx?: string[], stingers?: string[], sampler? }
 *
 * Load errors never throw (unless engine.options.strict): a broken soundtrack or a
 * missing FX file only silences that part. Errors are collected in scene.errors and
 * emitted as engine 'error' events.
 */
export class Scene {
  constructor(engine, def) {
    if (!def || typeof def.name !== 'string' || !ID_RE.test(def.name)) {
      throw new SceneDefinitionError(`invalid scene name "${def?.name}"`);
    }
    this.engine = engine;
    this.name = def.name;
    this.def = def;
    this.errors = [];
    this.state = 'idle'; // idle | loading | ready | unloaded
    this._loading = null;

    const max = engine.options.maxFxPerScene;
    let fx = this._validNames(def.fx, 'fx');
    if (fx.length > max) {
      this._error(new SceneDefinitionError(
        `scene "${this.name}": ${fx.length} FX defined, max is ${max}; ignoring ${fx.slice(max).join(', ')}`,
      ));
      fx = fx.slice(0, max);
    }

    this.soundtrack = new Soundtrack(this, def);
    this.fx = new FxBank(this, fx);
    this.stingers = new StingerBank(this, this._validNames(def.stingers, 'stinger'));
    this.sampler = new SceneSampler(this, def.sampler);
    this.ambience = new Ambience(this, def);
    this.loops = new LoopBank(this, this._validNames(def.loops, 'loop'));
  }

  get components() { return [this.soundtrack, this.fx, this.stingers, this.sampler, this.ambience, this.loops]; }

  /** Idempotent. Resolves with the scene once everything that could be loaded is loaded. */
  load() {
    if (!this._loading) this._loading = this._load();
    return this._loading;
  }

  async _load() {
    this.state = 'loading';
    const results = await Promise.allSettled(this.components.map((c) => c.load()));
    if (this.state === 'unloaded') return this;
    results.forEach((r) => { if (r.status === 'rejected') this._error(r.reason); });
    for (const e of [...this.fx.errors, ...this.stingers.errors, ...this.sampler.errors, ...this.loops.errors]) this._error(e);
    this.state = 'ready';
    if (this.engine.options.strict && this.errors.length) throw new SceneLoadError(this.name, this.errors);
    return this;
  }

  /** Stop everything in this scene. */
  stop({ fade = 0.3 } = {}) {
    this.soundtrack.stop({ fade });
    this.fx.stop({ fade: Math.min(fade, 0.1) });
    this.stingers.stop({ fade });
    this.sampler.stop({ fade: Math.min(fade, 0.3) });
    this.ambience.stop({ fade });
    this.loops.stop({ fade: Math.min(fade, 0.3) });
  }

  /**
   * Release all buffers. Use engine.unload(scene) rather than calling this directly.
   * @param {{stop?: boolean, fade?: number}} [o]  stop=false lets fading sounds finish
   */
  unload({ stop = true, fade = 0.05 } = {}) {
    if (stop) this.stop({ fade });
    this.state = 'unloaded';
    for (const c of this.components) c.unload();
  }

  _validNames(list = [], kind) {
    return [...new Set(list)].filter((n) => {
      if (typeof n === 'string' && ID_RE.test(n)) return true;
      this._error(new SceneDefinitionError(`scene "${this.name}": invalid ${kind} name "${n}"`));
      return false;
    });
  }

  _error(err) {
    this.errors.push(err);
    this.engine._reportError(this, err);
  }
}
