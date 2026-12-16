/* Gloom, fog, the rainbow, snowfall, the phone, the flashlight and the other screen effects. */
import { T, VH, VW, ctx } from '../engine/canvas.js';
import { mk } from '../engine/gfx.js';
import { MW, actors, cur, ents } from '../engine/tilemap.js';
import { stickAng, stk } from '../engine/touch.js';
import { NOTE_COL, ROOST_TOP, TRAIN_W } from '../scenes/garden/sprites.js';
import { RM } from '../engine/i18n.js';
import { SCENES } from '../data/dialogue.js';
import { story } from './state.js';
import { lowAt, ovOpen, p } from './player.js';
import { menuOpen } from './ui/menu.js';
import { actorPose } from './draw.js';
import { dlg } from './dialog.js';
import { train } from '../scenes/garden/map.js';
import { torch } from '../engine/fx/volume-fog.js';
import { Snowfall } from '../engine/fx/Snowfall.js';
import { FLAT } from '../engine/world/HeightMap.js';
import { NO_LIGHTS } from '../engine/gfx/LightSet.js';

/* ---------- gloom, fog and the rainbow ---------- */
let RBC = null;
// the rainbow is fixed in the WORLD: it spans the whole garden map (its feet sit on the left and right map edges)
// and stands on the ground just below the hen pen, so it never moves with the player or the camera
const RB_BW = 6, RB_FOOT = ROOST_TOP + 34;
function rainbowCanvas() {
  if (RBC && RBC.width === MW * T) return RBC;
  const RB_R = MW * T / 2, W = MW * T, H = Math.ceil(RB_R) + 2, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), im = g.createImageData(W, H);
  const cols = NOTE_COL.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = (RB_R - Math.hypot(x + 0.5 - W / 2, y + 0.5 - H)) / RB_BW; if (k < 0 || k >= 7) continue;
    const o = (y * W + x) * 4, col = cols[Math.floor(k)]; im.data[o] = col[0]; im.data[o + 1] = col[1]; im.data[o + 2] = col[2]; im.data[o + 3] = 255;
  }
  g.putImageData(im, 0, 0); RBC = c; return c;
}
/* ---------- light snowfall: drifts with a breeze, gets stirred when the player starts walking or turns ---------- */
const SNOW = { f: [], n: 0, w: 0, h: 0, t: 0, last: 0, was: false, key: '', cd: 0 };
function snowInit() {
  SNOW.w = VW; SNOW.h = VH; SNOW.f.length = 0;
  const n = Math.max(26, Math.min(80, Math.round(VW * VH / (RM ? 2200 : 1100)))); SNOW.n = n;
  for (let i = 0; i < n; i++) {
    const z = 0.35 + 0.65 * Math.random();
    SNOW.f.push({ x: Math.random() * VW, y: Math.random() * VH, z, vx: 0, vy: 0, fall: (RM ? 5 : 8) + 14 * z, ph: Math.random() * 6.28, fr: 0.6 + Math.random() * 1.3, sw: 1.5 + 3 * Math.random(), big: z > 0.88 });
  }
}
function snowKick(dx, dy) {
  for (const f of SNOW.f) { const r = 0.5 + Math.random() * 0.9; f.vx += dx * (16 + 14 * Math.random()) * f.z * r; f.vy += dy * (8 + 8 * Math.random()) * f.z + (Math.random() - 0.5) * 10 * f.z; }
}
/* (Dec 16) camX, camY: the minigame's camera, if it has one: the flakes then stay where they are in its world when it moves
   (they are shifted back by how far it moved) instead of sliding along with the screen */
