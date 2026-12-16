/* (Dec 16) Single-pixel particles: the shared look and tools of engine/fx (moved from game/pixfx.js in step 2).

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
                 GPU fog to march through (engine/fx/volume-fog.js); for things that move (Dome's joint and his breath);
       Snowfall: snow round the camera, in the world: each flake falls from a height to the ground and is hidden behind what
                 stands in front of it (a height map), so it stays put when the camera moves.

   Reduced motion: emitters make nothing, the ground fog and the pre-rendered layers stand still (the callers pass RM).

   Files: pixels.js (this: the shades, random numbers, the pre-rendered stamps, drawPix), Emitter.js, GroundFog.js, Smoke3D.js,
   Snowfall.js, SpriteParticles.js; ParticleEffect.js is the contract a scene's particle effects follow. */
import { mk } from '../gfx.js';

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


export { ALPHAS, RAMP, SMOKE_RAMP, cloudStamp, drawPix, gauss, hazeSheet, rng };
