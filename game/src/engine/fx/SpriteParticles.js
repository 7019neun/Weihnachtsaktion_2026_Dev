/* (Dec 16) Sprites as particles: leaves, petals, confetti, sparks with a shape. Each particle is a small sprite (its frames play
   while it flies: a leaf turning over), in the world (x, y on the ground, z up; seen at (x, y - z)): it falls (gravity, up to a
   top speed, so leaves float down), sways, is carried by the wind, lands on the ground (z = 0), lies there for a moment and fades.
   It is hidden behind whatever stands in front of it (the frame's height map), like the snow.

   Two ways to get them:
     emit(x, y, z, k, v, j)    a burst at a point: a shaken tree, a popped present
     fall({ rate, ztop })      keep them coming down round the camera, like snow: autumn leaves in a wood
   A ParticleEffect (engine/fx/ParticleEffect.js): put it in a map's effects and the Particles pass moves and draws it.

     const leaves = new SpriteParticles({ frames: LEAF_FRAMES, gravity: 10, top: 9, wind: 5, sway: 7 }).fall({ rate: 3 });
     forest.effects.push(leaves);

   Reduced motion (f.still): nothing new falls, what is there stays still. */
import { VH, VW } from '../canvas.js';
import { ParticleEffect } from './ParticleEffect.js';

class SpriteParticles extends ParticleEffect {
  /**
   * @param {object} o
   * @param {HTMLCanvasElement[]} o.frames  the sprite's frames (all the same size)
   * @param {number} [o.max]      at most this many at once
   * @param {number} [o.fps]      frames per second while flying
   * @param {number} [o.gravity]  px/s² pulling z down
   * @param {number} [o.top]      the fastest it falls (px/s)
   * @param {number} [o.wind]     px/s to the right   @param {number} [o.sway] px/s side to side  @param {number} [o.swayF] sways per second (rad)
   * @param {number} [o.drag]     how fast its own speed dies away (1/s)
   * @param {number[]} [o.life]   seconds it lives at most  @param {number} [o.rest] seconds it lies on the ground  @param {number} [o.fade] seconds it fades
   */
  constructor(o) {
    super();
    this.o = Object.assign({ max: 120, fps: 6, gravity: 14, top: 12, wind: 3, sway: 5, swayF: 1.3, drag: 0.8, life: [6, 10], rest: 1.5, fade: 0.6 }, o);
    if (!this.o.frames || !this.o.frames.length) throw new Error('SpriteParticles: no frames');
    const m = this.o.max, F = () => new Float32Array(m);
    Object.assign(this, { x: F(), y: F(), z: F(), vx: F(), vy: F(), vz: F(), age: F(), life: F(), ph: F(), fr: F(), down: F(), n: 0, rain: null, acc: 0 });
  }
  /* k at (x, y, z), moving v = [vx, vy, vz], each give or take j */
  emit(x, y, z, k, v = [0, 0, 0], j = [6, 4, 6]) {
    const o = this.o, J = s => (Math.random() - 0.5) * 2 * s;
    for (let q = 0; q < k && this.n < o.max; q++) {
      const i = this.n++;
      this.x[i] = x; this.y[i] = y; this.z[i] = z; this.vx[i] = v[0] + J(j[0]); this.vy[i] = v[1] + J(j[1]); this.vz[i] = v[2] + J(j[2]);
      this.age[i] = 0; this.life[i] = o.life[0] + Math.random() * (o.life[1] - o.life[0]); this.ph[i] = Math.random() * 6.28;
      this.fr[i] = Math.random() * o.frames.length; this.down[i] = -1;
    }
    return this;
  }
  /* keep them falling round the camera: rate per second, from up to ztop px high */
  fall({ rate = 4, ztop = 90 } = {}) { this.rain = { rate, ztop }; return this; }
  update(dt, f) {
    const o = this.o;
    if (this.rain && !f.still && dt > 0) {                      // new ones, somewhere above the view
      this.acc += this.rain.rate * dt;
      for (; this.acc >= 1; this.acc--) { const z = this.rain.ztop * (0.7 + Math.random() * 0.3); this.emit(f.cx - 8 + Math.random() * (VW + 16), f.cy - 8 + Math.random() * (VH + 16) + z, z, 1, [0, 0, 0], [3, 2, 0]); }
    }
    if (f.still) return;
    const dr = Math.max(0, 1 - o.drag * dt);
    for (let i = 0; i < this.n; i++) {
      this.age[i] += dt;
      const gone = this.age[i] >= this.life[i] || (this.down[i] >= 0 && this.age[i] - this.down[i] > o.rest + o.fade);
      if (gone) { this.kill(i); i--; continue; }
      if (this.down[i] >= 0) continue;                         // lying on the ground
      this.vx[i] *= dr; this.vy[i] *= dr;
      this.vz[i] = Math.max(-o.top, this.vz[i] - o.gravity * dt);
      this.x[i] += (this.vx[i] + o.wind + Math.sin(this.age[i] * o.swayF + this.ph[i]) * o.sway) * dt; this.y[i] += this.vy[i] * dt; this.z[i] += this.vz[i] * dt;
      if (this.z[i] <= 0) { this.z[i] = 0; this.down[i] = this.age[i]; }
    }
  }
  draw(f) {
    const o = this.o, g = f.ctx, fr = o.frames, w = fr[0].width, h = fr[0].height;
    for (let i = 0; i < this.n; i++) {
      const X = Math.round(this.x[i] - f.cx - w / 2), Y = Math.round(this.y[i] - this.z[i] - f.cy - h);
      if (X > VW || X + w < 0 || Y > VH || Y + h < 0) continue;
      if (f.heights && f.heights.at(this.x[i], this.y[i] - this.z[i]) > this.z[i] + 0.5) continue; // behind something taller
      const lying = this.down[i] >= 0, k = lying ? Math.floor(this.fr[i]) : Math.floor(this.fr[i] + this.age[i] * o.fps);
      const left = lying ? 1 - Math.max(0, this.age[i] - this.down[i] - o.rest) / o.fade : Math.min(1, (this.life[i] - this.age[i]) / o.fade);
      g.globalAlpha = Math.max(0, Math.min(1, left));
      g.drawImage(fr[k % fr.length], X, Y);
    }
    g.globalAlpha = 1;
  }
  /** @private */
  kill(i) { const j = --this.n; for (const a of [this.x, this.y, this.z, this.vx, this.vy, this.vz, this.age, this.life, this.ph, this.fr, this.down]) a[i] = a[j]; }
}

export { SpriteParticles };
