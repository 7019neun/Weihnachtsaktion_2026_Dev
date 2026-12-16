/* Forest mission: follow the singing bird up the giant tree / TV tower (Doodle-Jump style). */
import { $, VH, VW as SW, ctx } from '../../engine/canvas.js';
import { INK } from '../../engine/palette.js';
import { tgR } from '../../engine/gfx.js';
import { FR } from '../../sprites/player.js';
import { down, setUseEdge, useEdge } from '../../engine/input.js';
import { RM, tr } from '../../engine/i18n.js';
import { gDisc } from '../../game/gear.js';
import { bloom } from '../../game/bloom.js';
import { Snowfall } from '../../engine/fx/Snowfall.js';
import { fogSide } from '../../engine/fx/volume-fog.js';
import { setQSig, story } from '../../game/state.js';
import { registerMinigame, registerMission } from '../../game/minigames.js';
import { toast } from '../../game/hud.js';
import { sfx, tone } from '../../engine/audio/synth.js';
import { p } from '../../game/player.js';
import { view } from '../../game/draw.js';
import { advance, dlg, tickDialog } from '../../game/dialog.js';
import { birdCall, noiseHit, sweep } from '../../engine/audio/sounds.js';
import { startGame } from '../../game/ui/overlays.js';
import { setNear } from '../../game/interact.js';
import { finishRecord, ringPhone, startCall, startRecord } from '../../game/recording.js';
import { devUnlock } from '../../debug/dev-menu.js';
import { travelMap } from '../../game/travel-map.js';
import { SB_PLACES, sbCollect, sbDraw, sbGot } from '../../game/silver-bells.js';

/* ---------- Forest: follow the singing bird up the giant tree (Doodle-Jump style) ----------
   Auto-bounce on every branch, steer left/right (screen edges wrap). World y goes up (altitude in px). */
const FOREST_ONLY = false;
const HJ_ON = true; // the tree-climb forest level (set false to bring back the old top-down forest)
const hjFr = (x, y, w, h) => ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
const hjDisc = (x, y, r, c) => gDisc(Math.round(x), Math.round(y), r, c);
const HJ_G = 520, HJ_V = 300, HJ_SPR = 470, HJ_GOAL = 1680, HJ_CP = 420, /* simpler (Nov 10): the last lantern removed (3 lanterns), */ /* easier (Nov 10): a lantern every 420 px = 4 checkpoints */ HJ_AX = 950, HJ_VX = 138;
// shorter climb (Nov 10): half height. The scenery zones (roots, canopy, night, dawn) were tuned for 4200 px, so they scale with the goal.
const HJ_ZS = HJ_GOAL / 4200;
/* the same level on every screen (Dec 8): the playfield is HJ_W game pixels wide everywhere (it was the whole screen width, so
   the gaps between branches grew and shrank with the device). Upright phones show 183-212 px, so 180 fits all of them without
   zooming; on wider screens the field is centred and the sides are dimmed. VW below is the field, SW the screen. The camera and
   the fall limit are in fixed pixels too (they followed the screen height). */
const HJ_W = 180, VW = HJ_W, HJ_LEAD = 150, HJ_FALL = 180; // HJ_FALL: how far below your highest point you may drop before it counts as a fall
/* how far each branch is to the side of the one below, in px (Dec 8, easy): at least 56, so bouncing straight up always misses
   (branch 52 wide), at most 70, so a short push in the right direction reaches it */
const HJ_DX0 = 56, HJ_DX1 = 70;
const hjH = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const HJ_STOPS = [[0, [40, 31, 38]], [500, [34, 52, 44]], [1100, [30, 72, 54]], [1800, [46, 106, 72]], [2500, [96, 150, 98]], [2850, [78, 100, 130]], [3150, [56, 62, 122]], [3500, [38, 36, 92]], [3800, [138, 88, 112]], [4000, [236, 152, 96]], [4300, [252, 220, 146]]];
/* (Dec 15) how dark the sky is at height a (0 bright … 1 dark), by its colour: the light bloom (game/bloom.js) only shows where
   it is dark, at the forest floor and at dusk near the top */
function hjDark(a) { const c = hjBg(a), lum = (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]) / 255; return Math.max(0, Math.min(1, (0.42 - lum) / 0.25)); }
function hjBg(a) {
  a /= HJ_ZS;
  if (a <= 0) return HJ_STOPS[0][1];
  for (let i = 1; i < HJ_STOPS.length; i++) if (a <= HJ_STOPS[i][0]) { const [a0, c0] = HJ_STOPS[i - 1], [a1, c1] = HJ_STOPS[i], t = (a - a0) / (a1 - a0); return [c0[0] + (c1[0] - c0[0]) * t, c0[1] + (c1[1] - c0[1]) * t, c0[2] + (c1[2] - c0[2]) * t]; }
  return HJ_STOPS[HJ_STOPS.length - 1][1];
}
const hjCss = (c, k) => { k = k == null ? 1 : k; return 'rgb(' + Math.max(0, Math.min(255, Math.round(c[0] * k))) + ',' + Math.max(0, Math.min(255, Math.round(c[1] * k))) + ',' + Math.max(0, Math.min(255, Math.round(c[2] * k))) + ')'; };
const hjMix = (c, d, t) => [c[0] + (d[0] - c[0]) * t, c[1] + (d[1] - c[1]) * t, c[2] + (d[2] - c[2]) * t];
/* the level (Dec 8): the same on every screen (px, not screen fractions) and easy, but it never climbs by itself:
   no branch can be reached by bouncing straight up from any branch below it (wrapping round the edges included). Each
   branch sits HJ_DX0-HJ_DX1 px to the side of the one below, so a short push in the right direction is all it takes. */
