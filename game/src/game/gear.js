/* The gear card (tape recorder, shotgun mic, headphones) and drawing the gear on the player. */
import { $, VH, VW, ctx, cv } from '../engine/canvas.js';
import { RM } from '../engine/i18n.js';

/* ---------- gear card (tape recorder, shotgun mic, headphones) ---------- */
let gearAt = 0;
let gc = null; // the context the gear is drawn on: the game canvas, or another one (the quest finisher, ui/finisher.js)
const G = () => gc || ctx;
function gR(x, y, w, h, c) { const g = G(); g.fillStyle = c; g.fillRect(x, y, w, h); }
function gDisc(cx, cy, r, c) { const g = G(); g.fillStyle = c; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.6) g.fillRect(cx + x, cy + y, 1, 1); }
/* the tape recorder, 44 x 31 game pixels. o (optional, the quest finisher): g = the context to draw on, spin = the reels'
   angle, needle = the level meter 0..1, rec = the REC light on */
function drawRecorder(x, y, t, o) {
  if (o && o.g) { const prev = gc; gc = o.g; try { drawRecorder(x, y, t, { ...o, g: null }); } finally { gc = prev; } return; }
  gR(x + 11, y + 2, 22, 2, '#7a5238'); gR(x + 11, y + 2, 2, 5, '#7a5238'); gR(x + 31, y + 2, 2, 5, '#7a5238');
  gR(x + 1, y + 6, 42, 25, '#23262b'); gR(x + 2, y + 7, 40, 23, '#aab2bb'); gR(x + 2, y + 7, 40, 1, '#dfe4ea');
  for (const rx of [14, 30]) {
    gDisc(x + rx, y + 16, 7, '#23262b'); gDisc(x + rx, y + 16, 6, '#59616b'); gDisc(x + rx, y + 16, 4, '#23262b'); gDisc(x + rx, y + 16, 1, '#f6ecd9');
    const a = (o && o.spin != null ? o.spin : t * 2) + (rx > 20 ? 1 : 0);
    for (let k = 0; k < 3; k++) { const b = a + k * 2.094; gR(Math.round(x + rx + Math.cos(b) * 3), Math.round(y + 16 + Math.sin(b) * 3), 1, 1, '#f6ecd9'); }
  }
  gR(x + 14, y + 9, 16, 1, '#7a5238'); gR(x + 14, y + 23, 5, 1, '#7a5238'); gR(x + 25, y + 23, 5, 1, '#7a5238'); gR(x + 19, y + 22, 6, 3, '#23262b');
  gR(x + 4, y + 25, 11, 4, '#f6ecd9'); gR(x + 4, y + 25, 11, 1, '#23262b'); gR(o && o.needle != null ? x + 5 + Math.round(Math.max(0, Math.min(1, o.needle)) * 8) : x + 9 + Math.round(Math.sin(t * 6) * 1.2), y + 26, 1, 3, '#d4636d');
  gR(x + 18, y + 27, 3, 2, '#23262b'); gR(x + 22, y + 27, 3, 2, '#23262b'); gR(x + 26, y + 27, 3, 2, o && o.rec ? '#ff6a5a' : '#d4636d'); if (o && o.rec) gR(x + 25, y + 26, 5, 1, '#ff9a8a'); gDisc(x + 36, y + 26, 2, '#23262b'); gR(x + 36, y + 24, 1, 2, '#f6ecd9');
}
function drawMic(x, y) {
  const m = y + 13;
  gR(x + 2, m, 38, 6, '#2f343b'); gR(x + 2, m, 38, 1, '#8a929c'); gR(x + 2, m + 1, 38, 1, '#59616b'); gR(x + 2, m + 5, 38, 1, '#14161a');
  for (let c = 6; c < 34; c += 3) gR(x + 2 + c, m + 2, 1, 2, '#0e0f12');
  gR(x + 2, m, 4, 6, '#1b1d22'); gR(x + 36, m, 4, 6, '#9aa3ad'); gR(x + 36, m, 4, 1, '#dfe4ea'); gR(x + 36, m + 5, 4, 1, '#59616b');
}
function drawPhones(x, y) {
  const cx = x + 22, cy = y + 17;
  for (let a = 3.2; a <= 6.22; a += 0.05) { const px = Math.round(cx + Math.cos(a) * 15), py = Math.round(cy + Math.sin(a) * 14); gR(px, py, 2, 2, '#23262b'); }
  gR(cx - 5, y + 2, 10, 2, '#59616b');
  gR(x + 6, y + 14, 2, 4, '#9aa3ad'); gR(x + 36, y + 14, 2, 4, '#9aa3ad');
  for (const cxp of [x + 3, x + 33]) {
    gR(cxp, y + 17, 8, 12, '#14161a'); gR(cxp + 1, y + 18, 6, 10, '#3a3f48'); gR(cxp + 2, y + 20, 4, 6, '#23262b'); gR(cxp + 1, y + 18, 6, 1, '#6b727d');
  }
  gR(x + 11, y + 19, 2, 8, '#0e0f12'); gR(x + 31, y + 19, 2, 8, '#0e0f12');
}
function drawGear() {
  if (!gearAt) return;
  const t = (performance.now() - gearAt) / 1000;
  const PW = 156, PH = 50, px = Math.floor((VW - PW) / 2);
  const cr = cv.getBoundingClientRect(), br = $('dlg').getBoundingClientRect(), sc = cv.clientWidth / VW;
  let py = Math.round((br.bottom - cr.top) / sc) + 5;
  if (py + PH > VH - 4) py = Math.round((br.top - cr.top) / sc) - PH - 5;
  py = Math.max(4, Math.min(VH - PH - 4, py));
  const k0 = RM ? 1 : Math.min(1, t / 0.18);
  ctx.globalAlpha = k0; gR(px - 1, py - 1, PW + 2, PH + 2, '#f6ecd9'); gR(px, py, PW, PH, '#2b2233'); gR(px + 2, py + 2, PW - 4, PH - 4, '#3a2f45'); ctx.globalAlpha = 1;
  const fns = [(x, y) => drawRecorder(x, y, t), drawMic, drawPhones];
  for (let i = 0; i < 3; i++) {
    const k = RM ? 1 : Math.max(0, Math.min(1, (t - 0.2 - i * 0.25) / 0.25));
    if (k <= 0) continue;
    const bob = RM ? 0 : Math.round(Math.sin(t * 2.6 + i * 1.7) * 0.9);
    const ix = px + 5 + i * 50, iy = py + 8 + Math.round((1 - k) * 8) + bob;
    ctx.globalAlpha = k; fns[i](ix, iy); ctx.globalAlpha = 1;
  }
}
function setGearAt(v) { gearAt = v; return v; }

export { drawGear, drawRecorder, gDisc, setGearAt };
