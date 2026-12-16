/* (Dec 16) the opening scene's air. With WebGL2 (nearly everywhere): the volumetric fog on the graphics card (engine/fx/volume-fog.js),
   drawn over the night (the map's afterNight), lit by the moon, the torch, the lanterns and the windows. Without it, this fallback:
   the opening scene's air (the garden at night, until the hens are home: stage < 7): clouds of mist drifting over the
   garden, a fine haze, and a low ground fog that moves out of your way. All made of single pixels (engine/fx/):
   - the clouds and the haze are pre-rendered here, once, when the garden is built, and only moved as whole sprites;
   - the ground fog is live: a fixed pool of pixels round the camera, pushed aside by the player.
   Drawn after everyone and before the night (the AirFallback pass, game/render/walk-passes.js: map.onAir), so the darkness covers them and the torch lights them up.
   Reduced motion: everything stands still. */
import { ctx } from '../../engine/canvas.js';
import { RM } from '../../engine/i18n.js';
import { vnoise } from '../../engine/tilemap.js';
import { story } from '../../game/state.js';
import { p } from '../../game/player.js';
import { GroundFog } from '../../engine/fx/GroundFog.js';
import { cloudStamp, hazeSheet, rng } from '../../engine/fx/pixels.js';
import { fogBuild, fogDraw, fogState } from '../../engine/fx/volume-fog.js';
import { GridHeightMap } from '../../engine/world/HeightMap.js';

const WIND = 4;                                            // px per second, to the right
let A = null;

let GL = false;
/* ents: the map's sprites (for the height map); lights: the map's LightSet (engine/gfx/LightSet.js); plume: where the chimney's
   smoke comes out ({x, y, z}). Returns the height map (engine/world/HeightMap.js: the snow uses it too) */
function buildAtmos(mapW, mapH, ents, lights, plume = null) {
  const HM = GridHeightMap.fromEntities(mapW, mapH, ents);
  GL = fogBuild(HM, lights, plume, { wind: WIND, mapW, mapH });
  fogState.active = () => GL && !story.mg;
  const r = rng(2026);
  // the cloud stamps: a few shapes and sizes, each in three variants (their rims shimmer when swapped)
  const stamps = [[110, 38, 5], [84, 30, 4], [64, 24, 3], [96, 34, 4], [72, 26, 3], [124, 42, 6]]
    .map(([w, h, lobes], i) => cloudStamp({ w, h, lobes, seed: 11 + i * 17, n: Math.round(w * h * 0.75) }));
  // the clouds over the garden: spread over the map's height, each with its own stamp, speed and depth (par: how much it follows
  // the camera; the nearer, the more, and the faster it drifts)
  const clouds = [];
  for (let y = 20, i = 0; y < mapH - 40; y += 70 + r() * 50, i++) {
    const s = stamps[i % stamps.length], par = 0.7 + r() * 0.5;
    clouds.push({ s, x: r() * (mapW + s.w) - s.w / 2, y, par, v: WIND * (0.6 + par * 0.6), ph: r() * 3, a: 0.7 + r() * 0.25 });
  }
  const haze = hazeSheet({ w: 160, h: 96, density: 0.06, seed: 7 });
  // where the ground fog lies thick: soft patches that drift slowly with the wind
  const patch = (x, y) => { const t = A ? A.t : 0, v = vnoise((x - t * WIND * 0.5) / 46 + 4.2, y / 30 + 1.7) * 0.75 + vnoise(x / 15 + 9.1, y / 11 + 3.3) * 0.25; return Math.max(0, (v - 0.25) * 2.4); };
  const fog = new GroundFog({ n: 900, wind: WIND * 0.6, patch, push: 34, R: 16 });
  A = { clouds, haze, fog, mapW, t: 0, last: 0 };
  return HM;
}
const gpu = () => GL;

const on = () => story.stage < 7 && !story.mg;

/* each frame, from the AirFallback pass (game/render/walk-passes.js: the garden's onAir) */
function drawAtmos(cx, cy, VW, VH) {
  if (GL) return;                                        // the GPU fog draws instead (drawAtmosGL)
  if (!A || !on()) { if (A) A.last = 0; return; }
  const now = performance.now() / 1000, dt = A.last ? Math.min(0.1, now - A.last) : 0; A.last = now;
  if (!RM) A.t += dt;
  // the ground fog: low, under the haze and the clouds
  A.fog.step(dt, cx, cy, VW, VH, p, RM);
  A.fog.drawAt(cx, cy);
  // the haze: two layers of the sheet, drifting at different speeds, faint
  const H = A.haze;
  [[0.85, 0.55, 1], [1.1, 0.4, 1.7]].forEach(([par, a, sp], k) => {
    const ox = ((-(cx * par) - A.t * WIND * sp * (k ? 1 : 0.6)) % H.width + H.width) % H.width - H.width;
    const oy = ((-(cy * par) + k * 37) % H.height + H.height) % H.height - H.height;
    ctx.globalAlpha = a;
    for (let y = oy; y < VH; y += H.height) for (let x = ox; x < VW; x += H.width) ctx.drawImage(H, Math.round(x), Math.round(y));
  });
  ctx.globalAlpha = 1;
  // the clouds: drifting right across the garden and round again, swapping variants now and then
  const span = A.mapW + 260;
  for (const c of A.clouds) {
    const wx = ((c.x + A.t * c.v + 130) % span + span) % span - 130;
    const X = Math.round(wx - cx * c.par), Y = Math.round(c.y - cy * c.par);  // par < 1: further away, moves less with the camera
    if (X > VW || X + c.s.w < 0 || Y > VH || Y + c.s.h < 0) continue;
    const f = c.s.frames[Math.floor(A.t * 1.2 + c.ph) % c.s.frames.length];
    ctx.globalAlpha = c.a; ctx.drawImage(f, X, Y); ctx.globalAlpha = 1;
  }
}

/* each frame after the night (the map's afterNight): the GPU's air. At night the fog, lit by the moon, the torch, the lanterns and
   the windows; by day only the smoke, in daylight (dimmer under the gloom). True when the night's fog was drawn */
const NIGHT = [0.44, 0.50, 0.64];
function drawAtmosGL(cx, cy) {
  if (!GL || story.mg) return false;
  const night = on(), gl = story.gloom || 0;
  fogDraw(cx, cy, p, RM, { fog: night, amb: night ? NIGHT : [1 - 0.35 * gl, 1 - 0.33 * gl, 1 - 0.2 * gl] });
  return night;
}

export { buildAtmos, drawAtmos, drawAtmosGL, gpu };
