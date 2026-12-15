import { SceneComponent } from './SceneComponent.js';
import { fileName } from './naming.js';
import { rampParam, START_LATENCY } from './util.js';
import { SoundtrackValidationError } from './errors.js';

/**
 * Up to 4 loopable stem layers that play in sample-accurate sync.
 *
 * All layers are started together on the AudioContext clock and loop natively
 * (AudioBufferSourceNode.loop), so they can never drift apart. Switching a layer
 * on/off is just a gain ramp – no restarts, no timers, no JS on the audio path.
 *
 * Definition fields (from the scene definition / manifest):
 *   layers       number of layers (3 => layer_0..2) or explicit indices ([0, 2]). Default 1.
 *   layerInfo    optional [{ layer, name?, volume? }] (from ke_st_[scene].json): names usable in setLayer('drums', ...)
 *   bars         optional: number of bars in the loop -> enables quantize: 'bar' | 'beat'
 *   bpm          optional alternative to `bars`
 *   beatsPerBar  default 4
 *   volume       default 1
 */
export class Soundtrack extends SceneComponent {
  constructor(scene, def = {}) {
    super(scene);
    let idx = def.layers ?? 1;
    if (typeof idx === 'number') idx = Array.from({ length: idx }, (_, i) => i);
    idx = [...new Set(idx)].sort((a, b) => a - b);

    const info = new Map((def.layerInfo || []).map((l) => [l.layer, l]));
    this.layers = idx.map((index) => ({
      index,
      name: info.get(index)?.name ?? null,
      url: this.engine.resolveUrl(fileName.soundtrack(scene.name, index), 'soundtrack'),
      buffer: null,
      info: null,
      on: index === 0,
      volume: info.get(index)?.volume ?? 1,
    }));
    this.bars = def.bars ?? null;
    this.def0Bars = this.bars;
    this.bpm = def.bpm ?? null;
    this.beatsPerBar = def.beatsPerBar ?? 4;
    this.volume = def.volume ?? 1;

    this.duration = 0;
    this.ready = false;
    this.rejected = false;
    this.issues = [];
    this._acquired = false;
    this._session = null; // { out: GainNode, voices: [{src, gain}], t0 }
  }

  // ---------------------------------------------------------------- loading

  async load() {
    if (!this.layers.length) return; // scene without music
    const { maxLayers, maxLoopSeconds } = this.engine.options;
    const issues = [];
    if (this.layers.length > maxLayers) issues.push(`${this.layers.length} layers defined, max is ${maxLayers}`);
    if (this.layers[0].index !== 0) issues.push('layer_0 (base layer) is required');
    const bad = this.layers.filter((l) => !Number.isInteger(l.index) || l.index < 0 || l.index >= maxLayers);
    if (bad.length) issues.push(`invalid layer index ${bad.map((l) => l.index).join(', ')} (allowed 0-${maxLayers - 1})`);
    if (issues.length) return this._reject(issues);

    const results = await Promise.allSettled(this.layers.map((l) => this.cache.acquire(l.url)));
    this._acquired = true;
    if (this.scene.state === 'unloaded') return this._release();

    results.forEach((r, k) => {
      const layer = this.layers[k];
      if (r.status === 'fulfilled') {
        layer.buffer = r.value.buffer;
        layer.info = r.value.info;
      } else {
        issues.push(`layer_${layer.index}: ${r.reason?.message || r.reason}`);
      }
    });
    if (!issues.length) issues.push(...checkLayers(this.layers, maxLoopSeconds));
    if (issues.length) return this._reject(issues);

    // compressed delivery: the loop is the source WAV's length, inside the decoded (padded) buffer
    const i0 = this.layers[0].info;
    this.duration = i0 && i0.compressed ? i0.duration : this.layers[0].buffer.duration;
    // reducedLoops: the half-length variant has half the bars (bar and beat quantizing stay right)
    this.reduced = i0 && i0.reduced ? i0.reduced : null;
    if (this.reduced && this.def0Bars) this.bars = Math.max(1, Math.round(this.def0Bars * this.reduced));
    this.ready = true;
  }

  _reject(issues) {
    this.rejected = true;
    this.issues = issues;
    this._release();
    throw new SoundtrackValidationError(this.scene.name, issues);
  }

