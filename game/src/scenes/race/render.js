/* Race: drawing the road, the scenery and the cars. */
import { VH, VW, ctx } from '../../engine/canvas.js';
import { INK } from '../../engine/palette.js';
import { mk } from '../../engine/gfx.js';
import { bloom } from '../../game/bloom.js';
import { down } from '../../engine/input.js';
import { RM, tr } from '../../engine/i18n.js';
import { story } from '../../game/state.js';
import { registerMinigame } from '../../game/minigames.js';
import { startGame } from '../../game/ui/overlays.js';
import { RACE_ONLY, RC, RCC, RCF_N, RC_HAZE, rcCss, rcFogCol, rcH } from './common.js';
import { RCT, RC_KINDS } from './track.js';
import { RCS, rcCarImg } from './sprites.js';
import { rcFmt } from './scoreboard.js';
import { rcStart, rcUpdate, rcZP } from './race.js';
import { arcText, arcTextW } from '../../engine/font3x5.js';
import { MG_DIG } from '../market/jumprun.js';
import { devUnlock } from '../../debug/dev-menu.js';

/* ---------- render ---------- */
const rcLZ = new Float64Array(RC.DRAW + 3), rcLX = new Float64Array(RC.DRAW + 3), rcLY = new Float64Array(RC.DRAW + 3), rcLG = new Float64Array(RC.DRAW + 3);
const rcSX = new Float64Array(RC.DRAW + 3), rcSY = new Float64Array(RC.DRAW + 3), rcSG = new Float64Array(RC.DRAW + 3), rcLW = new Float64Array(RC.DRAW + 3);
const RCV = { HOR: 80, camY: 0, lat: 0, base: 0, fr: 0, zP: 0, bk: [], tunnel: false };
function rcBand(yB, yA, xl1, xr1, xl2, xr2, col) {
  const h = yA - yB; if (h <= 0) return;
  ctx.fillStyle = col;
  const y0 = Math.max(0, yB), y1 = Math.min(VH, yA);
  for (let y = y0; y < y1; y++) {
    const t = (y + 0.5 - yB) / h, xl = Math.round(xl2 + (xl1 - xl2) * t), xr = Math.round(xr2 + (xr1 - xr2) * t);
    if (xr > xl) ctx.fillRect(xl, y, xr - xl, 1);
  }
}
function rcLines(m) {
  const V = RCV, T = RCT, N = T.n, SEG = RC.SEG, F = RC.F;
  const camZ = m.dist, base = Math.floor(camZ / SEG), fr = camZ - base * SEG;
  V.base = base; V.fr = fr;
  const pz = camZ + V.zP, pi = Math.floor(pz / SEG) % N, pt = (pz % SEG) / SEG;
  const yP = T.y[pi] + (T.y[(pi + 1) % N] - T.y[pi]) * pt;
  V.camY = yP + RC.CAMH; V.lat = m.px * RC.U; V.tunnel = T.k[pi] === 2;
  let x = 0, dx = -(T.c[base % N] * fr / SEG);
  for (let n = 0; n <= RC.DRAW; n++) {
    const idx = (base + n) % N, i2 = (idx + 1) % N;
    const z = n * SEG - fr; let zc = z, t0 = 0;
    if (z < RC.ZMIN) { zc = RC.ZMIN; t0 = (zc - z) / SEG; }
    const X = x + dx * t0, Y = T.y[idx] + (T.y[i2] - T.y[idx]) * t0, G = T.g[idx] + (T.g[i2] - T.g[idx]) * t0, sc = F / zc;
    rcLZ[n] = zc; rcLX[n] = X; rcLY[n] = Y; rcLG[n] = G;
    rcSX[n] = VW / 2 + sc * (X - V.lat); rcSY[n] = V.HOR + sc * (V.camY - Y); rcSG[n] = V.HOR + sc * (V.camY - G); rcLW[n] = sc * RC.U;
    x += dx; dx += T.c[idx];
  }
}
function rcSkyCol(t) {
  const S = [[0, [20, 24, 66]], [0.45, [58, 56, 120]], [0.78, [138, 90, 138]], [1, [214, 134, 104]]];
  for (let i = 1; i < S.length; i++) if (t <= S[i][0]) { const [t0, c0] = S[i - 1], [t1, c1] = S[i], u = (t - t0) / (t1 - t0); return rcCss([c0[0] + (c1[0] - c0[0]) * u, c0[1] + (c1[1] - c0[1]) * u, c0[2] + (c1[2] - c0[2]) * u]); }
  return rcCss(S[S.length - 1][1]);
}
function rcFogImg(img, lv) {
  if (lv <= 0) return img;
  const arr = img._fg || (img._fg = []); if (arr[lv]) return arr[lv];
  const [c, g] = mk(img.width, img.height); g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = (lv / (RCF_N - 1)) * 0.82; g.fillStyle = rcCss(RC_HAZE); g.fillRect(0, 0, img.width, img.height);
  arr[lv] = c; return c;
}
function rcSpr(img, cx, by, w, h, lv) {
  img = rcFogImg(img, lv || 0);
  const ww = Math.max(1, Math.round(w)), hh = Math.max(1, Math.round(h)), x0 = Math.round(cx - ww / 2), y0 = Math.round(by - hh);
  if (x0 >= VW || x0 + ww <= 0 || y0 >= VH || by <= 0) return;
  ctx.drawImage(img, x0, y0, ww, hh);
}
function rcSeg(m, n, abs) {
  const V = RCV, T = RCT, N = T.n, SEG = RC.SEG, U = RC.U, F = RC.F, idx = abs % N, k = T.k[idx], a = n, b = n + 1;
  const fi = Math.min(RCF_N - 1, Math.floor(Math.pow(n / RC.DRAW, 1.6) * RCF_N));
  const yA = Math.round(rcSY[a]), yB = Math.round(rcSY[b]), sxA = rcSX[a], sxB = rcSX[b], wA = rcLW[a], wB = rcLW[b];
  const stripe = Math.floor(abs / 3) & 1, dash = (abs % 6) < 3;
  const B = (l, r, hex) => rcBand(yB, yA, sxA + l * wA, sxA + r * wA, sxB + l * wB, sxB + r * wB, rcFogCol(hex, fi));
  const WL = RC.WL, WR = RC.WR;
  // ground at street level beside the walls of a ramp (only visible while the eye is above street level)
  if (k !== 2 && k !== 0) {
    if (V.camY > rcLG[a]) {
      const gA = Math.round(rcSG[a]), gB = Math.round(rcSG[b]), g1 = rcFogCol(RCC.gr[stripe], fi), g2 = rcFogCol(RCC.sw[stripe], fi);
      rcBand(gB, gA, -6000, sxA + WL * wA, -6000, sxB + WL * wB, g1); rcBand(gB, gA, sxA + (WL - 1.3) * wA, sxA + WL * wA, sxB + (WL - 1.3) * wB, sxB + WL * wB, g2);
      rcBand(gB, gA, sxA + WR * wA, 6000, sxB + WR * wB, 6000, g1); rcBand(gB, gA, sxA + WR * wA, sxA + (WR + 1.3) * wA, sxB + WR * wB, sxB + (WR + 1.3) * wB, g2);
    }
  }
  if (yA > yB) {
    if (k === 0) { B(-80, 80, RCC.gr[stripe]); B(-2.4, -1.12, RCC.sw[stripe]); B(-1.12, -1.0, RCC.kb[stripe]); }
    else { B(-80, 80, RCC.fl); B(WL, -1.0, RCC.kb[stripe]); }
    const fin = abs === m.finAbs;
    if (fin) { B(-1.0, 3.35, '#d8dbe6'); for (let q = 0; q < 14; q++) { if (((q + (abs & 1)) & 1) === 0) B(-1.0 + q * (4.35 / 14), -1.0 + (q + 1) * (4.35 / 14), '#14151f'); } }
    else {
      B(-1.0, 1.0, RCC.as[stripe]); B(-0.98, -0.93, RCC.ln); B(0.93, 0.98, RCC.ln); if (dash) B(-0.025, 0.025, RCC.ln);
      B(1.0, 1.35, RCC.md[stripe]); B(1.09, 1.26, RCC.md2);
      B(1.35, 3.35, RCC.as[stripe]); B(1.39, 1.44, RCC.ln); B(3.26, 3.31, RCC.ln); if (dash) B(2.335, 2.385, RCC.ln);
    }
    if (k === 0) { B(3.35, 3.47, RCC.kb[stripe]); B(3.47, 4.9, RCC.sw[stripe]); } else B(3.35, WR, RCC.kb[stripe]);
  }
  // retaining walls, tunnel walls, ceiling, the cross street's slab
  if (k !== 0) {
    const zA = rcLZ[a], zB = rcLZ[b];
    for (let side = -1; side <= 1; side += 2) {
      const wx = side < 0 ? WL : WR, xA = sxA + wx * wA, xB = sxB + wx * wB, dxw = xB - xA;
      if (Math.abs(dxw) < 0.01) continue;
      const tA = k === 2 ? rcSG[a] + RC.SLAB * F / zA : rcSG[a] - 160 * F / zA, tB = k === 2 ? rcSG[b] + RC.SLAB * F / zB : rcSG[b] - 160 * F / zB;
      const lo = Math.max(0, Math.floor(Math.min(xA, xB))), hi = Math.min(VW, Math.ceil(Math.max(xA, xB)));
      const cBase = rcFogCol(k === 2 ? RCC.tw : RCC.wl[stripe], fi), cCap = rcFogCol(RCC.cap, fi), cGr = rcFogCol(k === 2 ? RCC.tw2 : RCC.groove, fi), cBs = rcFogCol(RCC.base, fi), cLamp = rcFogCol((abs % 5) < 2 ? RCC.lampA : RCC.lampB, fi);
      for (let c = lo; c < hi; c++) {
        const u = (c + 0.5 - xA) / dxw; if (u < 0 || u > 1) continue;
        const yb = Math.round(yA + (yB - yA) * u), yt = Math.round(tA + (tB - tA) * u), h = yb - yt; if (h <= 0) continue;
        ctx.fillStyle = cBase; ctx.fillRect(c, yt, 1, h);
        if (k === 2) {
          ctx.fillStyle = cLamp; ctx.fillRect(c, yt + Math.round(h * 0.07), 1, Math.max(1, Math.round(h * 0.09)));
          ctx.fillStyle = cBs; ctx.fillRect(c, yb - Math.max(1, Math.round(h * 0.1)), 1, Math.max(1, Math.round(h * 0.1)));
          if (u < 0.06 && (abs & 1) === 0) { ctx.fillStyle = cGr; ctx.fillRect(c, yt, 1, h); }
        } else {
          ctx.fillStyle = cCap; ctx.fillRect(c, yt, 1, Math.max(1, Math.round(h * 0.05)));
          ctx.fillStyle = cGr; ctx.fillRect(c, yt + Math.round(h * 0.5), 1, 1);
          if (u < 0.05) ctx.fillRect(c, yt, 1, h);
        }
      }
    }
    if (k === 2) {
      const cA = Math.round(rcSG[a] + RC.SLAB * F / zA), cB = Math.round(rcSG[b] + RC.SLAB * F / zB);
      const xlA = sxA + WL * wA, xrA = sxA + WR * wA, xlB = sxB + WL * wB, xrB = sxB + WR * wB;
      rcBand(cA, cB, xlB, xrB, xlA, xrA, rcFogCol((abs % 5) < 2 ? RCC.ceilL : RCC.ceil, fi));   // (far rows are lower on screen: swap near/far)
      if (T.k[(idx - 1 + N) % N] !== 2) {
        const top = Math.round(rcSG[a] - 300 * F / zA), cy2 = cA;
        if (cy2 > top) {
          ctx.fillStyle = rcFogCol(RCC.slab, fi); const x0 = Math.round(xlA), x1 = Math.round(xrA); ctx.fillRect(x0, top, x1 - x0, cy2 - top);
          ctx.fillStyle = rcFogCol(RCC.slabT, fi); ctx.fillRect(x0, top, x1 - x0, Math.max(1, Math.round((cy2 - top) * 0.12)));
          ctx.fillStyle = rcFogCol(RCC.slabS, fi); ctx.fillRect(x0, cy2 - Math.max(1, Math.round((cy2 - top) * 0.1)), x1 - x0, Math.max(1, Math.round((cy2 - top) * 0.1)));
          const cxm = (x0 + x1) / 2, sw = wA * 0.42, sh = (cy2 - top) * 0.46;
          if (sw > 3) { ctx.fillStyle = '#e8ecf8'; ctx.fillRect(Math.round(cxm - sw / 2), Math.round(top + (cy2 - top) * 0.28), Math.round(sw), Math.round(sh)); ctx.fillStyle = '#1b50a8'; ctx.fillRect(Math.round(cxm - sw / 2) + 1, Math.round(top + (cy2 - top) * 0.28) + 1, Math.round(sw) - 2, Math.round(sh) - 2); ctx.fillStyle = '#e8ecf8'; ctx.fillRect(Math.round(cxm - sw * 0.35), Math.round(top + (cy2 - top) * 0.28 + sh * 0.35), Math.round(sw * 0.7), Math.max(1, Math.round(sh * 0.14))); }
        }
      }
    }
  }
  // sprites on this segment: scenery, then cars
  const fade = n > RC.DRAW * 0.97 ? 0 : 1;
  ctx.globalAlpha = fade;
  const sA = wA / U, L = T.sc[idx];
  for (const o of L) {
    const x = sxA + o.x * wA;
    if (o.t === 'bld') { const img = RCS.bld[o.v][o.vr], ws = o.w / 84; rcSpr(img, x, rcSG[a], img.width * ws * sA, img.height * ws * sA, fi); }
    else if (o.t === 'tree') { // (Dec 16) Nico's trees: his decorated one, every third a snowy pine (sprites/trees.js)
      const t = abs % 3 === 1 ? RCS.pine : RCS.tree, hh = (t === RCS.pine ? 46 : 50) * 42 * sA, img = abs % 2 ? t.flip : t.spr;
      rcSpr(img, x, rcSG[a] + (img.pad || 0) * hh / img.height, hh * img.width / img.height, hh, fi); }
    else if (o.t === 'sign') rcSpr(RCS.sign, x, rcSG[a], 34 * 38 * sA, 38 * 38 * sA, fi);
    else if (o.t === 'pil') rcSpr(RCS.pil, x, rcSY[a], 8 * 70 * sA, 40 * 40 * sA, fi);
    else {
      const img = o.t === 'lampL' ? RCS.lampL : o.t === 'lampR' ? RCS.lampR : RCS.lampM, ws = 40, by = o.t === 'lampM' ? rcSY[a] : rcSG[a], w = 18 * ws * sA, h = 52 * ws * sA;
      rcSpr(img, x, by, w, h, fi);
      const hx = o.t === 'lampL' ? x + w * (15.5 - 9) / 18 : o.t === 'lampR' ? x - w * (9 - 1.5) / 18 : x - w * 0.5 + w * 1.5 / 18, hy = by - h * 46 / 52;
      const gr = Math.max(2, 7 * ws * sA / 14); ctx.globalAlpha = fade * 0.28; ctx.fillStyle = '#ffe7a0'; ctx.fillRect(Math.round(hx - gr), Math.round(hy - gr * 0.6), Math.round(gr * 2), Math.round(gr * 1.2)); ctx.globalAlpha = fade * 0.5; ctx.fillRect(Math.round(hx - gr * 0.4), Math.round(hy - gr * 0.25), Math.max(1, Math.round(gr * 0.8)), Math.max(1, Math.round(gr * 0.5))); ctx.globalAlpha = fade;
      if (o.t === 'lampM') { const hx2 = x + w * 0.5 - w * 1.5 / 18; ctx.globalAlpha = fade * 0.28; ctx.fillRect(Math.round(hx2 - gr), Math.round(hy - gr * 0.6), Math.round(gr * 2), Math.round(gr * 1.2)); ctx.globalAlpha = fade; bloom(hx2, hy, gr * 4.5, fade * 0.32); }
      bloom(hx, hy, gr * 4.5, fade * 0.32); ctx.globalAlpha = fade; // (Dec 15) the night race: each lamp's bloom (game/bloom.js), its size with the lamp's (perspective)
    }
  }
  const bk = V.bk[n];
  if (bk) for (const c of bk) {
    const t = (c.z % SEG) / SEG, z = n * SEG - V.fr + t * SEG; if (z < RC.ZMIN) continue;
    const sc = F / z, Xc = rcLX[a] + (rcLX[b] - rcLX[a]) * t, Yc = rcLY[a] + (rcLY[b] - rcLY[a]) * t;
    const px = VW / 2 + sc * (Xc + c.x * U - V.lat), py = V.HOR + sc * (V.camY - Yc), K = RC_KINDS[c.k], img = rcCarImg(c.k, c.col, c.dir < 0);
    const w = K.ww * U * sc, h = w * K.h / K.w;
    ctx.globalAlpha = fade * 0.35; ctx.fillStyle = '#0a0a14'; ctx.fillRect(Math.round(px - w * 0.55), Math.round(py - 1), Math.max(1, Math.round(w * 1.1)), Math.max(1, Math.round(h * 0.14)));
    ctx.globalAlpha = fade; rcSpr(img, px, py + h * 0.06, w, h, fi);
    if (c.dir < 0 && w > 4) { ctx.globalAlpha = fade * 0.3; ctx.fillStyle = '#fff3c4'; const hw = Math.max(1, Math.round(w * 0.2)); ctx.fillRect(Math.round(px - w * 0.5 - hw * 0.3), Math.round(py - h * 0.5), hw + 1, Math.max(1, Math.round(h * 0.2))); ctx.fillRect(Math.round(px + w * 0.5 - hw * 0.7), Math.round(py - h * 0.5), hw + 1, Math.max(1, Math.round(h * 0.2))); }
  }
  ctx.globalAlpha = 1;
  // the finish gantry
  if (abs === m.finAbs) {
    const xl = sxA + (-1.25) * wA, xr = sxA + 3.55 * wA, topY = rcSY[a] - 2300 * F / rcLZ[a], midY = rcSY[a] - 1650 * F / rcLZ[a], pw = Math.max(2, wA * 0.12);
    ctx.fillStyle = '#d8dbe6'; ctx.fillRect(Math.round(xl - pw / 2), Math.round(topY), Math.round(pw), Math.round(rcSY[a] - topY)); ctx.fillRect(Math.round(xr - pw / 2), Math.round(topY), Math.round(pw), Math.round(rcSY[a] - topY));
    ctx.fillStyle = '#1d2140'; ctx.fillRect(Math.round(xl), Math.round(topY), Math.round(xr - xl), Math.round(midY - topY));
    ctx.fillStyle = '#ffb347'; ctx.fillRect(Math.round(xl), Math.round(topY), Math.round(xr - xl), Math.max(1, Math.round((midY - topY) * 0.14)));
    ctx.fillStyle = '#ffe9a8'; const bw = (xr - xl) / 20; for (let q = 0; q < 20; q++) if (q & 1) ctx.fillRect(Math.round(xl + q * bw), Math.round(topY + (midY - topY) * 0.3), Math.max(1, Math.round(bw)), Math.max(1, Math.round((midY - topY) * 0.4)));
  }
}
function rcMirror() { ctx.translate(VW, 0); ctx.scale(-1, 1); }
/* (Dec 16) the headlights: a warm beam on the road ahead of the player's car, following the road's curves and hills (its
   segments' projection, rcLines: the road scene is mirrored, the beam is drawn in screen space). Only in front of the car: it
   starts at the car's front corners (fx0, fx1 at fy) and nothing of it lies below that line; brightest there, fading out into
   the dark; two hot spots just ahead. Drawn small and scaled up smoothly (soft edges), then screened over the road before the
   car is drawn on top. The flakes caught in the beam light up (rcRender). */