const HJ_REACH = 88;                                 // a bounce lifts ~86.5 px: every pair of branches closer than this in height is kept apart sideways
const hjNear = (a, b) => { const d = Math.abs(a - b) % (HJ_W + 14); return Math.min(d, HJ_W + 14 - d); }; // sideways distance in px, the wrap included
const hjApart = (L, x, y, w) => L.every(q => q.type === 'goal' || Math.abs(q.y - y) > HJ_REACH || (q.id === 0 ? hjNear(x, q.fx * HJ_W) > w / 2 + 3 + 26 : hjNear(x, q.fx * HJ_W) >= (q.w + w) / 2 + 4)); // the start: you stand in its middle
function hjBuild() {
  const L = [{ fx: 0.5, y: 0, w: 120, type: 'cp', spring: false, amp: 0, spd: 0, ph: 0, off: 0, bt: 0, dead: false, id: 0, idx: 0 }];
  let y = 0, x = HJ_W / 2, seed = 1, nextCp = HJ_CP, id = 1;
  const X0 = 0.1 * HJ_W, X1 = 0.9 * HJ_W;
  while (y < HJ_GOAL - 70) {
    y += 45 + hjH(seed++) * 5; // 45-50 px apart (Dec 8; was 34-46): a bounce lifts ~86 px, so only the next row is in reach, never the one after
    if (y > HJ_GOAL - 40) y = HJ_GOAL - 40;
    const cp = y >= nextCp, w = cp ? 72 : 52; // the same width all the way up; the lantern branches are wider
    // the main branch: HJ_DX0-HJ_DX1 px to the side (a little further only if that is the only way to keep it apart)
    const mag0 = HJ_DX0 + hjH(seed++) * (HJ_DX1 - HJ_DX0), s0 = hjH(seed++) < 0.5 ? -1 : 1;
    let nx = null;
    for (let k = 0; k < 8 && nx === null; k++) for (const sg of [s0, -s0]) { const c = x + sg * (mag0 + k * 4); if (c >= X0 && c <= X1 && hjApart(L, c, y, w)) { nx = c; break; } }
    if (nx === null) { let best = -1e9; nx = x > HJ_W / 2 ? X0 : X1; for (let c = X0; c <= X1; c += 2) { const d = hjNear(c, x); if (d >= HJ_DX0 && d <= HJ_DX1 + 30) { const sc = Math.min(...L.filter(q => q.id && Math.abs(q.y - y) <= HJ_REACH).map(q => hjNear(c, q.fx * HJ_W) - (q.w + w) / 2), 99); if (sc > best) { best = sc; nx = c; } } } }
    x = nx;
    let type = 'solid', spring = false;
    if (cp) { type = 'cp'; nextCp += HJ_CP; }
    else if (hjH(seed++) < 0.08 && y > 300) spring = L.every(q => q.y <= y || q.y - y > 220 || hjNear(x, q.fx * HJ_W) > q.w / 2 + 14); // a spring only where its big jump lands nowhere by itself
    L.push({ fx: x / HJ_W, y, w, type, spring, amp: 0, spd: 0, ph: hjH(seed++) * 6.28, off: 0, bt: 0, dead: false, id: id++ });
    // an extra branch on some rows (never the only way up), only where it keeps apart from the others
    if (!cp && hjH(seed++) < 0.45 && y > 200) {
      const y2 = y + (hjH(seed++) - 0.5) * 18, w2 = 46, sg = hjH(seed++) < 0.5 ? -1 : 1;
      for (const c of [x + sg * (0.3 + hjH(seed++) * 0.22) * HJ_W, x - sg * 0.38 * HJ_W]) if (c >= X0 && c <= X1 && hjApart(L, c, y2, w2)) { L.push({ fx: c / HJ_W, y: y2, w: w2, type: 'solid', spring: false, amp: 0, spd: 0, ph: 0, off: 0, bt: 0, dead: false, id: id++ }); break; }
    }
  }
  L.push({ fx: 0.5, y: HJ_GOAL, w: 104, type: 'goal', spring: false, amp: 0, spd: 0, ph: 0, off: 0, bt: 0, dead: false, id: id++ });
  L.sb = hjBells(L);
  return L;
}
/* the eight silver bells (Dec 10, game/silver-bells.js): each floats above a little branch of its own, off to the side
   of the way up. The climb is cut into eight bands of height; in each the bell branch goes where it is furthest from the
   branches of the way up, but still within a sideways jump of one of them (from a branch 20-80 px lower, at most 100 px
   to the side, the wrap round the edges included). Like every branch it keeps apart from the others (hjApart), so it never
   makes the climb easier by bouncing straight up. The bell hangs 26 px above it: bounce on the branch to pick it up.
   Where a band has no room for a branch, the bell floats out to the side instead (caught at the top of a bounce).
   Same level every time, so 'forest:0' … ':7'. */
function hjBells(L) {
  const out = [], n = SB_PLACES.forest, y0 = 150, y1 = HJ_GOAL - 90, W = 40, X0 = 0.1 * HJ_W, X1 = 0.9 * HJ_W;
  for (let k = 0; k < n; k++) {
    const lo = y0 + (y1 - y0) * k / n, hi = y0 + (y1 - y0) * (k + 1) / n; let best = null, bs = -1;
    for (let y = Math.round(lo); y < hi; y += 4) for (let x = X0; x <= X1; x += 3) {
      if (!hjApart(L, x, y, W)) continue;
      const from = L.some(q => q.id && !q.spring && q.type !== 'goal' && y - q.y >= 20 && y - q.y <= 80 && hjNear(x, q.fx * HJ_W) <= 100);
      if (!from) continue;
      const near = L.filter(q => q.id && !q.sb && Math.abs(q.y - y) < 70), d = near.length ? Math.min(...near.map(q => hjNear(x, q.fx * HJ_W))) : 0;
      if (d > bs) { bs = d; best = { x, y }; }
    }
    if (!best) { // no room for a branch in this band: the bell floats in the air instead, out to the side, 30-70 px above
      // a branch and at most 60 px beside it, so you catch it at the top of a bounce while steering hard
      for (let y = Math.round(lo); y < hi; y += 4) for (let x = X0; x <= X1; x += 3) {
        if (!L.some(q => q.id && !q.sb && !q.spring && q.type !== 'goal' && y - q.y >= 30 && y - q.y <= 70 && hjNear(x, q.fx * HJ_W) <= 60)) continue;
        if (out.some(o => Math.abs(o.y - y) < 60 && hjNear(o.x, x) < 40)) continue; // not next to another bell
        const near = L.filter(q => q.id && !q.sb && Math.abs(q.y - y) < 70), d = near.length ? Math.min(...near.map(q => hjNear(x, q.fx * HJ_W))) : 0;
        if (d > bs) { bs = d; best = { x, y, air: true }; }
      }
      if (best) out.push({ id: 'forest:' + out.length, x: best.x, y: best.y });
      continue;
    }
    L.push({ fx: best.x / HJ_W, y: best.y, w: W, type: 'solid', spring: false, amp: 0, spd: 0, ph: 0, off: 0, bt: 0, dead: false, id: L.length + 1000, sb: true });
    out.push({ id: 'forest:' + out.length, x: best.x, y: best.y + 26 });
  }
  return out;
}
function startForestRun() {
  if (story.fadeDir !== 0) return;
  sfx('missionStart');
  story.fadeDir = 1; story.fadeCb = hjStart;
}
function hjStart() {
  story.place = 'forest'; setQSig('#'); setNear(null); story.think = 0; try { $('think').hidden = true; } catch (e) {}
  story.recording = null; try { $('rec').hidden = true; } catch (e) {}
  const P = hjBuild();
  story.mg = { hj: true, phase: 'play', t: 0, P, x: VW / 2, y: 0, py: 0, vx: 0, vy: HJ_V, dir: 'r', cam: 0, maxY: 0, cp: P[0], peak: 0, bounces: 0, falls: 0, dead: false, bird: { x: VW / 2, y: 90, t: 0, sing: 1.2, mode: 'guide' }, parts: [], bt: 0, kp: {}, notes: 0, flash: 0, spr: null };
  story.mg.cam = 0;
}
const HJ_PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.7, 1318.5];
const hjX = (m, p) => p.fx * VW + p.off;
function hjSpark(m, x, y, n, col) { for (let i = 0; i < n; i++) m.parts.push({ x: x + (Math.random() - 0.5) * 6, y: y + (Math.random() - 0.5) * 6, vx: (Math.random() - 0.5) * 50, vy: 10 + Math.random() * 50, life: 0.7 + Math.random() * 0.5, c: col || '#ffe27a' }); }
function hjFall(m) {
  if (m.dead || story.fadeDir !== 0) return;
  m.dead = true; m.falls++;
  toast(tr({ en: 'Whoops! Back to the last lantern.', de: 'Hoppla! Zurück zur letzten Laterne.' }), 2.2);
  tone(330, 0.16, 'triangle', 0.04); tone(220, 0.22, 'triangle', 0.04, 0.1);
  story.fadeDir = 1;
  story.fadeCb = () => { const c = m.cp; m.x = hjX(m, c); m.y = c.y; m.py = c.y; m.vx = 0; m.vy = HJ_V; m.cam = Math.max(0, c.y - Math.min(HJ_LEAD, VH * 0.6) * 0.6); m.peak = c.y; m.dead = false; m.parts = []; if (c.type === 'crumb') m.cp = m.P[0]; };
}
/* the landing at the top: the player turns to the open side of the branch and holds out the microphone,
   the bird swoops down in an arc, flaps to brake, touches down in front of the mic, hops once, turns to face it and sings */
