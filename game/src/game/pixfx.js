/* (Dec 16) pixfx: one renderer for clouds, haze, smoke and mist, made of single pixels.

   Every particle is one pixel. Its shade comes from its size (0 small … 4 big): big ones white, small ones light grey (RAMP), so
   a cloud is white and dense in the middle and thins out into small grey pixels at its rim, without any transparency inside it.

   Two kinds, by cost:
   - pre-rendered, made once when a scene loads, then only moved as whole sprites (one drawImage each per frame):
       cloudStamp(): a cloud of a few hundred pixels round a few lobes, in a couple of variants whose rim pixels differ
                     (swapping them makes the rim shimmer);
       hazeSheet():  a large, sparse sheet of pixels that tiles, to scroll in layers.
   - live, in real time, from pools of typed arrays (nothing is allocated per frame):
       Emitter:   smoke and the like: pixels born at a point (or in bursts), rising, drifting, swaying, growing and fading;
       GroundFog: a low mist round the camera that drifts on its own and is pushed aside by the player, leaving a wake.
   Live pixels are drawn in batches, one per shade and opacity step (5 x 4), so a frame sets the colour twenty times, not once per
   pixel. drawPix() takes any canvas context, and draws plain black for a mask (Dome's window-light mask, game/effects.js).
   An emitter can take its own ramp (SMOKE_RAMP: a little darker, for smoke against snow).
   (Dec 16) Two in 3D (x, y on the ground, z up; seen at (x, y - z)):
       Smoke3D:  puffs of smoke as soft spheres that grow and thin out, splatted into a small density volume each frame for the
                 GPU fog to march through (game/fog-gl.js); for things that move (Dome's joint and his breath);
       Snowfall: snow round the camera, in the world: each flake falls from a height to the ground and is hidden behind what
                 stands in front of it (a height map), so it stays put when the camera moves.

   Reduced motion: emitters make nothing, the ground fog and the pre-rendered layers stand still (the callers pass RM). */
import { ctx } from '../engine/canvas.js';
import { mk } from '../engine/gfx.js';

const RAMP = ['#c6cdd9', '#d5dbe5', '#e3e8ef', '#f1f4f8', '#ffffff'];   // size 0 (small, grey) … 4 (big, white)
// smoke: the same steps a little darker and cooler, so it still reads against snow and snowy trees (an emitter's `ramp`)
const SMOKE_RAMP = ['#8f98aa', '#a5adbc', '#bcc2ce', '#d3d8e0', '#eceef3'];
const ALPHAS = [0.25, 0.5, 0.75, 1];

