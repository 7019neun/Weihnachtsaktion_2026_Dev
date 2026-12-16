import { ctx } from '../canvas.js';
import { drawPix } from './pixels.js';

/* a low ground mist round the camera: n pixels in the world, kept inside the view (plus a margin) by wrapping, so their number
   stays the same wherever you go. They drift with the wind and a slow swirl, are denser in soft patches (patch(x, y) -> 0..1,
   the caller's map of where mist lies), and the player pushes them aside and drags a wake behind. */
class GroundFog {
  constructor({ n = 600, wind = 3, patch = () => 1, push = 26, R = 14 }) {
    this.n = n; this.wind = wind; this.patch = patch; this.push = push; this.R = R;
    this.x = new Float32Array(n); this.y = new Float32Array(n); this.vx = new Float32Array(n); this.vy = new Float32Array(n);
    this.s = new Int8Array(n); this.ph = new Float32Array(n);
    this.X = new Int16Array(n); this.Y = new Int16Array(n); this.S = new Int8Array(n); this.A = new Int8Array(n);
    this.t = 0; this.ready = false;
  }
  place(i, x0, y0, w, h) { this.x[i] = x0 + Math.random() * w; this.y[i] = y0 + Math.random() * h; this.vx[i] = this.vy[i] = 0; this.s[i] = Math.floor(Math.random() * 3); this.ph[i] = Math.random() * 6.28; }
  /* dt: seconds; cx, cy, vw, vh: the view; pl: the player ({ x, y, vx, vy }); still: no drift (reduced motion) */
  step(dt, cx, cy, vw, vh, pl, still) {
    const M = 24, x0 = cx - M, y0 = cy - M, w = vw + 2 * M, h = vh + 2 * M;
    if (!this.ready) { for (let i = 0; i < this.n; i++) this.place(i, x0, y0, w, h); this.ready = true; }
    this.t += dt; if (still) return;
    const R2 = this.R * this.R, pvx = pl.vx || 0, pvy = pl.vy || 0, d = Math.max(0, 1 - 2.2 * dt);
    for (let i = 0; i < this.n; i++) {
      // wind and a slow swirl
      const sw = Math.sin(this.t * 0.3 + this.ph[i]) * 1.5;
      let ax = this.wind + sw, ay = Math.cos(this.t * 0.23 + this.ph[i] * 1.3) * 0.8;
      // the player: pushed out of the way (stronger close by), and pulled along behind as a wake
      const dx = this.x[i] - pl.x, dy = (this.y[i] - pl.y) * 1.6, q = dx * dx + dy * dy;
      if (q < R2 && q > 0.01) { const k = (1 - q / R2) * this.push, L = Math.sqrt(q); ax += dx / L * k + pvx * 0.6 * (1 - q / R2); ay += dy / L * k * 0.6 + pvy * 0.6 * (1 - q / R2); }
      this.vx[i] = this.vx[i] * d + ax * dt * 2.2; this.vy[i] = this.vy[i] * d + ay * dt * 2.2;
      this.x[i] += this.vx[i] * dt; this.y[i] += this.vy[i] * dt;
      // wrap round the view: the mist is everywhere, its pixels stay with the camera
      if (this.x[i] < x0) this.x[i] += w; else if (this.x[i] > x0 + w) this.x[i] -= w;
      if (this.y[i] < y0) this.y[i] += h; else if (this.y[i] > y0 + h) this.y[i] -= h;
    }
  }
  drawAt(cx, cy, g = ctx, k = 1) {
    for (let i = 0; i < this.n; i++) {
      const p = this.patch(this.x[i], this.y[i]) * k;
      this.X[i] = Math.round(this.x[i] - cx); this.Y[i] = Math.round(this.y[i] - cy);
      this.S[i] = this.s[i] + (p > 0.75 ? 1 : 0);
      this.A[i] = p < 0.12 ? -1 : Math.min(3, Math.floor(p * 3.2));
    }
    drawPix(g, this.n, this.X, this.Y, this.S, this.A, false);
  }
}


export { GroundFog };