function drawSnow(camX = null, camY = null) {
  const now = performance.now(), dt = Math.min(0.05, Math.max(0, (now - (SNOW.last || now)) / 1000)); SNOW.last = now;
  if (SNOW.w !== VW || SNOW.h !== VH) snowInit();
  const cam = camX !== null;
  if (cam) { const dx = SNOW.camX == null ? 0 : camX - SNOW.camX, dy = SNOW.camY == null ? 0 : (camY || 0) - SNOW.camY; SNOW.camX = camX; SNOW.camY = camY || 0;
    if (Math.abs(dx) < 80 && Math.abs(dy) < 80) for (const f of SNOW.f) { f.x -= dx; f.y -= dy; } }
  else SNOW.camX = SNOW.camY = null;
  SNOW.t += dt; SNOW.cd = Math.max(0, SNOW.cd - dt);
  const live = !(menuOpen || ovOpen), mv = live && !RM && !!p.moving, vx = mv && !cam ? (p.vx || 0) : 0, vy = mv && !cam ? (p.vy || 0) : 0;
  const key = mv ? Math.sign(Math.round(vx)) + ',' + Math.sign(Math.round(vy)) : '';
  if (mv && (!SNOW.was || key !== SNOW.key) && SNOW.cd <= 0) { snowKick(vx ? -Math.sign(vx) : (Math.random() < 0.5 ? -0.5 : 0.5), vy ? -Math.sign(vy) * 0.6 : 0); SNOW.cd = 0.25; }
  SNOW.was = mv; SNOW.key = key;
  const breeze = RM ? 0 : Math.sin(SNOW.t * 0.35) * 3.2 + Math.sin(SNOW.t * 0.13 + 1) * 2.4 + 1.5;
  const k = Math.min(1, dt * 1.7);
  ctx.fillStyle = '#f6f9ff';
  for (const f of SNOW.f) {
    const tx = (breeze - vx * 0.3) * f.z, ty = -vy * 0.12 * f.z;
    f.vx += (tx - f.vx) * k; f.vy += (ty - f.vy) * k;
    f.x += (f.vx + (RM ? 0 : Math.sin(SNOW.t * f.fr + f.ph) * f.sw)) * dt; f.y += (f.fall + f.vy) * dt;
    if (f.y > VH + 2) { f.y = -2; f.x = Math.random() * VW; } else if (f.y < -4) f.y = VH + 1;
    if (f.x < -3) f.x += VW + 6; else if (f.x > VW + 3) f.x -= VW + 6;
    ctx.globalAlpha = 0.5 + 0.45 * f.z; const s = f.big ? 2 : 1;
    ctx.fillRect(Math.round(f.x), Math.round(f.y), s, s);
  }
  ctx.globalAlpha = 1;
}
/* (Dec 16) the walking scenes' snow, in the world (engine/fx/Snowfall.js): each flake falls from a height to the ground, stays put
   when the camera moves, and is hidden behind what stands in front of it where the map has a height map (the garden: map.heights) */
let SNOWF = null, snowCam = null, snowLast = 0;
function drawSnowWorld(cx, cy) {
  const n = Math.max(30, Math.min(96, Math.round(VW * VH / (RM ? 1800 : 900))));
  if (!SNOWF || SNOWF.N !== n) SNOWF = new Snowfall(n);
  if (snowCam && (Math.abs(cx - snowCam[0]) > 160 || Math.abs(cy - snowCam[1]) > 160)) SNOWF.ready = false; // a new place: snow all over it at once
  snowCam = [cx, cy];
  const now = performance.now(), dt = Math.min(0.05, Math.max(0, (now - (snowLast || now)) / 1000)); snowLast = now;
  SNOWF.step(menuOpen || ovOpen ? 0 : dt, cx, cy, VW, VH, p, RM);
  SNOWF.drawAt(cx, cy, ctx, cur.heights && cur.heights !== FLAT ? (x, y) => cur.heights.at(x, y) : null);
}
/* Ari's call: a little smartphone next to the player's head is where her speech bubbles come from (Nov 10) */
const callOn = () => dlg.open && dlg.lines === SCENES.phone;
const callPos = () => ({ x: Math.round(p.x) + 13, y: Math.round(p.y) - 34 }); // the phone's top centre (world px)
function drawCallPhone(cx, cy) {
  if (!callOn()) return;
  const l = dlg.lines[dlg.i], ari = l && l.who === 'ariV', talking = ari && dlg.shown < (dlg.full || '').length;
  const q = callPos(), buzz = talking && !RM ? Math.round(Math.sin(story.t * 6) * 0.8) : 0, /* a gentle rock (about once a second), not a shake */ x = q.x - 4 - cx + buzz, y = q.y - cy;
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x + 1, y + 14, 8, 1);
  ctx.fillStyle = '#1e1b2c'; ctx.fillRect(x, y + 1, 9, 13); ctx.fillRect(x + 1, y, 7, 15);           // body, rounded
  ctx.fillStyle = '#4b4860'; ctx.fillRect(x + 1, y + 1, 7, 1);                                          // top edge highlight
  ctx.fillStyle = ari ? '#7ec8ff' : '#4f7fa8'; ctx.fillRect(x + 1, y + 2, 7, 10);                       // screen (bright while Ari talks)
  ctx.fillStyle = '#fff6e6'; ctx.fillRect(x + 3, y + 4, 3, 2); ctx.fillRect(x + 2, y + 6, 5, 2);         // the caller (a tiny head and shoulders)
  ctx.fillStyle = '#5fcf7a'; ctx.fillRect(x + 3, y + 9, 3, 2);                                          // the green call button
  ctx.fillStyle = '#6a6780'; ctx.fillRect(x + 3, y + 13, 3, 1);                                         // home button
  if (talking && !RM) { const k = Math.floor(story.t * 4) % 3; ctx.fillStyle = '#fff6e6';                // ringing arcs
    for (let i = 0; i <= k; i++) { const o = 3 + i * 3; ctx.fillRect(x + 9 + o, y + 4 - i, 1, 1); ctx.fillRect(x + 10 + o, y + 5 - i, 1, 3 + i * 2); ctx.fillRect(x + 9 + o, y + 8 + i, 1, 1); } }
}
/* the dark beginning (Nov 30): in the garden until the map stage the night is dark and the player carries a flashlight.
   Game-style beam: a clear round shape (a cone ending in a round spot) that is evenly bright, with a crisp pixel edge and a thin
   warm rim; a small crisp halo keeps the player visible. Everything outside stays visible, just darker. The torch is behind the
   player when facing up. After stepping off the train the flashlight clicks on and flickers twice. */
