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
import { DEFAULT_FOLDERS, fileName } from './naming.js';
import { parseMidi } from './midi.js';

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
  maxLoopSeconds: 90,
  maxFxPerScene: 16,
  /** Reject files that aren't 16-bit PCM WAV. */
  strictFormat: true,
  /** Throw from preload()/enter() when anything in a scene failed (good for development). */
  strict: false,
  /** Parallel fetch+decode jobs (limits peak memory on mobile). */
  loadConcurrency: 4,
  /** Compressed delivery (manifest.delivery, written by a build step): 'auto' = the formats this browser can decode,
   *  in the manifest's order, then the WAV; an array of extensions (['ogg','m4a']) to choose; false = WAV only. */
  deliveryFormats: 'auto',
  /** (mime) => '' | 'maybe' | 'probably'. Default: HTMLAudioElement.canPlayType (tests pass their own). */
  canPlayType: null,
  /** Bytes of not-yet-decoded files that prefetch() keeps in memory (more is left to the browser's HTTP cache). */
  prefetchBudget: 32 * 1024 * 1024,
  /** Experimental: play the half-length variants of soundtracks and atmospheres where the delivery has them
   *  (manifest.delivery.files[..].half, built by the game's tools/audio-convert.mjs): half the memory. */
  reducedLoops: false,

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
  volumes: { master: 1, music: 1, fx: 1, stinger: 1, sampler: 1, ambience: 1, dialog: 1 },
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
/** Web Audio's Q of a lowpass / highpass is the peak at the cutoff in dB: -3.01 dB = flat (Butterworth). */
const FLAT_DB = -3.0103;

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

    this._delivery = null;        // manifest.delivery: compressed variants of the WAV files
    this._formatList = null;      // the delivery formats this browser decodes, best first
    this._badFormats = new Set(); // formats that failed to decode here (skipped from then on)
    this._fileKeys = new Map();   // url -> 'soundtrack/ke_st_x_layer_0.wav' (the key in manifest.delivery.files)
    this._prefetched = new Map(); // url -> ArrayBuffer fetched by prefetch(), not decoded yet
    this._prefetchBytes = 0;
    this._prefetchGen = 0;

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
    // the pre-master "game" bus: every bus below goes through it, so one filter can colour the whole game
    // (setGameFilter: the band-limited sound under the pause menu). Anything connected to master directly (UI
    // sounds) bypasses it. At rest the signal takes the dry path (untouched); the filter path is switched in with a
    // 30 ms crossfade when the filter engages, while its filters still stand open at the edges of the audible range.
    const open = this._filterOpen();
    this.game = ctx.createGain();
    const dry = gain(1, this.master), wet = gain(0, this.master);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = open.lp; lp.Q.value = FLAT_DB; lp.connect(wet);
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = open.hp; hp.Q.value = FLAT_DB; hp.connect(lp);
    this.game.connect(dry); this.game.connect(hp);
    this._gameFilter = { hp, lp, dry, wet, on: false };
    this._musicDuck = gain(1, this.game);
    this.buses = {
      master: this.master,
      game: this.game,
      music: gain(v.music, this._musicDuck),
      fx: gain(v.fx, this.game),
      stinger: gain(v.stinger, this.game),
      sampler: gain(v.sampler, this.game),
      ambience: gain(v.ambience ?? 1, this.game),       // atmospheres: not ducked with the music
      dialog: gain(v.dialog ?? 1, this.game),           // recorded lines (playDialog)
    };
  }

  _filterOpen() { return { hp: 10, lp: Math.min(20000, this.ctx.sampleRate * 0.45) }; }

  /**
   * Band-limit the whole game bus (everything but master's direct inputs) or open it again: a highpass and a lowpass
   * glide (exponentially) to the band around centerHz, octaves wide, within `time` seconds. Interrupting a glide
   * starts the next one from where it is.
   * @param {boolean} on
   * @param {{centerHz?: number, octaves?: number, resonance?: number, level?: number, time?: number}} [o]
   *   resonance: the peak at both band edges in dB (Web Audio's Q for these filters; -3 = flat), level: the game
   *   bus level while filtered
   */
  setGameFilter(on, { centerHz = 1000, octaves = 1.5, resonance = FLAT_DB, level = 1, time = 1 } = {}) {
    const F = this._gameFilter; if (!F) return;
    F.on = !!on;
    const ctx = this.ctx, t = ctx.currentTime, end = t + Math.max(0.05, time), X = 0.03, half = 2 ** (octaves / 2);
    const open = this._filterOpen();
    const to = on ? { hp: centerHz / half, lp: Math.min(open.lp, centerHz * half) } : open;
    // Every glide starts NOW from the current value. (Dec 10 fix: cancelAndHoldAtTime alone adds no event when no
    // automation is running, so a ramp then started from the previous glide's end, seconds ago, and jumped most of the
    // way at once: the menu sweep took anything from almost 0 to the full time.)
    const hold = (p) => {
      const v = p.value;
      if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t); else p.cancelScheduledValues(t);
      p.setValueAtTime(v, t);
    };
    for (const p of [F.hp.frequency, F.lp.frequency, F.hp.Q, F.lp.Q, F.dry.gain, F.wet.gain]) hold(p);
    F.hp.frequency.exponentialRampToValueAtTime(Math.max(1, to.hp), end);
    F.lp.frequency.exponentialRampToValueAtTime(Math.max(1, to.lp), end);
    for (const p of [F.hp.Q, F.lp.Q]) p.linearRampToValueAtTime(on ? resonance : FLAT_DB, end);
    if (on) {                                           // onto the filter path, then to its level
      F.dry.gain.linearRampToValueAtTime(0, t + X);
      F.wet.gain.linearRampToValueAtTime(1, t + X); F.wet.gain.linearRampToValueAtTime(level, end);
    } else {                                            // back to full level and open, then onto the dry path again
      F.dry.gain.setValueAtTime(F.dry.gain.value > 0.5 ? 1 : 0, end);
      F.wet.gain.linearRampToValueAtTime(1, end);
      F.dry.gain.linearRampToValueAtTime(1, end + X); F.wet.gain.linearRampToValueAtTime(0, end + X);
    }
  }
  get gameFiltered() { return !!(this._gameFilter && this._gameFilter.on); }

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
    const url = joinUrl(o.baseUrl, folder + file);
    this._fileKeys.set(url, (DEFAULT_FOLDERS[kind] || '') + file);
    return url;
  }

  // ------------------------------------------------------------------ compressed delivery
  //
  // manifest.delivery (written by a build step, e.g. the game's tools/audio-convert.mjs):
  //   { formats: [{ ext: 'ogg', mime: 'audio/ogg; codecs=opus' }, { ext: 'm4a', mime: 'audio/mp4; codecs="mp4a.40.2"' }],
  //     files: { 'soundtrack/ke_st_forest_layer_0.wav': { frames, sampleRate, channels, pad,
  //                                                        ogg: 'soundtrack/ke_st_forest_layer_0.1a2b3c4d.ogg', m4a: … } } }
  // The WAV names stay the ids (cache keys, validation, errors); the bytes come from the first format that decodes.
  // frames/sampleRate/channels are the source WAV's (validated at build time). pad: seconds of the loop's own end
  // before and of its start after the loop (soundtracks), so codec priming and padding never reach the loop seam.

  /** The delivery formats tried in this browser, best first (extensions). */
  get deliveryFormats() { return this._formats().map((f) => f.ext); }

  _formats() {
    const d = this._delivery, o = this.options;
    if (!d || o.deliveryFormats === false) return [];
    if (!this._formatList) {
      const can = o.canPlayType || ((mime) => {
        try { return typeof Audio === 'function' ? new Audio().canPlayType(mime) : ''; } catch (e) { return ''; }
      });
      const list = Array.isArray(d.formats) ? d.formats : [];
      this._formatList = Array.isArray(o.deliveryFormats)
        ? o.deliveryFormats.map((ext) => list.find((f) => f.ext === ext)).filter(Boolean)
        : list.filter((f) => !!can(f.mime));
    }
    return this._formatList.filter((f) => !this._badFormats.has(f.ext));
  }

  /** Where to get the file behind a (WAV) url: the compressed variants this browser plays, then the WAV itself. */
  _candidates(url) {
    const d = this._delivery, key = this._fileKeys.get(url), entry = d && key && d.files && d.files[key];
    const out = [];
    if (entry) {
      // reducedLoops: the half-length loop first (all layers of a scene have one, or none does)
      const half = this.options.reducedLoops && entry.half;
      if (half) {
        const meta = { ...entry, frames: half.frames, pad: half.pad, reducedFrom: entry.frames };
        for (const f of this._formats()) {
          if (half[f.ext]) out.push({ url: joinUrl(this.options.baseUrl, half[f.ext]), ext: f.ext, meta });
        }
      }
      for (const f of this._formats()) {
        if (entry[f.ext]) out.push({ url: joinUrl(this.options.baseUrl, entry[f.ext]), ext: f.ext, meta: entry });
      }
    }
    out.push({ url, ext: 'wav', meta: null });
    return out;
  }

  /** A delivery format failed to decode here: use the next one from now on. */
  _formatFailed(ext) {
    if (this._badFormats.has(ext)) return;
    this._badFormats.add(ext);
    this.emit('formatfallback', { format: ext, next: this.deliveryFormats[0] || 'wav' });
  }

  /** fetch, using the bytes prefetch() already holds for this url */
  async _fetchBytes(url) {
    const pre = this._prefetched.get(url);
    if (pre) {
      this._prefetched.delete(url);
      this._prefetchBytes -= pre.byteLength;
      return { ok: true, status: 200, data: pre, prefetched: true };
    }
    const res = await this._fetch(url);
    if (!res.ok) return { ok: false, status: res.status, data: null };
    return { ok: true, status: res.status, data: await res.arrayBuffer() };
  }

  /**
   * The (WAV) urls a manifest scene needs: soundtrack layers, FX, stingers and its sampler's samples.
   * @param {string} name  scene name in the manifest
   * @returns {string[]}
   */
  sceneFiles(name) {
    const def = this._def(name), urls = [];
    let layers = def.layers ?? 1;
    if (typeof layers === 'number') layers = Array.from({ length: layers }, (_, i) => i);
    for (const i of layers) urls.push(this.resolveUrl(fileName.soundtrack(name, i), 'soundtrack'));
    for (const n of def.fx || []) urls.push(this.resolveUrl(fileName.fx(name, n), 'fx'));
    for (const n of def.stingers || []) urls.push(this.resolveUrl(fileName.stinger(name, n), 'stinger'));
    for (const n of def.loops || []) urls.push(this.resolveUrl(fileName.loop(name, n), 'loop'));
    if (def.ambience) urls.push(this.resolveUrl((def.ambience && def.ambience.file) || fileName.ambience(name), 'ambience'));
    const instrument = typeof def.sampler === 'string' ? def.sampler : def.sampler && def.sampler.instrument;
    const entry = instrument && this.manifest?.samplers?.[instrument];
    const zones = Array.isArray(entry) ? entry.map((n) => ({ file: fileName.sampler(instrument, n) })) : (entry && entry.zones) || [];
    for (const z of zones) for (const f of z.files || [z.file]) if (f) urls.push(this.resolveUrl(f, 'sampler'));
    return [...new Set(urls)];
  }

  /**
   * Download scenes' files in the background without decoding them (decoded audio is large; the compressed bytes
   * are small), so a later preload()/enter() only has to decode. One file at a time, so it never competes much with
   * a scene that is loading. Bytes beyond options.prefetchBudget are left to the browser's HTTP cache.
   * A new call (or cancelPrefetch()) stops the previous one.
   * @param {string|string[]} names  manifest scene names, most likely first
   * @returns {Promise<{files: number, bytes: number}>}
   */
  async prefetch(names) {
    const gen = ++this._prefetchGen;
    let files = 0, bytes = 0;
    for (const name of [].concat(names || [])) {
      if (!this.manifest?.scenes?.[name]) continue;
      for (const url of this.sceneFiles(name)) {
        if (gen !== this._prefetchGen) return { files, bytes };
        if (this.cache.entries.has(url)) continue;            // decoded or decoding already
        const c = this._candidates(url)[0];
        if (this._prefetched.has(c.url)) continue;
        try {
          const res = await this._fetch(c.url);
          if (!res.ok) continue;
          const data = await res.arrayBuffer();
          files++; bytes += data.byteLength;
          if (gen !== this._prefetchGen || this.cache.entries.has(url)) continue;
          if (this._prefetchBytes + data.byteLength <= this.options.prefetchBudget) {
            this._prefetched.set(c.url, data);
            this._prefetchBytes += data.byteLength;
          }
        } catch (e) { /* offline or blocked: the scene will try again when it loads */ }
      }
    }
    return { files, bytes };
  }

  /** Stop a running prefetch() and (with drop) free the bytes it holds. */
  cancelPrefetch({ drop = false } = {}) {
    this._prefetchGen++;
    if (drop) { this._prefetched.clear(); this._prefetchBytes = 0; }
  }

  /**
   * A scene's melody file (midi/ke_midi_[scene].midi), parsed: { notes: [{ time, duration, note, velocity, … }], … }.
   * Cached. Resolves null when the manifest lists MIDI files and this one is not among them, or it does not load.
   * @param {string} name  scene name (the [scene] in the file name)
   * @returns {Promise<object|null>}
   */
  // ------------------------------------------------------------------ recorded dialogue

  /**
   * Load (fetch + decode) a recorded line: dialog/ke_dialog_[key].wav, key = [speaker]_[language]_[name].
   * Stays loaded until releaseDialog(key). Resolves with its length in seconds, or null if it isn't delivered.
   */
  loadDialog(key) {
    this._dialog = this._dialog || new Map();
    let d = this._dialog.get(key);
    if (!d) {
      const listed = this.manifest && this.manifest.dialog;
      if (listed && !listed[key]) return Promise.resolve(null);
      const url = this.resolveUrl(fileName.dialog(key), 'dialog');
      d = { url, buffer: null, info: null };
      d.promise = this.cache.acquire(url).then((r) => { d.buffer = r.buffer; d.info = r.info; return this.dialogDuration(key); })
        .catch((e) => { this._dialog.delete(key); this._reportError(null, new Error(`dialog "${key}": ${e.message}`)); return null; });
      this._dialog.set(key, d);
    }
    return d.promise;
  }

  /** The length of a loaded line in seconds (the source's, not the padded compressed buffer's), or null. */
  dialogDuration(key) {
    const d = this._dialog && this._dialog.get(key);
    if (!d || !d.buffer) return null;
    return d.info && d.info.compressed ? d.info.duration : d.buffer.duration;
  }

  /**
   * Play a loaded line on the dialog bus. from / to: a part of the recording (seconds). duck: the music's level while it
   * plays (1 = no ducking). Returns { stop(fade), ended: Promise, startTime, duration } or null when not loaded.
   */
  playDialog(key, { from = 0, to = null, volume = 1, duck = 1, duckFade = 0.2, restoreFade = 0.8, delay = 0 } = {}) {
    const d = this._dialog && this._dialog.get(key);
    if (!d || !d.buffer) return null;
    const ctx = this.ctx, full = this.dialogDuration(key), pad = d.info && d.info.compressed ? d.info.pad || 0 : 0;
    const a = Math.max(0, Math.min(full, from)), b = Math.max(a, Math.min(full, to == null ? full : to)), len = b - a;
    const src = ctx.createBufferSource(); src.buffer = d.buffer;
    const g = ctx.createGain(); g.gain.value = volume;
    src.connect(g); g.connect(this.buses.dialog);
    const t0 = ctx.currentTime + Math.max(0, delay);
    src.start(t0, pad + a, len);
    let resolve; const ended = new Promise((r) => { resolve = r; });
    const voice = {
      startTime: t0, duration: len, ended, done: false,
      stop: (fade = 0.1) => { if (voice.done) return; const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + fade); try { src.stop(t + fade + 0.01); } catch (e) { /* ended */ } },
    };
    src.onended = () => { voice.done = true; src.disconnect(); g.disconnect(); resolve(voice); };
    if (duck < 1) this._duckMusic(voice, duck, duckFade, restoreFade);
    return voice;
  }

  releaseDialog(key) {
    const d = this._dialog && this._dialog.get(key);
    if (!d) return;
    this._dialog.delete(key);
    this.cache.release(d.url);
  }

  loadMidi(name) {
    this._midi = this._midi || new Map();
    if (this._midi.has(name)) return this._midi.get(name);
    const listed = this.manifest && this.manifest.midi;
    const entry = listed ? listed[name] : undefined;
    const p = listed && !entry ? Promise.resolve(null) : (async () => {
      const url = this.resolveUrl((entry && entry.file) || fileName.midi(name), 'midi');
      const r = await this._fetchBytes(url);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return parseMidi(r.data);
    })().catch((e) => { this._reportError(null, new Error(`midi "${name}": ${e.message}`)); return null; });
    this._midi.set(name, p);
    return p;
  }

  /** Bytes and files prefetch() holds right now. */
  get prefetched() { return { files: this._prefetched.size, bytes: this._prefetchBytes }; }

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
    this._delivery = manifest.delivery && typeof manifest.delivery.files === 'object' ? manifest.delivery : null;
    this._formatList = null;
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
   * @param {{crossfade?: number, fadeIn?: number, layers?: number[], autoplay?: boolean, offset?: number|object}} [o]
   *   offset: where the soundtrack starts in its loop: seconds, or a cue from soundtrack.cue (the exact sample)
   * @returns {Promise<Scene>}
   */
  async enter(scene, { crossfade = 1, fadeIn = 0, layers, autoplay = true, offset } = {}) {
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
      if (autoplay && !next.soundtrack.playing) next.soundtrack.play({ layers, fadeIn, offset });
      if (autoplay) next.ambience.play({ fadeIn: Math.max(fadeIn, 0.5) });
      return next;
    }
    this.activeScene = next;
    if (prev) {
      prev.stop({ fade: crossfade });
      this.unload(prev, { stop: false }); // buffers stay alive until the fade has finished
    }
    if (autoplay) next.soundtrack.play({ layers, fadeIn: prev ? crossfade : fadeIn, offset });
    if (autoplay) next.ambience.play({ fadeIn: prev ? Math.max(crossfade, 0.5) : Math.max(fadeIn, 0.5) });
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