  _release() {
    if (!this._acquired) return;
    this._acquired = false;
    for (const l of this.layers) { this.cache.release(l.url); l.buffer = null; }
    this.ready = false;
  }

  unload() { this._release(); }

  // ---------------------------------------------------------------- playback

  get playing() { return !!this._session; }

  /** Loop length in seconds of one bar / one beat (needs `bars` or `bpm`). */
  get barSeconds() {
    if (this.bars) return this.duration / this.bars;
    if (this.bpm) return (60 / this.bpm) * this.beatsPerBar;
    return null;
  }
  get beatSeconds() { const b = this.barSeconds; return b ? b / this.beatsPerBar : null; }

  /** Current position inside the loop, in seconds. */
  get position() {
    const s = this._session;
    if (!s || !this.duration) return 0;
    const t = this.ctx.currentTime - s.t0;
    return t <= 0 ? 0 : t % this.duration;
  }

  /** The source files' sample rate (the delivered WAV's, also when a compressed copy plays). */
  get sampleRate() { const i = this.layers[0] && this.layers[0].info; return (i && i.sampleRate) || this.ctx.sampleRate; }

  /**
   * Where the loop is now, as a sample of the source files: { sample, seconds, sampleRate }, or null when not playing.
   * play({ offset }) starts there again (e.g. after a detour through another scene).
   */
  get cue() {
    if (!this._session || !this.duration) return null;
    const sr = this.sampleRate, sample = Math.floor(this.position * sr);
    return { sample, seconds: sample / sr, sampleRate: sr };
  }

  /**
   * Start the soundtrack. If it is already playing, only the layer mix is updated.
   * @param {{layers?: number[], fadeIn?: number, at?: number}} [opts]
   *   layers: which layers are audible, as indices or names (default: current state, initially [0])
   *   at:     AudioContext time to start at (default: now)
   *   offset: where in the loop to start, in seconds, or a cue ({ sample, sampleRate }); default 0
   * @returns {boolean} false if the soundtrack is not ready (missing / rejected)
   */
  play({ layers, fadeIn = 0, at, offset = 0 } = {}) {
    if (!this.ready) return false;
    if (layers) for (const l of this.layers) l.on = this._listed(layers, l);
    if (this._session) {
      for (const l of this.layers) this._rampLayer(l, fadeIn, this.ctx.currentTime);
      return true;
    }

    const ctx = this.ctx;
    const t0 = Math.max(at ?? 0, ctx.currentTime + START_LATENCY);
    // the start position inside the loop (a cue counts in the source files' samples, so it is exact for every format)
    let off = offset && typeof offset === 'object' ? offset.sample / (offset.sampleRate || this.sampleRate) : Number(offset) || 0;
    off = this.duration ? ((off % this.duration) + this.duration) % this.duration : 0;
    const out = ctx.createGain();
    if (fadeIn > 0) {
      out.gain.setValueAtTime(0, t0);
      out.gain.linearRampToValueAtTime(this.volume, t0 + fadeIn);
    } else {
      out.gain.value = this.volume;
    }
    out.connect(this.engine.buses.music);

    const voices = this.layers.map((l) => {
      const gain = ctx.createGain();
      gain.gain.value = l.on ? l.volume : 0;
      gain.connect(out);
      const src = ctx.createBufferSource();
      src.buffer = l.buffer;
      src.loop = true;
      let offset = 0;
      if (l.info && l.info.compressed) {           // exact loop points: the codec's priming/padding stays outside
        offset = l.info.pad || 0;
        src.loopStart = offset;
        src.loopEnd = offset + this.duration;
      }
      src.connect(gain);
      src.start(t0, offset + off);
      return { src, gain };
    });
    this._session = { out, voices, t0: t0 - off };   // as if it had started `off` earlier: position, bars and beats stay right
    return true;
  }

  /**
   * Stop with a fade. A new play() can be called immediately (fades don't collide).
   * @param {{fade?: number}} [opts]
   */
  stop({ fade = 0.5 } = {}) {
    const s = this._session;
    if (!s) return;
    this._session = null;
    const ctx = this.ctx;
    rampParam(s.out.gain, 0, fade, ctx);
    const end = ctx.currentTime + fade + 0.02;
    s.voices[0].src.onended = () => {
      s.out.disconnect();
      for (const v of s.voices) { v.src.disconnect(); v.gain.disconnect(); }
    };
    for (const v of s.voices) {
      try { v.src.stop(end); } catch { /* already stopped */ }
    }
  }