let flCv = null, flG = null, flM = null, flMG = null, flM2 = null, flMG2 = null, flA = null, flSeen = false, flOnAt = -1, flClick = false;
const FL_DIR = { r: 0, d: Math.PI / 2, l: Math.PI, u: -Math.PI / 2 };
const FL_SOFT = 5;          // (Dec 15) how soft the torch's edges are: the beam is drawn this many times smaller, then scaled up smoothly
const FL_WARM = '#ffb845';  // the cosy yellow of the torch's light (and the lanterns', drawLampGlow)
function darkStart() { return cur.name === 'garden' && story.stage < 7 && !story.mg; }
const FL_FLICK = [[0.03, 0.07], [0.13, 0.16], [0.24, 0.4], [0.45, 0.48], [0.56, Infinity]]; // when the beam is on, in s after it is switched on
function flBeamOn() {
  const A = story.arr, hidden = A.phase < 8 && (A.phase < 3 || train.x + TRAIN_W > p.x - 12); // the Stadtbahn still in front of the player (as in update.js)
  if (p.hide || hidden) { flSeen = false; return false; }
  if (!flSeen) { flSeen = true; flOnAt = A.phase < 8 ? story.t + 0.35 : story.t; flClick = A.phase < 8; } // once the train has passed: a moment in the dark, then on
  const k = story.t - flOnAt; if (k < 0) return false;
  if (flClick) flClick = false; // (Dec 15) no click sound any more when the player gets off the train and the torch comes on
  if (RM) return true; // reduced motion: no flicker, just on
  return FL_FLICK.some(([a, b]) => k > a && k < b); // it flickers a few times as it comes on, then stays on
}
/* (Dec 15) shadows in the torch's light: lightweight projected sprite shadows. Every object within the beam's reach casts its own
   silhouette (a black copy of its sprite, cached) laid down on the ground away from the torch: one drawImage with an affine
   transform that keeps its foot in place and its width on the ground where it stands (along x: a fence's shadow stays on the
   fence's line and only shears, it doesn't turn), and lays its height flat along the light's direction (longer the further it
   is from the torch). Things whose sprite is not one upright object (a fence run seen from the side) list their upright parts
   in e.shadows ({ spr, x, top, base, cx } each), which cast instead. The characters (hens, the cat, Dome, visitors) cast their
   picture of this frame the same way (game/draw.js actorPose); not the hens you carry, and not you (you hold the torch). The objects' own silhouettes are then cut out again (the lit side stays lit, the shadows
   fall on the ground), the layer is masked by the beam's soft shape (only where the torch shines) and added to the night.
   Per frame: a handful of small drawImage calls and a few full-screen composites, like the beam itself.
   lx, ly: the torch on the ground (screen px); ca, sa: the beam's direction; S: the beam masks' scale (FL_SOFT) */
