/* (Dec 16) volumetric fog and smoke on the graphics card (WebGL2), for the garden.
   Fog and smoke are 3D things: densities that live in the air at a height (z, px above the ground). Every frame, for every game
   pixel, SS x SS rays (16 per pixel) step down through the air in front of what is seen there, adding up density and the light it
   scatters (the moon or the day, the torch, the lanterns, the house's windows), front to back; thick parts hide what is behind
   them, thin parts glow. The 16 samples are then averaged into the game's pixel and cut into a few steps of opacity with a dither
   pattern that sits still on the world (so it stays pixel art and does not crawl when the camera moves).
   - fog (only at night): a noise volume (64^3, tiling, made once) the fog drifts through: low ground fog and higher mist banks;
   - smoke that stays put (the chimney): baked, a plume of fixed shape (bent by the wind, widening as it rises) that the same
     noise volume scrolls up through in puffs; nothing is simulated for it, it loops for ever;
   - smoke that moves with someone (Dome's joint and his breath): live 3D puffs (engine/fx/Smoke3D.js), splatted each frame into
     a small density volume (a slot of SX x SY x SZ voxels, 1 px each) that is sent to the card;
   - a height map of the scene (made once from the map's sprites) says how high the thing seen at each pixel is: fog and smoke
     only count in front of it (low fog round a tree's trunk, nothing over the roof, smoke behind a tree hidden by it);
   - a small wake map (the CPU, each frame) thins the low fog round the player; it closes again slowly.
   Drawn after the night (the Air pass, game/render/walk-passes.js: the map's afterNight), on its own small WebGL canvas that is then copied into the
   game's 2D canvas (it stays on the card). Without WebGL2 nothing happens here: the callers fall back to the pixel versions (engine/fx/).
   The strength of each part can be set in the developer menu (debug/fx-dev.js): fogSet, kept in this browser. */
import { VH, VW, ctx } from '../canvas.js';

const SS = 4;           // oversampling per axis: 16 samples per game pixel
const NZ = 64;          // the noise volume's side (voxels)
const WC = 4;           // the wake map's cell (px)
const MAX_L = 16;       // lights in the shader at once (the nearest to the view)
const SX = 48, SY = 32, SZ = 64, NSLOT = 3; // a live smoke volume (voxels = px), and how many there can be at once

// the torch, as game/effects.js last drew it (on the ground: x, y; z: its height; a: the beam's angle; on: 0/1)
const torch = { on: 0, x: 0, y: 0, z: 10, a: 0 };
// whether the GPU draws the garden's air this frame (set by scenes/garden/atmos.js)
const fogState = { active: () => false };

// (Dec 16) how strong each part is (the developer menu's faders: opacity: of everything, the rest: how thick); kept in this browser
const FOG_DEFAULT = { opacity: 0.8, ground: 0.8, mist: 0.75, smoke: 1 };   // a little lighter than the first try (Dec 16)
const fogSet = { ...FOG_DEFAULT };
try { Object.assign(fogSet, JSON.parse(localStorage.getItem('ke-fog') || '{}')); } catch (e) {}
function saveFogSet() { try { localStorage.setItem('ke-fog', JSON.stringify(fogSet)); } catch (e) {} }