  /**
   * Switch one layer on or off.
   * @param {number|string} index  layer index (0-3) or layer name from the soundtrack description
   * @param {boolean} on
   * @param {{fade?: number, quantize?: number|'beat'|'bar'|'loop', at?: number}} [opts]
   *   quantize: apply the change on the next beat/bar/loop boundary or N-second grid
   *   at:       AudioContext time; the change happens at (or, with quantize, after) this time
   * @returns {number} AudioContext time at which the change starts
   */
  setLayer(index, on, { fade = 1, quantize, at } = {}) {
    const l = this._layer(index);
    if (!l) return this.ctx.currentTime;
    l.on = !!on;
    const when = this.nextBoundary(quantize, at);
    this._rampLayer(l, fade, when);
    return when;
  }

  toggleLayer(index, opts) {
    const l = this._layer(index);
    return l ? this.setLayer(index, !l.on, opts) : this.ctx.currentTime;
  }

  /** Set the full layer mix at once, e.g. setLayers([0, 2]) or setLayers(['base', 'drums']). */
  setLayers(indices, { fade = 1, quantize, at } = {}) {
    const when = this.nextBoundary(quantize, at);
    for (const l of this.layers) {
      l.on = this._listed(indices, l);
      this._rampLayer(l, fade, when);
    }
    return when;
  }

  setLayerVolume(index, volume, { fade = 0.1 } = {}) {
    const l = this._layer(index);
    if (!l) return;
    l.volume = volume;
    this._rampLayer(l, fade, this.ctx.currentTime);
  }

  setVolume(volume, { fade = 0.1 } = {}) {
    this.volume = volume;
    if (this._session) rampParam(this._session.out.gain, volume, fade, this.ctx);
  }

  isLayerOn(index) { return !!this._layer(index)?.on; }

  /** Next musical boundary at or after `from` (default: now), in AudioContext time. */
  nextBoundary(quantize, from) {
    const now = Math.max(this.ctx.currentTime, from ?? 0);
    const s = this._session;
    if (!s || !quantize) return now;
    const step = quantize === 'loop' ? this.duration
      : quantize === 'bar' ? this.barSeconds
      : quantize === 'beat' ? this.beatSeconds
      : Number(quantize);
    if (!(step > 0)) return now;
    const elapsed = now + 0.005 - s.t0;
    if (elapsed <= 0) return s.t0;
    return s.t0 + Math.ceil(elapsed / step) * step;
  }

  _layer(key) {
    return this.layers.find((l) => (typeof key === 'string' ? l.name === key : l.index === key)) ?? null;
  }

  _listed(list, l) { return list.includes(l.index) || (l.name != null && list.includes(l.name)); }

  _rampLayer(l, fade, at) {
    const s = this._session;
    if (!s) return;
    const v = s.voices[this.layers.indexOf(l)];
    rampParam(v.gain.gain, l.on ? l.volume : 0, fade, this.ctx, at);
  }
}

/** Spec checks: same sample rate + identical length for all layers, length <= maxLoopSeconds. */
function checkLayers(layers, maxLoopSeconds) {
  const issues = [];
  const ref = layers[0];
  for (const l of layers.slice(1)) {
    if (ref.info && l.info) {
      if (l.info.sampleRate !== ref.info.sampleRate) {
        issues.push(`layer_${l.index} is ${l.info.sampleRate} Hz, layer_0 is ${ref.info.sampleRate} Hz`);
      } else if (l.info.frames !== ref.info.frames) {
        issues.push(`layer_${l.index} has ${l.info.frames} samples (${l.info.duration.toFixed(3)} s), `
          + `layer_0 has ${ref.info.frames} (${ref.info.duration.toFixed(3)} s); all layers must be the same length`);
      }
    } else if (l.buffer.length !== ref.buffer.length) {
      issues.push(`layer_${l.index} length differs from layer_0`);
    }
  }
  const dur = ref.info ? ref.info.duration : ref.buffer.duration;
  if (dur <= 0) issues.push('layer_0 is empty');
  if (dur > maxLoopSeconds + 1e-6) issues.push(`loop is ${dur.toFixed(2)} s, max is ${maxLoopSeconds} s`);
  return issues;
}
