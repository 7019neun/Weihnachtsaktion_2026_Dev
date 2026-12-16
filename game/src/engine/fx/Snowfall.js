import { VH, VW, ctx } from '../canvas.js';
import { ParticleEffect } from './ParticleEffect.js';

/* (Dec 16) snowfall in the world, round the camera: n flakes, each falling from up to ZTOP px high to the ground, where it is
   gone and a new one starts high up again somewhere in view. Seen at (x, y - z), so the camera moving leaves them where they are;
   kept round the view by wrapping (their number stays the same). heightAt(x, y) (optional): how high what is seen at that pixel
   is; a flake lower than that is behind it and not drawn. A breeze carries them; the player stirs those close by. */
class Snowfall extends ParticleEffect {
  constructor(n = 120, ztop = 96) {
    super();
    this.N = n; this.ZT = ztop; const F = () => new Float32Array(n);
    Object.assign(this, { x: F(), y: F(), z: F(), vx: F(), vy: F(), fall: F(), ph: F(), fr: F(), sw: F(), near: F(), t: 0, ready: false, last: 0 });
  }
  spawn(i, cx, cy, VW, VH, anyZ) {
    const M = 8, z = anyZ ? Math.random() * this.ZT : this.ZT * (0.75 + Math.random() * 0.25), near = 0.35 + 0.65 * Math.random();
    this.z[i] = z; this.x[i] = cx - M + Math.random() * (VW + 2 * M); this.y[i] = cy - M + Math.random() * (VH + 2 * M) + z;
    this.vx[i] = 0; this.vy[i] = 0; this.near[i] = near; this.fall[i] = 8 + 14 * near; this.ph[i] = Math.random() * 6.28; this.fr[i] = 0.6 + Math.random() * 1.3; this.sw[i] = 1.5 + 3 * Math.random();
  }
  step(dt, cx, cy, VW, VH, pl, still) {
    if (!this.ready) { for (let i = 0; i < this.N; i++) this.spawn(i, cx, cy, VW, VH, true); this.ready = true; }
    this.t += dt; const M = 8, W = VW + 2 * M, H = VH + 2 * M, t = this.t;
    const breeze = still ? 0 : Math.sin(t * 0.35) * 3.2 + Math.sin(t * 0.13 + 1) * 2.4 + 1.5, k = Math.min(1, dt * 1.7);
    const mv = pl && Math.hypot(pl.vx || 0, pl.vy || 0) > 1;
    for (let i = 0; i < this.N; i++) {
      const nr = this.near[i];
      this.vx[i] += (breeze * nr - this.vx[i]) * k; this.vy[i] *= 1 - k;
      if (mv && this.z[i] < 40) { const dx = this.x[i] - pl.x, dy = (this.y[i] - this.z[i]) - (pl.y - 12), d2 = dx * dx + dy * dy; // the player stirs the flakes close by
        if (d2 < 220) { const d = Math.sqrt(d2) + 0.5, f = (1 - d / 15) * 40 * dt; this.vx[i] += dx / d * f + (pl.vx || 0) * 0.02; this.vy[i] += dy / d * f * 0.5; } }
      this.x[i] += (this.vx[i] + (still ? 0 : Math.sin(t * this.fr[i] + this.ph[i]) * this.sw[i])) * dt; this.y[i] += this.vy[i] * dt; this.z[i] -= this.fall[i] * (still ? 0.6 : 1) * dt;
      if (this.z[i] <= 0) { this.spawn(i, cx, cy, VW, VH, false); continue; }
      const sx = this.x[i] - cx, sy = this.y[i] - this.z[i] - cy;
      if (sx < -M) this.x[i] += W; else if (sx > VW + M) this.x[i] -= W;
      if (sy < -M) this.y[i] += H; else if (sy > VH + M) this.y[i] -= H;
    }
  }
  /* ParticleEffect: round the frame's camera, the player stirring them, hidden behind the frame's height map */
  update(dt, f) { this.step(dt, f.cx, f.cy, VW, VH, f.player, f.still); }
  draw(f) { this.drawAt(f.cx, f.cy, f.ctx, f.heights ? (x, y) => f.heights.at(x, y) : null); }
  /* draw at a camera into g; heightAt(x, y): how high what is seen there is (optional) */
  drawAt(cx, cy, g = ctx, heightAt = null) {
    g.fillStyle = '#f6f9ff';
    for (let i = 0; i < this.N; i++) {
      const X = Math.round(this.x[i] - cx), Y = Math.round(this.y[i] - this.z[i] - cy);
      if (heightAt && heightAt(X + cx, Y + cy) > this.z[i]) continue;   // behind something taller
      const nr = this.near[i]; g.globalAlpha = 0.5 + 0.45 * nr; const s = nr > 0.88 ? 2 : 1;
      g.fillRect(X, Y, s, s);
    }
    g.globalAlpha = 1;
  }
}


export { Snowfall };
