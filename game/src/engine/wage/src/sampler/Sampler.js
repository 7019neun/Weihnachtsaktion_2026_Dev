import { resampleCubic, toFloat32 } from './cubic.js';
import { rampParam, clamp, insertPanner } from '../util.js';
import { noteToMidi, MAX_ROUND_ROBIN } from '../naming.js';

export const SAMPLER_DEFAULTS = {
  /** Root note (MIDI) of each bare PCM buffer, in init() order. Default 48, 60, 72 (C3, C4, C5). SampleZones carry their own. */
  rootNotes: null,
  /** Semitones playable below the lowest / above the highest root when a zone has no keyLow/keyHigh. */
  range: 6,
  /** Max simultaneous notes; the oldest (preferably a releasing one) is stolen. */
  maxVoices: 16,
  /** Fade-in in seconds (avoids clicks on samples that don't start at zero). */
  attack: 0.003,
  /** Fade-out after noteOff, in seconds. */
  release: 0.15,
  /** gain = (velocity / 127) ^ velocityCurve. 1 = linear, 2 = natural-feeling, 0 = ignore velocity. */
  velocityCurve: 2,
  /** A new noteOn on a sounding note releases the old one quickly. */
  retrigger: true,
  /** Monophonic: every noteOn ends the notes before it (over monoFade), so notes never overlap. false = polyphonic. */
  mono: true,
  /** Seconds the previous note fades out under the new one in mono mode (short: no click, no audible overlap). */
  monoFade: 0.02,
  /** Round-robin variants: 'cycle' plays them in order, 'random' picks one at random (never the same twice in a row). */
  roundRobin: 'cycle',
  volume: 1,
  pan: null,
};

/**
 * Sample zone: describes one sample of the sampler and its function.
 *
 * @typedef {object} SampleZone
 * @property {string}  [name]       label, e.g. 'trumpet_low' (debugging / UI only)
 * @property {*}       data         PCM: Float32Array | Int16Array | number[] (mono),
 *                                  an array of those (one per channel), or an AudioBuffer
 * @property {Array}   [variants]   instead of `data`: 1-4 recordings of the same note (round robin; same PCM forms), played in turn
 * @property {number|string} rootNote  fundamental note of the recording: MIDI 0-127 or a name like 'C4' (C4 = 60)
 * @property {number}  [keyLow]     lowest MIDI note this sample plays   } its function in the
 * @property {number}  [keyHigh]    highest MIDI note this sample plays  } keyboard map; omitted =
 *                                  derived from neighbouring root notes (nearest root wins)
 * @property {number}  [tune=0]     fine-tune in cents applied on playback (e.g. -12 if recorded 12 ct sharp)
 * @property {number}  [gain=1]     level of this sample (to balance samples against each other)
 * @property {number}  [loopStart]  sustain loop start, in samples of the source (loop off if omitted)
 * @property {number}  [loopEnd]    sustain loop end, in samples of the source
 */

/**
 * Create a validated, immutable SampleZone ("struct").
 *   sampleZone({ name: 'low', data: pcm, rootNote: 51, keyLow: 40, keyHigh: 56 })
 * @param {SampleZone} def
 * @returns {Readonly<SampleZone>}
 */
const toMidi = (v) => (typeof v === 'string' ? noteToMidi(v) ?? v : v);
const toNote = (v) => (typeof v === 'string' ? noteToMidi(v) : Number.isFinite(v) ? Math.round(v) : null);

