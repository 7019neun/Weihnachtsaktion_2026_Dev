/* Gloom, fog, the rainbow, snowfall, the phone, the flashlight and the other screen effects. */
import { T, VH, VW, ctx } from '../engine/canvas.js';
import { mk } from '../engine/gfx.js';
import { MW, cur } from '../engine/tilemap.js';
import { stickAng, stk } from '../engine/touch.js';
import { NOTE_COL, ROOST_TOP, TRAIN_W } from '../scenes/garden/sprites.js';
import { RM } from '../engine/i18n.js';
import { SCENES } from '../data/dialogue.js';
import { story } from './state.js';
import { tone } from '../engine/audio/synth.js';
import { ovOpen, p } from './player.js';
import { menuOpen } from './ui/menu.js';
import { dlg } from './dialog.js';
import { STAIR_LAMPS, train } from '../scenes/garden/map.js';
import { clack } from '../engine/audio/sounds.js';
import { drawGift } from './gift.js';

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
function drawSnow() {
  const now = performance.now(), dt = Math.min(0.05, Math.max(0, (now - (SNOW.last || now)) / 1000)); SNOW.last = now;
  if (SNOW.w !== VW || SNOW.h !== VH) snowInit();
  SNOW.t += dt; SNOW.cd = Math.max(0, SNOW.cd - dt);
  const live = !(menuOpen || ovOpen), mv = live && !RM && !!p.moving, vx = mv ? (p.vx || 0) : 0, vy = mv ? (p.vy || 0) : 0;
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
function darkStart() { return cur.name === 'garden' && story.stage < 7 && !story.mg; }
const FL_FLICK = [[0.03, 0.07], [0.13, 0.16], [0.24, 0.4], [0.45, 0.48], [0.56, Infinity]]; // when the beam is on, in s after it is switched on
function flBeamOn() {
  const A = story.arr, hidden = A.phase < 8 && (A.phase < 3 || train.x + TRAIN_W > p.x - 12); // the Stadtbahn still in front of the player (as in update.js)
  if (p.hide || hidden) { flSeen = false; return false; }
  if (!flSeen) { flSeen = true; flOnAt = A.phase < 8 ? story.t + 0.35 : story.t; flClick = A.phase < 8; } // once the train has passed: a moment in the dark, then on
  const k = story.t - flOnAt; if (k < 0) return false;
  if (flClick) { flClick = false; tone(1800, 0.03, 'square', 0.03); clack(0, 0.05); }
  if (RM) return true; // reduced motion: no flicker, just on
  return FL_FLICK.some(([a, b]) => k > a && k < b); // it flickers a few times as it comes on, then stays on
}
/* the flashlight is on and done flickering (ui/hints.js waits for it with the first hint) */
const flSteady = () => flSeen && flOnAt >= 0 && story.t - flOnAt > FL_FLICK[FL_FLICK.length - 1][0] + 0.5;
function drawFlashlight(cx, cy) {
  if (!flCv || flCv.width !== VW || flCv.height !== VH) { [flCv, flG] = mk(VW, VH); [flM, flMG] = mk(VW, VH); [flM2, flMG2] = mk(VW, VH); }
  // the beam follows where the player moves: the joystick's exact angle on phones, the movement direction (diagonals too) on keys
  const mv = Math.hypot(p.vx || 0, p.vy || 0) > 1, want = stickAng !== null && stk ? stickAng : mv ? Math.atan2(p.vy, p.vx) : (flA ?? FL_DIR[p.dir] ?? Math.PI / 2);
  if (flA === null) flA = want; else { let d = want - flA; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; flA += d * 0.25; }
  const on = flBeamOn(), px0 = p.x - cx, py0 = p.y - (p.z || 0) - cy - 10, ca = Math.cos(flA), sa = Math.sin(flA), hx = px0 + ca * 5, hy = py0 + 1 + sa * 4, bx = hx + ca * 2, by = hy + sa * 2; // the cone comes out of the torch's lamp; it rises with the player when he jumps (p.z, Dec 3)
  // two masks: the whole lit shape and its bright core (a cone ending in a round spot, plus the circle around the player)
  const shape = (m, halo, w0, D, R) => {
    m.clearRect(0, 0, VW, VH); m.fillStyle = '#fff'; m.globalCompositeOperation = 'source-over';
    if (on && halo) { m.beginPath(); m.arc(bx, by, halo, 0, Math.PI * 2); m.fill(); } // a little spill of light around the lamp (the dimmer band only)
    if (on) { const Cx = hx + ca * D, Cy = hy + sa * D;
      m.beginPath(); m.moveTo(bx - sa * w0, by + ca * w0); m.lineTo(Cx - sa * R, Cy + ca * R); m.lineTo(Cx + sa * R, Cy - ca * R); m.lineTo(bx + sa * w0, by - ca * w0); m.closePath(); m.fill();
      m.beginPath(); m.arc(Cx, Cy, R, 0, Math.PI * 2); m.fill(); }
    // (Dec 15) the lanterns at the stairs are on: a round pool of light around each (a bright middle, a dimmer rim)
    for (const L of STAIR_LAMPS) { const x = L.x - cx, y = L.y - cy; if (x < -40 || x > VW + 40 || y < -40 || y > VH + 40) continue; m.beginPath(); m.arc(Math.round(x), Math.round(y) + 6, halo ? 26 : 14, 0, Math.PI * 2); m.fill(); }
    // things in front of the player block the light: the train stays in the night
    if (train && !train.hidden && train.spr) { m.globalCompositeOperation = 'destination-out'; m.drawImage(train.spr, Math.round(train.x - cx) - train.spr.pad, Math.round(train.top - cy) - train.spr.pad); m.globalCompositeOperation = 'source-over'; }
  };
  shape(flMG, 6, 1.5, 70, 30); shape(flMG2, 0, 1, 66, 19); // the cone starts at the lamp (1.5 / 1 px wide); a small dim spill (r 6) around the lamp lights the hand
  // crisp pixels in two steps: night outside, a dimmer band, the bright core; a warm one-pixel rim on the outer edge
  const W = VW, H = VH, md = flMG.getImageData(0, 0, W, H).data, mc = flMG2.getImageData(0, 0, W, H).data, out = flG.createImageData(W, H), od = out.data;
  for (let i = 0, n = W * H; i < n; i++) {
    const o = i * 4, lit = md[o + 3] > 127;
    if (!lit) { od[o] = 8; od[o + 1] = 6; od[o + 2] = 26; od[o + 3] = 153; continue; }
    if (mc[o + 3] > 127) continue; // the core: full colours
    const x = i % W, edge = (x > 0 && md[o - 1] <= 127) || (x < W - 1 && md[o + 7] <= 127) || (i >= W && md[o - W * 4 + 3] <= 127) || (i < n - W && md[o + W * 4 + 3] <= 127);
    if (edge && on) { od[o] = 255; od[o + 1] = 233; od[o + 2] = 168; od[o + 3] = 60; } else { od[o] = 8; od[o + 1] = 6; od[o + 2] = 26; od[o + 3] = 64; } // the dimmer band
  }
  flG.putImageData(out, 0, 0); ctx.drawImage(flCv, 0, 0);
  // the lanterns' warm glow over their pools of light, and their glass shining
  for (const L of STAIR_LAMPS) { const x = Math.round(L.x - cx), y = Math.round(L.y - cy); if (x < -40 || x > VW + 40 || y < -40 || y > VH + 40) continue;
    ctx.globalAlpha = 0.14 + (RM ? 0 : 0.02 * Math.sin(story.t * 3 + L.x)); ctx.fillStyle = '#ffcf7a'; ctx.beginPath(); ctx.arc(x, y + 6, 14, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.5; ctx.fillStyle = '#fff3c4'; ctx.fillRect(x - 2, y - 2, 4, 5); ctx.globalAlpha = 1; }
  if (on && !(Math.sin(flA) < 0 && Math.abs(Math.cos(flA)) < 0.45)) { /* hidden only when the beam points (nearly) straight up: then the torch is behind the player */ const tx = Math.round(hx), ty = Math.round(hy); ctx.fillStyle = '#3a3a48'; ctx.fillRect(tx - 1, ty - 1, 3, 3); ctx.fillStyle = '#fff6c0'; ctx.fillRect(Math.round(tx + ca * 2), Math.round(ty + sa * 2), 1, 1); } // the torch (behind the player when facing up)
}
function drawFX(cx, cy) {
  drawCallPhone(cx, cy);
  const gl = story.gloom, outdoor = cur.name === 'garden' || cur.name === 'market' || cur.name === 'station' || cur.name === 'forest';
  if (darkStart()) drawFlashlight(cx, cy); else flA = null;
  if (outdoor && gl > 0.01) {
    if (!darkStart()) { ctx.globalAlpha = 0.32 * gl; ctx.fillStyle = '#2c2468'; ctx.fillRect(0, 0, VW, VH); }
    ctx.globalAlpha = 0.17 * gl; ctx.fillStyle = '#e8e4f6';
    for (let i = 0; i < 9; i++) {
      const w = 80 + (i * 37) % 70, h = 8 + (i * 13) % 7, sp = 3 + (i % 3) * 2, x = ((i * 83 + story.t * sp) % (VW + 2 * w)) - w, y = 10 + ((i * 47) % Math.max(20, VH - 24));
      for (let j = 0; j < h; j++) { const dy = (j - (h - 1) / 2) / (h / 2), hw = Math.round(Math.sqrt(Math.max(0, 1 - dy * dy)) * w / 2); ctx.fillRect(Math.round(x + w / 2 - hw), y + j, hw * 2, 1); }
    }
    ctx.globalAlpha = 1;
  }
  if (outdoor) drawSnow();
  if (story.rainbow > 0.01 && cur.name === 'garden') { ctx.globalAlpha = 0.55 * story.rainbow; const rb = rainbowCanvas(); ctx.drawImage(rb, -cx, Math.round(RB_FOOT - rb.height - cy)); ctx.globalAlpha = 1; }
  drawGift(cx, cy); // Santa's bell at the ending (game/gift.js)
}

export { callPos, drawCallPhone, drawFX, drawSnow, flSteady };
