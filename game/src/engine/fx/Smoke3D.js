/* (Dec 16) smoke in 3D: each puff a soft sphere (radius r0 -> r1 over its life, thinning out as it grows), rising (vz), carried
   by the wind (+x), swaying and spreading. splat() adds them to a density volume (1 px voxels) for the GPU fog. */
class Smoke3D {
  constructor(o) {
    this.o = Object.assign({ max: 160, life: [1.8, 2.8], r0: [0.9, 1.4], r1: [3.6, 5.2], d: [0.55, 0.8], wind: 3, drag: 0.7, diffuse: 4,
      sway: 1.2, swayF: 1.4, lift: 2, fadeIn: 0.12, fadeOut: 0.55 }, o);
    const m = this.o.max, F = () => new Float32Array(m);
    Object.assign(this, { x: F(), y: F(), z: F(), vx: F(), vy: F(), vz: F(), age: F(), life: F(), r0: F(), r1: F(), d: F(), ph: F(), n: 0, last: 0 });
  }
  /* k puffs at (x, y, z) moving v = [vx, vy, vz] (each give or take j = [jx, jy, jz]); dens: how thick (x the emitter's d);
     grow: how big they get (x the emitter's r1) */
  emit(x, y, z, k, v = [0, 0, 6], j = [1.5, 1, 1.5], dens = 1, grow = 1) {
    const o = this.o, R = a => a[0] + Math.random() * (a[1] - a[0]), J = s => (Math.random() - 0.5) * 2 * s;
    for (let q = 0; q < k && this.n < o.max; q++) {
      const i = this.n++;
      this.x[i] = x + J(0.6); this.y[i] = y + J(0.6); this.z[i] = z + J(0.4);
      this.vx[i] = v[0] + J(j[0]); this.vy[i] = v[1] + J(j[1]); this.vz[i] = v[2] + J(j[2]);
      this.age[i] = 0; this.life[i] = R(o.life); this.r0[i] = R(o.r0); this.r1[i] = R(o.r1) * grow; this.d[i] = R(o.d) * dens; this.ph[i] = Math.random() * 6.28;
    }
  }
  tick() { const now = performance.now() / 1000, dt = this.last ? Math.min(0.1, now - this.last) : 0; this.last = now; return dt; }
  step(dt) {
    const o = this.o, dr = Math.max(0, 1 - o.drag * dt), k = o.diffuse * Math.sqrt(dt) * 2;
    for (let i = 0; i < this.n; i++) {
      this.age[i] += dt;
      if (this.age[i] >= this.life[i]) { const j = --this.n; for (const a of [this.x, this.y, this.z, this.vx, this.vy, this.vz, this.age, this.life, this.r0, this.r1, this.d, this.ph]) a[i] = a[j]; i--; continue; }
      this.vx[i] = this.vx[i] * dr + o.wind * dt + (Math.random() - 0.5) * k; this.vy[i] = this.vy[i] * dr + (Math.random() - 0.5) * k * 0.6;
      this.vz[i] = this.vz[i] * dr + o.lift * dt + (Math.random() - 0.5) * k * 0.5;
      this.x[i] += (this.vx[i] + Math.sin(this.age[i] * o.swayF + this.ph[i]) * o.sway) * dt; this.y[i] += this.vy[i] * dt; this.z[i] += this.vz[i] * dt;
    }
  }
  /* add the puffs to buf (SX x SY x SZ floats, x fastest), whose voxel (0, 0, 0) is at (ox, oy, oz) */
  splat(buf, ox, oy, oz, SX, SY, SZ) {
    const o = this.o;
    for (let i = 0; i < this.n; i++) {
      const f = this.age[i] / this.life[i], fade = Math.min(f / o.fadeIn, (1 - f) / o.fadeOut, 1); if (fade <= 0.02) continue;
      const r = this.r0[i] + (this.r1[i] - this.r0[i]) * Math.sqrt(f), dens = this.d[i] * fade * Math.pow(this.r0[i] / r, 0.8);
      const px = this.x[i] - ox, py = this.y[i] - oy, pz = this.z[i] - oz, r2 = r * r;
      const x0 = Math.max(1, Math.floor(px - r)), x1 = Math.min(SX - 2, Math.ceil(px + r)), y0 = Math.max(1, Math.floor(py - r)), y1 = Math.min(SY - 2, Math.ceil(py + r)), z0 = Math.max(1, Math.floor(pz - r)), z1 = Math.min(SZ - 2, Math.ceil(pz + r));
      for (let z = z0; z <= z1; z++) { const dz = z + 0.5 - pz;
        for (let y = y0; y <= y1; y++) { const dy = y + 0.5 - py, dyz = dy * dy + dz * dz; if (dyz > r2) continue; const row = (z * SY + y) * SX;
          for (let x = x0; x <= x1; x++) { const dx = x + 0.5 - px, q = 1 - (dx * dx + dyz) / r2; if (q > 0) buf[row + x] += dens * q * q; } } }
    }
  }
}


export { Smoke3D };