export function sampleZone(def) {
  if (!def || typeof def !== 'object') throw new TypeError('sampleZone: definition object required');
  const z = {
    name: def.name ?? null,
    data: def.data,
    variants: def.variants ?? null,
    rootNote: toMidi(def.rootNote ?? def.root),
    keyLow: def.keyLow == null ? null : toMidi(def.keyLow),
    keyHigh: def.keyHigh == null ? null : toMidi(def.keyHigh),
    tune: def.tune ?? 0,
    gain: def.gain ?? 1,
    loopStart: def.loopStart ?? 0,
    loopEnd: def.loopEnd ?? 0,
  };
  const midi = (v) => Number.isInteger(v) && v >= 0 && v <= 127;
  if (z.variants != null) {
    if (!Array.isArray(z.variants) || !z.variants.length) throw new TypeError(`sampleZone ${z.name ?? ''}: variants must be a non-empty array`);
    if (z.variants.length > MAX_ROUND_ROBIN) throw new RangeError(`sampleZone ${z.name ?? ''}: ${z.variants.length} round-robin variants, max is ${MAX_ROUND_ROBIN}`);
    if (z.variants.some((v) => v == null)) throw new TypeError(`sampleZone ${z.name ?? ''}: empty round-robin variant`);
  } else if (z.data == null) throw new TypeError(`sampleZone ${z.name ?? ''}: data missing`);
  if (!midi(z.rootNote)) throw new RangeError(`sampleZone ${z.name ?? ''}: rootNote must be a MIDI note 0-127, got ${z.rootNote}`);
  if (z.keyLow != null && !midi(z.keyLow)) throw new RangeError(`sampleZone ${z.name ?? ''}: invalid keyLow ${z.keyLow}`);
  if (z.keyHigh != null && !midi(z.keyHigh)) throw new RangeError(`sampleZone ${z.name ?? ''}: invalid keyHigh ${z.keyHigh}`);
  if (z.keyLow != null && z.keyHigh != null && z.keyLow > z.keyHigh) throw new RangeError(`sampleZone ${z.name ?? ''}: keyLow > keyHigh`);
  if (!(z.gain >= 0)) throw new RangeError(`sampleZone ${z.name ?? ''}: gain must be >= 0`);
  if (z.loopEnd && !(z.loopEnd > z.loopStart && z.loopStart >= 0)) throw new RangeError(`sampleZone ${z.name ?? ''}: need 0 <= loopStart < loopEnd`);
  return Object.freeze(z);
}

class SamplerVoice {
  constructor(sampler, note, velocity, entry, when) {
    const ctx = sampler.ctx;
    const o = sampler.options;
    this.sampler = sampler;
    this.note = note;
    this.velocity = velocity;
    this.variant = entry.variant;
    this.released = false;

    const src = ctx.createBufferSource();
    src.buffer = entry.buffer;
    if (entry.loop) {
      src.loop = true;
      src.loopStart = entry.loop.start;
      src.loopEnd = entry.loop.end;
    }
    const gain = ctx.createGain();
    const level = (o.velocityCurve ? (velocity / 127) ** o.velocityCurve : 1) * entry.zone.gain;
    this.level = level;
    this.attack = o.attack;
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(level, when + o.attack);
    src.connect(gain);
    gain.connect(sampler.output);
    src.onended = () => {
      src.disconnect();
      gain.disconnect();
      const i = sampler.voices.indexOf(this);
      if (i >= 0) sampler.voices.splice(i, 1);
    };
    src.start(when);
    this.src = src;
    this.gain = gain;
    this.startTime = when;
  }

  /** The voice's level at AudioContext time t, as scheduled (attack, then a release ramp if one is set). */
  _levelAt(t) {
    if (t <= this.startTime) return 0;
    let v = this.attack > 0 ? this.level * Math.min(1, (t - this.startTime) / this.attack) : this.level;
    if (this._relAt != null && t > this._relAt) v *= this._relFade > 0 ? Math.max(0, 1 - (t - this._relAt) / this._relFade) : 0;
    return v;
  }

