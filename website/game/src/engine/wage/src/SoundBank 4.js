import { SceneComponent } from './SceneComponent.js';
import { fileName } from './naming.js';
import { rampParam, insertPanner } from './util.js';
import { AudioLoadError } from './errors.js';

const STEAL_FADE = 0.015;

/**
 * One playing instance of a sound. Returned by FxBank.play() / StingerBank.play().
 * Fire-and-forget is fine: nodes are disconnected and freed automatically when it ends.
 */
export class Voice {
  constructor(bank, sound, o) {
    const ctx = bank.ctx;
    this.bank = bank;
    this.name = sound.name;
    this.stopped = false;
    this.done = false;
    this.onended = null;

    const src = ctx.createBufferSource();
    src.buffer = sound.buffer;
    src.loop = !!o.loop;

    let rate = o.rate ?? 1;
    const cents = (o.detune ?? 0) + (o.randomPitch ? (Math.random() * 2 - 1) * o.randomPitch : 0);
    if (cents) rate *= 2 ** (cents / 1200); // via playbackRate: works where source.detune doesn't (older Safari)
    if (rate !== 1) src.playbackRate.value = rate;

    let vol = o.volume ?? 1;
    if (o.randomVolume) vol *= 1 - Math.random() * o.randomVolume;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    src.connect(gain);

    gain.connect(bank.bus);
    this._panner = null;
    if (o.pan != null) this._panner = insertPanner(ctx, gain, bank.bus, o.pan); // only costs a node when used

    this.src = src;
    this.gain = gain;
    src.onended = () => this._cleanup();
    this.startTime = o.delay ? ctx.currentTime + o.delay : ctx.currentTime;
    src.start(o.delay ? this.startTime : 0, o.offset || 0);
    bank._register(this, sound);
  }

  /** Stop with a short fade (default 20 ms, avoids clicks). */
  stop(fade = 0.02) {
    if (this.stopped || this.done) return;
    this.stopped = true;
    this.bank._unregister(this);
    const ctx = this.bank.ctx;
    rampParam(this.gain.gain, 0, fade, ctx);
    try { this.src.stop(ctx.currentTime + fade + 0.005); } catch { /* not started / already stopped */ }
  }

  setVolume(volume, fade = 0.05) {
    if (!this.done) rampParam(this.gain.gain, volume, fade, this.bank.ctx);
  }

  /**
   * Pan while playing, e.g. to follow a moving object. -1 = left, 0 = centre, 1 = right.
   * The panner is inserted on first use, so voices that never pan don't pay for one.
   */
  setPan(pan, fade = 0.05) {
    if (this.done) return;
    if (!this._panner) this._panner = insertPanner(this.bank.ctx, this.gain, this.bank.bus, 0);
    this._panner.set(pan, fade);
  }

  /** Promise that resolves when the sound has finished (created lazily). */
  get ended() {
    if (!this._ended) {
      this._ended = this.done ? Promise.resolve(this) : new Promise((r) => { this._resolveEnded = r; });
    }
    return this._ended;
  }

  _cleanup() {
    if (this.done) return;
    this.done = true;
    this.bank._unregister(this);
    this.src.disconnect();
    this.gain.disconnect();
    this._panner?.node.disconnect();
    this._resolveEnded?.(this);
    this.onended?.(this);
  }
}

/**
 * A set of one-shot sounds with voice limiting (oldest voice is stolen).
 * Base class of FxBank and StingerBank.
 */
export class SoundBank extends SceneComponent {
  constructor(scene, names, kind, bus, { maxVoicesPerSound = 4, maxVoices = 32 } = {}) {
    super(scene);
    this.kind = kind;
    this.bus = bus;
    this.maxVoicesPerSound = maxVoicesPerSound;
    this.maxVoices = maxVoices;
    this.sounds = new Map();
    for (const name of names) {
      const url = this.engine.resolveUrl(fileName[kind](scene.name, name), kind);
      this.sounds.set(name, { name, url, buffer: null, voices: [] });
    }
    this.voices = [];
    this.errors = [];
    this._acquired = false;
    this._warned = new Set();
  }

  async load() {
    const list = [...this.sounds.values()];
    const results = await Promise.allSettled(list.map((s) => this.cache.acquire(s.url)));
    this._acquired = true;
    if (this.scene.state === 'unloaded') return this.unload();
    results.forEach((r, i) => {
      if (r.status === 'fulfilled') list[i].buffer = r.value.buffer;
      else this.errors.push(r.reason instanceof Error ? r.reason : new AudioLoadError(list[i].url, String(r.reason)));
    });
  }