const HL = { cv: null, g: null, S: 2, far: 26 };
function rcHeadlights(m, fx0, fx1, fy) {
  const S = HL.S, w = Math.ceil(VW / S) + 2, h = Math.ceil(VH / S) + 2;
  if (!HL.cv || HL.cv.width !== w || HL.cv.height !== h) [HL.cv, HL.g] = mk(w, h);
  const g = HL.g, lat = RCV.lat, far = Math.min(RC.DRAW, HL.far);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h); g.setTransform(1 / S, 0, 0, 1 / S, 0, 0);
  // the point straight ahead of the car at segment n, on screen (unmirrored), and the beam's half width there
  const at = (n, side, hw) => { const sc = rcLW[n] / RC.U, cxS = VW - (rcSX[n] + sc * lat); return [cxS + side * hw * rcLW[n], rcSY[n]]; };
  const L = [[fx0, fy]], R = [[fx1, fy]];                          // from the car's front corners...
  for (let n = 1; n <= far; n++) { if (rcSY[n] >= fy - 2) continue; const hw = 0.3 + n * 0.012; L.push(at(n, -1, hw)); R.push(at(n, 1, hw)); } // ...along the road ahead
  if (L.length < 2) { HL.L = HL.R = null; return; }
  const yF = L[L.length - 1][1];
  const gr = g.createLinearGradient(0, fy, 0, yF); gr.addColorStop(0, 'rgba(255,244,210,.6)'); gr.addColorStop(0.35, 'rgba(255,236,190,.34)'); gr.addColorStop(1, 'rgba(255,230,180,0)');
  g.fillStyle = gr; g.beginPath(); L.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); for (let i = R.length - 1; i >= 0; i--) g.lineTo(R[i][0], R[i][1]); g.closePath(); g.fill();
  // the two hot spots on the road just ahead
  for (const k of [0.25, 0.75]) { const x = fx0 + (fx1 - fx0) * k, y = fy - 4, r = (fx1 - fx0) * 0.3; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,250,230,.5)'); q.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); } // the hot spots, just ahead
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.fillRect(0, Math.floor(fy / S), w, h); g.globalCompositeOperation = 'source-over'; // nothing behind the car's front
  ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.imageSmoothingEnabled = true; ctx.drawImage(HL.cv, 0, 0, w * S, h * S); ctx.restore(); ctx.imageSmoothingEnabled = false;
  HL.L = L; HL.R = R;
}
/* whether a screen point is in the beams (for the flakes): between the beam's edges at that height */
function rcInBeam(x, y) {
  const L = HL.L, R = HL.R; if (!L || !L.length || y < L[L.length - 1][1] || y > VH) return 0;
  for (let i = 0; i < L.length - 1; i++) if (y <= L[i][1] && y >= L[i + 1][1]) { const t = (L[i][1] - y) / ((L[i][1] - L[i + 1][1]) || 1), xl = L[i][0] + (L[i + 1][0] - L[i][0]) * t, xr = R[i][0] + (R[i + 1][0] - R[i][0]) * t; return x >= xl && x <= xr ? 1 - i / L.length : 0; }
  return y > L[0][1] && x >= L[0][0] && x <= R[0][0] ? 1 : 0;
}
function rcRender() {
  const m = story.mg; if (!m || !RCT || !RCS) return;
  const V = RCV, T = RCT, N = T.n, SEG = RC.SEG;
  V.HOR = Math.round(VH * 0.42); V.zP = rcZP();
  const HOR = V.HOR;
  m.finAbs = Math.floor((RC.DIST + V.zP) / SEG);
  rcLines(m);
  ctx.save();
  if (m.shake > 0 && !RM) ctx.translate(Math.round((Math.random() - 0.5) * 5 * Math.min(1, m.shake * 3)), Math.round((Math.random() - 0.5) * 3 * Math.min(1, m.shake * 3)));
  ctx.imageSmoothingEnabled = false; ctx.globalAlpha = 1;
  ctx.save(); rcMirror();
  ctx.fillStyle = rcFogCol('#262b42', 4); ctx.fillRect(-8, -8, VW + 16, VH + 16);
  // sky
  const bh = 3;
  for (let y = 0; y < HOR; y += bh) { ctx.fillStyle = rcSkyCol(y / HOR); ctx.fillRect(-8, y, VW + 16, bh + 1); }
  for (let i = 0; i < 40; i++) { const x = Math.floor(rcH(i * 3 + 1) * VW), y = Math.floor(rcH(i * 5 + 2) * HOR * 0.55); if (Math.floor(story.t * 1.5 + i) % 4) { ctx.fillStyle = i % 3 ? '#9aa0d8' : '#f6ecd9'; ctx.fillRect(x, y, 1, 1); } }
  // distant hills + skyline (parallax with the curves)
  const bg = RCS.bg, fx = ((-(m.bgx * 0.5) % bg.W) + bg.W) % bg.W, nx = ((-(m.bgx) % bg.W) + bg.W) % bg.W;
  for (let x = -fx; x < VW; x += bg.W) ctx.drawImage(bg.fc, Math.round(x), HOR - 92);
  for (let x = -nx; x < VW; x += bg.W) ctx.drawImage(bg.nc, Math.round(x), HOR - 44);
  ctx.fillStyle = rcFogCol('#262b42', 5); ctx.fillRect(-8, HOR, VW + 16, 3);
  // bucket the cars by segment
  const bk = V.bk; bk.length = 0;
  const camSeg = V.base % N;
  for (const c of m.cars) { const cs = Math.floor(c.z / SEG) % N, n = ((cs - camSeg) % N + N) % N; if (n < RC.DRAW) (bk[n] || (bk[n] = [])).push(c); }
  for (let n = RC.DRAW - 1; n >= 0; n--) rcSeg(m, n, V.base + n);
  ctx.restore();
  // the player's car
  const sp = m.speed / RC.TOP, lean = Math.round(-m.steer * 1.4), bob = m.phase === 'count' ? 0 : ((Math.floor(m.t * 38) & 1) && sp > 0.35 ? 1 : 0);
  const fy = VH - 8, ex = Math.round(VW / 2 - 28 + lean), ey = fy - 37 + bob + (m.crash > 0 && Math.floor(m.crash * 14) & 1 ? -1 : 0);
  rcHeadlights(m, ex + 6, ex + 50, ey + 3); // (Dec 16) the car's headlights: on the road in front of it only
  if (!(m.crash > 0 && Math.floor(m.crash * 10) % 2)) {
    ctx.globalAlpha = 0.4; ctx.fillStyle = '#05060c'; ctx.fillRect(ex - 1, fy - 1, 58, 4); ctx.globalAlpha = 1;
    ctx.drawImage(RCS.me, ex, ey);
    const brk = down('down') || down('duck');
    if (brk) { ctx.globalAlpha = 0.55; ctx.fillStyle = '#ff2d46'; ctx.fillRect(ex - 2, ey + 16, 13, 9); ctx.fillRect(ex + 45, ey + 16, 13, 9); ctx.globalAlpha = 1; ctx.fillStyle = '#ffd2d8'; ctx.fillRect(ex + 2, ey + 19, 4, 2); ctx.fillRect(ex + 50, ey + 19, 4, 2); }
  }
  // snow rushing past, speed streaks
  if (!V.tunnel) {
    const vx = VW / 2 - (rcSX[Math.min(RC.DRAW, 60)] - rcSX[0]) * 0.1, vy = HOR + 6;
    ctx.fillStyle = '#e8eeff';
    for (const f of m.fl) {
      const r = f.r, x = vx + Math.cos(f.a) * r * 1.5, y = vy + Math.sin(f.a) * r * 0.9;
      if (x < 0 || x >= VW || y < 0 || y >= VH - 4) continue;
      const lit = rcInBeam(x, y); // (Dec 16) the flakes in the headlights shine
      ctx.fillStyle = lit ? '#fff6dc' : '#e8eeff';
      ctx.globalAlpha = Math.min(0.75 + lit * 0.25, 0.15 + r / 140 + lit * 0.4); const len = Math.min(5, 1 + Math.round(r / 60 * (0.4 + sp)));
      for (let q = 0; q < len; q++) ctx.fillRect(Math.round(x - Math.cos(f.a) * q * 2.4), Math.round(y - Math.sin(f.a) * q * 1.4), 1, 1);
    }
    ctx.globalAlpha = 1;
  }
  for (const q of m.parts) { ctx.globalAlpha = Math.max(0, Math.min(1, q.life * 2)); ctx.fillStyle = q.c; ctx.fillRect(Math.round(q.x), Math.round(q.y), 2, 1); } ctx.globalAlpha = 1;
  // dusk vignette and boost tint
  ctx.globalAlpha = 0.18; ctx.fillStyle = '#0a0820'; ctx.fillRect(0, 0, VW, 3); ctx.fillRect(0, VH - 3, VW, 3); ctx.globalAlpha = 1;
  if (m.boostK > 0.05) { ctx.globalAlpha = 0.12 * m.boostK; ctx.fillStyle = '#ffd9a0'; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1; }
  // progress to the office
  { const pr = Math.max(0, Math.min(1, m.dist / RC.DIST)), bw = 96, bx = Math.round(VW / 2 - bw / 2);
    ctx.globalAlpha = 0.6; ctx.fillStyle = '#0a0b16'; ctx.fillRect(bx - 1, 3, bw + 2, 7); ctx.globalAlpha = 1;
    ctx.fillStyle = '#2a2f4a'; ctx.fillRect(bx, 4, bw, 5); ctx.fillStyle = '#ffb347'; ctx.fillRect(bx, 4, Math.round(bw * pr), 5); ctx.fillStyle = '#fff4d0'; ctx.fillRect(bx + Math.round(bw * pr) - 1, 3, 2, 7);
    for (let q = 0; q < 3; q++) { ctx.fillStyle = q & 1 ? '#14151f' : '#ffffff'; ctx.fillRect(bx + bw - 3 + 0, 4 + q * 2 - (q ? 0 : 0), 3, 2); } }
  // the clock and the crash counter (drives after the ending only)
  if (story.stage >= 12 && typeof arcText === 'function') {
    const s = rcFmt(m.rt || 0) + '   ' + tr({ en: 'Crashes', de: 'Unfälle' }) + ' ' + (m.cr || 0), w = arcTextW(s, 1);
    ctx.globalAlpha = 0.65; ctx.fillStyle = '#0a0b16'; ctx.fillRect(4, 3, w + 8, 11); ctx.globalAlpha = 1; arcText(ctx, s, 8, 6, '#fff4d0', 1);
  }
  // countdown / GO
  if (m.phase === 'count' || m.goT > 0) {
    const txt = m.phase === 'count' ? String(Math.max(1, Math.ceil(m.cd - 0.7))) : 'GO', sc = 7, pat = ch => ch === 'G' ? '111100101101111' : MG_DIG[+ch];
    const w = txt.length * 4 * sc - sc, x0 = Math.round(VW / 2 - w / 2), y0 = Math.round(HOR * 0.28);
    const draw = (ox, oy, col) => { ctx.fillStyle = col; txt.split('').forEach((ch, i) => { const d = pat(ch === 'O' ? '0' : ch); for (let q = 0; q < 15; q++) if (d[q] === '1') ctx.fillRect(x0 + ox + i * 4 * sc + (q % 3) * sc, y0 + oy + ((q / 3) | 0) * sc, sc, sc); }); };
    ctx.globalAlpha = m.phase === 'count' ? 1 : Math.min(1, m.goT * 1.5);
    draw(2, 2, '#14102a'); draw(0, 0, m.phase === 'count' ? '#ffe9a8' : '#8fe070'); ctx.globalAlpha = 1;
  }
  ctx.restore();
  if (story.fade > 0) { ctx.globalAlpha = Math.min(1, story.fade); ctx.fillStyle = INK; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1; }
}
function raceBoot() {
  if (!RACE_ONLY) return;
  startGame();
  const tick = () => { if (story.started && story.fadeDir === 0 && story.fade <= 0) { story.stage = 8.5; devUnlock(); story.mg = null; rcStart(); } else setTimeout(tick, 200); };
  setTimeout(tick, 300);
}

registerMinigame({ key: 'rc', update: rcUpdate, render: rcRender, pad: () => 'race', audio: 'race' });

export { raceBoot };