  /**
   * Fade out over `fade` seconds from `at` (AudioContext time, default now) and stop. A voice that is already
   * released can be released again only to end earlier (e.g. a scheduled note end, then the next note in mono mode).
   * A release never cuts into the attack (a noteOff right after the noteOn still sounds briefly), except `cut`
   * (mono: the next note's start is a hard limit).
   */
  release(fade, at, cut = false) {
    const ctx = this.sampler.ctx;
    const t = Math.max(ctx.currentTime, this.startTime + (cut ? 0 : this.attack || 0), at ?? 0);
    if (this.released && t + fade >= this._endAt) return;
    const g = this.gain.gain, from = this._levelAt(t);
    this.released = true;
    this._relAt = t; this._relFade = fade; this._endAt = t + fade;
    g.cancelScheduledValues(t);
    g.setValueAtTime(from, t);
    if (fade > 0) g.linearRampToValueAtTime(0, t + fade); else g.setValueAtTime(0, t);
    try { this.src.stop(t + fade + 0.01); } catch { /* already stopped */ }
  }
}

/**
 * Pitched multi-sample player: one sample per octave, every other note transposed from the
 * nearest root with cubic interpolation.
 *
 * Each note is resampled ONCE (on first use, or ahead of time with prerender()) into its own
 * AudioBuffer. Playing a note is then a plain AudioBufferSourceNode: no DSP at play time, no
 * AudioWorklet needed, and the same sound in every browser.
 *
 *   const s = new Sampler({ context: audioCtx });
 *   s.init([lowPcm, midPcm, highPcm], 48000, { rootNotes: [51, 63, 75] });
 *   s.noteOn(67, 100);  s.noteOff(67);
 */
export class Sampler {
  /**
   * @param {object} options  SAMPLER_DEFAULTS plus:
   * @param {BaseAudioContext} options.context
   * @param {AudioNode} [options.destination]  default: context.destination
   */
  constructor({ context, destination, ...options } = {}) {
    if (!context) throw new TypeError('Sampler needs an AudioContext (options.context)');
    this.ctx = context;
    this.options = { ...SAMPLER_DEFAULTS, ...options };
    this.output = context.createGain();
    this.output.gain.value = this.options.volume;
    this.destination = destination || context.destination;
    this.output.connect(this.destination);
    this._panner = this.options.pan != null ? insertPanner(context, this.output, this.destination, this.options.pan) : null;

    this.zones = [];
    this.voices = [];
    this.sampleRate = 0;
    this.ready = false;
    this._rendered = new Map(); // note * 8 + variant -> { buffer, loop, zone, variant }
    this._rr = new Map();       // note -> last round-robin variant played
  }

  /**
   * Load the samples. Replaces anything loaded before.
   * @param {Array} smpBuf  one entry per sample. Each entry is either
   *   - a SampleZone (see sampleZone()): { data, rootNote, keyLow?, keyHigh?, tune?, gain?, loopStart?, loopEnd?, name? }
   *   - or bare PCM (Float32Array | Int16Array | number[] | array of channels | AudioBuffer);
   *     its root note then comes from opts.rootNotes / options.rootNotes (default 48, 60, 72)
   * @param {number} sr  sample rate of the PCM data in Hz
   * @param {{rootNotes?: number[]}} [opts]
   * @returns {this}
   */
  init(smpBuf, sr, opts = {}) {
    if (!Array.isArray(smpBuf) || smpBuf.length === 0) throw new TypeError('init: smpBuf must be a non-empty array');
    if (!(sr > 0)) throw new TypeError('init: sample rate must be a positive number');
    this.deinit();
    const roots = opts.rootNotes ?? this.options.rootNotes ?? smpBuf.map((_, i) => 48 + 12 * i);
    const zones = smpBuf.map((entry, i) => normalizeZone(entry, roots[i])).sort((a, b) => a.rootNote - b.rootNote);
    for (let i = 1; i < zones.length; i++) {
      if (zones[i].rootNote === zones[i - 1].rootNote) throw new RangeError(`init: two samples share root note ${zones[i].rootNote}`);
    }
    // Fill in missing key ranges: each note goes to the nearest root (tie -> higher root,
    // transposing down sounds better); the outer zones extend by options.range.
    const { range } = this.options;
    zones.forEach((z, i) => {
      const prev = zones[i - 1], next = zones[i + 1];
      if (z.keyLow == null) z.keyLow = prev ? Math.ceil((prev.rootNote + z.rootNote) / 2) : Math.max(0, z.rootNote - range);
      if (z.keyHigh == null) z.keyHigh = next ? Math.ceil((z.rootNote + next.rootNote) / 2) - 1 : Math.min(127, z.rootNote + range);
    });
    this.zones = zones;
    this.sampleRate = sr;
    this.ready = true;
    return this;
  }