const HJ_LAND = { fly: 1.5, hop: 0.45, rec: 2.35 };
function hjLand(m, branchX) {
  const b = m.bird, s = m.x <= branchX ? 1 : -1;
  m.dir = s > 0 ? 'r' : 'l';
  const lx = Math.max(branchX - 46, Math.min(branchX + 46, m.x + s * 22));
  b.land = { x0: b.x, y0: b.y, x1: lx, y1: HJ_GOAL + 4, cx: (b.x + lx) / 2 + s * 30, cy: Math.max(b.y, HJ_GOAL) + 44, s, t: 0, touched: false };
}
function hjBirdLand(m, b, dt) {
  const L = b.land; if (!L) return;
  L.t += dt;
  if (L.t < HJ_LAND.fly) {
    const k = L.t / HJ_LAND.fly, e = 1 - Math.pow(1 - k, 2.2), u = 1 - e;
    b.x = u * u * L.x0 + 2 * u * e * L.cx + e * e * L.x1; b.y = u * u * L.y0 + 2 * u * e * L.cy + e * e * L.y1;
    b.face = (L.x1 - b.x) >= 0 ? 1 : -1; b.pose = 'fly'; b.flap = k > 0.7 ? 18 : 11;
  } else {
    const h = L.t - HJ_LAND.fly;
    if (!L.touched) { L.touched = true; tone(1568, 0.05, 'sine', 0.02); hjSpark(m, L.x1, HJ_GOAL + 1, 6, '#e6c15a'); }
    const hop = h < HJ_LAND.hop ? Math.sin(Math.PI * Math.min(1, h / HJ_LAND.hop)) * 5 : 0;
    b.x = L.x1 - L.s * Math.min(1, h / HJ_LAND.hop) * 4; b.y = L.y1 + hop;
    b.face = -L.s; b.pose = m.phase === 'rec' ? 'sing' : 'stand';
  }
}
function hjUpdate(dt) {
  const m = story.mg; if (!m) return;
  dt = Math.min(dt, 0.025); story.t += dt; m.t += dt;
  if (story.fadeDir > 0) { story.fade = Math.min(1, story.fade + dt * 4.5); if (story.fade >= 1) { const cb = story.fadeCb; story.fadeCb = null; story.fadeDir = -1; if (cb) cb(); } }
  else if (story.fadeDir < 0) { story.fade = Math.max(0, story.fade - dt * 4.5); if (story.fade <= 0) story.fadeDir = 0; }
  if (!story.mg || story.mg !== m) return;
  if (story.toast > 0) { story.toast -= dt; if (story.toast <= 0) { const t = $('toast'); t.classList.add('off'); setTimeout(() => { if (story.toast <= 0) t.hidden = true; }, 650); } }
  tickDialog(dt);
  if (useEdge) { setUseEdge(false); if (dlg.open) advance(); }
  const R = story.recording;
  if (R) { R.t += dt; $('recb').style.width = Math.min(100, R.t / R.dur * 100) + '%'; if (R.t >= R.dur) { const rep = R.replay; finishRecord(); if (rep) travelMap.openIn(1.2); } }
  travelMap.tick(dt); // a pending travelMap.openIn() opens the map when it is due
  if (story.callT > 0) { story.callT -= dt; if (story.callT <= 0) ringPhone(); }
  if (story.callT2 > 0) { story.callT2 -= dt; if (story.callT2 <= 0) startCall(); }
  for (const q of m.parts) { q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy -= 40 * dt; } m.parts = m.parts.filter(q => q.life > 0);
  if (m.flash > 0) m.flash -= dt;
  // platforms
  for (const p of m.P) {
    if (p.type === 'move') p.off = p.amp * Math.sin(m.t * p.spd + p.ph);
    if (p.bt > 0) { p.bt += dt; if (p.bt > 0.28 && !p.dead) { p.dead = true; noiseHit(0.2, 0.05, 700, 1.2, 0, 'bandpass'); for (let i = 0; i < 6; i++) m.parts.push({ x: hjX(m, p) + (Math.random() - 0.5) * p.w, y: p.y, vx: (Math.random() - 0.5) * 40, vy: -10 - Math.random() * 30, life: 1.0, c: '#a89484' }); } }
  }
  const bird = m.bird;
  if (m.phase === 'play' && !m.dead && story.fadeDir >= 0) {
    // steering
    const L = down('left'), Rt = down('right');
    if (L && !Rt) { m.vx -= HJ_AX * dt; m.dir = 'l'; } else if (Rt && !L) { m.vx += HJ_AX * dt; m.dir = 'r'; }
    else { const f = 520 * dt; m.vx = Math.abs(m.vx) <= f ? 0 : m.vx - Math.sign(m.vx) * f; }
    m.vx = Math.max(-HJ_VX, Math.min(HJ_VX, m.vx));
    m.x += m.vx * dt; if (m.x < -7) m.x += VW + 14; else if (m.x > VW + 7) m.x -= VW + 14;
    m.py = m.y; m.vy -= HJ_G * dt; m.y += m.vy * dt;
    if (m.vy <= 0) for (const p of m.P) {
      if (p.dead || p.y > m.py + 0.01 || p.y < m.y - 0.001 || p.y < m.py - 14 - Math.abs(m.vy) * dt) continue;
      if (!(m.py >= p.y - 0.01 && m.y <= p.y)) continue;
      const px = hjX(m, p); if (Math.abs(m.x - px) > p.w / 2 + 3) continue;
      m.y = p.y;
      if (p.type === 'goal') { m.phase = 'catch'; m.bt = 0; m.vy = 0; m.vx = 0; bird.mode = 'come'; hjLand(m, px); tone(784, 0.25, 'triangle', 0.05); tone(1046.5, 0.3, 'triangle', 0.05, 0.12); break; }
      if (p.spring && Math.abs(m.x - px) < 10) { m.vy = HJ_SPR; p.sq = 0.35; sweep(300, 900, 0.3, 'triangle', 0.05); hjSpark(m, m.x, m.y, 8, '#8fe070'); }
      else { m.vy = HJ_V; const n = HJ_PENTA[m.bounces % HJ_PENTA.length]; tone(n, 0.14, 'triangle', 0.028); }
      m.bounces++;
      if (p.type === 'crumb' && p.bt === 0) p.bt = 0.001;
      if (p.type === 'cp' && m.cp !== p) { m.cp = p; p.lit = 1; [523.25, 659.25, 783.99].forEach((f, i) => tone(f, 0.25, 'triangle', 0.045, i * 0.09)); hjSpark(m, px, p.y + 14, 10, '#ffd25a'); }
      break;
    }
    for (const b of m.P.sb) if (!sbGot(b.id) && hjNear(m.x, b.x) < 9 && m.y < b.y + 6 && m.y + 20 > b.y - 6 && sbCollect(b.id)) hjSpark(m, b.x, b.y, 10, '#f3f5f8'); // a silver bell (game/silver-bells.js)
    if (m.y > m.maxY) m.maxY = m.y;
    if (m.y > m.peak) m.peak = m.y;
    // the camera climbs with you (HJ_LEAD below the top, less on very short screens) and only follows you down while you fall
    const lead = Math.min(HJ_LEAD, VH * 0.6); if (m.y - m.cam > lead) m.cam = m.y - lead; if (m.y < m.cam) m.cam = Math.max(0, m.y);
    if (m.y < m.peak - HJ_FALL) hjFall(m); // the same on every screen (was: dropping out of the picture)
    if (m.phase === 'play') bird.mode = 'guide'; // (reaching the goal this frame switched it to 'come': keep that)
  } else if (m.phase === 'catch') {
    m.bt += dt; m.y = HJ_GOAL; m.cam += (Math.max(0, HJ_GOAL - Math.min(HJ_LEAD, VH * 0.6) * 0.8) - m.cam) * Math.min(1, dt * 3);
    if (m.bt > HJ_LAND.rec) { m.phase = 'rec'; startRecord('bird'); }
  } else if (m.phase === 'rec') {
    // the bird sits on your hand and sings
  }
  // the guide bird
  bird.t += dt;
  let tx, ty;
  if (bird.mode === 'guide') {
    tx = VW / 2 + Math.sin(bird.t * 0.8) * VW * 0.3; ty = Math.min(HJ_GOAL + 46, Math.max(m.cam + VH * 0.8 + Math.sin(bird.t * 2.2) * 5, m.maxY + 72));
    bird.x += (tx - bird.x) * Math.min(1, dt * 1.8); bird.y += (ty - bird.y) * Math.min(1, dt * 2.2);
  } else hjBirdLand(m, bird, dt);
  bird.sing -= dt; if (bird.sing <= 0 && m.phase === 'play') {
    bird.sing = 3.6; birdCall(0, 0.03); /* the guide bird: the synth birdSong (Dec 9: the forest has no scene sampler any more; the bird sampler only plays the melody you record) */ hjSpark(m, bird.x, bird.y, 5, '#bfe8ff');
  }
  if (Math.random() < dt * 14) hjSpark(m, bird.x, bird.y - 1, 1, Math.random() < 0.5 ? '#ffe27a' : '#bfe8ff');
}
/* (Dec 16) winter on the branches: a snow cap along the top (bumpy, a little overhang at the ends) and icicles under it, the same
   for each branch every frame (from its id); tinted by the sky's colour like the tower (night: a little by day … more at dusk) */
