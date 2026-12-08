/* Church mission: the rose window puzzle. */
import { $, VH, VW, ctx, cv } from '../../engine/canvas.js';
import { INK } from '../../engine/palette.js';
import { mk, tgR } from '../../engine/gfx.js';
import { down, setUseEdge, useEdge } from '../../engine/input.js';
import { tr } from '../../engine/i18n.js';
import { gDisc } from '../../game/gear.js';
import { setQSig, story } from '../../game/state.js';
import { registerMinigame, registerMission } from '../../game/minigames.js';
import { toast } from '../../game/hud.js';
import { tone } from '../../engine/audio/synth.js';
import { p } from '../../game/player.js';
import { view } from '../../game/draw.js';
import { advance, dlg, tickDialog } from '../../game/dialog.js';
import { startGame } from '../../game/ui/overlays.js';
import { setNear } from '../../game/interact.js';
import { finishRecord, ringPhone, startCall, startRecord } from '../../game/recording.js';
import { devUnlock } from '../../debug/dev-menu.js';
import { travelMap } from '../../game/travel-map.js';

/* ---------- Church: the rose window puzzle ----------
   Three rings of glass saints (the team). Each ring has one clear pane. Turn the rings until all three clear panes
   line up at the bottom: the light falls on the bell and it rings. The middle ring drags the outer ring along. */