  /** Lowest and highest playable MIDI note. */
  get noteRange() {
    if (!this.zones.length) return null;
    return [Math.min(...this.zones.map((z) => z.keyLow)), Math.max(...this.zones.map((z) => z.keyHigh))];
  }

  /** Zone that plays a note: the one whose key range contains it; if ranges overlap, the nearest root. */
  zoneFor(note) {
    let best = null;
    let bestDist = Infinity;
    for (const z of this.zones) {
      if (note < z.keyLow || note > z.keyHigh) continue;
      const d = Math.abs(note - z.rootNote);
      if (d <= bestDist) { best = z; bestDist = d; }
    }
    return best;
  }

  /** The keyboard map: one row per sample zone (for debugging / docs). */
  describe() {
    return this.zones.map(({ name, rootNote, keyLow, keyHigh, tune, gain, loopEnd, variants }) => (
      { name, rootNote, keyLow, keyHigh, tune, gain, looped: loopEnd > 0, variants: variants.length }));
  }

  /**
   * Resample notes (all their round-robin variants) ahead of time so the first noteOn of each note has no extra cost.
   * @param {number[]} [notes]  default: the whole playable range
   * @returns {number} number of notes rendered
   */
  prerender(notes) {
    if (!this.ready) return 0;
    const [lo, hi] = this.noteRange;
    const list = notes ?? Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
    return list.filter((n) => {
      const z = this.zoneFor(n);
      if (!z) return false;
      for (let v = 0; v < z.variants.length; v++) this._render(n, v);
      return true;
    }).length;
  }

  /**
   * @param {number|string} note  MIDI note 0-127 or a name like 'Eb4'
   * @param {number} velocity  1-127 (0 = noteOff, as in MIDI). Default 100
   * @param {number} [when]    AudioContext time, default now
   * @returns {SamplerVoice|null}  null if not initialised or the note is out of range
   */
  noteOn(note, velocity = 100, when) {
    if (!this.ready) return null;
    note = toNote(note);
    if (note == null) return null;
    velocity = clamp(velocity, 0, 127);
    if (velocity === 0) { this.noteOff(note); return null; }
    const zone = this.zoneFor(note);
    if (!zone) return null;
    const entry = this._render(note, this._nextVariant(note, zone));
    if (!entry) return null;

    const o = this.options;
    const t = Math.max(when ?? 0, this.ctx.currentTime);
    if (o.mono) {
      // monophonic: the new note ends every note that started before (or with) it, at its own start
      for (const v of this.voices) if (v.startTime <= t) v.release(o.monoFade, t, true);
    } else if (o.retrigger) for (const v of this.voices) if (v.note === note) v.release(0.02, t); // at the new note's start (sequenced notes)
    const live = this.voices.filter((v) => !v.stolen);
    if (live.length >= o.maxVoices) {
      const victim = live.find((v) => v.released) || live[0];
      victim.stolen = true;
      victim.release(0.01);
    }
    const voice = new SamplerVoice(this, note, velocity, entry, t);
    this.voices.push(voice);
    return voice;
  }

  /**
   * Release a note (fade-out over options.release).
   * @param {number} note
   * @param {number} [velocity]  release velocity, accepted for MIDI compatibility (currently unused)
   * @returns {number} number of voices released
   */
  noteOff(note, velocity) { // eslint-disable-line no-unused-vars
    note = toNote(note);
    let n = 0;
    for (const v of this.voices) {
      if (v.note === note && !v.released) { v.release(this.options.release); n++; }
    }
    return n;
  }

