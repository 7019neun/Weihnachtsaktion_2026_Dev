/** Scheduling headroom so that sources started "now" start together and click-free. */
export const START_LATENCY = 0.03;

/**
 * Click-free ramp of an AudioParam from its current value to `target`.
 * Works the same in Chrome, Firefox and Safari (no cancelAndHoldAtTime, which Firefox lacks).
 */
export function rampParam(param, target, seconds, ctx, at) {
  const t = Math.max(at ?? 0, ctx.currentTime);
  param.cancelScheduledValues(t);
  param.setValueAtTime(param.value, t);
  if (seconds > 0) param.linearRampToValueAtTime(target, t + seconds);
  else param.setValueAtTime(target, t);
}

/** decodeAudioData with the callback form as well, for older Safari which has no promise version. */
export function decodeAudio(ctx, arrayBuffer) {
  return new Promise((resolve, reject) => {
    const p = ctx.decodeAudioData(arrayBuffer, resolve, (e) => reject(e || new Error('decode failed')));
    if (p && typeof p.then === 'function') p.then(resolve, reject);
  });
}

/** Run at most `max` async jobs at once (limits peak memory while decoding). */
export function createLimiter(max) {
  let active = 0;
  const queue = [];
  const next = () => {
    if (active >= max || !queue.length) return;
    active++;
    const { fn, resolve, reject } = queue.shift();
    Promise.resolve()
      .then(fn)
      .then(resolve, reject)
      .then(() => { active--; next(); });
  };
  return (fn) => new Promise((resolve, reject) => { queue.push({ fn, resolve, reject }); next(); });
}

export class Emitter {
  constructor() { this._listeners = new Map(); }
  on(type, fn) {
    if (!this._listeners.has(type)) this._listeners.set(type, new Set());
    this._listeners.get(type).add(fn);
    return () => this.off(type, fn);
  }
  off(type, fn) { this._listeners.get(type)?.delete(fn); }
  hasListeners(type) { return (this._listeners.get(type)?.size ?? 0) > 0; }
  emit(type, data) {
    const set = this._listeners.get(type);
    if (!set) return;
    for (const fn of [...set]) {
      try { fn(data); } catch (e) { console.error(e); }
    }
  }
}

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function isIOS() {
  if (typeof navigator === 'undefined') return false;
  return /iP(hone|ad|od)/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); // iPadOS reports as Mac
}

export function joinUrl(base, file) {
  if (!base) return file;
  return base.endsWith('/') ? base + file : `${base}/${file}`;
}

/**
 * Stereo panner with the same interface everywhere.
 * Uses StereoPannerNode, or an equal-power PannerNode on browsers without it (Safari < 14.1).
 * @returns {{node: AudioNode, set: (pan: number, fade?: number) => void}}
 */
export function createPanner(ctx, pan = 0) {
  if (ctx.createStereoPanner) {
    const node = ctx.createStereoPanner();
    node.pan.value = clamp(pan, -1, 1);
    return { node, set: (v, fade = 0) => rampParam(node.pan, clamp(v, -1, 1), fade, ctx) };
  }
  const node = ctx.createPanner();
  node.panningModel = 'equalpower';
  const place = (v) => {
    const a = clamp(v, -1, 1) * (Math.PI / 2); // azimuth; the listener faces -z
    const x = Math.sin(a), z = -Math.cos(a);
    if (node.positionX) { node.positionX.value = x; node.positionY.value = 0; node.positionZ.value = z; }
    else node.setPosition(x, 0, z);
  };
  place(pan);
  return { node, set: (v) => place(v) }; // fallback: no fade
}

/** Insert a panner between `from` and `to` (from must currently connect only to `to`). */
export function insertPanner(ctx, from, to, pan = 0) {
  const p = createPanner(ctx, pan);
  from.disconnect();
  from.connect(p.node);
  p.node.connect(to);
  return p;
}
