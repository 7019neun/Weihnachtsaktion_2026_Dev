/**
 * WAGE Audio Engine
 * 
 * Copyright 2026 Nicolas Verspohl 
 * GNU License 
 */
import { BufferCache } from './BufferCache.js';
import { Scene } from './Scene.js';
import { Emitter, rampParam, isIOS, joinUrl } from './util.js';
import { encodeWav16 } from './wav.js';
import { SceneDefinitionError } from './errors.js';
import { setDefaultEngine, clearDefaultEngine } from './registry.js';
import { DEFAULT_FOLDERS } from './naming.js';

export const DEFAULT_OPTIONS = {
  /** URL prefix for all audio files. */
  baseUrl: '',
  /** Sub-folder per asset kind below baseUrl. Set to null for a flat folder. */
  folders: DEFAULT_FOLDERS,
  /** (fileName, kind) => url. Overrides baseUrl/folders, e.g. for CDN paths or hashed file names. */
  resolveUrl: null,
  /** Custom fetch (tests, service workers, asset bundles). */
  fetch: null,
  /** Use an existing AudioContext (e.g. shared with a game framework). */
  context: null,
  latencyHint: 'interactive',

  maxLayers: 4,
  /** Max soundtrack loop length in seconds; longer soundtracks are rejected. */
  maxLoopSeconds: 72,
  maxFxPerScene: 16,
  /** Reject files that aren't 16-bit PCM WAV. */
  strictFormat: true,
  /** Throw from preload()/enter() when anything in a scene failed (good for development). */
  strict: false,
  /** Parallel fetch+decode jobs (limits peak memory on mobile). */
  loadConcurrency: 4,

  /** Brickwall-ish limiter on the master bus against clipping when many sounds overlap. */
  limiter: true,
  /** Resume the AudioContext on the first user gesture (required by all browsers). */
  autoUnlock: true,
  /** Suspend audio while the tab is hidden (saves battery, avoids iOS weirdness). */
  suspendWhenHidden: true,
  /** iOS: play audio even when the ring/silent switch is set to silent. */
  ignoreMuteSwitch: false,
  /** Drop FX/stinger plays while the context isn't running (prevents a burst of queued sounds on unlock). */
  dropWhenSuspended: true,

  fxVoicesPerSound: 4,
  fxMaxVoices: 16,
  /** Music level while a stinger plays (1 = no ducking). */
  stingerDuck: 0.0,
  volumes: { master: 1, music: 1, fx: 1, stinger: 1, sampler: 1 },
};

/**
 * Entry point. One instance per game.
 *
 *   const audio = new AudioEngine({ baseUrl: '/audio/assets/' });   // files in soundtrack/, fx/, stinger/, sampler/
 *   await audio.loadManifest('/audio/assets/manifest.json');
 *   const scene = await audio.enter('forest', { layers: [0] });
 *   scene.soundtrack.setLayer(1, true, { quantize: 'bar' });
 *   scene.fx.play('jump');
 *   scene.stingers.play('win');
 *
 * Signal graph:
 *   soundtrack layers -> layer gain -> soundtrack out -> music bus -> duck ┐
 *   fx voices      -> voice gain [-> panner] ----------> fx bus ----------┼-> master -> limiter -> destination
 *   stinger voices -> voice gain ------------------------> stinger bus ----┤
 *   sampler notes  -> note gain -> sampler out [-> pan] -> sampler bus ----┘
 *
 * Events: 'error' {scene, error} · 'scenechange' {from, to} · 'statechange' (context state)
 */
export class AudioEngine extends Emitter {
  constructor(options = {}) {
    super();
    this.options = { ...DEFAULT_OPTIONS, ...options, volumes: { ...DEFAULT_OPTIONS.volumes, ...options.volumes } };
    const o = this.options;

    this._ownsContext = !o.context;
    this.ctx = o.context || createContext(o.latencyHint);
    this.cache = new BufferCache(this);
    this.manifest = null;
    /** @type {Map<string, Scene>} loaded / loading scenes */
    this.scenes = new Map();
    /** @type {Scene|null} */
    this.activeScene = null;

    this._paused = false;
    this._hiddenSuspend = false;
    this._primed = false;
    this._enterToken = 0;
    this._pendingScene = null;
    this._duckers = new Set();
    this._cleanups = [];

    this._buildGraph();
    setDefaultEngine(this); // used by the flat sampler_* API
    const onState = () => this.emit('statechange', this.ctx.state);
    this.ctx.addEventListener?.('statechange', onState);
    this._cleanups.push(() => this.ctx.removeEventListener?.('statechange', onState));

    if (typeof document !== 'undefined') {
      if (o.autoUnlock) this.autoUnlock(document);
      if (o.suspendWhenHidden) this._watchVisibility();
    }
  }

  // ------------------------------------------------------------------ graph & volume

