import { SceneComponent } from './SceneComponent.js';
import { fileName } from './naming.js';
import { rampParam } from './util.js';
import { AudioLoadError } from './errors.js';

const SMALL = 0.0005;  // relative change below which set() leaves a parameter alone (~1 cent: slow drifts still glide)

/**
 * A held, looping sound whose pitch, volume and tone follow the game while it plays (a car engine, a motor, wind).
 * Returned by scene.loops.start(). Every change glides (setTargetAtTime), so it can be called every frame.
 *
 *   source (loop, playbackRate) -> lowpass (tone) -> gain (volume) -> envelope (fade in/out) -> loop bus -> fx bus
 */
export class LoopVoice {
  constructor(bank, sound, o) {
    const ctx = bank.ctx;
    this.bank = bank;
    this.name = sound.name;
    this.stopped = false;

    const src = ctx.createBufferSource();
    src.buffer = sound.buffer; src.loop = true;
    let offset = 0;
    const info = sound.info;
    if (info && info.compressed) {           // exact loop on the source samples, past the codec padding (see Soundtrack)
      offset = info.pad || 0;
      src.loopStart = offset; src.loopEnd = offset + info.duration;
    }
    this.rate = o.rate ?? 1;
    this.volume = o.volume ?? 1;
    this.tone = o.tone ?? 20000;
    src.playbackRate.value = this.rate;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.Q.value = 0.5; filter.frequency.value = this.tone;
    const gain = ctx.createGain(); gain.gain.value = this.volume;
    const env = ctx.createGain();
    const t0 = ctx.currentTime;
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(1, t0 + Math.max(0.01, o.fadeIn ?? 0.15));

    src.connect(filter); filter.connect(gain); gain.connect(env); env.connect(bank.output());
    src.start(t0, offset);
    src.onended = () => { src.disconnect(); filter.disconnect(); gain.disconnect(); env.disconnect(); };
    Object.assign(this, { src, filter, gain, env });
  }

  /**
   * Glide to new values (any subset). Call every frame if you like.
   * @param {{rate?: number, volume?: number, tone?: number}} v  rate: playback rate (2 = an octave up), volume 0..1,
   *   tone: lowpass cutoff in Hz (20000 = open)
   * @param {number} [glide=0.08]  seconds to get most of the way there (time constant of the glide)
   */
  set({ rate, volume, tone } = {}, glide = 0.08) {
    if (this.stopped) return;
    const t = this.bank.ctx.currentTime, k = Math.max(0.001, glide);
    const go = (param, key, v, min, max) => {
      if (v == null || !Number.isFinite(v)) return;
      v = Math.min(max, Math.max(min, v));
      if (Math.abs(v - this[key]) <= Math.abs(this[key]) * SMALL) return;
      this[key] = v; param.setTargetAtTime(v, t, k);
    };
    go(this.src.playbackRate, 'rate', rate, 0.05, 8);
    go(this.gain.gain, 'volume', volume, 0, 4);
    go(this.filter.frequency, 'tone', tone, 40, 20000);
  }

  /** Pitch in semitones relative to the recording (0 = as recorded). */
  setPitch(semitones, glide) { this.set({ rate: 2 ** (semitones / 12) }, glide); }

  stop({ fade = 0.3 } = {}) {
    if (this.stopped) return;
    this.stopped = true;
    this.bank._forget(this);
    const ctx = this.bank.ctx;
    rampParam(this.env.gain, 0, fade, ctx);
    try { this.src.stop(ctx.currentTime + fade + 0.05); } catch { /* already stopped */ }
  }
}

/**
 * A scene's held loops (loop/ke_loop_[scene]_[name].wav): one voice per sound at a time, on the fx bus through
 * the bank's own level (setLevel: e.g. silent while the game's menu is open). They stop with their scene.
 *
 * Definition (from the manifest): { loops: ['engine', ...] }
 */
export class LoopBank extends SceneComponent {
  constructor(scene, names = []) {
    super(scene);
    this.sounds = new Map();
    for (const name of names) {
      const url = this.engine.resolveUrl(fileName.loop(scene.name, name), 'loop');
      this.sounds.set(name, { name, url, buffer: null, info: null, voice: null });
    }
    this.errors = [];
    this.level = 1;
    this._out = null;
    this._acquired = false;
  }

  get names() { return [...this.sounds.keys()]; }
  has(name) { return !!this.sounds.get(name)?.buffer; }
  /** the voice of this sound that plays now, or null */
  get(name) { return this.sounds.get(name)?.voice || null; }

  output() {
    if (!this._out) {
      this._out = this.ctx.createGain();
      this._out.gain.value = this.level;
      this._out.connect(this.engine.buses.fx);
    }
    return this._out;
  }

  async load() {
    const list = [...this.sounds.values()];
    if (!list.length) return;
    const results = await Promise.allSettled(list.map((s) => this.cache.acquire(s.url)));
    this._acquired = true;
    if (this.scene.state === 'unloaded') return this.unload();
    results.forEach((r, i) => {
      if (r.status === 'fulfilled') { list[i].buffer = r.value.buffer; list[i].info = r.value.info; }
      else this.errors.push(r.reason instanceof Error ? r.reason : new AudioLoadError(list[i].url, String(r.reason)));
    });
  }

  unload() {
    this.stop({ fade: 0.02 });
    if (this._acquired) {
      this._acquired = false;
      for (const s of this.sounds.values()) { this.cache.release(s.url); s.buffer = null; s.info = null; }
    }
  }

  /**
   * Start a loop (an already playing one of the same name is replaced).
   * @param {string} name
   * @param {{rate?: number, volume?: number, tone?: number, fadeIn?: number}} [o]
   * @returns {LoopVoice|null}  null if not loaded
   */
  start(name, o = {}) {
    const s = this.sounds.get(name);
    if (!s?.buffer) return null;
    if (s.voice) s.voice.stop({ fade: 0.05 });
    s.voice = new LoopVoice(this, s, o);
    return s.voice;
  }

  stop({ fade = 0.3, name } = {}) {
    for (const s of this.sounds.values()) if (s.voice && (!name || s.name === name)) s.voice.stop({ fade });
  }

  /** the level of all loops of this scene (0..1), on top of each voice's volume */
  setLevel(v, fade = 0.25) {
    this.level = v;
    if (this._out) rampParam(this._out.gain, v, fade, this.ctx);
  }

  _forget(voice) {
    for (const s of this.sounds.values()) if (s.voice === voice) s.voice = null;
  }
}