const ROSE_ONLY = false;
const RW_TAU = Math.PI * 2, RW_Q = Math.PI / 4;
const RW_SAINTS = [
  { hair: '#4a2f26', robe: '#c9884a', skin: '#f4cfb0', en: 'Saint Jonathan, who has no time for chatting', de: 'Sankt Jonathan, der keine Zeit zum Plaudern hat' },
  { hair: '#e8cf8a', robe: '#c79bd0', skin: '#f6d9c2', long: 1, en: 'Saint Ari, patron of robots', de: 'Sankt Ari, Schutzpatron der Roboter' },
  { hair: '#e8707c', robe: '#79b08e', skin: '#f4cfb0', en: 'Saint Valentin: "How hard can it be?"', de: 'Sankt Valentin: "Wie schwer kann das sein?"' },
  { hair: '#7f9cc8', robe: '#f0b26a', skin: '#f4cfb0', en: 'Saint Nico, keeper of the holy reboot', de: 'Sankt Nico, Hüter des heiligen Neustarts' },
  { hair: '#9a5a44', robe: '#7f9cc8', skin: '#f4cfb0', long: 1, en: 'Saint Florian, patron of no more surprises', de: 'Sankt Florian, Schutzpatron der Nicht-mehr-Überraschungen' },
  { hair: '#e8b999', robe: '#6a7d9a', skin: '#e8b999', beard: '#8a6150', en: 'Saint Joel, patron of the four sounds', de: 'Sankt Joel, Schutzpatron der vier Klänge' },
  { hair: '#5a7ab8', robe: '#8a6aa8', skin: '#f4cfb0', en: 'Saint Fabio, patron of tape recorders', de: 'Sankt Fabio, Schutzpatron der Tonbandgeräte' }
];
const RW_CLEAR = { en: 'A clear pane. The light shines right through.', de: 'Eine klare Scheibe. Das Licht scheint einfach durch.' };
const RW_GLASS = ['#3b4a8a', '#a8344a', '#3f7a5a', '#6a4a8a', '#b8842f', '#2f7a8a', '#8a3a6a', '#5a6aa8'];
const RW_RGB = RW_GLASS.map(h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
const RW_HOLE = [3, 6, 1];
const rwMod = (v, n) => ((v % n) + n) % n;
function rwLayout() {
  const rings = [];
  for (let r = 0; r < 3; r++) {
    const seq = []; let n = (r * 2) % 7;
    for (let k = 0; k < 8; k++) { if (k === RW_HOLE[r]) seq.push(-1); else { seq.push(n % 7); n++; } }
    rings.push(seq);
  }
  return rings;
}
function rwTurn(m, ring, d) { m.s[ring] += d; if (ring === 1) m.s[0] -= d; }
const rwAt = (m, i) => rwMod(RW_HOLE[i] + m.s[i], 8);
const rwSolved = m => [0, 1, 2].every(i => rwAt(m, i) === 4);
const rwOff = m => [0, 1, 2].filter(i => rwAt(m, i) !== 4).length;
function rwScramble(m) {
  m.s = [0, 1, 2].map(i => rwMod(4 - RW_HOLE[i], 8));
  let guard = 0;
  do { for (let i = 0; i < 7; i++) rwTurn(m, Math.floor(Math.random() * 3), Math.random() < 0.5 ? -1 : 1); } while (guard++ < 30 && (rwSolved(m) || rwOff(m) < 2));
  m.ang = m.s.map(v => v * RW_Q);
}
function startChurchRun() {
  if (story.fadeDir !== 0) return;
  tone(392, 0.1, 'triangle', 0.05); tone(587, 0.14, 'triangle', 0.05, 0.08);
  story.fadeDir = 1; story.fadeCb = rwStart;
}
function rwStart() {
  story.place = 'church'; setQSig('#'); setNear(null); story.think = 0; try { $('think').hidden = true; } catch (e) {}
  story.recording = null; try { $('rec').hidden = true; } catch (e) {}
  story.mg = { rw: true, phase: 'play', t: 0, bt: 0, sel: 1, s: [0, 0, 0], ang: [0, 0, 0], rings: rwLayout(), kp: {}, rep: 0, repK: '', bell: 0, notes: [], moves: 0, told: false, geo: null, oc: null, img: null, solvedAt: 0 };
  rwScramble(story.mg);
}
function rwTry(m, d) {
  if (m.phase !== 'play') return;
  const was = rwAt(m, m.sel);
  rwTurn(m, m.sel, d); m.moves++;
  tone(d > 0 ? 262 : 247, 0.05, 'square', 0.02); tone(d > 0 ? 330 : 311, 0.06, 'triangle', 0.03, 0.03);
  if (rwAt(m, m.sel) === 4 && was !== 4) tone(784, 0.18, 'triangle', 0.04, 0.05);
  const k = rwMod(4 - m.s[m.sel], 8), who = m.rings[m.sel][k]; // the pane now at the BOTTOM (the goal position)
  toast(tr(who < 0 ? RW_CLEAR : RW_SAINTS[who]), 2.2);
}
function rwUpdate(dt) {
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
  let settled = true;
  for (let i = 0; i < 3; i++) { const tg = m.s[i] * RW_Q; m.ang[i] += (tg - m.ang[i]) * Math.min(1, dt * 13); if (Math.abs(tg - m.ang[i]) < 0.004) m.ang[i] = tg; else if (Math.abs(tg - m.ang[i]) > 0.05) settled = false; }
  for (const q of m.notes) { q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; } m.notes = m.notes.filter(q => q.life > 0);
  const key = n => { const d = down(n), e = d && !m.kp[n]; m.kp[n] = d; return e; };
  const eL = key('left'), eR = key('right'), eU = key('up'), eD = key('down'), eUse = key('use'), eJ = key('jump');
  if (m.phase === 'play' && story.fadeDir === 0 && !dlg.open) {
    if (eU) { m.sel = Math.max(0, m.sel - 1); tone(440, 0.04, 'square', 0.015); }
    if (eD) { m.sel = Math.min(2, m.sel + 1); tone(392, 0.04, 'square', 0.015); }
    let d = 0;
    if (eL) { d = -1; m.rep = 0.38; m.repK = 'left'; } else if (eR || eUse || eJ) { d = 1; m.rep = 0.38; m.repK = eR ? 'right' : (eUse ? 'use' : 'jump'); }
    else if (m.repK && down(m.repK)) { m.rep -= dt; if (m.rep <= 0) { d = m.repK === 'left' ? -1 : 1; m.rep = 0.22; } } else m.repK = '';
    if (d) rwTry(m, d);
    if (settled && rwSolved(m)) { m.phase = 'beam'; m.bt = 0; [0, 1, 2, 3].forEach(i => tone([523.25, 659.25, 783.99, 1046.5][i], 0.35, 'triangle', 0.045, i * 0.1)); }
  } else if (m.phase === 'beam') {
    m.bt += dt;
    if (m.bt >= 1.5) { m.phase = 'ring'; m.bell = 1; startRecord('rope'); }
  } else if (m.phase === 'ring') {
    m.bell = Math.max(0, m.bell - dt / 4.2);
    if (Math.random() < dt * 5) m.notes.push({ x: Math.random() * 20 - 10, y: 0, vx: Math.random() * 14 - 7, vy: -16 - Math.random() * 12, life: 1.5 });
  }
}
function rwSaint(x, y, s, sm) {
  const g = tgR;
  if (sm) {
    g(x - 1, y - 4, 3, 1, '#ffe27a'); g(x - 1, y - 3, 3, 1, s.hair); g(x - 1, y - 2, 3, 1, s.skin); g(x - 2, y - 1, 5, 4, s.robe); g(x - 2, y + 3, 5, 1, '#1d1a26');
    return;
  }
  g(x - 2, y - 6, 5, 1, '#ffe27a'); g(x - 3, y - 5, 1, 1, '#ffe27a'); g(x + 3, y - 5, 1, 1, '#ffe27a');
  g(x - 1, y - 5, 3, 1, s.hair); if (s.long) { g(x - 2, y - 4, 1, 3, s.hair); g(x + 2, y - 4, 1, 3, s.hair); }
  g(x - 1, y - 4, 3, 3, s.skin); g(x - 1, y - 3, 1, 1, '#2b2233'); g(x + 1, y - 3, 1, 1, '#2b2233');
  if (s.beard) g(x - 1, y - 2, 3, 1, s.beard);
  g(x - 2, y - 1, 5, 1, s.robe); g(x - 3, y, 7, 4, s.robe); g(x - 3, y + 4, 7, 1, '#1d1a26'); g(x - 1, y + 1, 3, 2, '#ffe27a');
}
function rwBell(cx, fy, m, bright) {
  const g = tgR, sw = Math.round(Math.sin(m.t * 17) * 3.2 * m.bell);
  g(cx - 9, fy - 9, 19, 2, '#6a4a3e'); g(cx - 9, fy - 9, 2, 16, '#6a4a3e'); g(cx + 8, fy - 9, 2, 16, '#6a4a3e');
  const rows = [[-7, 1, '#e6c15a'], [-6, 3, '#e6c15a'], [-5, 5, '#e6c15a'], [-4, 7, '#e6c15a'], [-3, 7, '#e6c15a'], [-2, 9, '#e6c15a'], [-1, 9, '#e6c15a'], [0, 11, '#c79b3a'], [1, 11, '#a8842f']];
  rows.forEach(([dy, w, c], i) => { const o = Math.round(sw * (i + 1) / 9); g(cx - (w >> 1) + o, fy + dy, w, 1, bright && i < 5 ? '#fff0a8' : c); if (i > 1 && i < 8) g(cx - (w >> 1) + o + 1, fy + dy, 1, 1, '#fff0a8'); });
  g(cx - 1 + Math.round(sw), fy + 2, 3, 2, '#3a2f45');
}
function rwRender() {
  const m = story.mg; if (!m) return;
  const R = Math.max(32, Math.min(72, Math.floor((VH - 56) / 2))), cx = Math.floor(VW / 2), cy = R + 9,  /* centred (Dec 8; was 26 px to the right on narrow screens) */ fy = cy + R + 12;
  m.geo = { cx, cy, R };
  const lit = m.phase !== 'play', beamK = m.phase === 'beam' ? Math.min(1, m.bt / 1.1) : (lit ? 1 : 0);
  const sm = R < 48;
  // wall
  tgR(0, 0, VW, VH, '#2d2940');
  for (let y = 0; y < fy; y += 12) { tgR(0, y, VW, 1, '#37324d'); for (let x = ((y / 12) & 1) * 12; x < VW; x += 24) tgR(x, y, 1, 12, '#37324d'); }
  tgR(0, 0, 14, fy, '#413b5a'); tgR(VW - 14, 0, 14, fy, '#413b5a'); tgR(14, 0, 2, fy, '#2a2639'); tgR(VW - 16, 0, 2, fy, '#2a2639'); tgR(2, 0, 2, fy, '#544c70'); tgR(VW - 4, 0, 2, fy, '#544c70');
  // floor
  tgR(0, fy, VW, VH - fy, '#5b4f5f');
  for (let y = fy; y < VH; y += 8) for (let x = ((((y - fy) / 8) | 0) & 1) * 16 - 16; x < VW; x += 32) tgR(x, y, 16, 8, '#675a68');
  tgR(0, fy, VW, 1, '#2a2639'); tgR(cx - 14, fy + 1, 28, VH - fy - 1, '#8a3a4a'); tgR(cx - 14, fy + 1, 2, VH - fy - 1, '#c9606e'); tgR(cx + 12, fy + 1, 2, VH - fy - 1, '#c9606e');
  // the window
  const RR = R + 5, Wd = RR * 2 + 1;
  if (!m.oc || m.oc[0].width !== Wd) { m.oc = mk(Wd, Wd); m.img = m.oc[1].createImageData(Wd, Wd); }
  const D = m.img.data, bo = [R, R * 0.66, R * 0.36, R * 0.14], pulse = 0.55 + 0.45 * Math.sin(story.t * 6), sel = m.sel;
  for (let y = 0; y < Wd; y++) for (let x = 0; x < Wd; x++) {
    const o = (y * Wd + x) * 4, dx = x - RR, dy = y - RR, r = Math.sqrt(dx * dx + dy * dy);
    let cr = 0, cg = 0, cb = 0, ca = 255;
    if (r > RR) ca = 0;
    else if (r > R + 0.6) { const e = r - R; if (e < 1.8) { cr = 29; cg = 26; cb = 38; } else if (e > RR - R - 1.2) { cr = 100; cg = 92; cb = 130; } else { const sh = ((dx + dy) & 3) === 0 ? 8 : 0; cr = 74 + sh; cg = 68 + sh; cb = 102 + sh; } }
    else {
      let ri = -1; if (r >= bo[1]) ri = 0; else if (r >= bo[2]) ri = 1; else if (r >= bo[3]) ri = 2;
      let lead = false;
      for (let b = 0; b < 4; b++) if (Math.abs(r - bo[b]) < 0.65) lead = true;
      if (ri < 0) { const th = Math.atan2(dx, -dy), q = Math.abs(rwMod(th, RW_Q) - RW_Q / 2) * r; if (q < 0.5 || r < 2) { cr = 29; cg = 26; cb = 38; } else { cr = 230; cg = 193; cb = 90; } }
      else {
        const th = Math.atan2(dx, -dy), a = rwMod(th - m.ang[ri], RW_TAU), f = (a + Math.PI / 8) / RW_Q, k = Math.floor(f) % 8, fr = f - Math.floor(f);
        if (Math.min(fr, 1 - fr) * RW_Q * r < 0.65) lead = true;
        if (lead) { cr = 29; cg = 26; cb = 38; }
        else if (k === RW_HOLE[ri]) { const w = lit ? 255 : 244, bl = lit ? 255 : 196; cr = w; cg = w - 4; cb = bl; }
        else { const c = RW_RGB[(k + ri * 3) % 8], sh = ((dx - dy) % 9 === 0) ? 22 : 0, dk = 1 - 0.18 * (r / R); cr = Math.min(255, c[0] * dk + sh); cg = Math.min(255, c[1] * dk + sh); cb = Math.min(255, c[2] * dk + sh); }
      }
      if (m.phase === 'play' && ((Math.abs(r - bo[sel]) < 0.9) || (Math.abs(r - bo[sel + 1]) < 0.9 && sel < 2) || (sel === 2 && Math.abs(r - bo[3]) < 0.9))) { cr = 255 * pulse + cr * (1 - pulse); cg = 246 * pulse + cg * (1 - pulse); cb = 200 * pulse + cb * (1 - pulse); }
    }
    D[o] = cr; D[o + 1] = cg; D[o + 2] = cb; D[o + 3] = ca;
  }
  m.oc[1].putImageData(m.img, 0, 0);
  ctx.drawImage(m.oc[0], cx - RR, cy - RR);
  // the saints
  for (let ri = 0; ri < 3; ri++) {
    const rm = (bo[ri] + bo[ri + 1]) / 2;
    for (let k = 0; k < 8; k++) {
      const who = m.rings[ri][k]; if (who < 0) continue;
      const a = k * RW_Q + m.ang[ri];
      rwSaint(Math.round(cx + Math.sin(a) * rm), Math.round(cy - Math.cos(a) * rm), RW_SAINTS[who], sm || ri === 2);
    }
  }
  // target marker + side arrows
  if (m.phase === 'play') {
    const my = cy + R + 8; ctx.globalAlpha = 0.55 + 0.45 * Math.sin(story.t * 5);
    tgR(cx, my, 1, 1, '#ffe27a'); tgR(cx - 1, my + 1, 3, 1, '#ffe27a'); tgR(cx - 2, my + 2, 5, 1, '#ffe27a'); tgR(cx - 3, my + 3, 7, 1, '#ffe27a');
    ctx.globalAlpha = 1;
    const ax = R + 14 + Math.round(Math.sin(story.t * 5) * 1.5);
    for (let i = 0; i < 4; i++) { tgR(cx - ax + i, cy - 4 + i, 1, 9 - i * 2, '#f6ecd9'); tgR(cx + ax - i, cy - 4 + i, 1, 9 - i * 2, '#f6ecd9'); }
  }
  // altar and bell
  const by = fy + 6;
  tgR(cx - 31, by + 8, 62, 12, '#8a7d70'); tgR(cx - 33, by + 6, 66, 3, '#cbbba5'); tgR(cx - 33, by + 6, 66, 1, '#e6dac6'); tgR(cx - 31, by + 19, 62, 1, '#5a5048');
  for (const sx of [-26, 26]) { tgR(cx + sx - 1, by - 3, 3, 9, '#f6ecd9'); tgR(cx + sx - 1, by - 3, 1, 9, '#d8cdb8'); const fl = 1 + (Math.floor(story.t * 9 + sx) & 1); tgR(cx + sx, by - 5 - fl, 1, 2 + fl, '#ffd25a'); tgR(cx + sx, by - 4, 1, 1, '#fff6c8'); }
  // the beam
  if (beamK > 0) {
    const y0 = cy + R - 1, y1 = by - 2, L = (y1 - y0) * beamK;
    for (let i = 0; i < L; i += 1) { const w = 7 + Math.round(i / (y1 - y0) * 9); ctx.globalAlpha = 0.32; tgR(cx - w, y0 + i, w * 2 + 1, 1, '#fff2b8'); ctx.globalAlpha = 0.45; tgR(cx - (w >> 1), y0 + i, w + 1, 1, '#ffffff'); }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 14; i++) { const t = (story.t * 0.35 + i * 0.137) % 1, yy = y0 + t * L, xx = cx + Math.sin(i * 7.3 + story.t * 1.5) * (4 + 7 * t); ctx.globalAlpha = 0.8 * (1 - Math.abs(t - 0.5) * 2); tgR(Math.round(xx), Math.round(yy), 1, 1, '#ffffff'); }
    ctx.globalAlpha = 1;
    if (beamK >= 1) { ctx.globalAlpha = 0.18 + 0.08 * Math.sin(story.t * 8); gDisc(cx, by + 3, 16, '#fff2b8'); ctx.globalAlpha = 1; }
  }
  rwBell(cx, by - 1, m, beamK >= 1);
  for (const q of m.notes) { tgR(Math.round(cx + q.x), Math.round(by - 14 + q.y), 2, 3, '#ffe27a'); tgR(Math.round(cx + q.x) + 1, Math.round(by - 15 + q.y), 2, 1, '#ffe27a'); }
  if (story.fade > 0) { ctx.globalAlpha = Math.min(1, story.fade); ctx.fillStyle = INK; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1; }
  p.x = 34; p.y = VH - 18; p.z = 0; view.cx = 0; view.cy = 0; // no player in this scene: speech bubbles and Ari's phone sit at the lower left
}
// tap a ring to pick it; tap the picked ring again to turn it (left half = back, right half = forward);
// or swipe along a ring (Dec 8): it turns one pane per eighth of a turn, in the direction of the swipe
let rwDrag = null;
const rwPt = e => { const rc = cv.getBoundingClientRect(), sc = cv.clientWidth / VW; return { x: (e.clientX - rc.left) / sc, y: (e.clientY - rc.top) / sc }; };
const rwAng = (m, q) => Math.atan2(q.x - m.geo.cx, -(q.y - m.geo.cy)); // clockwise from the top, like the rings' angles
cv.addEventListener('pointerdown', e => {
  const m = story.mg; if (!m || !m.rw || m.phase !== 'play' || !m.geo || story.fadeDir !== 0 || dlg.open) return;
  const q = rwPt(e), { cx, cy, R } = m.geo, r = Math.hypot(q.x - cx, q.y - cy); if (r > R + 2) return;
  const ri = r >= R * 0.66 ? 0 : r >= R * 0.36 ? 1 : r >= R * 0.14 ? 2 : -1; if (ri < 0) return;
  rwDrag = { id: e.pointerId, was: ri === m.sel, th: rwAng(m, q), acc: 0, moved: false };
  if (ri !== m.sel) { m.sel = ri; tone(440, 0.04, 'square', 0.015); }
  try { cv.setPointerCapture(e.pointerId); } catch (x) {}
});
cv.addEventListener('pointermove', e => {
  const m = story.mg, D = rwDrag; if (!D || e.pointerId !== D.id || !m || !m.rw || m.phase !== 'play' || !m.geo) return;
  const th = rwAng(m, rwPt(e)); let d = th - D.th; while (d > Math.PI) d -= RW_TAU; while (d < -Math.PI) d += RW_TAU; D.th = th; D.acc += d;
  while (Math.abs(D.acc) >= RW_Q * 0.55) { const s = Math.sign(D.acc); rwTry(m, s); D.acc -= s * RW_Q; D.moved = true; }
});
const rwUp = e => {
  const m = story.mg, D = rwDrag; if (!D || e.pointerId !== D.id) return; rwDrag = null;
  if (e.type !== 'pointerup' || D.moved || !D.was || !m || !m.rw || m.phase !== 'play' || !m.geo) return;
  rwTry(m, rwPt(e).x < m.geo.cx ? -1 : 1); // a tap on the ring that was already picked: turn it by one pane
};
['pointerup', 'pointercancel'].forEach(t => cv.addEventListener(t, rwUp));
function roseBoot() {
  if (!ROSE_ONLY) return;
  startGame();
  const tick = () => { if (story.started && story.fadeDir === 0 && story.fade <= 0) { story.stage = 7; devUnlock(); travelMap.goTo('church'); } else setTimeout(tick, 200); };
  setTimeout(tick, 300);
}

registerMinigame({ key: 'rw', update: rwUpdate, render: rwRender, pad: () => 'dpad', audio: 'church_rosewindow' });
registerMission('church', startChurchRun);

export { roseBoot };