const HJ_SNOW = [238, 243, 251], HJ_SNOW_S = [196, 210, 230], HJ_ICE = [214, 234, 252], HJ_ICE_D = [150, 190, 228];
function hjSnowCap(p, x0, s, th, night, bg) {
  const sn = hjCss(hjMix(HJ_SNOW, bg, night * 0.3)), sh = hjCss(hjMix(HJ_SNOW_S, bg, night * 0.4));
  const ice = hjCss(hjMix(HJ_ICE, bg, night * 0.3)), iceD = hjCss(hjMix(HJ_ICE_D, bg, night * 0.4)), w = p.w;
  ctx.fillStyle = sh; hjFr(x0 + 1, s - 1, w - 2, 1);                      // (Dec 16: lighter) a thin cap with its shaded underside
  ctx.fillStyle = sn; hjFr(x0 + 2, s - 2, w - 4, 1);
  for (let k = 0; k < Math.max(1, Math.floor(w / 24)); k++) { const bx = x0 + 3 + Math.floor(hjH(p.id * 7.1 + k * 1.9) * (w - 10)), bw = 3 + ((hjH(p.id * 2.3 + k) * 3) | 0); hjFr(bx, s - 3, bw, 1); } // a few small bumps
  const n = Math.max(1, Math.floor(w / 26));                             // icicles: a few under the branch
  for (let k = 0; k < n; k++) {
    const ix = x0 + 2 + Math.floor((k + 0.25 + hjH(p.id * 5.7 + k) * 0.5) * (w - 4) / n), len = 1 + ((hjH(p.id * 3.9 + k * 2.7) * 3) | 0), y = s + th - 1;
    ctx.fillStyle = iceD; hjFr(ix, y, 2, 1); ctx.fillStyle = ice; hjFr(ix, y + 1, 1, len); if (len > 3) { ctx.fillStyle = iceD; hjFr(ix + 1, y + 1, 1, Math.floor(len / 2)); }
  }
}
/* (Dec 16) ground fog at the foot of the climb: a layer of mist lying on the forest floor (full up to HJ_FOG_FULL px above the
   ground, gone by HJ_FOG_TOP px), tinted by the sky there; and the higher you are, the thinner it gets (gone when you are
   HJ_FOG_CLEAR px up), so looking down from the branches the floor clears. On the graphics
   card (engine/fx/volume-fog.js fogSide: 3D noise, oversampled, dithered like the garden's fog; Developer menu: Fog & smoke).
   Without WebGL2: a few soft, dithered bands instead */
const HJ_FOG_FULL = 26, HJ_FOG_TOP = 130, HJ_FOG_CLEAR = 520;
function hjFog(m, ox, bgm) {
  const col = hjMix(bgm, [214, 224, 242], 0.55).map(v => v / 255);
  const k = 1 - Math.max(0, Math.min(1, m.y / HJ_FOG_CLEAR)); if (k <= 0) return;
  if (fogSide({ cam: m.cam, full: HJ_FOG_FULL, top: HJ_FOG_TOP, col, k, still: RM })) return;
  for (let s = 0; s < VH; s += 2) {                                        // the fallback
    const a = m.cam + VH - 10 - s, kh = k * (1 - Math.max(0, Math.min(1, (a - HJ_FOG_FULL) / (HJ_FOG_TOP - HJ_FOG_FULL)))); if (kh <= 0) continue;
    const w = 0.5 + 0.5 * Math.sin(a * 0.045 + story.t * 0.4); ctx.globalAlpha = 0.3 * kh * w; ctx.fillStyle = hjCss(col.map(v => v * 255)); hjFr(-ox, s, SW, 2);
  }
  ctx.globalAlpha = 1;
}
/* (Dec 16) the garden's snowfall (engine/fx/Snowfall.js), drifting across the climb; the climb's height runs upwards, the
   snow's world downwards, so its camera is at -(cam + VH - 10) */