  unload() {
    if (!this._acquired) return;
    this._acquired = false;
    for (const s of this.sounds.values()) { this.cache.release(s.url); s.buffer = null; }
  }

  has(name) { return !!this.sounds.get(name)?.buffer; }
  get names() { return [...this.sounds.keys()]; }

  /**
   * Play a sound.
   * @param {string} name
   * @param {object} [o]
   * @param {number} [o.volume=1]
   * @param {number} [o.pan]          -1 (left) .. 0 (centre) .. 1 (right); change live with voice.setPan()
   * @param {number} [o.rate=1]       playback rate (also changes pitch)
   * @param {number} [o.detune]       pitch offset in cents
   * @param {number} [o.randomPitch]  random ± cents per play (avoids "machine gun" repetition)
   * @param {number} [o.randomVolume] random volume reduction 0..1 per play
   * @param {number} [o.delay]        seconds from now
   * @param {number} [o.offset]       start offset in the file, seconds
   * @param {boolean} [o.loop]        loop until voice.stop()
   * @returns {Voice|null}
   */
  play(name, o = {}) {
    const sound = this.sounds.get(name);
    if (!sound?.buffer) {
      if (!this._warned.has(name)) {
        this._warned.add(name);
        console.warn(`[ke-audio] ${this.kind} "${name}" is not loaded in scene "${this.scene.name}"`);
      }
      return null;
    }
    // Before the first user gesture the context is suspended; queued one-shots
    // would otherwise all fire at once on unlock.
    if (this.ctx.state !== 'running' && this.engine.options.dropWhenSuspended) return null;

    if (sound.voices.length >= this.maxVoicesPerSound) sound.voices[0].stop(STEAL_FADE);
    if (this.voices.length >= this.maxVoices) this.voices[0].stop(STEAL_FADE);
    return new Voice(this, sound, o);
  }

  /** Stop all voices of this bank, or only those of one sound. */
  stop({ fade = 0.05, name } = {}) {
    const list = name ? this.sounds.get(name)?.voices ?? [] : this.voices;
    for (const v of [...list]) v.stop(fade);
  }

  _register(voice, sound) {
    voice._sound = sound;
    sound.voices.push(voice);
    this.voices.push(voice);
  }

  _unregister(voice) {
    remove(this.voices, voice);
    if (voice._sound) remove(voice._sound.voices, voice);
  }
}

function remove(arr, item) {
  const i = arr.indexOf(item);
  if (i >= 0) arr.splice(i, 1);
}

/** FX / Foley one-shots (max 16 per scene, see engine.options.maxFxPerScene). */
export class FxBank extends SoundBank {
  constructor(scene, names) {
    const o = scene.engine.options;
    super(scene, names, 'fx', scene.engine.buses.fx, {
      maxVoicesPerSound: o.fxVoicesPerSound,
      maxVoices: o.fxMaxVoices,
    });
  }
}

/**
 * Win / lose jingles. By default a new stinger replaces the previous one and
 * the music is ducked while it plays.
 */
export class StingerBank extends SoundBank {
  constructor(scene, names) {
    super(scene, names, 'stinger', scene.engine.buses.stinger, { maxVoicesPerSound: 1, maxVoices: 2 });
  }

  /**
   * @param {string} name
   * @param {object} [o]  all FxBank.play options, plus:
   * @param {number}  [o.duck]         music level while the stinger plays (0..1, 1 = no ducking). Default engine.options.stingerDuck
   * @param {number}  [o.duckFade=0.05]
   * @param {number}  [o.restoreFade=0.8]
   * @param {boolean} [o.stopMusic=false]  stop the soundtrack instead of ducking (e.g. "game over")
   * @param {number}  [o.musicFade=0.3]
   * @param {boolean} [o.exclusive=true]   stop other stingers first
   * @returns {Voice|null}  use `await voice.ended` to continue after the jingle
   */
  play(name, o = {}) {
    const {
      duck = this.engine.options.stingerDuck, duckFade = 0.05, restoreFade = 0.8,
      stopMusic = false, musicFade = 0.3, exclusive = true, ...rest
    } = o;
    if (exclusive) this.stop({ fade: 0.05 });
    const voice = super.play(name, rest);
    if (!voice) return null;
    if (stopMusic) this.scene.soundtrack.stop({ fade: musicFade });
    else if (duck != null && duck < 1) this.engine._duckMusic(voice, duck, duckFade, restoreFade);
    return voice;
  }
}