const SH_REACH = 110, SH_A = 0.5, SH_COL = 'rgb(8,6,26)';
const silCache = new WeakMap();
function silhouette(spr) {
  let s = silCache.get(spr); if (s) return s;
  [s] = mk(spr.width, spr.height); const g = s.getContext('2d'); g.drawImage(spr, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#000'; g.fillRect(0, 0, s.width, s.height);
  silCache.set(spr, s); return s;
}
let shCv = null, shG = null;
function beamShadows(cx, cy, lx, ly, ca, sa, S) {
  if (!shCv || shCv.width !== VW || shCv.height !== VH) [shCv, shG] = mk(VW, VH);
  shG.setTransform(1, 0, 0, 1, 0, 0); shG.globalCompositeOperation = 'source-over'; shG.clearRect(0, 0, VW, VH);
  const near = [];
  const cast = (o, fx0, fy0, dx, dy, dist) => {
    const spr = o.spr, pad = spr.pad || 0, fx = o.cx - o.x + pad, fy = Math.min(spr.height, o.base - o.top + pad); if (fy < 2) return;
    const Dx = dx / dist, Dy = dy / dist, k = Math.max(3, Math.min(90, fy * dist / 40)) / fy; // the shadow's length per pixel of height
    shG.setTransform(1, 0, -k * Dx, -k * Dy, fx0 - fx + fy * k * Dx, fy0 + fy * k * Dy);   // width stays along x, height along the light
    shG.drawImage(silhouette(spr), 0, 0, spr.width, fy, 0, 0, spr.width, fy);
  };
  for (const e of ents) {
    if (e.hidden || !e.spr || e.kind === 'decal') continue;
    const fx0 = e.cx - cx, fy0 = e.base - cy, dx = fx0 - lx, dy = fy0 - ly, dist = Math.hypot(dx, dy);
    if (dist > SH_REACH + e.w + e.h || e.x - cx > VW || e.x - cx + e.w < 0 || e.top - cy > VH || e.base - cy < -SH_REACH) continue;
    near.push(e);
    for (const o of e.shadows || [e]) {
      const ox = o.cx - cx, oy = o.base - cy, odx = ox - lx, ody = oy - ly, od = Math.hypot(odx, ody);
      if (od > SH_REACH || od < 3 || (odx * ca + ody * sa) / od < 0.2 && od > 16) continue; // out of reach, or behind the torch
      cast(o, ox, oy, odx, ody, od);
    }
  }
  for (const n of actors) {
    if (n.hidden || n.gone || n.st === 'carried') continue;
    const P = actorPose(n); if (!P || !P.spr) continue;
    const pd = P.spr.pad || 0, o = { spr: P.spr, x: P.x + pd, top: P.y + pd, base: Math.round(P.fy), cx: P.fx, w: P.spr.width }; // P.x, P.y: the canvas's corner (actors are drawn without the pad offset)
    const ox = o.cx - cx, oy = o.base - cy, odx = ox - lx, ody = oy - ly, od = Math.hypot(odx, ody);
    if (od > SH_REACH + 16 || o.x - cx > VW || o.x - cx + o.w < 0) continue;
    near.push(o);
    if (od < 3 || od > SH_REACH || (odx * ca + ody * sa) / od < 0.2 && od > 16) continue;
    cast(o, ox, oy, odx, ody, od);
  }
  if (!near.length) return;
  shG.setTransform(1, 0, 0, 1, 0, 0); shG.globalCompositeOperation = 'destination-out';
  for (const e of near) { const pad = e.spr.pad || 0; shG.drawImage(silhouette(e.spr), Math.round(e.x - cx) - pad, Math.round(e.top - cy) - pad); }
  shG.globalCompositeOperation = 'destination-in'; shG.imageSmoothingEnabled = true; shG.drawImage(flM, 0, 0, flM.width * S, flM.height * S); shG.imageSmoothingEnabled = false;
  shG.globalCompositeOperation = 'source-in'; shG.fillStyle = SH_COL; shG.fillRect(0, 0, VW, VH); shG.globalCompositeOperation = 'source-over';
  flG.globalAlpha = SH_A; flG.drawImage(shCv, 0, 0); flG.globalAlpha = 1;
}
/* the flashlight is on and done flickering (ui/hints.js waits for it with the first hint) */
const flSteady = () => flSeen && flOnAt >= 0 && story.t - flOnAt > FL_FLICK[FL_FLICK.length - 1][0] + 0.5;
function drawFlashlight(cx, cy) {
  if (!flCv || flCv.width !== VW || flCv.height !== VH) { [flCv, flG] = mk(VW, VH); [flM, flMG] = mk(VW, VH); [flM2, flMG2] = mk(VW, VH); }
  // the beam follows where the player moves: the joystick's exact angle on phones, the movement direction (diagonals too) on keys
  const mv = Math.hypot(p.vx || 0, p.vy || 0) > 1, want = stickAng !== null && stk ? stickAng : mv ? Math.atan2(p.vy, p.vx) : (flA ?? FL_DIR[p.dir] ?? Math.PI / 2);
  if (flA === null) flA = want; else { let d = want - flA; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; flA += d * 0.25; }
  const on = flBeamOn();
  torch.on = on ? 1 : 0; torch.a = flA; torch.x = p.x + Math.cos(flA) * 5; torch.y = p.y + Math.sin(flA) * 4; torch.z = 10 + (p.z || 0); // (Dec 16) for the fog (engine/fx/volume-fog.js)
  const px0 = p.x - cx, py0 = p.y - (p.z || 0) - cy - 10, ca = Math.cos(flA), sa = Math.sin(flA), hx = px0 + ca * 5, hy = py0 + 1 + sa * 4, bx = hx + ca * 2, by = hy + sa * 2; // the cone comes out of the torch's lamp; it rises with the player when he jumps (p.z, Dec 3)
  /* (Dec 15) a soft, warm light instead of the crisp pixel beam: the beam (a cone ending in a round spot, a little spill
     round the torch) is drawn at 1/FL_SOFT of the size and scaled up smoothly, which blurs its edges; that soft shape
     takes the night away (a dimmer outer part, a brighter core) and tints what it lights a cosy yellow. The lanterns at
     the stairs fade the night out the same way. */
  const S = FL_SOFT, sw = Math.ceil(VW / S) + 2, sh = Math.ceil(VH / S) + 2;
  if (flM.width !== sw || flM.height !== sh) { flM.width = flM2.width = sw; flM.height = flM2.height = sh; }
  const shape = (m, halo, w0, D, R) => {
    m.setTransform(1, 0, 0, 1, 0, 0); m.globalCompositeOperation = 'source-over'; m.clearRect(0, 0, sw, sh);
    m.setTransform(1 / S, 0, 0, 1 / S, 0, 0); m.fillStyle = '#fff';
    if (on && halo) { m.beginPath(); m.arc(bx, by, halo, 0, Math.PI * 2); m.fill(); } // a little spill of light round the torch
    if (on) { const Cx = hx + ca * D, Cy = hy + sa * D;
      m.beginPath(); m.moveTo(bx - sa * w0, by + ca * w0); m.lineTo(Cx - sa * R, Cy + ca * R); m.lineTo(Cx + sa * R, Cy - ca * R); m.lineTo(bx + sa * w0, by - ca * w0); m.closePath(); m.fill();
      m.beginPath(); m.arc(Cx, Cy, R, 0, Math.PI * 2); m.fill(); }
    // things in front of the player block the light: the train stays in the night
    if (train && !train.hidden && train.spr) { m.globalCompositeOperation = 'destination-out'; m.drawImage(train.spr, Math.round(train.x - cx) - train.spr.pad, Math.round(train.top - cy) - train.spr.pad); m.globalCompositeOperation = 'source-over'; }
    m.setTransform(1, 0, 0, 1, 0, 0);
  };
  shape(flMG, 9, 2, 70, 32); shape(flMG2, 0, 1, 62, 18); // the whole beam, and its bright core
  // the night, with the beam taken out of it: the outer part lets 70 % through, the core all of it
  flG.globalCompositeOperation = 'source-over'; flG.clearRect(0, 0, VW, VH); flG.fillStyle = 'rgba(8,6,26,.6)'; flG.fillRect(0, 0, VW, VH);
  flG.imageSmoothingEnabled = true; flG.globalCompositeOperation = 'destination-out';
  flG.globalAlpha = 0.7; flG.drawImage(flM, 0, 0, sw * S, sh * S);
  flG.globalAlpha = 1; flG.drawImage(flM2, 0, 0, sw * S, sh * S);
  // the lanterns at the stairs: the night fades out softly round their glass
  for (const L of lightsOf().kind('lantern')) { const x = L.sx - cx, y = L.sy - cy; if (x < -LAMP_R || x > VW + LAMP_R || y < -LAMP_R || y > VH + LAMP_R) continue;
    const gr = flG.createRadialGradient(x, y, 0, x, y, LAMP_R); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.35, 'rgba(0,0,0,.75)'); gr.addColorStop(0.7, 'rgba(0,0,0,.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    flG.fillStyle = gr; flG.fillRect(x - LAMP_R, y - LAMP_R, LAMP_R * 2, LAMP_R * 2); }
  // (Dec 16) ...a little round a cigarette's glowing tip (Dome's joint: game/objects/components/Smoking.js)
  for (const L of lightsOf().kind('ember')) { const x = L.sx - cx, y = L.sy - cy, R = L.R; if (!(R > 0) || x < -R || x > VW + R || y < -R || y > VH + R) continue;
    const gr = flG.createRadialGradient(x, y, 0, x, y, R); gr.addColorStop(0, 'rgba(0,0,0,' + 0.6 * L.a + ')'); gr.addColorStop(0.4, 'rgba(0,0,0,' + 0.25 * L.a + ')'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    flG.fillStyle = gr; flG.fillRect(x - R, y - R, R * 2, R * 2); }
  // (Dec 15) ...and round the house's lit windows, in the windows' own shape (not on Dome in front of them: windowLight)
  { const wl = windowLight(cx, cy); if (wl) { flG.globalAlpha = 0.85; flG.drawImage(wl.glow, 0, 0); flG.globalAlpha = 1; } }
  flG.globalCompositeOperation = 'source-over'; flG.imageSmoothingEnabled = false;
  if (on) beamShadows(cx, cy, p.x - cx + ca * 5, p.y - cy, ca, sa, S); // (Dec 15) what the torch lights casts a shadow
  ctx.drawImage(flCv, 0, 0);
  // the warm yellow of the torch's light over what it lights (the same soft shape, tinted)
  if (on) {
    flMG.globalCompositeOperation = 'source-in'; flMG.fillStyle = FL_WARM; flMG.fillRect(0, 0, sw, sh); flMG.globalCompositeOperation = 'source-over';
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.globalAlpha = 0.24; ctx.drawImage(flM, 0, 0, sw * S, sh * S); ctx.restore();
  }
  drawLampGlow(cx, cy, 1.3); // the lanterns' warm glow over their pools of light
  emberGlow(cx, cy);         // (Dec 16) and a cigarette tip's faint red glow
  if (on && !(Math.sin(flA) < 0 && Math.abs(Math.cos(flA)) < 0.45)) { /* hidden only when the beam points (nearly) straight up: then the torch is behind the player */
    // the torch, pixel by pixel; (Dec 16) not where something in front of the player covers it (a tree, a fence, a hen...)
    const tx = Math.round(hx), ty = Math.round(hy), fr = torchFront(), dot = (x, y, col) => { if (!coveredAt(fr, x + cx, y + cy)) { ctx.fillStyle = col; ctx.fillRect(x, y, 1, 1); } };
    for (let yy = -1; yy <= 1; yy++) for (let xx = -1; xx <= 1; xx++) dot(tx + xx, ty + yy, '#3a3a48');
    dot(Math.round(tx + ca * 2), Math.round(ty + sa * 2), '#fff6c0');
  }
}
/* (Dec 15) the lanterns at the stairs are on whenever the garden is dark (until the rainbow): a warm glow round each and the
   glass shining. In the night with the flashlight they also cut a pool of light out of the dark (drawFlashlight); later,
   under the lighter gloom, the glow is a little stronger so they still read as lit. k: the glow's strength */
const lampsOn = () => cur.name === 'garden' && story.stage < 11 && !story.mg;
// (Dec 16) the current map's lights (engine/gfx/LightSet.js: its lanterns, its windows); none where it has none
const lightsOf = () => (cur && cur.lights) || NO_LIGHTS;
const LAMP_R = 34; // how far a lantern's light reaches (px), centred on its glass, fading out to nothing
/* (Dec 15) the light of the house's windows on screen, for this frame: their glows (white, by alpha) and their panes, each on a layer
   of its own, with the silhouettes of the actors that stand in front of a window cut out of both (Dome: actors with a glowMask), so
   the windows' light leaves them as they are. null when no window is on screen */
let WL = null;
function windowLight(cx, cy) {
  if (cur.name !== 'garden' || !lightsOf().kind('window').length) return null;
  if (!WL || WL.glow.width !== VW || WL.glow.height !== VH) { const [a, ag] = mk(VW, VH), [b, bg] = mk(VW, VH), [c, cg] = mk(VW, VH); WL = { glow: a, gg: ag, panes: b, pg: bg, warm: c, wg: cg }; }
  if (WL.t === story.t && WL.cx === cx && WL.cy === cy) return WL.on ? WL : null;
  WL.t = story.t; WL.cx = cx; WL.cy = cy; WL.on = false;
  WL.gg.clearRect(0, 0, VW, VH); WL.pg.clearRect(0, 0, VW, VH);
  for (const { rect: W } of lightsOf().kind('window')) {
    const x = Math.round(W.x - cx), y = Math.round(W.y - cy); if (x - W.R > VW || y - W.R > VH || x + W.w + W.R < 0 || y + W.h + W.R < 0) continue;
    WL.gg.drawImage(W.glow, x - W.R, y - W.R); WL.pg.drawImage(W.panes, x, y); WL.on = true;
  }
  if (!WL.on) return null;
  for (const g of [WL.gg, WL.pg]) { g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; for (const n of actors) if (n.glowMask) n.glowMask(g, cx, cy); g.globalCompositeOperation = 'source-over'; }
  return WL;
}
function drawLampGlow(cx, cy, k) {
  // (Dec 15) the house's yellow-white windows glow the same way: a warm glow in the window's shape (a rounded rectangle fading out
  // like a lantern's), and the panes shining; not on Dome in front of them (windowLight)
  const wl = windowLight(cx, cy);
  if (wl) {
    wl.wg.globalCompositeOperation = 'copy'; wl.wg.drawImage(wl.glow, 0, 0); wl.wg.globalCompositeOperation = 'source-in'; wl.wg.fillStyle = 'rgb(255,192,74)'; wl.wg.fillRect(0, 0, VW, VH); wl.wg.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = Math.min(1, (0.3 + (RM ? 0 : 0.03 * Math.sin(story.t * 3))) * k); ctx.drawImage(wl.warm, 0, 0);
    ctx.globalAlpha = 0.55; ctx.drawImage(wl.panes, 0, 0); ctx.globalAlpha = 1;
  }
  lanternGlow(lightsOf().kind('lantern'), cx, cy, k);
}
/* (Dec 16) a faint red-orange glow round each glowing cigarette tip (lights of kind 'ember': game/objects/components/Smoking.js),
   as strong as the tip glows (L.a) */
function emberGlow(cx, cy) {
  for (const L of lightsOf().kind('ember')) {
    const x = L.sx - cx, y = L.sy - cy, R = Math.round(L.R * 0.7); if (!(R > 0) || x < -R || x > VW + R || y < -R || y > VH + R) continue;
    const gr = ctx.createRadialGradient(x, y, 0, x, y, R);
    gr.addColorStop(0, 'rgba(255,130,64,' + 0.7 * L.a + ')'); gr.addColorStop(0.45, 'rgba(255,96,48,' + 0.25 * L.a + ')'); gr.addColorStop(1, 'rgba(255,80,40,0)');
    ctx.fillStyle = gr; ctx.fillRect(x - R, y - R, R * 2, R * 2);
  }
}
/* a warm glow round each lantern's glass and the glass shining (the garden's stair lanterns; Dec 16: the market's too). list: lights
   (engine/gfx/LightSet.js: where they appear, sx/sy) or plain points where the glass is drawn (x, y: the market's jump and run) */
function lanternGlow(list, cx, cy, k) {
  for (const L of list) {
    const x = (L.sx ?? L.x) - cx, y = (L.sy ?? L.y) - cy; if (x < -LAMP_R || x > VW + LAMP_R || y < -LAMP_R || y > VH + LAMP_R) continue;
    const a = Math.min(1, (0.3 + (RM ? 0 : 0.03 * Math.sin(story.t * 3 + L.x))) * k);
    const gr = ctx.createRadialGradient(x, y, 0, x, y, LAMP_R);   // a soft warm glow round the glass
    gr.addColorStop(0, 'rgba(255,200,82,' + a + ')'); gr.addColorStop(0.3, 'rgba(255,186,68,' + a * 0.55 + ')'); gr.addColorStop(0.65, 'rgba(255,172,56,' + a * 0.18 + ')'); gr.addColorStop(1, 'rgba(255,172,56,0)'); // a cosy yellow
    ctx.fillStyle = gr; ctx.fillRect(x - LAMP_R, y - LAMP_R, LAMP_R * 2, LAMP_R * 2);
    const gx = Math.round(x), gy = Math.round(y);                // the glass shining
    ctx.globalAlpha = 0.7; ctx.fillStyle = '#ffe08a'; ctx.fillRect(gx - 2, gy - 2, 4, 5); ctx.fillStyle = '#ffffff'; ctx.fillRect(gx - 1, gy - 1, 2, 2);
    ctx.globalAlpha = 1;
  }
}
/* (Dec 16) what is drawn in front of the player this frame (the Objects pass, game/render/walk-passes.js, sorts by the feet: the entities whose base is below the
   player's, the actors standing lower on the screen), so the torch, which is drawn over the night, does not show through them */
const ALPHA = new WeakMap();
function alphaOf(spr) {
  let a = ALPHA.get(spr); if (a !== undefined) return a;
  a = null; try { a = spr.getContext('2d').getImageData(0, 0, spr.width, spr.height).data; } catch (e) {}
  ALPHA.set(spr, a); return a;
}
function torchFront() {
  const key = p.y + (lowAt(p.x, p.y) > 0 ? 16 : 0), out = [];
  const wind = RM ? -1 : performance.now() / 1000 * 3; // the trees' wind frame, as the Objects pass picks it (WIND_FPS = 3)
  for (const e of ents) { if (e.hidden || e.base <= key) continue; const spr = e.frames && wind >= 0 ? e.frames[Math.floor(wind + (e.ph || 0)) % e.frames.length] : e.spr; out.push({ spr, x: e.x - (spr.pad || 0), y: e.top - (spr.pad || 0) }); }
  for (const n of actors) { if (n.y + (n.keyAdd || 0) <= key) continue; const q = actorPose(n); if (q && q.spr) out.push({ spr: q.spr, x: q.x, y: q.y }); }
  return out;
}
function coveredAt(list, x, y) {   // x, y: a point in the map
  for (const o of list) {
    const ix = x - o.x, iy = y - o.y; if (ix < 0 || iy < 0 || ix >= o.spr.width || iy >= o.spr.height) continue;
    const a = alphaOf(o.spr); if (a && a[(iy * o.spr.width + ix) * 4 + 3] > 40) return true;
  }
  return false;
}
/* (Dec 16) the effects of a walking scene, one function per render pass (game/render/walk-passes.js), in the order they are
   drawn: the night, the gloom, the lanterns' glow, the snow, the rainbow. Santa's bell is game/gift.js, the phone drawCallPhone */
const outdoorScene = () => cur.name === 'garden' || cur.name === 'market' || cur.name === 'station' || cur.name === 'forest';
// the dark beginning: the night with the torch; otherwise the torch is off (its angle forgotten, the fog told so)
function drawNight(cx, cy) { if (darkStart()) drawFlashlight(cx, cy); else { flA = null; torch.on = 0; } }
// the gloom before the morning: a violet tint (not in the dark beginning, which has its night) and drifting mist bands, which
// the GPU fog replaces where it is drawn (fogged)
function drawGloom(cx, cy, fogged) {
  const gl = story.gloom;
  if (!outdoorScene() || !(gl > 0.01)) return;
  if (!darkStart()) { ctx.globalAlpha = 0.32 * gl; ctx.fillStyle = '#2c2468'; ctx.fillRect(0, 0, VW, VH); }
  ctx.globalAlpha = 0.17 * gl; ctx.fillStyle = '#e8e4f6';
  if (!fogged) for (let i = 0; i < 9; i++) {
    const w = 80 + (i * 37) % 70, h = 8 + (i * 13) % 7, sp = 3 + (i % 3) * 2, x = ((i * 83 + story.t * sp) % (VW + 2 * w)) - w, y = 10 + ((i * 47) % Math.max(20, VH - 24));
    for (let j = 0; j < h; j++) { const dy = (j - (h - 1) / 2) / (h / 2), hw = Math.round(Math.sqrt(Math.max(0, 1 - dy * dy)) * w / 2); ctx.fillRect(Math.round(x + w / 2 - hw), y + j, hw * 2, 1); }
  }
  ctx.globalAlpha = 1;
}
// lanterns that glow on their own (in the dark beginning the night draws them itself)
function drawLateGlow(cx, cy) {
  if (cur.name === 'market' && !story.mg) lanternGlow(lightsOf().kind('lantern'), cx, cy, 1.8); // (Dec 16) the market's lanterns are lit, like the garden's
  if (lampsOn() && !darkStart()) drawLampGlow(cx, cy, 1.8);                     // the garden's lanterns stay on after the night
}
function drawWeather(cx, cy) { if (outdoorScene()) drawSnowWorld(cx, cy); }     // (Dec 16) snow in the world, no longer on the screen
function drawRainbow(cx, cy) {
  if (!(story.rainbow > 0.01) || cur.name !== 'garden') return;
  ctx.globalAlpha = 0.55 * story.rainbow; const rb = rainbowCanvas(); ctx.drawImage(rb, -cx, Math.round(RB_FOOT - rb.height - cy)); ctx.globalAlpha = 1;
}

export { callPos, drawCallPhone, drawGloom, drawLateGlow, drawNight, drawRainbow, drawSnow, drawWeather, flSteady, lanternGlow };