const VS = `#version 300 es
void main(){ vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

const MARCH = `#version 300 es
precision highp float; precision highp sampler3D;
uniform sampler3D uN, uSV; uniform sampler2D uH; uniform sampler2D uW;
uniform vec2 uCam, uView, uOrg, uHSize, uWSize; uniform float uT, uWind; uniform vec2 uDens;
uniform vec4 uTorch; uniform vec3 uTDir; uniform vec3 uAmb;
uniform vec4 uL[${MAX_L}]; uniform vec3 uLC[${MAX_L}]; uniform int uNL;
uniform vec4 uPl; uniform vec3 uPlB0, uPlB1;                 // the chimney's plume: its source (xyz) and strength; its box
uniform int uNV; uniform vec3 uVO[${NSLOT}]; uniform float uVK; // the live smoke volumes: how many, where, how thick
uniform vec3 uAlb;                                            // the smoke's colour
out vec4 o;
const vec3 VSZ = vec3(${SX}., ${SY}., ${SZ}.);
vec3 light(vec3 P) {
  vec3 c = uAmb;
  if (uTorch.w > 0.) {
    vec3 d = P - uTorch.xyz; float r = length(d) + 1e-3, k = dot(d / r, uTDir);
    float cone = smoothstep(.83, .95, k) * (1. - smoothstep(70., 96., r)) / (1. + r * r / 3000.) + max(0., 1. - r / 10.) * .7;
    c += vec3(1., .74, .40) * cone * uTorch.w * 2.6;
  }
  for (int i = 0; i < ${MAX_L}; i++) { if (i >= uNL) break;
    vec3 d = P - uL[i].xyz; float r = length(d), R = uL[i].w; if (r > R) continue;
    float f = 1. - r / R; c += uLC[i] * f * f; }
  return c;
}
float N(vec3 p) { return texture(uN, p).r; }
float ground(vec3 P) {
  float pt = smoothstep(.36, .66, N(vec3((P.x - uT * uWind * .5) / 300., P.y / 210., .31)));
  if (pt <= 0.) return 0.;
  float n = N(vec3((P.x - uT * uWind) / 56., P.y / 42., P.z / 20. + uT * .02));
  float wk = texture(uW, (P.xy - uOrg) / uWSize).r;
  return pt * smoothstep(.30, .62, n) * exp(-P.z / 5.) * (1. - wk) * uDens.x;
}
float mist(vec3 P) {
  float band = smoothstep(16., 28., P.z) * (1. - smoothstep(48., 64., P.z));
  float n = N(vec3((P.x - uT * uWind * 1.6) / 170., P.y / 130., P.z / 80. + .6)) * .7 + N(vec3((P.x - uT * uWind * 2.3) / 46., P.y / 38., P.z / 26. + uT * .03)) * .3;
  return band * smoothstep(.56, .68, n) * uDens.y;
}
// the chimney's plume: bent right by the wind, swaying, widening as it rises; the noise volume scrolls up through it in puffs
float plume(vec3 P) {
  vec3 q = P - uPl.xyz; float u = q.z; if (u < -1. || u > 84.) return 0.;
  float bend = u * (.85 + .15 * sin(uT * .31)) + sin(u * .09 - uT * 1.3) * 1.8 * min(1., u / 10.);
  float r = 2.4 + u * .3, rise = u - uT * 12.;
  float n = N(vec3((q.x - bend) / 13., q.y / 13., rise / 15.) + vec3(.13, .71, .37));
  float n2 = N(vec3((q.x - bend) / 5., q.y / 5., rise / 6.) + vec3(.51, .23, .9));    // finer curls at its edges
  float puff = .5 + .5 * sin(rise * .33 + n * 2.);
  float dd = length(vec2(q.x - bend, q.y * 1.3));
  float shape = 1. - smoothstep(r * .15, r * (.55 + n * .9 + n2 * .5), dd);
  float base = 1. - smoothstep(3., 14., u);                                  // thick right where it leaves the flue
  return shape * max(smoothstep(.36, .62, n * .55 + n2 * .2 + puff * .35), base * .85) * (1. - smoothstep(26., 84., u)) * smoothstep(-1., 2., u) * uPl.w;
}
float vol(vec3 P, int i) {
  vec3 q = P - uVO[i];
  if (any(lessThan(q, vec3(1.))) || any(greaterThan(q, VSZ - 1.))) return 0.;
  return texture(uSV, (q + vec3(float(i) * ${SX}., 0., 0.)) / vec3(${SX * NSLOT}., ${SY}., ${SZ}.)).r * uVK;
}
// the stretch of a pixel's ray (z from za up to zb) that runs through a box; false when it misses or is hidden (h)
bool seg(vec3 b0, vec3 b1, vec2 w, float h, out float za, out float zb) {
  za = 0.; zb = 0.;
  if (w.x < b0.x || w.x > b1.x) return false;
  za = max(max(b0.z, b0.y - w.y), h); zb = min(b1.z, b1.y - w.y); return zb > za;
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 g = vec2(gl_FragCoord.x, uView.y * ${SS}. - gl_FragCoord.y) / ${SS}.;  // game px from the top left
  vec2 w = uCam + g;                                                         // where that is in the map's drawing
  float h = texture(uH, (w - uOrg) / uHSize).r * 255.;                        // how high the thing seen there is
  float j = hash(gl_FragCoord.xy);
  float T = 1.; vec3 C = vec3(0.); float za, zb;
  if (uPl.w > 0. && seg(uPlB0, uPlB1, w, h, za, zb)) {                       // the chimney's smoke: high above everything
    const float dz = 1.;
    for (int i = 0; i < 40; i++) { float z = zb - (float(i) + j) * dz; if (z < za) break;
      vec3 P = vec3(w.x, w.y + z, z); float d = plume(P); if (d < 1e-4) continue;
      float sh = exp(-plume(P + vec3(-2., -3., 4.)) * 3.);
      float a = 1. - exp(-d * dz); C += T * a * light(P) * uAlb * mix(.55, 1.05, sh); T *= 1. - a; }
  }
  if (uDens.y > 0.) {
    const float dzm = 46. / 8.;
    for (int i = 0; i < 8; i++) {                                            // the mist banks: high up, big steps
      float z = 64. - (float(i) + j) * dzm; if (z < h) break;
      vec3 P = vec3(w.x, w.y + z, z); float d = mist(P); if (d < 1e-4) continue;
      float sh = exp(-mist(P + vec3(-7., -16., 12.)) * 60.);                 // the moon behind them: their undersides darker
      float a = 1. - exp(-d * dzm);
      C += T * a * light(P) * mix(.45, 1.08, sh); T *= 1. - a;
    }
  }
  for (int v = 0; v < ${NSLOT}; v++) { if (v >= uNV) break;                  // live smoke: Dome's joint and breath
    if (!seg(uVO[v] + 1., uVO[v] + VSZ - 1., w, h, za, zb)) continue;
    for (int i = 0; i < 48; i++) { float z = zb - (float(i) + j); if (z < za) break;
      vec3 P = vec3(w.x, w.y + z, z); float d = vol(P, v); if (d < 1e-4) continue;
      float sh = exp(-vol(P + vec3(-1.5, -2., 2.5), v) * 1.5);
      float a = 1. - exp(-d); C += T * a * light(P) * uAlb * mix(.6, 1.05, sh); T *= 1. - a; }
  }
  if (uDens.x > 0.) {
    const float dzg = 2.;
    for (int i = 0; i < 8; i++) {                                            // the ground fog: low, small steps
      float z = 16. - (float(i) + j) * dzg; if (z < h) break;
      vec3 P = vec3(w.x, w.y + z, z); float d = ground(P); if (d < 1e-4) continue;
      float a = 1. - exp(-d * dzg);
      C += T * a * light(P) * mix(.72, 1.06, z / 12.); T *= 1. - a; if (T < .02) break;
    }
  }
  o = vec4(C, 1. - T);
}`;

const SIDE = `#version 300 es
precision highp float; precision highp sampler3D;
uniform sampler3D uN; uniform vec2 uView; uniform float uCam, uT, uWind, uK, uFull, uTop; uniform vec3 uCol;
out vec4 o;
float N(vec3 p) { return texture(uN, p).r; }
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 g = vec2(gl_FragCoord.x, uView.y * ${SS}. - gl_FragCoord.y) / ${SS}.;
  float alt = uCam + uView.y - 10. - g.y;                                   // the height this row shows
  float fall = 1. - smoothstep(uFull, uTop, alt);
  if (fall <= 0.) { o = vec4(0.); return; }
  float low = .7 + .6 * exp(-max(alt, 0.) / 30.);                          // densest right on the ground
  float j = hash(gl_FragCoord.xy), T = 1.; vec3 C = vec3(0.);
  for (int i = 0; i < 10; i++) {
    float d = (float(i) + j) * 6.;
    // banks: stretched sideways (wide, flat), with finer wisps in them
    float n = N(vec3((g.x - uT * uWind) / 150., alt / 34., d / 46. + uT * .012)) * .7 + N(vec3((g.x - uT * uWind * 1.8) / 40., alt / 14., d / 16. + .4)) * .3;
    float dens = smoothstep(.46, .72, n) * fall * low * uK * .05;
    if (dens < 1e-4) continue;
    float a = 1. - exp(-dens * 6.);
    C += T * a * uCol * (.82 + .36 * n); T *= 1. - a;
  }
  o = vec4(C, 1. - T);
}`;

const DOWN = `#version 300 es
precision highp float;
uniform sampler2D uHi; uniform vec2 uCam, uView; uniform float uLv, uOp;
out vec4 o;
const float B[16] = float[16](0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5.);
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy); vec4 s = vec4(0.);
  for (int y = 0; y < ${SS}; y++) for (int x = 0; x < ${SS}; x++) s += texelFetch(uHi, p * ${SS} + ivec2(x, y), 0);
  s /= ${SS * SS}.;
  vec2 q = mod(floor(vec2(gl_FragCoord.x, uView.y - gl_FragCoord.y)) + uCam, 4.);   // the dither sits on the world
  float b = (B[int(q.y) * 4 + int(q.x)] + .5) / 16.;
  float a = min(floor(s.a * uOp * uLv + b) / uLv, 1.);
  vec3 c = s.a > 1e-3 ? s.rgb / s.a : vec3(0.);
  c = floor(c * 24. + .5) / 24.;
  o = vec4(c * a, a);
}`;

let gl = null, cv = null, ok = null, P = null, F = null;

function prog(vs, fs) {
  const mkS = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const p = gl.createProgram(); gl.attachShader(p, mkS(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mkS(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, ''); u[name] = gl.getUniformLocation(p, name); }
  return { p, u };
}
function tex(kind, w, h, d, data, linear, wrap) {
  const t = gl.createTexture(); gl.bindTexture(kind, t);
  if (kind === gl.TEXTURE_3D) gl.texImage3D(kind, 0, gl.R8, w, h, d, 0, gl.RED, gl.UNSIGNED_BYTE, data);
  else gl.texImage2D(kind, 0, data === 'rgba' ? gl.RGBA8 : gl.R8, w, h, 0, data === 'rgba' ? gl.RGBA : gl.RED, gl.UNSIGNED_BYTE, data === 'rgba' ? null : data);
  const f = linear ? gl.LINEAR : gl.NEAREST, wr = wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, f);
  gl.texParameteri(kind, gl.TEXTURE_WRAP_S, wr); gl.texParameteri(kind, gl.TEXTURE_WRAP_T, wr); if (kind === gl.TEXTURE_3D) gl.texParameteri(kind, gl.TEXTURE_WRAP_R, wr);
  return t;
}

/* can the fog be drawn here at all? (once) */
function fogInit() {
  if (ok !== null) return ok;
  try {
    cv = document.createElement('canvas'); cv.width = VW; cv.height = VH;
    gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) return (ok = false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    P = { march: prog(VS, MARCH), down: prog(VS, DOWN), side: prog(VS, SIDE) };
    P.vao = gl.createVertexArray();
    P.noise = tex(gl.TEXTURE_3D, NZ, NZ, NZ, noiseVolume(NZ, 2026), true, true);
    P.sv = tex(gl.TEXTURE_3D, SX * NSLOT, SY, SZ, new Uint8Array(SX * NSLOT * SY * SZ), true, false);
    ok = true;
  } catch (e) { console.warn('fog: no WebGL2 fog', e); ok = false; }
  return ok;
}

/* tiling value noise, a few octaves, stretched to 0..255 */
function noiseVolume(n, seed) {
  let s = seed >>> 0; const rnd = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const acc = new Float32Array(n * n * n);
  for (const [f, amp] of [[4, 0.52], [8, 0.27], [16, 0.14], [32, 0.07]]) {
    const L = new Float32Array(f * f * f); for (let i = 0; i < L.length; i++) L[i] = rnd();
    const at = (x, y, z) => L[((z % f) * f + (y % f)) * f + (x % f)];
    const sm = t => t * t * (3 - 2 * t);
    for (let z = 0; z < n; z++) { const gz = z * f / n, iz = Math.floor(gz), tz = sm(gz - iz);
      for (let y = 0; y < n; y++) { const gy = y * f / n, iy = Math.floor(gy), ty = sm(gy - iy);
        for (let x = 0; x < n; x++) { const gx = x * f / n, ix = Math.floor(gx), tx = sm(gx - ix);
          const a = at(ix, iy, iz) + (at(ix + 1, iy, iz) - at(ix, iy, iz)) * tx, b = at(ix, iy + 1, iz) + (at(ix + 1, iy + 1, iz) - at(ix, iy + 1, iz)) * tx;
          const c = at(ix, iy, iz + 1) + (at(ix + 1, iy, iz + 1) - at(ix, iy, iz + 1)) * tx, d = at(ix, iy + 1, iz + 1) + (at(ix + 1, iy + 1, iz + 1) - at(ix, iy + 1, iz + 1)) * tx;
          const e = a + (b - a) * ty, g = c + (d - c) * ty;
          acc[(z * n + y) * n + x] += (e + (g - e) * tz) * amp; } } }
  }
  let lo = Infinity, hi = -Infinity; for (const v of acc) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const out = new Uint8Array(acc.length); for (let i = 0; i < acc.length; i++) out[i] = Math.round((acc[i] - lo) / (hi - lo) * 255);
  return out;
}

/* the scene: its height map (engine/world/HeightMap.js, any kind: made a grid), its lights (engine/gfx/LightSet.js), the chimney
   (plume: {x, y, z} where its smoke comes out, or null). o: { dens: [ground, mist], amb, wind, levels, org }
   (Dec 17) org: [x, y], where the height map's 0, 0 is in the world (default 0, 0; the group photo's full view: its map starts left
   of and above the picture's own 0, 0); the lights, the smoke and the camera stay in world coordinates */
function fogBuild(heights, lights, plume, o = {}) {
  if (!fogInit()) return false;
  if (F) { gl.deleteTexture(F.hTex); gl.deleteTexture(F.wTex); }
  const HM = heights.toGrid(o.mapW || 0, o.mapH || 0, 128), gw = Math.ceil(HM.W / WC), gh = Math.ceil(HM.H / WC);
  const org = o.org || [0, 0];
  F = { W: HM.W, H: HM.H, xOff: -org[0], yOff: HM.yOff - org[1], hTex: tex(gl.TEXTURE_2D, HM.W, HM.H, 0, HM.data, false, false), gw, gh, wake: new Float32Array(gw * gh), wake8: new Uint8Array(gw * gh),
    lights, plume, vols: [], vbuf: new Float32Array(SX * SY * SZ), v8: new Uint8Array(SX * SY * SZ), t: 0, last: 0, fbo: null, hi: null, hw: 0, hh: 0,
    dens: o.dens || [0.26, 0.11], amb: o.amb || [0.44, 0.50, 0.64], wind: o.wind ?? 4, levels: o.levels ?? 6 };
  F.wTex = tex(gl.TEXTURE_2D, gw, gh, 0, F.wake8, true, false);
  return true;
}

/* (Dec 16) the fog's scene (what fogBuild made: its height map, lights, chimney, live smoke slots): fogScene() gives the current one,
   fogUse(s) makes s current (null: none, so that fogBuild makes a new one without deleting the current one's textures). A second
   scene (the group photo, scenes/photo/group-photo.js) keeps its own height map and lights this way, the garden's stays as it is. */
function fogScene() { return F; }
function fogUse(s) { F = s; }

/* live smoke (an engine/fx/Smoke3D.js) into this frame's picture, in a box whose corner is at (ox, oy, oz) (SX x SY x SZ px):
   false when the GPU does not draw this frame (then the caller draws its own fallback) */
function fogVolume(sim, ox, oy, oz) {
  if (!F || !ok || !fogState.active()) return false;
  if (F.vols.length < NSLOT) F.vols.push({ sim, o: [Math.round(ox), Math.round(oy), Math.round(oz)] });
  return true;
}

function wakeStep(dt, pl, still) {
  const k = Math.exp(-dt / 2.4), w = F.wake;
  for (let i = 0; i < w.length; i++) w[i] *= k;
  if (pl) {
    const mv = Math.hypot(pl.vx || 0, pl.vy || 0) > 1, R = mv ? 14 : 12, A = mv ? 0.92 : 0.7;          // a clear bubble round the player, a wider wake when walking
    const gx0 = Math.floor((pl.x + F.xOff - R) / WC), gx1 = Math.ceil((pl.x + F.xOff + R) / WC), gy0 = Math.floor((pl.y + F.yOff - R) / WC), gy1 = Math.ceil((pl.y + F.yOff + R) / WC);
    for (let gy = Math.max(0, gy0); gy <= Math.min(F.gh - 1, gy1); gy++) for (let gx = Math.max(0, gx0); gx <= Math.min(F.gw - 1, gx1); gx++) {
      const d = Math.hypot(gx * WC + WC / 2 - F.xOff - pl.x, gy * WC + WC / 2 - F.yOff - pl.y), v = A * Math.max(0, 1 - d / R);
      const i = gy * F.gw + gx; if (v > w[i]) w[i] = still ? v : w[i] + (v - w[i]) * Math.min(1, dt * 8);
    }
  }
  for (let i = 0; i < w.length; i++) F.wake8[i] = Math.min(255, w[i] * 255) | 0;
  gl.bindTexture(gl.TEXTURE_2D, F.wTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, F.gw, F.gh, gl.RED, gl.UNSIGNED_BYTE, F.wake8);
}

/* each frame, after the night: pl: the player (for the wake); still: reduced motion; m: { fog: the night's fog and lights (else
   day: only the smoke, in daylight), amb: the light everywhere }. Draws nothing when there is nothing in view */
function fogDraw(cx, cy, pl, still, m) {
  if (!F || !ok) return;
  const now = performance.now() / 1000, dt = F.last ? Math.min(0.1, now - F.last) : 0; F.last = now;
  if (!still) F.t += dt;
  const pl0 = F.plume, plOn = pl0 && fogSet.smoke > 0 && pl0.x + 100 > cx && pl0.x - 20 < cx + VW && pl0.y - pl0.z - 90 < cy + VH && pl0.y - pl0.z + 8 > cy;
  const vols = F.vols.splice(0);
  if (!m.fog && !plOn && !vols.length) return;
  const { hw, hh } = bigPicture();
  if (m.fog) wakeStep(dt, pl, still);
  // the live smoke into its slots
  vols.forEach((v, k) => {
    const b = F.vbuf; b.fill(0); v.sim.splat(b, v.o[0], v.o[1], v.o[2], SX, SY, SZ);
    for (let i = 0; i < b.length; i++) F.v8[i] = b[i] >= 1 ? 255 : (b[i] * 255) | 0;
    gl.bindTexture(gl.TEXTURE_3D, P.sv); gl.texSubImage3D(gl.TEXTURE_3D, 0, k * SX, 0, 0, SX, SY, SZ, gl.RED, gl.UNSIGNED_BYTE, F.v8);
  });
  // 1. the air, 16 rays a pixel, into the big picture
  gl.bindFramebuffer(gl.FRAMEBUFFER, HI.fbo); gl.viewport(0, 0, hw, hh); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  const pr = P.march, u = pr.u; gl.useProgram(pr.p); gl.bindVertexArray(P.vao);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, P.noise); gl.uniform1i(u.uN, 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, F.hTex); gl.uniform1i(u.uH, 1);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, F.wTex); gl.uniform1i(u.uW, 2);
  gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_3D, P.sv); gl.uniform1i(u.uSV, 3);
  gl.uniform2f(u.uCam, cx, cy); gl.uniform2f(u.uView, VW, VH); gl.uniform2f(u.uOrg, -F.xOff, -F.yOff);
  gl.uniform2f(u.uHSize, F.W, F.H); gl.uniform2f(u.uWSize, F.gw * WC, F.gh * WC);
  gl.uniform1f(u.uT, F.t); gl.uniform1f(u.uWind, F.wind);
  const k = m.k ?? 1; // this frame's fog strength (1: as built; a scene may thin it out, e.g. the higher you climb)
  gl.uniform2f(u.uDens, m.fog ? F.dens[0] * fogSet.ground * k : 0, m.fog ? F.dens[1] * fogSet.mist * k : 0);
  // lights: the torch, the lanterns and the windows only at night
  const near = m.fog ? F.lights.near(cx, cy, VW, VH).slice(0, MAX_L) : [];
  const la = new Float32Array(MAX_L * 4), lc = new Float32Array(MAX_L * 3); near.forEach((L, i) => { la.set([L.x, L.y, L.z, L.R], i * 4); lc.set(L.col, i * 3); });
  gl.uniform4fv(u.uL, la); gl.uniform3fv(u.uLC, lc); gl.uniform1i(u.uNL, near.length);
  const td = [Math.cos(torch.a), Math.sin(torch.a), -0.1], tl = Math.hypot(...td);
  gl.uniform4f(u.uTorch, torch.x, torch.y, torch.z, m.fog ? torch.on : 0); gl.uniform3f(u.uTDir, td[0] / tl, td[1] / tl, td[2] / tl);
  gl.uniform3fv(u.uAmb, m.amb || F.amb);
  gl.uniform4f(u.uPl, pl0 ? pl0.x : 0, pl0 ? pl0.y : 0, pl0 ? pl0.z : 0, plOn ? 1.1 * fogSet.smoke : 0);
  if (pl0) { gl.uniform3f(u.uPlB0, pl0.x - 14, pl0.y - 16, pl0.z - 1); gl.uniform3f(u.uPlB1, pl0.x + 90, pl0.y + 16, pl0.z + 84); }
  gl.uniform1i(u.uNV, vols.length); const vo = new Float32Array(NSLOT * 3); vols.forEach((v, k) => vo.set(v.o, k * 3)); gl.uniform3fv(u.uVO, vo);
  gl.uniform1f(u.uVK, 1.6 * fogSet.smoke); gl.uniform3f(u.uAlb, ...(m.fog ? [1.45, 1.38, 1.26] : [0.66, 0.68, 0.74])); // smoke: a little lighter than the fog at night, a soft grey by day (it shows against the snow)
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  // 2. down to the game's pixels: averaged, cut into steps, dithered on the world
  downToGame(cx, cy, F.levels);
}

/* (Dec 16) the big picture the rays draw into (SS x the game's pixels), shared by every kind of fog; made again when the view's
   size changes */
const HI = { fbo: null, tex: null, hw: 0, hh: 0 };
function bigPicture() {
  if (cv.width !== VW || cv.height !== VH) { cv.width = VW; cv.height = VH; }
  const hw = VW * SS, hh = VH * SS;
  if (HI.hw !== hw || HI.hh !== hh) {
    if (HI.tex) { gl.deleteTexture(HI.tex); gl.deleteFramebuffer(HI.fbo); }
    HI.tex = tex(gl.TEXTURE_2D, hw, hh, 0, 'rgba', false, false); HI.fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, HI.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, HI.tex, 0); HI.hw = hw; HI.hh = hh;
  }
  return HI;
}
/* the big picture down to the game's pixels (averaged, cut into steps, dithered: the dither sits on the world, cx/cy being where
   the screen's top left is in it), then into the game's canvas, whatever transform it has */
function downToGame(cx, cy, levels) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, VW, VH); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  const d = P.down; gl.useProgram(d.p); gl.bindVertexArray(P.vao);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, HI.tex); gl.uniform1i(d.u.uHi, 0);
  gl.uniform2f(d.u.uCam, cx, cy); gl.uniform2f(d.u.uView, VW, VH); gl.uniform1f(d.u.uLv, levels); gl.uniform1f(d.u.uOp, fogSet.opacity);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(cv, 0, 0); ctx.restore();
}

/* (Dec 16) ground fog seen from the side (the forest's tree climb): the screen's rows are heights (alt), and each pixel's rays go
   into the picture (depth 0 … 60 px) through a layer of mist lying on the ground, drifting with the wind: full strength up to
   `full` px above the ground, none from `top` px. col: the mist's colour (0..1 rgb: the climb's sky, lightened). The same
   noise volume, oversampling, opacity steps, dither and developer-menu faders (Ground fog, Opacity) as the garden's fog.
     fogSide({ cam, full, top, col, k, still })   cam: the height at the screen's bottom edge (+10 px); k: this frame's strength
   False when there is no WebGL2 (the caller may draw something simpler). */
let sideT = 0, sideLast = 0;
function fogSide({ cam, full, top, col, k = 1, still = false }) {
  if (!fogInit()) return false;
  if (cam - 10 > top || k <= 0 || fogSet.ground <= 0) return true;        // nothing of it in view
  const now = performance.now() / 1000, dt = sideLast ? Math.min(0.1, now - sideLast) : 0; sideLast = now; if (!still) sideT += dt;
  const { hw, hh } = bigPicture();
  gl.bindFramebuffer(gl.FRAMEBUFFER, HI.fbo); gl.viewport(0, 0, hw, hh); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  const pr = P.side, u = pr.u; gl.useProgram(pr.p); gl.bindVertexArray(P.vao);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, P.noise); gl.uniform1i(u.uN, 0);
  gl.uniform2f(u.uView, VW, VH); gl.uniform1f(u.uCam, cam); gl.uniform1f(u.uT, sideT); gl.uniform1f(u.uWind, 5);
  gl.uniform1f(u.uK, k * fogSet.ground); gl.uniform1f(u.uFull, full); gl.uniform1f(u.uTop, top); gl.uniform3fv(u.uCol, col);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  downToGame(0, -Math.round(cam), 6);                                       // the dither moves up with the world as you climb
  return true;
}

export { FOG_DEFAULT, SX as FOG_SX, SY as FOG_SY, SZ as FOG_SZ, fogBuild, fogDraw, fogInit, fogScene, fogSet, fogSide, fogState, fogUse, fogVolume, saveFogSet, torch };
