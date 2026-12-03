// Flat, C-style sampler API operating on one shared sampler instance.
//
//   sampler_init(smp_buf, sr)        smp_buf: array of PCM buffers (one per octave), sr: their sample rate
//   sampler_noteOn(note, velocity)
//   sampler_noteOff(note, velocity)
//   sampler_allNotesOff()
//   sampler_deinit()                 clears the buffers and frees the memory
//
// The sampler plays through the "sampler" bus of the most recently created AudioEngine
// (or pass { engine } / { context, destination } as third argument to sampler_init).
// Use the Sampler class directly if you need more than one instance.

import { Sampler } from './Sampler.js';
import { getDefaultEngine } from '../registry.js';

let instance = null;

/**
 * @param {Array} smp_buf  see Sampler#init
 * @param {number} sr      sample rate of the PCM data
 * @param {object} [options]  SAMPLER_DEFAULTS (rootNotes, release, ...) plus engine | context, destination
 * @returns {Sampler}
 */
export function sampler_init(smp_buf, sr, options = {}) {
  sampler_deinit();
  const { engine: eng, context: ctx, destination: dest, ...rest } = options;
  const engine = eng ?? getDefaultEngine();
  const context = ctx ?? engine?.ctx;
  if (!context) throw new Error('sampler_init: create an AudioEngine first, or pass { context }');
  const destination = dest ?? (engine && engine.ctx === context ? engine.buses.sampler : context.destination);
  const s = new Sampler({ ...rest, context, destination });
  s.init(smp_buf, sr, rest);
  instance = s;
  return s;
}

/** @returns {object|null} the voice, or null (not initialised / out of range / velocity 0) */
export function sampler_noteOn(note, velocity = 100) {
  return instance ? instance.noteOn(note, velocity) : null;
}

/** @returns {number} number of voices released */
export function sampler_noteOff(note, velocity = 0) {
  return instance ? instance.noteOff(note, velocity) : 0;
}

export function sampler_allNotesOff() {
  instance?.allNotesOff();
}

export function sampler_deinit() {
  if (!instance) return;
  instance.dispose();
  instance = null;
}

/** The shared instance (for setVolume, setPan, prerender, ...), or null. */
export function sampler_get() {
  return instance;
}