  _buildGraph() {
    const ctx = this.ctx;
    const v = this.options.volumes;
    const gain = (value, dest) => { const g = ctx.createGain(); g.gain.value = value; g.connect(dest); return g; };

    if (this.options.limiter) {
      const c = ctx.createDynamicsCompressor();
      c.threshold.value = -3; c.knee.value = 0; c.ratio.value = 20;
      c.attack.value = 0.002; c.release.value = 0.15;
      c.connect(ctx.destination);
      this._limiter = c;
    }
    this.master = gain(v.master, this._limiter || ctx.destination);
    this._musicDuck = gain(1, this.master);
    this.buses = {
      master: this.master,
      music: gain(v.music, this._musicDuck),
      fx: gain(v.fx, this.master),
      stinger: gain(v.stinger, this.master),
      sampler: gain(v.sampler, this.master),
    };
  }

  /** @param {'master'|'music'|'fx'|'stinger'|'sampler'} bus */
  setVolume(bus, value, { fade = 0.05 } = {}) {
    const node = this.buses[bus];
    if (!node) throw new Error(`unknown bus "${bus}"`);
    rampParam(node.gain, value, fade, this.ctx);
  }

  getVolume(bus) { return this.buses[bus]?.gain.value; }

  _duckMusic(voice, level, fade, restoreFade) {
    this._duckers.add(voice);
    rampParam(this._musicDuck.gain, level, fade, this.ctx);
    voice.ended.then(() => {
      this._duckers.delete(voice);
      if (!this._duckers.size) rampParam(this._musicDuck.gain, 1, restoreFade, this.ctx);
    });
  }

  // ------------------------------------------------------------------ files

  resolveUrl(file, kind) {
    const o = this.options;
    if (o.resolveUrl) return o.resolveUrl(file, kind);
    const folder = (o.folders && o.folders[kind]) || '';
    return joinUrl(o.baseUrl, folder + file);
  }

  _fetch(url) {
    const f = this.options.fetch || globalThis.fetch.bind(globalThis);
    return f(url);
  }

  // ------------------------------------------------------------------ scenes

  /**
   * Manifest as produced by tools/ke-audio-check.mjs (descriptions already merged in):
   * { version: 2, scenes: { [name]: { layers, loopSeconds, bpm?, bars?, layerInfo?, sampler?, fx, stingers } },
   *   samplers: { [instrument]: { options, zones: [{ file, rootNote, keyLow?, keyHigh?, tune?, gain?, ... }] } } }
   */
  setManifest(manifest) {
    if (!manifest || typeof manifest.scenes !== 'object') {
      throw new SceneDefinitionError('manifest needs a "scenes" object');
    }
    this.manifest = manifest;
    return this;
  }

  async loadManifest(url) {
    const res = await this._fetch(url);
    if (!res.ok) throw new SceneDefinitionError(`could not load manifest ${url}: HTTP ${res.status}`);
    return this.setManifest(await res.json());
  }

  /**
   * Fetch + decode a scene without playing it (e.g. while the player is in a menu
   * or during the current level). Shared files are reused.
   * @param {string|object|Scene} scene  manifest name, definition object, or Scene
   * @returns {Promise<Scene>}
   */
  preload(scene) {
    if (scene instanceof Scene) return scene.load();
    const def = this._def(scene);
    let s = this.scenes.get(def.name);
    if (!s || s.state === 'unloaded') {
      s = new Scene(this, def);
      this.scenes.set(def.name, s);
    }
    return s.load();
  }

  /**
   * Make a scene the active one: loads it (if needed), crossfades from the previous
   * scene and unloads the previous scene's buffers once they're no longer needed.
   * @param {string|object|Scene} scene
   * @param {{crossfade?: number, fadeIn?: number, layers?: number[], autoplay?: boolean}} [o]
   * @returns {Promise<Scene>}
   */
  async enter(scene, { crossfade = 1, fadeIn = 0, layers, autoplay = true } = {}) {
    const token = ++this._enterToken;
    const name = scene instanceof Scene ? scene.name : this._def(scene).name;
    this._pendingScene = name;
    const next = await this.preload(scene);

    if (token !== this._enterToken) {
      // A newer enter() was called while this one was loading.
      if (next !== this.activeScene && next.name !== this._pendingScene) this.unload(next);
      return next;
    }
    this._pendingScene = null;

    const prev = this.activeScene;
    if (prev === next) {
      if (autoplay && !next.soundtrack.playing) next.soundtrack.play({ layers, fadeIn });
      return next;
    }
    this.activeScene = next;
    if (prev) {
      prev.stop({ fade: crossfade });
      this.unload(prev, { stop: false }); // buffers stay alive until the fade has finished
    }
    if (autoplay) next.soundtrack.play({ layers, fadeIn: prev ? crossfade : fadeIn });
    this.emit('scenechange', { from: prev, to: next });
    return next;
  }