// a small seeded random generator (mulberry32): the pre-rendered sprites come out the same every time
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const gauss = r => { let u = 0, v = 0; while (u === 0) u = r(); v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

/* ---------- pre-rendered ---------- */

/* a cloud: n pixels scattered round `lobes` soft centres inside w x h. Each pixel's size falls with its distance from its lobe's
   centre (plus a little noise), so the middle is white and the rim small and grey; where two land on one spot the bigger one shows.
   `variants` sprites share the core; their rim pixels (the outer `rim` share) are scattered anew, for a shimmer when swapped.
   Returns { w, h, frames: [canvas…] } */
function cloudStamp({ w, h, n = Math.round(w * h * 0.7), lobes = 4, seed = 1, variants = 3, rim = 0.35 }) {
  const r0 = rng(seed), L = [];
  for (let i = 0; i < lobes; i++) {
    const rx = w * (0.18 + r0() * 0.14), ry = h * (0.22 + r0() * 0.16);
    L.push({ x: rx + r0() * (w - 2 * rx), y: ry + r0() * (h - 2 * ry), rx, ry });
  }
  const frames = [];
  for (let f = 0; f < variants; f++) {
    const rc = rng(seed * 7919 + 13), rr = rng(seed * 104729 + f * 977 + 5);
    const size = new Int8Array(w * h).fill(-1);
    for (let i = 0; i < n; i++) {
      const l = L[Math.floor(rc() * L.length)], core = rc() > rim, r = core ? rc : rr;
      const gx = gauss(r) * 0.5, gy = gauss(r) * 0.5, x = Math.round(l.x + gx * l.rx), y = Math.round(l.y + gy * l.ry);
      if (core) rr();                                          // keep the rim's stream independent of the core's
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const d = Math.hypot(gx, gy), s = Math.max(0, Math.min(4, Math.round(4.4 - d * 3.2 + (r() - 0.5) * 1.4)));
      const k = y * w + x; if (s > size[k]) size[k] = s;
    }
    const [c, g] = mk(w, h);
    for (let s = 0; s <= 4; s++) { g.fillStyle = RAMP[s]; for (let k = 0; k < w * h; k++) if (size[k] === s) g.fillRect(k % w, (k / w) | 0, 1, 1); }
    frames.push(c);
  }
  return { w, h, frames };
}

/* a haze sheet that tiles: sparse pixels, denser in soft patches (a tileable value noise), mostly small and grey */
function hazeSheet({ w = 160, h = 96, density = 0.05, seed = 3, cell = 24 }) {
  const r = rng(seed), gw = Math.ceil(w / cell), gh = Math.ceil(h / cell), G = new Float32Array(gw * gh).map(() => r());
  const nz = (x, y) => {                                        // tileable: the lattice wraps
    const fx = x / cell, fy = y / cell, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const v = (i, j) => G[((j % gh + gh) % gh) * gw + ((i % gw + gw) % gw)], sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    return (v(x0, y0) * (1 - sx) + v(x0 + 1, y0) * sx) * (1 - sy) + (v(x0, y0 + 1) * (1 - sx) + v(x0 + 1, y0 + 1) * sx) * sy;
  };
  const [c, g] = mk(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = nz(x, y), q = r(); if (q > density * (0.3 + 1.7 * p * p)) continue;
    g.fillStyle = RAMP[Math.min(4, Math.floor(p * 3 + r() * 1.5))]; g.fillRect(x, y, 1, 1);
  }
  return c;
}

/* ---------- live ---------- */

/* the batches: for each of the n pixels, its screen x, y, shade (0..4) and opacity step (0..3); one fillStyle and alpha per batch.
   mono: all black (a mask) */
function drawPix(g, n, X, Y, S, A, mono, ramp = RAMP) {
  if (mono) { g.fillStyle = '#000'; for (let i = 0; i < n; i++) if (A[i] >= 0) g.fillRect(X[i], Y[i], 1, 1); return; }
  const a0 = g.globalAlpha;
  for (let a = 0; a < 4; a++) for (let s = 0; s < 5; s++) {
    let set = false;
    for (let i = 0; i < n; i++) {
      if (A[i] !== a || S[i] !== s) continue;
      if (!set) { g.globalAlpha = a0 * ALPHAS[a]; g.fillStyle = ramp[s]; set = true; }
      g.fillRect(X[i], Y[i], 1, 1);
    }
  }
  g.globalAlpha = a0;
}

/* an emitter: up to max pixels, each born at a point with a little spread, a speed, a life; it rises (vy), drifts (vx, wind),
   sways, slows (drag), spreads out (diffuse: a little random push each frame), changes size (s0 -> s1 over its life: smoke starts
   big and white and thins out small and grey)
   and fades in and out. emit(x, y, k) adds k now; stream(x, y, rate, dt) a steady flow; puff(x, y, k) a burst that spreads. */
class Emitter {
  constructor(o) {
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
  draw(cx, cy, g = ctx, mono = false) {
    this.prep(cx, cy);
    drawPix(g, this.n, this.X, this.Y, this.S, this.A, mono, this.o.ramp || RAMP);
  }
}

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
  draw(cx, cy, g = ctx, k = 1) {
    for (let i = 0; i < this.n; i++) {
      const p = this.patch(this.x[i], this.y[i]) * k;
      this.X[i] = Math.round(this.x[i] - cx); this.Y[i] = Math.round(this.y[i] - cy);
      this.S[i] = this.s[i] + (p > 0.75 ? 1 : 0);
      this.A[i] = p < 0.12 ? -1 : Math.min(3, Math.floor(p * 3.2));
    }
    drawPix(g, this.n, this.X, this.Y, this.S, this.A, false);
  }
}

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

/* (Dec 16) snowfall in the world, round the camera: n flakes, each falling from up to ZTOP px high to the ground, where it is
   gone and a new one starts high up again somewhere in view. Seen at (x, y - z), so the camera moving leaves them where they are;
   kept round the view by wrapping (their number stays the same). heightAt(x, y) (optional): how high what is seen at that pixel
   is; a flake lower than that is behind it and not drawn. A breeze carries them; the player stirs those close by. */
class Snowfall {
  constructor(n = 120, ztop = 96) {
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
  draw(cx, cy, g = ctx, heightAt = null) {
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

export { Emitter, GroundFog, RAMP, SMOKE_RAMP, Smoke3D, Snowfall, cloudStamp, drawPix, hazeSheet, rng };
