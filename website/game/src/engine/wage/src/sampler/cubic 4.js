// Cubic (Catmull-Rom / 4-point Hermite) resampling. Pure functions, no Web Audio needed.

/**
 * Convert PCM data to Float32 (-1..1).
 * @param {Float32Array|Int16Array|number[]} data  Int16Array = 16-bit PCM as delivered in the WAV files
 * @returns {Float32Array}
 */
export function toFloat32(data) {
  if (data instanceof Float32Array) return data;
  if (data instanceof Int16Array) {
    const out = new Float32Array(data.length);
    for (let i = 0; i < data.length; i++) out[i] = data[i] / 32768;
    return out;
  }
  if (Array.isArray(data) || ArrayBuffer.isView(data)) return Float32Array.from(data);
  throw new TypeError('sample data must be a Float32Array, Int16Array or number[]');
}

/**
 * Resample with 4-point cubic Hermite (Catmull-Rom) interpolation.
 *
 * `step` is how far the read position moves through `input` per output sample:
 *   step = 2^(semitones / 12) * (sourceRate / targetRate)
 * so one pass does both the transposition and the sample-rate conversion.
 *
 * Edges are handled by repeating the first/last sample (no reads outside the buffer).
 * @param {Float32Array} input
 * @param {number} step  > 0
 * @returns {Float32Array}
 */
export function resampleCubic(input, step) {
  if (!(step > 0)) throw new RangeError('step must be > 0');
  const n = input.length;
  if (n === 0) return new Float32Array(0);
  if (step === 1) return input.slice();
  const last = n - 1;
  const outLen = Math.floor(last / step) + 1;
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const pos = i * step; // multiply (not accumulate) so there is no drift over long samples
    const k = Math.floor(pos);
    const f = pos - k;
    const xm1 = input[k > 0 ? k - 1 : 0];
    const x0 = input[k];
    const x1 = input[k + 1 <= last ? k + 1 : last];
    const x2 = input[k + 2 <= last ? k + 2 : last];
    const c1 = 0.5 * (x1 - xm1);
    const c2 = xm1 - 2.5 * x0 + 2 * x1 - 0.5 * x2;
    const c3 = 0.5 * (x2 - xm1) + 1.5 * (x0 - x1);
    out[i] = ((c3 * f + c2) * f + c1) * f + x0;
  }
  return out;
}
