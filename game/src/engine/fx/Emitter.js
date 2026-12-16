import { ctx } from '../canvas.js';
import { RAMP, drawPix } from './pixels.js';
import { ParticleEffect } from './ParticleEffect.js';

/* an emitter: up to max pixels, each born at a point with a little spread, a speed, a life; it rises (vy), drifts (vx, wind),
   sways, slows (drag), spreads out (diffuse: a little random push each frame), changes size (s0 -> s1 over its life: smoke starts
   big and white and thins out small and grey)
   and fades in and out. emit(x, y, k) adds k now; stream(x, y, rate, dt) a steady flow; puff(x, y, k) a burst that spreads. */
class Emitter extends ParticleEffect {
  constructor(o) {
    super();
    this.o = Object.assign({ max: 300, life: [2, 3], vx: [-2, 2], vy: [-8, -5], wind: 0, sway: 1.5, swayF: 1.2, drag: 0.4,
      diffuse: 0, spread: 1, s0: [3, 4], s1: [0, 1], fadeIn: 0.15, fadeOut: 0.5 }, o);
    const m = this.o.max;
    this.x = new Float32Array(m); this.y = new Float32Array(m); this.vx = new Float32Array(m); this.vy = new Float32Array(m);
    this.age = new Float32Array(m); this.life = new Float32Array(m); this.s0 = new Float32Array(m); this.s1 = new Float32Array(m); this.ph = new Float32Array(m);
    this.n = 0; this.acc = 0; this.last = 0;
    this.X = new Int16Array(m); this.Y = new Int16Array(m); this.S = new Int8Array(m); this.A = new Int8Array(m);
  }
  emit(x, y, k = 1, speed = 1) {
    const o = this.o, R = (a) => a[0] + Math.random() * (a[1] - a[0]);
    for (let j = 0; j < k && this.n < o.max; j++) {
      const i = this.n++;
      this.x[i] = x + (Math.random() - 0.5) * 2 * o.spread; this.y[i] = y + (Math.random() - 0.5) * 2 * o.spread;
      this.vx[i] = R(o.vx) * speed; this.vy[i] = R(o.vy) * speed; this.age[i] = 0; this.life[i] = R(o.life);
      this.s0[i] = R(o.s0); this.s1[i] = R(o.s1); this.ph[i] = Math.random() * 6.28;
    }
  }
  stream(x, y, rate, dt) { this.acc += rate * dt; const k = Math.floor(this.acc); this.acc -= k; if (k) this.emit(x, y, k); }
  puff(x, y, k) { this.emit(x, y, k, 1); }
  /* move everything on by dt (seconds); dead pixels are swapped out */
  step(dt) {
    const o = this.o, d = Math.max(0, 1 - o.drag * dt);
    for (let i = 0; i < this.n; i++) {
      this.age[i] += dt;
      if (this.age[i] >= this.life[i]) { const j = --this.n; this.x[i] = this.x[j]; this.y[i] = this.y[j]; this.vx[i] = this.vx[j]; this.vy[i] = this.vy[j]; this.age[i] = this.age[j]; this.life[i] = this.life[j]; this.s0[i] = this.s0[j]; this.s1[i] = this.s1[j]; this.ph[i] = this.ph[j]; i--; continue; }
      this.vx[i] = this.vx[i] * d + o.wind * dt; this.vy[i] *= d;
      if (o.diffuse) { const k = o.diffuse * Math.sqrt(dt) * 2; this.vx[i] += (Math.random() - 0.5) * k; this.vy[i] += (Math.random() - 0.5) * k; } // it spreads out as it goes
      this.x[i] += (this.vx[i] + Math.sin(this.age[i] * o.swayF + this.ph[i]) * o.sway) * dt; this.y[i] += this.vy[i] * dt;
    }
  }
  /* its own clock: dt since the last tick (capped), for emitters driven from a draw call */
  tick() { const now = performance.now() / 1000, dt = this.last ? Math.min(0.1, now - this.last) : 0; this.last = now; return dt; }
  /* (Dec 16) start already running, as if it had been going for sec seconds (no empty first frame): emit(dt) adds the new pixels */
  prewarm(sec, emit, dt = 1 / 30) { for (let t = 0; t < sec; t += dt) { emit(dt); this.step(dt); } }
  /* each pixel's screen position, shade (S: 0..4) and opacity step (A: 0..3, -1: not drawn) for this frame */
  prep(cx, cy) {
    const o = this.o;
    for (let i = 0; i < this.n; i++) {
      const f = this.age[i] / this.life[i], fade = Math.min(f / o.fadeIn, (1 - f) / o.fadeOut, 1);
      this.X[i] = Math.round(this.x[i] - cx); this.Y[i] = Math.round(this.y[i] - cy);
      this.S[i] = Math.max(0, Math.min(4, Math.round(this.s0[i] + (this.s1[i] - this.s0[i]) * f)));
      this.A[i] = fade <= 0.05 ? -1 : Math.min(3, Math.floor(fade * 4));
    }
  }
  /* ParticleEffect: move (the owner emits), draw at the frame's camera */
  update(dt) { this.step(dt); }
  draw(f) { this.drawAt(f.cx, f.cy, f.ctx); }
  /* draw at a camera into g (mono: plain black, for a mask) */
  drawAt(cx, cy, g = ctx, mono = false) {
    this.prep(cx, cy);
    drawPix(g, this.n, this.X, this.Y, this.S, this.A, mono, this.o.ramp || RAMP);
  }
}


export { Emitter };
