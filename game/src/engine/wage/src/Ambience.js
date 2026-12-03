import { SceneComponent } from './SceneComponent.js';
import { fileName } from './naming.js';
import { rampParam } from './util.js';

/**
 * A scene's atmosphere: one looping recording (ambience/ke_amb_[scene].wav) under the music, on its own bus
 * ('ambience': not ducked by stingers or the menu, only by the master volume). It starts and stops with its scene,
 * so a scene change crossfades the atmospheres like the soundtracks. A scene may have an ambience and no soundtrack.
 *
 * Definition (from the manifest): { ambience: { file?, volume? } } or ambience: true.
 */
export class Ambience extends SceneComponent {
  constructor(scene, def) {
    super(scene);
    const a = def && def.ambience;
    this.enabled = !!a;
    this.volume = (a && typeof a === 'object' && a.volume != null) ? a.volume : 1;
    this.url = this.enabled ? this.engine.resolveUrl((a && a.file) || fileName.ambience(scene.name), 'ambience') : null;
    this.buffer = null; this.info = null; this.ready = false;
    this._session = null; this._acquired = false;
  }

  get playing() { return !!this._session; }

  async load() {
    if (!this.enabled) return;
    const r = await this.cache.acquire(this.url);
    this._acquired = true;
    if (this.scene.state === 'unloaded') { this.unload(); return; }
    this.buffer = r.buffer; this.info = r.info; this.ready = true;
  }

  /** Fade in and loop (no-op if not loaded or already playing). */
  play({ fadeIn = 1, at } = {}) {
    if (!this.ready || this._session) return false;
    const ctx = this.ctx, t0 = Math.max(at ?? 0, ctx.currentTime + 0.02);
    const out = ctx.createGain();
    out.gain.setValueAtTime(0, t0);
    out.gain.linearRampToValueAtTime(this.volume, t0 + Math.max(0.01, fadeIn));
    out.connect(this.engine.buses.ambience);
    const src = ctx.createBufferSource();
    src.buffer = this.buffer; src.loop = true;
    let offset = 0;
    if (this.info && this.info.compressed) {                // exact loop on the source samples (see Soundtrack)
      offset = this.info.pad || 0;
      src.loopStart = offset; src.loopEnd = offset + this.info.duration;
    }
    src.connect(out); src.start(t0, offset);
    this._session = { src, out };
    return true;
  }

  stop({ fade = 0.5 } = {}) {
    const s = this._session; if (!s) return;
    this._session = null;
    rampParam(s.out.gain, 0, fade, this.ctx);
    try { s.src.stop(this.ctx.currentTime + fade + 0.05); } catch { /* already stopped */ }
    s.src.onended = () => { s.src.disconnect(); s.out.disconnect(); };
  }

  setVolume(v, fade = 0.3) { this.volume = v; if (this._session) rampParam(this._session.out.gain, v, fade, this.ctx); }

  unload() {
    if (this._acquired) { this._acquired = false; this.cache.release(this.url); }
    this.buffer = null; this.ready = false;
  }
}