let HJ_SF = null, hjSfLast = 0, hjSfCam = null;
function hjSnow(m, ox) {
  if (!HJ_SF) HJ_SF = new Snowfall(Math.max(18, Math.min(48, Math.round(SW * VH / (RM ? 3600 : 1800))))); // (Dec 16: half the garden's)
  const cx = -ox, cy = -(m.cam + VH - 10);
  if (hjSfCam !== null && Math.abs(cy - hjSfCam) > 200) HJ_SF.ready = false; // a jump back to a checkpoint: snow all over the new view
  hjSfCam = cy;
  const now = performance.now(), dt = Math.min(0.05, Math.max(0, (now - (hjSfLast || now)) / 1000)); hjSfLast = now;
  HJ_SF.step(dt, cx, cy, SW, VH, { x: m.x, y: -m.y, vx: m.vx, vy: -m.vy }, RM);
  HJ_SF.drawAt(cx, cy, ctx);
}
function hjRender() {
  const m = story.mg; if (!m) return;
  const ox = Math.floor((SW - HJ_W) / 2); ctx.save(); ctx.translate(ox, 0); // the field, centred (x = 0 … HJ_W); -ox … SW - ox is the whole screen
  const cam = m.cam, sy = y => Math.round(VH - 10 - (y - cam)), top = cam + VH - 10 + 6, aMid = cam + VH * 0.5, aZ = aMid / HJ_ZS;
  const bgm = hjBg(aMid), cxT = Math.floor(VW / 2);
  // sky bands
  for (let s = 0; s < VH; s += 6) { const a = cam + (VH - 10 - s - 3), c = hjBg(a); ctx.fillStyle = hjCss(c, 1 + 0.05 * ((s / 6) & 1)); hjFr(-ox, s, SW, 6); }
  // stars, only at night and dawn
  const st = Math.max(0, Math.min(1, (aZ - 2700) / 500)) * Math.max(0, Math.min(1, (3950 - aZ) / 400));
  if (st > 0) for (let i = 0; i < 46; i++) { const wy = Math.floor((cam * 0.3) / 260) * 260; const x = -ox + hjH(i * 3.7) * SW, yy = ((hjH(i * 9.1) * 260 * 2 - (cam * 0.3) % 260 * 1) + 520) % (VH + 30); ctx.globalAlpha = st * (0.5 + 0.5 * Math.sin(story.t * 2 + i)); tgR(x, yy, 1, 1, '#fffbe0'); if (i % 7 === 0) tgR(x - 1, yy, 3, 1, '#fffbe0'); }
  ctx.globalAlpha = 1;
  // far trunks (parallax)
  const fcol = hjMix(bgm, [10, 12, 20], 0.35);
  for (const fxk of [0.06, 0.93]) { const fxp = Math.round(fxk * VW); for (let s = 0; s < VH; s += 4) { const a = cam * 0.45 + (VH - s); const sw = Math.sin(a * 0.013) * 4; ctx.fillStyle = hjCss(fcol); hjFr(fxp - 20 + sw, s, 40, 4); ctx.fillStyle = hjCss(hjMix(fcol, bgm, 0.3)); hjFr(fxp - 20 + sw + ((hjH(Math.floor(a / 9) + fxk * 10) * 30) | 0), s, 1, 4); } }
  // ground below the start
  const g0 = sy(0);
  if (g0 < VH + 40) {
    ctx.fillStyle = '#2a2024'; hjFr(-ox, g0 + 2, SW, VH - g0); ctx.fillStyle = '#3a2c30'; hjFr(-ox, g0 + 2, SW, 3);
    // (Dec 16) winter: snow on the ground, a few dry stalks sticking out of it
    for (let i = 0; i < 18; i += 2) { const x = -ox + hjH(i * 5.3) * SW, h = 2 + ((hjH(i * 2.1) * 4) | 0); tgR(x, g0 - 2 - h, 1, h, '#8a8068'); tgR(x + 1, g0 - 1 - h, 1, h - 1, '#6e6654'); }
    ctx.fillStyle = '#c9d4e6'; hjFr(-ox, g0 - 1, SW, 3); ctx.fillStyle = '#eef3fb'; hjFr(-ox, g0 - 2, SW, 2);
    for (let i = 0; i < 12; i++) { const x = Math.round(-ox + hjH(i * 7.7 + 1) * SW); tgR(x, g0 - 3, 3 + ((hjH(i * 3.3) * 4) | 0), 1, '#eef3fb'); } // soft drifts
    for (let i = 0; i < 7; i++) { const x = -ox + hjH(i * 11.3 + 2) * SW; if (Math.abs(x - cxT) < 46) continue; ctx.globalAlpha = 0.25 + 0.15 * Math.sin(story.t * 2 + i); hjDisc(x, g0 - 4, 6, '#ff9ad5'); ctx.globalAlpha = 1; bloom(x, g0 - 4, 14, 0.28 * hjDark(0), '255,154,213'); tgR(x - 2, g0 - 5, 5, 2, '#ff9ad5'); tgR(x, g0 - 3, 1, 3, '#f0e6d8'); }
    ctx.fillStyle = '#8f8a82'; hjFr(cxT - 46, g0 - 2, 92, 8); ctx.fillStyle = '#b8b2a8'; hjFr(cxT - 46, g0 - 2, 92, 1); ctx.fillStyle = '#6e6a64'; hjFr(cxT - 46, g0 + 5, 92, 1); // the tower's concrete foundation
  }
  // THE STUTTGART TV TOWER (Nov 30, after a reference photo), drawn instead of the big tree; the layout (all platforms) is unchanged.
  // A smooth, slender, nearly straight concrete shaft; the barrel-shaped basket (alternating dark glass and white bands, a dark
  // bronze collar underneath, a white roof whose deck is the goal, where the bird lands); a narrow equipment drum with antenna arms;
  // the tall red-and-white lattice antenna mast.
  const goalP = m.P.find(q => q.type === 'goal'), gY = goalP ? goalP.y : HJ_GOAL, podH = 88, podB = gY - podH; // the basket is about as tall as it is wide
  const night = 0.2 + 0.35 * Math.max(0, Math.min(1, (aZ - 2800) / 900));
  const conc = hjMix([216, 210, 196], bgm, night), concL = hjMix([236, 232, 222], bgm, night), concD = hjMix([168, 160, 146], bgm, night);
  const white = hjMix([244, 244, 240], bgm, night * 0.45), whiteD = hjMix([204, 206, 206], bgm, night * 0.45); // the basket stays whiter than the shaft
  for (let s = 0; s < VH; s += 2) { // the shaft
    const a = cam + (VH - 10 - s); if (a < -4 || a > podB) continue;
    const w = Math.round(42 - Math.min(1, Math.max(0, a / podB)) * 8), xl = cxT - (w >> 1); // 42 px at the foot, 34 under the basket
    ctx.fillStyle = hjCss(concD, 0.85); hjFr(xl - 1, s, w + 2, 2);
    ctx.fillStyle = hjCss(conc); hjFr(xl, s, w, 2);
    ctx.fillStyle = hjCss(concL); hjFr(xl + 3, s, Math.round(w * 0.3), 2);                         // light from the left
    ctx.fillStyle = hjCss(concD); hjFr(xl + w - Math.round(w * 0.32), s, Math.round(w * 0.32), 2); // shade on the right
  }
  { const W = 82, bot = sy(podB), topY = sy(gY);
    if (bot > -10 && topY < VH + 240) {
      const row = (y, w, c) => { ctx.fillStyle = c; hjFr(Math.round(cxT - w / 2), y, Math.round(w), 1); };
      // the dark bronze collar where the basket sits on the shaft (rounded underside)
      for (let i = 0; i < 7; i++) row(bot - i, 34 + i * 6.5, i < 2 ? '#4e3524' : '#6b4a32');
      // the barrel: slightly bulging, rounded top and bottom corners; dark glass bands and white bands
      const y1 = bot - 7, y0 = topY + 3, H = y1 - y0;
      for (let y = y0; y < y1; y++) {
        const t = (y - y0) / H, bulge = 0.93 + 0.07 * Math.sin(Math.PI * t), round = Math.min(1, Math.min(y - y0, y1 - 1 - y) / 3);
        const tt = t < 0.16 ? 0 : (t - 0.16) / 0.84, w = W * bulge - (1 - round) * 6, k = t < 0.16 ? 0 : 1 + Math.floor(tt * 8), kt = tt * 8 - (k - 1); // a thick white top band, then glass / white x 4
        const glass = k % 2 === 1, xl = Math.round(cxT - w / 2), ww = Math.round(w);
        ctx.fillStyle = glass ? (kt < 0.2 ? '#6a95ad' : '#1f3a4c') : hjCss(white); hjFr(xl, y, ww, 1); // continuous dark glass bands, a light reflection line at their top
        ctx.fillStyle = 'rgba(255,255,255,.18)'; hjFr(xl + 2, y, Math.round(ww * 0.18), 1);  // a soft highlight on the left
        ctx.fillStyle = 'rgba(0,0,0,.16)'; hjFr(xl + ww - Math.round(ww * 0.2), y, Math.round(ww * 0.2), 1); // round shade on the right
      }
      // the white roof (the deck where the bird lands) with a fine railing
      row(topY + 2, W - 4, hjCss(white)); row(topY + 1, W - 10, hjCss(white)); row(topY, W - 20, hjCss(whiteD)); row(topY - 1, W - 34, hjCss(whiteD)); // a slightly domed white roof
      ctx.fillStyle = hjCss(concD, 0.8); for (let x = cxT - W / 2 + 6; x <= cxT + W / 2 - 6; x += 4) hjFr(Math.round(x), topY - 3, 1, 4); row(topY - 4, W - 10, hjCss(concD, 0.8));
      // the narrow equipment drum, antenna arms, and the tall lattice mast in red and white
      const dt = topY - 5; ctx.fillStyle = hjCss(concD); hjFr(cxT - 13, dt - 9, 26, 9); ctx.fillStyle = hjCss(conc); hjFr(cxT - 12, dt - 9, 18, 9);
      ctx.fillStyle = hjCss(concD); hjFr(cxT - 7, dt - 14, 14, 5); ctx.fillStyle = '#e8e6e0'; hjFr(cxT - 11, dt - 13, 3, 3); hjFr(cxT + 8, dt - 12, 3, 3); // dishes
      ctx.fillStyle = '#d8d6d0'; hjFr(cxT - 16, dt - 18, 32, 1); hjFr(cxT - 12, dt - 22, 24, 1);  // antenna arms
      const mb = dt - 14, MH = 170;
      for (let i = 0; i < MH; i++) {
        const w = Math.max(2, Math.round(6 - i / MH * 4)), seg = Math.floor(i / 10), wh = (i % 10) >= 7 || (seg % 2 === 1 && (i % 10) < 2);
        const y = mb - i, xl = cxT - (w >> 1);
        ctx.fillStyle = wh ? '#f2f0ea' : '#c8323c'; hjFr(xl, y, w, 1);
        if (!wh && w > 3) { ctx.fillStyle = '#8f1f28'; hjFr(xl + ((i >> 1) % (w - 1)), y, 1, 1); hjFr(xl + w - 1 - ((i >> 1) % (w - 1)), y, 1, 1); } // the lattice
      }
      if (Math.floor(story.t * 1.5) % 2 === 0) { ctx.fillStyle = '#ff3b3b'; hjFr(cxT - 1, mb - MH - 2, 3, 3); }
    } }
  // branches from the trees at the sides hold the platforms up: drawn in the background trees' muted colours (Nov 30)
  { const bc = hjMix(fcol, bgm, 0.12), bcL = hjMix(fcol, bgm, 0.32);
    for (const q of m.P) {
      if (q.type === 'goal' || q.dead) continue; const s = sy(q.y); if (s < -30 || s > VH + 30) continue;
      const qx = Math.round(hjX(m, q)), left = qx < cxT, fx = Math.round((left ? 0.06 : 0.93) * VW), a0 = cam * 0.45 + (VH - s), sw = Math.sin(a0 * 0.013) * 4;
      const x0 = Math.round(fx + sw + (left ? 18 : -18)), y0 = s + 16, x1 = qx + (left ? -Math.round(q.w * 0.15) : Math.round(q.w * 0.15)), y1 = s + 3, n = Math.max(1, Math.abs(x1 - x0));
      for (let i = 0; i <= n; i++) { const k = i / n, x = Math.round(x0 + (x1 - x0) * k), y = Math.round(y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * 5), th = Math.round(5 - k * 3);
        ctx.fillStyle = hjCss(bc); hjFr(x, y, 1, th); if (i % 2 === 0) { ctx.fillStyle = hjCss(bcL); hjFr(x, y, 1, 1); } }
      const dir = left ? 1 : -1; ctx.fillStyle = hjCss(bc); for (let i = 0; i < 6; i++) { hjFr(x1 + dir * i, y1 - Math.round(i * 0.5), 1, 2); hjFr(x1 - dir * Math.round(i * 0.4), y1 - i, 1, 1); } // a small fork under the platform
      for (const tk of [0.35, 0.6]) { const tx = Math.round(x0 + (x1 - x0) * tk), ty = Math.round(y0 + (y1 - y0) * tk - Math.sin(tk * Math.PI) * 5); for (let i = 0; i < 5; i++) hjFr(tx + dir * Math.round(i * 0.6), ty - i, 1, 1); } // twigs
    } }
  // sunbeams in the canopy
  const sb = Math.max(0, Math.min(1, (aZ - 1700) / 300)) * Math.max(0, Math.min(1, (2700 - aZ) / 300));
  if (sb > 0) for (let i = 0; i < 4; i++) { ctx.globalAlpha = 0.08 * sb; ctx.fillStyle = '#fff6c0'; for (let s = 0; s < VH; s += 2) hjFr(40 + i * 90 + s * 0.45 - ((cam * 0.2) % 30), s, 12 + i * 3, 2); }
  ctx.globalAlpha = 1;
  // fireflies at dusk
  const ff = Math.max(0, Math.min(1, (aZ - 2800) / 300)) * Math.max(0, Math.min(1, (4000 - aZ) / 300));
  if (ff > 0) for (let i = 0; i < 16; i++) { const x = -ox + hjH(i * 4.4) * SW + Math.sin(story.t * 0.7 + i) * 10, y2 = ((hjH(i * 6.6) * VH * 1.2 + cam * 0.6 * (0.5 + hjH(i) * 0.5)) % (VH + 20)); ctx.globalAlpha = ff * (0.35 + 0.35 * Math.sin(story.t * 3 + i * 2)); hjDisc(Math.round(x), Math.round(VH - y2), 3, '#e8ff9a'); bloom(x, VH - y2, 7, ff * hjDark(aMid) * (0.3 + 0.25 * Math.sin(story.t * 3 + i * 2)), '232,255,154'); ctx.globalAlpha = ff; tgR(x, VH - y2, 1, 1, '#ffffe0'); }
  ctx.globalAlpha = 1;
  // branches
  for (const p of m.P) {
    const s = sy(p.y); if (s < -30 || s > VH + 24) continue;
    const px = Math.round(hjX(m, p)), x0 = px - (p.w >> 1);
    if (p.dead) continue;
    const shake = p.bt > 0 ? Math.round(Math.sin(p.bt * 70)) : 0;
    let base = '#7a5238', hi = '#b07d52', lo = '#4a3024', leaf = '#4f9a50';
    if (p.type === 'crumb') { base = '#a39080'; hi = '#cbb9a6'; lo = '#6f6054'; leaf = '#7a8a5a'; }
    else if (p.type === 'move') { base = '#6a7a4e'; hi = '#9cb06a'; lo = '#3f4a30'; leaf = '#86d070'; }
    else if (p.type === 'cp') { base = '#8a5a3a'; hi = '#c08a58'; lo = '#4a2f20'; leaf = '#58aa58'; }
    else if (p.type === 'goal') { base = '#c79b3a'; hi = '#ffe08a'; lo = '#8a6a20'; leaf = '#e6c15a'; }
    const th = p.type === 'goal' ? 8 : p.type === 'cp' ? 7 : 5;
    ctx.fillStyle = lo; hjFr(x0 + shake, s + 1, p.w, th - 1); ctx.fillStyle = base; hjFr(x0 + shake, s, p.w, th - 1); ctx.fillStyle = hi; hjFr(x0 + 1 + shake, s, p.w - 2, 1);
    ctx.fillStyle = lo; hjFr(x0 + shake, s, 1, 1); hjFr(x0 + p.w - 1 + shake, s, 1, 1); hjFr(x0 + 3 + shake, s + 2, 4, 1); hjFr(x0 + p.w - 9 + shake, s + 3, 5, 1);
    if (p.type === 'crumb') { ctx.fillStyle = '#3a2f28'; hjFr(x0 + (p.w >> 1) + shake - 1, s, 1, th); hjFr(x0 + (p.w >> 1) + shake, s + 2, 2, 1); }
    if (p.type === 'goal') { for (let k = 0; k < 3; k++) { const lx = x0 + 3 + Math.floor(hjH(p.id * 3 + k) * (p.w - 8)); ctx.fillStyle = leaf; hjFr(lx + shake, s - 2, 3, 2); hjFr(lx + 1 + shake, s - 3, 2, 1); } }
    else hjSnowCap(p, x0 + shake, s, th, night, bgm); // (Dec 16) winter: snow on the branch and icicles under it, instead of the leaves
    if (p.type === 'move') { ctx.globalAlpha = 0.6 + 0.4 * Math.sin(story.t * 4 + p.id); tgR(x0 + 2, s + 1, 1, 1, '#e8ffb0'); tgR(x0 + p.w - 3, s + 1, 1, 1, '#e8ffb0'); ctx.globalAlpha = 1; }
    if (p.type === 'cp') {
      const lx = x0 + p.w - 6, lit = p.lit || m.cp === p;
      tgR(lx, s - 14, 1, 8, '#4a3024'); tgR(lx - 3, s - 8, 7, 8, lit ? '#ffd25a' : '#8a7a5a'); tgR(lx - 3, s - 8, 7, 1, '#4a3024'); tgR(lx - 3, s - 1, 7, 1, '#4a3024'); if (lit) { ctx.globalAlpha = 0.25 + 0.1 * Math.sin(story.t * 6); hjDisc(lx, s - 4, 11, '#ffd25a'); ctx.globalAlpha = 1; tgR(lx - 1, s - 6, 3, 4, '#fff6c8'); bloom(lx, s - 4, 28, 0.4 * hjDark(p.y)); } // (Dec 15) its bloom, where it is dark
    }
    if (p.type === 'goal') {
      ctx.globalAlpha = 0.18 + 0.06 * Math.sin(story.t * 3); for (let k = 0; k < 7; k++) { const ax = k - 3; ctx.fillStyle = '#fff2b8'; for (let h = 0; h < 90; h += 2) hjFr(px + ax * (6 + h * 0.35), s - h, 3, 2); } ctx.globalAlpha = 1;
      hjDisc(px, s - 4, 14, '#8a5a2e'); ctx.fillStyle = '#8a5a2e'; hjFr(px - 14, s - 4, 29, 4); hjDisc(px, s - 5, 11, '#a8743a'); for (let k = 0; k < 14; k++) tgR(px - 12 + k * 2, s - 6 + ((k * 5) % 3), 3, 1, k & 1 ? '#6a4a2a' : '#c79b5a');
      for (const dx of [-8, 0, 8]) tgR(px + dx - 1, s - 8, 3, 3, '#f6ecd9');
    }
    if (p.spring) {
      const sq = Math.max(0, (p.sq || 0) - 0), sc = sq > 0 ? 0.4 : 1; if (p.sq > 0) p.sq -= 0.016;
      const lh = Math.round(4 * sc), lw = 14;
      ctx.fillStyle = '#3f9a4a'; hjFr(px - 7, s - 1 - lh, lw, lh); ctx.fillStyle = '#6cd06a'; hjFr(px - 6, s - 1 - lh, lw - 2, 1); ctx.fillStyle = '#2f7a3a'; hjFr(px - 1, s - 1 - lh, 1, lh);
    }
  }
  // the silver bells
  m.P.sb.forEach((b, i) => { if (sbGot(b.id)) return; const s = sy(b.y); if (s < -24 || s > VH + 24) return; sbDraw(ctx, b.x, s + 6, story.t, i * 1.3); });
  // falling bits
  for (const q of m.parts) { const a2 = Math.max(0, Math.min(1, q.life * 2)); ctx.globalAlpha = a2; tgR(q.x, VH - 10 - (q.y - cam), 1, 1, q.c); if (q.c !== '#a89484') tgR(q.x - 1, VH - 10 - (q.y - cam), 3, 1, q.c); } ctx.globalAlpha = 1;
  // the bird
  hjFog(m, ox, bgm); // (Dec 16) the forest's ground fog, in front of the tower and the branches, behind the bird and you
  const b = m.bird, bx = Math.round(b.x), by = sy(b.y), fl = Math.floor(story.t * 11) & 1, sing = m.phase === 'rec' ? 1 : 0;
  ctx.globalAlpha = 0.18 + 0.06 * Math.sin(story.t * 5) + sing * 0.1; hjDisc(bx, by, 10 + sing * 3, '#bfe8ff'); ctx.globalAlpha = 1;
  const dirb = (b.mode === 'guide' ? 1 : 0), face = b.mode === 'guide' ? 1 : (b.face || 1), perched = b.mode !== 'guide' && b.pose !== 'fly';
  const fl2 = perched ? 0 : (b.mode === 'guide' ? fl : Math.floor(story.t * (b.flap || 11)) & 1);
  ctx.save(); if (face < 0) { ctx.translate(bx * 2, 0); ctx.scale(-1, 1); }
  if (perched) { tgR(bx - 1, by + 4, 1, 2, '#ffb040'); tgR(bx + 2, by + 4, 1, 2, '#ffb040'); }
  tgR(bx - 4, by - 1, 8, 4, '#4fa6e8'); tgR(bx - 3, by - 2, 6, 1, '#6cc0ff'); tgR(bx - 3, by + 2, 6, 2, '#f6f2e0'); tgR(bx - 6, by, 3, 1, '#ffd25a'); tgR(bx - 7, by + 1, 2, 1, '#ffd25a'); tgR(bx + 4, by - 3, 3, 3, '#4fa6e8'); tgR(bx + 6, by - 2, 2, 1, '#ffb040'); tgR(bx + 5, by - 3, 1, 1, '#14161a');
  if (perched) { tgR(bx - 3, by - 1, 6, 2, '#2f7ac8'); tgR(bx - 4, by, 2, 1, '#2f7ac8'); }
  else if (fl2) { tgR(bx - 3, by - 5, 5, 3, '#2f7ac8'); tgR(bx - 2, by - 6, 3, 1, '#2f7ac8'); } else { tgR(bx - 3, by + 1, 5, 3, '#2f7ac8'); }
  if (sing && Math.floor(story.t * 6) % 2) tgR(bx + 6, by - 1, 2, 1, '#ffb040'); // beak opens
  if (!dirb || m.phase === 'rec') { tgR(bx + 1, by - 6 + sing * 0, 1, 1, '#ffffff'); }
  ctx.restore();
  // singing: little notes drift from the beak into the microphone
  if (sing && !RM) for (let i = 0; i < 3; i++) { const k = ((story.t * 0.9 + i / 3) % 1), nx = Math.round(bx + face * (8 - k * 10)), ny = Math.round(by - 3 - Math.sin(k * Math.PI) * 6); ctx.globalAlpha = Math.sin(k * Math.PI); tgR(nx, ny, 2, 2, i % 2 ? '#ffe27a' : '#bfe8ff'); tgR(nx + 1, ny - 3, 1, 3, i % 2 ? '#ffe27a' : '#bfe8ff'); ctx.globalAlpha = 1; }
  // the player
  const px0 = Math.round(m.x), py0 = sy(m.y);
  ctx.globalAlpha = 0.28; tgR(px0 - 4, py0, 8, 1, '#0e0c18'); ctx.globalAlpha = 1;
  const pose = (m.phase === 'play' && Math.abs(m.vy) > 20) || m.phase === 'catch' && false ? 'jump' : (m.phase === 'rec' || m.phase === 'catch') ? 'stand' : 'jump';
  if (!m.dead) ctx.drawImage(FR[m.dir][pose], px0 - 9, py0 - 25);
  if (m.phase === 'catch' || m.phase === 'rec') { // the shotgun mic, held out towards the bird
    const k = Math.min(1, m.bt / 0.35), sd = m.dir === 'r' ? 1 : -1, hx = px0 + sd * 4, hy = py0 - 11, len = Math.round(3 + 6 * k);
    tgR(sd > 0 ? hx : hx - len, hy, len, 2, '#4a4658'); tgR(sd > 0 ? hx + len : hx - len - 3, hy - 1, 3, 4, '#8f8aa3'); tgR(sd > 0 ? hx + len : hx - len - 3, hy - 1, 3, 1, '#c7c3d3');
  }
  // wrap ghost at the screen edge
  if (px0 < 9) ctx.drawImage(FR[m.dir][pose], px0 - 9 + VW + 14, py0 - 25); else if (px0 > VW - 9) ctx.drawImage(FR[m.dir][pose], px0 - 9 - VW - 14, py0 - 25);
  hjSnow(m, ox);
  // outside the field (wide screens): dimmed, so its edges (where you wrap round) are clear
  if (ox > 0) { ctx.fillStyle = 'rgba(8,6,20,.45)'; hjFr(-ox, 0, ox, VH); hjFr(HJ_W, 0, SW - ox - HJ_W, VH); }
  // progress strip (at the screen's right edge)
  const hx = SW - ox - 7, hy0 = 34, hy1 = Math.round(VH * 0.55), pr = Math.max(0, Math.min(1, m.maxY / HJ_GOAL));
  ctx.globalAlpha = 0.55; tgR(hx, hy0, 3, hy1 - hy0, '#0e0c18'); ctx.globalAlpha = 1;
  for (let k = 1; k * HJ_CP < HJ_GOAL; k++) tgR(hx - 1, hy1 - Math.round((k * HJ_CP / HJ_GOAL) * (hy1 - hy0)), 5, 1, '#ffd25a');
  tgR(hx - 1, hy1 - Math.round(pr * (hy1 - hy0)) - 1, 5, 3, '#f6ecd9'); tgR(hx - 2, hy0 - 3, 7, 3, '#4fa6e8');
  if (story.fade > 0) { ctx.globalAlpha = Math.min(1, story.fade); ctx.fillStyle = INK; hjFr(-ox, 0, SW, VH); ctx.globalAlpha = 1; }
  ctx.restore();
  p.x = px0 + ox; p.y = py0; p.z = 0; view.cx = 0; view.cy = 0; // speech bubbles and Ari's phone anchor on the player (screen coords)
}
function forestBoot() {
  if (!FOREST_ONLY) return;
  startGame();
  const tick = () => { if (story.started && story.fadeDir === 0 && story.fade <= 0) { story.stage = 7; devUnlock(); travelMap.goTo('forest'); } else setTimeout(tick, 200); };
  setTimeout(tick, 300);
}

/* forest soundtrack layers by height: the scale on the right has 4 points (3 lanterns, then the top).
   Layer 0 from the start, one more per point passed: all 4 layers from the 3rd lantern on, and at the top. */
const hjLayers = m => { const passed = Math.min(4, Math.floor(Math.max(0, m.maxY) / HJ_CP)); return Array.from({ length: Math.min(4, 1 + passed) }, (_, i) => i); };
registerMinigame({ key: 'hj', update: hjUpdate, render: hjRender, pad: () => 'lr', audio: 'forest_climb', layers: hjLayers, minVW: HJ_W }); // minVW: a screen narrower than the field zooms out (ui/layout.js)
registerMission('forest', startForestRun, () => HJ_ON);

export { forestBoot };