  /** Stop (optionally) and release a scene's buffers. */
  unload(scene, opts) {
    const s = scene instanceof Scene ? scene : this.scenes.get(scene);
    if (!s) return;
    if (this.activeScene === s) this.activeScene = null;
    if (this.scenes.get(s.name) === s) this.scenes.delete(s.name);
    s.unload(opts);
  }

  _def(x) {
    if (typeof x === 'string') {
      const d = this.manifest?.scenes?.[x];
      if (!d) throw new SceneDefinitionError(`scene "${x}" not found in manifest`);
      return { ...d, name: x };
    }
    if (x && typeof x === 'object') return x;
    throw new SceneDefinitionError('scene must be a name, a definition object or a Scene');
  }

  _reportError(scene, error) {
    if (this.hasListeners('error')) this.emit('error', { scene, error });
    else console.warn(`[ke-audio] ${error.message}`);
  }

  // ------------------------------------------------------------------ lifecycle

  get state() { return this.ctx.state; }
  get unlocked() { return this.ctx.state === 'running'; }
  get paused() { return this._paused; }

  /**
   * Resume audio. Must run inside a user gesture handler (click/touch/key).
   * Called automatically when options.autoUnlock is on.
   */
  unlock() {
    this._prime();
    this._applyAudioSession();
    if (this._paused || this.ctx.state === 'running' || this.ctx.state === 'closed') return Promise.resolve();
    return Promise.resolve(this.ctx.resume()).catch(() => {});
  }

  /**
   * Listen for user gestures on `target` and resume audio on them. The listeners stay
   * attached (they're passive and nearly free) so audio also recovers after iOS
   * interruptions such as phone calls or Siri.
   */
  autoUnlock(target = document) {
    if (this._autoUnlocking) return;
    this._autoUnlocking = true;
    const handler = () => { if (this.ctx.state !== 'running' || !this._primed) this.unlock(); };
    const events = ['pointerdown', 'pointerup', 'touchend', 'mousedown', 'keydown', 'click'];
    const opts = { capture: true, passive: true };
    for (const e of events) target.addEventListener(e, handler, opts);
    this._cleanups.push(() => { for (const e of events) target.removeEventListener(e, handler, opts); });
  }
  
  /** Pause all audio (game pause menu). Everything stays in sync. */
  pause() {
    this._paused = true;
    return Promise.resolve(this.ctx.suspend?.()).catch(() => {});
  }

  resume() {
    this._paused = false;
    return Promise.resolve(this.ctx.resume?.()).catch(() => {});
  }

  /** Stop everything, release all buffers and close the AudioContext (if the engine created it). */
  dispose() {
    for (const s of [...this.scenes.values()]) this.unload(s);
    for (const fn of this._cleanups) fn();
    this._cleanups = [];
    clearDefaultEngine(this);
    if (this._silentEl) { this._silentEl.pause(); URL.revokeObjectURL(this._silentEl.src); }
    if (this._ownsContext && this.ctx.close) this.ctx.close().catch(() => {});
  }

  // iOS < 14.5 (and some Android WebViews) only unlock after a sound was started inside a gesture.
  _prime() {
    if (this._primed) return;
    this._primed = true;
    const src = this.ctx.createBufferSource();
    src.buffer = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
    src.connect(this.master); // silent; through master so every sound leaves via one path
    src.onended = () => src.disconnect();
    src.start(0);
  }

  _applyAudioSession() {
    if (!this.options.ignoreMuteSwitch || this._sessionApplied) return;
    this._sessionApplied = true;
    try {
      if (typeof navigator !== 'undefined' && navigator.audioSession) {
        navigator.audioSession.type = 'playback'; // Safari 16.4+
        return;
      }
    } catch { /* ignore */ }
    if (!isIOS()) return;
    // Older iOS: a looping silent <audio> element switches the page into "playback" mode.
    const wav = encodeWav16([new Float32Array(4410)], 44100);
    const el = document.createElement('audio');
    el.setAttribute('x-webkit-airplay', 'deny');
    el.loop = true;
    el.src = URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }));
    el.play()?.catch?.(() => {});
    this._silentEl = el;
  }

  _watchVisibility() {
    const onVis = () => {
      if (document.hidden) {
        if (this.ctx.state === 'running') { this._hiddenSuspend = true; this.ctx.suspend(); }
      } else if (this._hiddenSuspend) {
        this._hiddenSuspend = false;
        if (!this._paused) Promise.resolve(this.ctx.resume()).catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', onVis);
    this._cleanups.push(() => document.removeEventListener('visibilitychange', onVis));
  }
}

function createContext(latencyHint) {
  const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Ctx) throw new Error('Web Audio API is not supported in this browser');
  try {
    return new Ctx({ latencyHint });
  } catch {
    return new Ctx(); // old webkitAudioContext takes no options
  }
}