  /** Release every sounding note. Pass a fade (seconds) to override options.release. */
  allNotesOff(fade = this.options.release) {
    for (const v of this.voices) v.release(fade);
  }

  setVolume(volume, fade = 0.05) { rampParam(this.output.gain, volume, fade, this.ctx); }

  setPan(pan, fade = 0.05) {
    if (!this._panner) this._panner = insertPanner(this.ctx, this.output, this.destination, 0);
    this._panner.set(pan, fade);
  }

  /** Stop all notes and drop all sample data and rendered notes. init() can be called again afterwards. */
  deinit() {
    this.allNotesOff(0.005);
    this.zones = [];
    this._rendered.clear();
    this._rr.clear();
    this.sampleRate = 0;
    this.ready = false;
  }

  /** deinit() and disconnect from the audio graph. The instance can't be used afterwards. */
  dispose() {
    this.deinit();
    this.output.disconnect();
    this._panner?.node.disconnect();
  }

  /** Which round-robin variant plays next for this note. */
  _nextVariant(note, zone) {
    const n = zone.variants.length;
    if (n < 2) return 0;
    const last = this._rr.has(note) ? this._rr.get(note) : -1;
    let v;
    if (this.options.roundRobin === 'random') {
      if (last < 0) v = Math.floor(Math.random() * n);
      else { v = Math.floor(Math.random() * (n - 1)); if (v >= last) v++; } // any variant except the last one
    } else {
      v = (last + 1) % n;
    }
    this._rr.set(note, v);
    return v;
  }

  _render(note, variant = 0) {
    const key = note * 8 + variant;
    let entry = this._rendered.get(key);
    if (entry) return entry;
    const z = this.zoneFor(note);
    if (!z || !z.variants[variant]) return null;
    const rate = this.ctx.sampleRate;
    const step = 2 ** ((note - z.rootNote) / 12 + z.tune / 1200) * (this.sampleRate / rate);
    const chans = z.variants[variant].map((c) => resampleCubic(c, step));
    const buffer = this.ctx.createBuffer(chans.length, chans[0].length, rate);
    chans.forEach((c, i) => {
      if (buffer.copyToChannel) buffer.copyToChannel(c, i);
      else buffer.getChannelData(i).set(c);
    });
    const loop = z.loopEnd > z.loopStart
      ? { start: z.loopStart / step / rate, end: z.loopEnd / step / rate }
      : null;
    entry = { buffer, loop, zone: z, variant };
    this._rendered.set(key, entry);
    return entry;
  }
}

function normalizeZone(entry, defaultRoot) {
  const isAudioBuffer = (x) => x && typeof x.getChannelData === 'function';
  const isStruct = entry && typeof entry === 'object' && !ArrayBuffer.isView(entry) && !Array.isArray(entry) && !isAudioBuffer(entry);
  const z = sampleZone(isStruct ? { ...entry, rootNote: entry.rootNote ?? entry.root ?? defaultRoot } : { data: entry, rootNote: defaultRoot });
  const toChannels = (src) => {
    let channels;
    if (isAudioBuffer(src)) channels = Array.from({ length: src.numberOfChannels }, (_, c) => src.getChannelData(c));
    else if (Array.isArray(src) && src.length && (ArrayBuffer.isView(src[0]) || Array.isArray(src[0]))) channels = src.map(toFloat32);
    else channels = [toFloat32(src)];
    if (!channels[0]?.length) throw new RangeError(`init: empty sample buffer${z.name ? ` (${z.name})` : ''}`);
    if (channels.some((c) => c.length !== channels[0].length)) throw new RangeError('init: channels of a sample differ in length');
    return channels;
  };
  const variants = (z.variants || [z.data]).map(toChannels);
  // Internal working copy (mutable key range filled in by init); the user's struct stays frozen.
  return { ...z, data: undefined, variants, channels: variants[0] };
}
