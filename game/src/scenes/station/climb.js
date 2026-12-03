/* Station mission (rooftop): the Tetris climb. */
import { $, VH, VW, ctx } from '../../engine/canvas.js';
import { INK } from '../../engine/palette.js';
import { mk, tgR } from '../../engine/gfx.js';
import { FR } from '../../sprites/player.js';
import { down, setUseEdge, useEdge } from '../../engine/input.js';
import { RM, tr } from '../../engine/i18n.js';
import { setQSig, story } from '../../game/state.js';
import { registerMinigame } from '../../game/minigames.js';
import { toast } from '../../game/hud.js';
import { tone } from '../../engine/audio/synth.js';
import { p } from '../../game/player.js';
import { view } from '../../game/draw.js';
import { advance, dlg, tickDialog } from '../../game/dialog.js';
import { drawSnow } from '../../game/effects.js';
import { setNear } from '../../game/interact.js';
import { mgHash, mgShade } from '../market/jumprun-common.js';
import { finishRecord, ringPhone, startCall, startRecord } from '../../game/recording.js';
import { travelMap } from '../../game/travel-map.js';

/* ---------- Stuttgart 21: the Tetris climb ---------- */
const TG_W = 10, TG_H = 16, TG_C = 9, TG_X0 = 115, TG_GOAL = 8, TG_K = 49;
let TG_FY = 168, XL = 0, XR = 320; // the floor of the well, and the left and right edges of the screen in scene units
const TG_COL = ['', '#4fd6e8', '#f2d24b', '#b36be0', '#6fd35a', '#e8504f', '#4f78e8', '#f29a3c']; // I O T S Z J L
const TG_SH = [null,
  [[-1, 0], [0, 0], [1, 0], [2, 0]], [[0, 0], [1, 0], [0, 1], [1, 1]], [[-1, 0], [0, 0], [1, 0], [0, 1]],
  [[-1, 0], [0, 0], [0, 1], [1, 1]], [[-1, 1], [0, 1], [0, 0], [1, 0]], [[-1, 1], [-1, 0], [0, 0], [1, 0]], [[-1, 0], [0, 0], [1, 0], [1, 1]]];
const TG_ZONES = [0, 5.5, 9.5, 11.5, 15].map(z => z * TG_GOAL / 15), TG_ZCOL = ['#7a7f94', '#8fc7e8', '#3a3f8a', '#8a6a50'];
const TG_TUNE = [[659.25, 2], [493.88, 1], [523.25, 1], [587.33, 2], [523.25, 1], [493.88, 1], [440, 2], [440, 1], [523.25, 1], [659.25, 2], [587.33, 1], [523.25, 1], [493.88, 3], [523.25, 1], [587.33, 2], [659.25, 2], [523.25, 2], [440, 2], [440, 2]];
let TGS = null;
function tgSprites() {
  if (TGS) return;
  TGS = TG_COL.map((c, i) => {
    if (!i) return null;
    const [cv, g] = mk(9, 9);
    g.fillStyle = '#17121f'; g.fillRect(0, 0, 9, 9);
    g.fillStyle = mgShade(c, 0.72); g.fillRect(1, 1, 7, 7);
    g.fillStyle = c; g.fillRect(1, 1, 6, 6);
    g.fillStyle = mgShade(c, 1.3); g.fillRect(1, 1, 6, 1); g.fillRect(1, 1, 1, 6);
    g.fillStyle = '#ffffff'; g.fillRect(2, 2, 1, 1);
    return cv;
  });
}
const tgGrid = () => Array.from({ length: TG_H }, () => new Array(TG_W).fill(0));
function tgCells(k, r) { let c = TG_SH[k]; if (k === 2) return c; for (let i = 0; i < (r & 3); i++) c = c.map(([x, y]) => [y, -x]); return c; }
function tgFits(g, k, r, x, y) {
  for (const [dx, dy] of tgCells(k, r)) { const cx = x + dx, cy = y + dy; if (cx < 0 || cx >= TG_W || cy < 0) return false; if (cy < TG_H && g[cy][cx]) return false; }
  return true;
}
function tgHeights(g) { const h = []; for (let c = 0; c < TG_W; c++) { let v = 0; for (let r = TG_H - 1; r >= 0; r--) if (g[r][c]) { v = r + 1; break; } h.push(v); } return h; }
function tgBag(m) {
  if (!m.bag.length) { m.bag = [1, 2, 3, 4, 5, 6, 7]; for (let i = 6; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [m.bag[i], m.bag[j]] = [m.bag[j], m.bag[i]]; } }
  return m.bag.pop();
}
function tgSpawn(m) {
  const k = m.next || tgBag(m); m.next = tgBag(m);
  m.cur = { k, r: 0, x: 4, y: TG_H - 2 }; m.drop = 0; m.lk = 0;
  if (!tgFits(m.g, k, 0, m.cur.x, m.cur.y)) tgTopOut(m);
}
function tgTopOut(m) {
  m.tries++; toast(tr({ en: 'Once more!', de: 'Noch einmal!' }), 1.6);
  tone(220, 0.18, 'sawtooth', 0.05); tone(165, 0.22, 'sawtooth', 0.05, 0.12);
  for (let r = 0; r < TG_H; r++) for (let c = 0; c < TG_W; c++) if (m.g[r][c] && (r + c) % 2 === 0) m.parts.push({ x: TG_X0 + c * TG_C + 4, y: TG_FY - r * TG_C - 5, vx: (Math.random() - 0.5) * 60, vy: -30 - Math.random() * 40, life: 1.1, col: TG_COL[m.g[r][c]] });
  m.g = tgGrid(); m.cur = null; m.wait = 1.0;
}
function tgRotate(m) {
  const c = m.cur; if (!c || c.k === 2) return; const nr = (c.r + 1) & 3;
  for (const dy of [0, 1]) for (const dx of [0, -1, 1, -2, 2]) if (tgFits(m.g, c.k, nr, c.x + dx, c.y + dy)) { c.r = nr; c.x += dx; c.y += dy; m.lk = 0; tone(420, 0.03, 'square', 0.014); return; }
}
function tgLock(m) {
  const c = m.cur; m.cur = null;
  for (const [dx, dy] of tgCells(c.k, c.r)) { const cx = c.x + dx, cy = c.y + dy; if (cy >= 0 && cy < TG_H) m.g[cy][cx] = c.k; }
  tone(110, 0.07, 'square', 0.04); tone(82, 0.09, 'triangle', 0.05, 0.02);
  for (const [dx, dy] of tgCells(c.k, c.r)) if (dy === Math.min(...tgCells(c.k, c.r).map(q => q[1]))) m.parts.push({ x: TG_X0 + (c.x + dx) * TG_C + 4, y: TG_FY - (c.y + dy) * TG_C, vx: (Math.random() - 0.5) * 40, vy: -10 - Math.random() * 20, life: 0.5, col: '#b9b2c8' });
  const rows = []; for (let r = 0; r < TG_H; r++) if (m.g[r].every(v => v)) rows.push(r);
  if (rows.length) { m.clr = { rows, t: 0 }; for (let i = 0; i < 2 + rows.length && i < 4; i++) tone([523, 659, 784, 1047][i], 0.12, 'triangle', 0.05, i * 0.07); }
  else tgSpawn(m);
}
function tgStart() {
  tgSprites(); story.place = 'station'; setQSig('#'); setNear(null); story.think = 0; try { $('think').hidden = true; } catch (e) {}
  story.recording = null; try { $('rec').hidden = true; } catch (e) {}
  story.mg = { tg: true, phase: 'play', t: 0, g: tgGrid(), bag: [], next: 0, cur: null, drop: 0, lk: 0, alt: 0, sa: 0, clr: null, tries: 0, wait: 0, kp: {}, das: 0, dasK: '', px: 4.5, py: 0, pvy: 0, tc: null, dir: 'r', anim: 0, walk: false, air: false, parts: [], music: 1.5, ft: 0, tx: 40, got: false, gt: 0, notes: [], hp: 1 };
  tgTopStart(story.mg); // straight to the roof: the falling-blocks part is now the arcade game 'Stapel 21' (part_l.js)
}
function tgTopStart(m) {
  m.phase = 'top'; m.tx = 40; m.ty = 150; m.dir = 'r'; m.got = false; m.gt = 0; m.parts = []; m.cur = null; m.clr = null;
}
function tgUpdate(dt) {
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
  for (const q of m.parts) { q.life -= dt; q.vy += 200 * dt; q.x += q.vx * dt; q.y += q.vy * dt; }
  m.parts = m.parts.filter(q => q.life > 0);
  for (const q of m.notes) { q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; } m.notes = m.notes.filter(q => q.life > 0);
  m.sa += (m.alt - m.sa) * Math.min(1, dt * 3); if (Math.abs(m.alt - m.sa) < 0.002) m.sa = m.alt;
  m.anim += dt * (m.walk ? 9 : 0);
  if (m.phase === 'top') { tgTopUpdate(m, dt); return; }
  // the quiet music-box tune
  m.music -= dt; if (m.music <= 0) { m.music = 11; let t = 0; for (const [f, d] of TG_TUNE) { tone(f, d * 0.2, 'triangle', 0.018, t); tone(f * 2, d * 0.1, 'sine', 0.006, t); t += d * 0.22; } }
  const key = n => { const d = down(n), e = d && !m.kp[n]; m.kp[n] = d; return e; };
  const eL = key('left'), eR = key('right'), eUp = key('up'), eUse = key('use'), eJ = key('jump');
  if (m.phase === 'play') {
    if (m.wait > 0) { m.wait -= dt; if (m.wait <= 0) tgSpawn(m); }
    if (m.clr) {
      m.clr.t += dt;
      if (m.clr.t >= 0.5) {
        const rows = m.clr.rows; for (let i = rows.length - 1; i >= 0; i--) m.g.splice(rows[i], 1);
        while (m.g.length < TG_H) m.g.push(new Array(TG_W).fill(0));
        m.alt = Math.min(TG_GOAL, m.alt + rows.length); m.clr = null;
        tone(330, 0.1, 'triangle', 0.05); tone(494, 0.1, 'triangle', 0.05, 0.08); tone(659, 0.2, 'triangle', 0.05, 0.16);
        if (m.alt >= TG_GOAL) { m.phase = 'ascend'; m.ft = 0; m.cur = null; } else tgSpawn(m);
      }
    }
    const c = m.cur;
    if (c && !m.clr) {
      let dx = 0;
      if (eL) { dx = -1; m.das = 0.17; m.dasK = 'left'; } else if (eR) { dx = 1; m.das = 0.17; m.dasK = 'right'; }
      else if (m.dasK && down(m.dasK)) { m.das -= dt; if (m.das <= 0) { dx = m.dasK === 'left' ? -1 : 1; m.das = 0.06; } } else m.dasK = '';
      if (dx && tgFits(m.g, c.k, c.r, c.x + dx, c.y)) { c.x += dx; m.lk = 0; tone(300, 0.02, 'square', 0.012); }
      if (eUp || eUse) tgRotate(m);
      if (eJ) { while (tgFits(m.g, c.k, c.r, c.x, c.y - 1)) c.y--; tgLock(m); }
      else if (!tgFits(m.g, c.k, c.r, c.x, c.y - 1)) { m.lk += dt * (down('down') ? 4 : 1); if (m.lk >= 0.45) tgLock(m); }
      else {
        m.lk = 0; m.drop += dt * (down('down') ? 12 : 1);
        const free = TG_H - 2 - Math.max(...tgHeights(m.g)), iv = Math.max(0.4, 4.5 / Math.max(2, free)) * (1 + 0.3 * Math.min(4, Math.floor(m.tries / 2)));
        while (m.drop >= iv && m.cur) { m.drop -= iv; if (tgFits(m.g, c.k, c.r, c.x, c.y - 1)) c.y--; else break; }
      }
    }
  } else if (m.phase === 'ascend') {
    m.ft += dt;
    if (m.ft > 1.7 && story.fadeDir === 0) { story.fadeDir = 1; story.fadeCb = () => { tgTopStart(m); }; }
  }
  // the player climbs to the highest point on his own
  const hts = tgHeights(m.g), hi = Math.max(...hts), cc = Math.min(TG_W - 1, Math.max(0, Math.floor(m.px)));
  if (hts[cc] < hi) { if (m.tc == null || hts[m.tc] < hi) { let best = -1, bd = 99; hts.forEach((h, c) => { if (h === hi) { const d = Math.abs(c + 0.5 - m.px); if (d < bd) { bd = d; best = c; } } }); m.tc = best; } } else m.tc = null;
  const tx = m.tc != null ? m.tc + 0.5 : m.px, d = tx - m.px; m.walk = false;
  if (Math.abs(d) > 0.04) { m.px += Math.sign(d) * Math.min(Math.abs(d), 4.2 * dt); m.dir = d > 0 ? 'r' : 'l'; m.walk = true; }
  const surf = hts[Math.min(TG_W - 1, Math.max(0, Math.floor(m.px)))];
  if (m.py < surf) { m.py = Math.min(surf, m.py + 11 * dt); m.pvy = 0; }
  else if (m.py > surf) { m.pvy += 60 * dt; m.py = Math.max(surf, m.py - m.pvy * dt); } else m.pvy = 0;
  m.air = m.py !== surf;
}
function tgTopUpdate(m, dt) {
  const R = story.recording;
  const live = !R && !m.got && !dlg.open && story.fadeDir === 0;
  const l = live && down('left'), r = live && down('right');
  m.walk = false;
  if (l !== r) { m.tx += (r ? 1 : -1) * 64 * dt; m.dir = r ? 'r' : 'l'; m.walk = true; }
  m.tx = Math.max(24, Math.min(296, m.tx));
  if (!m.got && live && Math.abs(m.tx - 250) < 13) { m.got = true; m.gt = 0; m.dir = 'r'; tone(523, 0.08, 'triangle', 0.05); tone(784, 0.12, 'triangle', 0.05, 0.08); tone(1047, 0.2, 'triangle', 0.05, 0.18); }
  if (m.got) {
    m.gt += dt;
    if (m.gt > 1.4 && !R && !m.rec) {
      m.rec = true; const rep = !!story.rec.station.drill;
      if (!rep) { story.rec.station.ticket = true; story.rec.station.flap = true; }
      startRecord('hbf');
    }
  }
}
function tgArcX(i, n, a, b) { return a + (b - a) * i / n; }
/* ---------- drawing ---------- */
function tgCell(k, x, y, a) { if (a != null) ctx.globalAlpha = a; ctx.drawImage(TGS[k], x, y); if (a != null) ctx.globalAlpha = 1; }
function tgBack(m, cam) {
  const Y = wy => Math.round(TG_FY - (wy - cam)), cf = cam * 0.55, Yf = wy => Math.round(TG_FY - (wy - cf));
  const T0 = story.t;
  // the hall
  tgR(XL, 0, VW, VH, '#242735');
  for (let k = -2; k < 9; k++) { const y = Yf(k * 36); if (y > -2 && y < VH) tgR(XL, y, VW, 1, '#1e212d'); }
  for (const cx of [30, 82, 238, 290]) for (let wy = Math.max(-70, Math.floor(cf - 12)); wy < Math.min(165, cf + 185); wy += 2) {
    const w = 12 + (wy > 100 ? 34 * Math.pow((wy - 100) / 60, 2) : 0); tgR(cx - w / 2, Yf(wy), w, 2, '#303447'); tgR(cx - w / 2, Yf(wy), 2, 2, '#3d4258');
  }
  // the sky above the garden
  const gy = Y(190);
  if (gy > 0) { const bands = 14; for (let i = 0; i < bands; i++) { const y0 = Math.round(i * gy / bands), y1 = Math.round((i + 1) * gy / bands); ctx.fillStyle = ['#0f0e28', '#12102c', '#151331', '#181636', '#1b193b', '#1f1c41', '#232048', '#27244f', '#2a2756', '#2d2a5c', '#302d62', '#333068', '#36336d', '#393672'][i]; ctx.fillRect(XL, y0, VW, y1 - y0 + 1); } }
  const sky0 = Math.max(0, gy);
  if (gy > 0) {
    const sc = cam * 0.12;
    for (let i = 0; i < 40; i++) { const x = Math.round(mgHash(i + 3) * VW), y = Math.round(((mgHash(i + 50) * 260 + sc) % 260) - 30); if (y >= 0 && y < gy && (RM || Math.floor(T0 * 1.3 + i) % 5)) tgR(x, y, 1, 1, i % 3 ? '#9d95c9' : '#f6ecd9'); }
    const my = Y(335); if (my > -12 && my < gy) { tgR(262, my, 9, 9, '#f6ecd9'); tgR(264, my - 1, 8, 8, '#2a2a62'); }
    // the crane
    const cx0 = 36, ct = Y(420), cb = Math.min(gy, VH);
    tgR(cx0, ct, 5, cb - ct, '#2b2842'); for (let y = ct; y < cb; y += 8) { tgR(cx0, y, 5, 1, '#3c3860'); tgR(cx0 + (Math.floor(y / 8) % 2 ? 1 : 3), y, 1, 8, '#3c3860'); }
    const jy = Y(360); tgR(cx0 - 26, jy, 150, 3, '#2b2842'); tgR(cx0 - 26, jy - 5, 2, 8, '#3c3860'); for (let x = cx0 - 22; x < cx0 + 120; x += 8) tgR(x, jy - 3, 1, 3, '#3c3860');
    tgR(cx0 + 118, jy + 3, 1, 26, '#3c3860'); tgR(cx0 + 115, jy + 29, 7, 3, '#8a6a30');
    if (RM || Math.floor(T0 * 1.4) % 2) tgR(cx0 + 1, ct - 3, 3, 3, '#ff4a4a');
    // the Bonatz tower, seen from the outside
    const tt = Y(520), tb = gy; tgR(224, tt, 74, tb - tt, '#3a3d58'); tgR(224, tt, 3, tb - tt, '#4a4e6c'); tgR(295, tt, 3, tb - tt, '#2d304a');
    for (let wy = 215; wy < 500; wy += 26) { const y = Y(wy); if (y > -8 && y < tb) { tgR(238, y, 6, 12, '#1e2548'); tgR(236, y + 12, 10, 1, '#5a5e7e'); tgR(276, y, 6, 12, '#1e2548'); tgR(274, y + 12, 10, 1, '#5a5e7e'); if (Math.floor(wy / 26) % 3 === 0) tgR(239, y + 4, 4, 5, '#f3d98a'); } }
    tgR(220, Y(300), 82, 4, '#5a5e7e');
  }
  // the light eye: the shell, the funnel and the glass ring
  for (let x = XL; x < XR; x++) {
    const dx = Math.abs(x + 0.5 - 160);
    // the far wall of the funnel
    if (dx < 120) {
      const wTop = dx < 52 ? 250 : 250 - 100 * Math.sqrt((dx - 52) / 68);
      const y0 = Y(wTop), y1 = Y(150);
      if (y1 > 0 && y0 < VH) {
        const n = Math.max(1, Math.ceil((y1 - y0) / 6));
        for (let i = 0; i < n; i++) { const wy = wTop - (wTop - 150) * (i + 0.5) / n, f = (wy - 150) / 100; const c = [Math.round(38 + 36 * f), Math.round(44 + 48 * f), Math.round(66 + 70 * f)]; ctx.fillStyle = 'rgb(' + c + ')'; ctx.fillRect(x, y0 + Math.round(i * (y1 - y0) / n), 1, Math.ceil((y1 - y0) / n) + 1); }
      }
    }
    // the shell and the slab
    if (dx >= 52) {
      const wb = dx >= 120 ? 150 : 250 - 100 * Math.sqrt((dx - 52) / 68), t = Math.max(0, Math.min(1, (140 - dx) / 88)), wt = 190 + 66 * t * t;
      const yt = Y(wt), yb = Y(wb);
      if (yb > 0 && yt < VH) {
        ctx.fillStyle = dx > 120 ? '#4a4d5e' : '#5b5f73'; ctx.fillRect(x, yt, 1, yb - yt);
        if (dx < 120) { ctx.fillStyle = '#9aa2bd'; ctx.fillRect(x, yb - 2, 1, 2); }
        if ((x + Math.floor(wt / 6)) % 9 === 0) { ctx.fillStyle = '#4f5366'; ctx.fillRect(x, yt, 1, yb - yt); }
        ctx.fillStyle = '#e8eef8'; ctx.fillRect(x, yt - 1, 1, 3);
      }
    }
  }
  // the glass ring on top
  { const y0 = Y(270), y1 = Y(250); if (y1 > 0 && y0 < VH) { ctx.globalAlpha = 0.5; tgR(108, y0, 104, y1 - y0, '#8fc0e6'); ctx.globalAlpha = 1; for (let i = 0; i <= 8; i++) tgR(108 + i * 13, y0, 1, y1 - y0, '#c4d2e8'); tgR(106, y0 - 1, 108, 2, '#c4d2e8'); tgR(106, y1 - 1, 108, 3, '#9aa2bd'); } }
  // things in the garden
  if (gy > 0) {
    const sy = x => { const dx = Math.abs(x - 160), t = Math.max(0, Math.min(1, (140 - dx) / 88)); return Y(190 + 66 * t * t); };
    for (const [x, h] of [[10, 22], [32, 30], [292, 26], [310, 20], [66, 16], [254, 18]]) { const b = sy(x); for (let i = 0; i < h; i += 3) tgR(x - Math.round((h - i) / 4) - 1, b - i - 3, Math.round((h - i) / 2) + 3, 3, i % 6 ? '#1f4a3e' : '#2a6050'); tgR(x - 1, b - h - 3, 3, 3, '#e8eef8'); if (Math.floor(T0 * 2 + x) % 2) tgR(x - 3, b - Math.round(h / 3), 1, 1, '#ff7e5a'); tgR(x + 2, b - Math.round(h / 2), 1, 1, '#ffd45e'); }
    for (const x of [92, 228]) { const b = sy(x); tgR(x, b - 18, 2, 18, '#2b2842'); tgR(x - 2, b - 21, 6, 4, '#ffe9a8'); ctx.globalAlpha = 0.14; tgR(x - 7, b - 17, 16, 14, '#ffe9a8'); ctx.globalAlpha = 1; }
    for (let x = 0; x < 36; x += 12) { const b = sy(x + 6); tgR(x, b - 9, 11, 9, '#2f5fa8'); tgR(x, b - 9, 11, 1, '#5c8ad0'); tgR(x, b - 3, 11, 2, '#e8eef8'); }
    for (let x = 284; x < 320; x += 12) { const b = sy(x + 6); tgR(x, b - 9, 11, 9, '#2f5fa8'); tgR(x, b - 9, 11, 1, '#5c8ad0'); tgR(x, b - 3, 11, 2, '#e8eef8'); }
  }
  // inside the old tower
  const iy = Y(300);
  if (iy > 0) {
    tgR(XL, 0, VW, Math.min(iy, VH), '#4d4352');
    for (let wy = 300; wy < cam + 190; wy += 8) { const y = Y(wy); if (y < -8 || y > VH) continue; tgR(XL, y, VW, 1, '#3a3240'); const off = (Math.floor(wy / 8) % 2) * 8, xs = Math.floor(XL / 32) * 32; for (let x = xs + off; x < XR; x += 16) tgR(x, y - 7, 1, 7, '#3a3240'); if (Math.floor(wy / 8) % 5 === 0) for (let x = xs + off + 3; x < XR; x += 32) tgR(x, y - 6, 8, 3, '#5a4f5c'); }
    for (const sx of [34, 262]) for (let wy = 330; wy < cam + 190; wy += 64) {
      const y = Y(wy); if (y < -34 || y > VH) continue; tgR(sx - 2, y - 31, 20, 32, '#7a6a78'); tgR(sx, y - 29, 16, 30, '#1e2a5a'); tgR(sx + 2, y - 31, 12, 2, '#1e2a5a'); tgR(sx + 5, y - 33, 6, 2, '#1e2a5a');
      tgR(sx, y - 29, 16, 3, '#2a3a74'); if (Math.floor(wy / 64) % 2) { tgR(sx + 3, y - 12, 10, 12, '#2b3a78'); tgR(sx + 6, y - 6, 4, 3, '#f3d98a'); } tgR(sx + 7, y - 29, 2, 30, '#7a6a78');
    }
    for (let wy = 336; wy < cam + 190; wy += 56) { const y = Y(wy); if (y < -6 || y > VH) continue; tgR(XL, y, VW, 5, '#4a3424'); tgR(XL, y, VW, 1, '#6a4c34'); for (let x = Math.floor(XL / 48) * 48 + 12; x < XR; x += 48) { tgR(x, y + 1, 2, 2, '#9a9ab0'); } for (let i = 0; i < 22; i++) { tgR(XL + 6 + i * 2, y + 5 + i, 3, 2, '#3a2818'); tgR(XR - 9 - i * 2, y + 5 + i, 3, 2, '#3a2818'); } }
    for (let wy = 360; wy < cam + 190; wy += 112) { const y = Y(wy); tgR(78, y, 1, 40, '#7a6a58'); tgR(77, y + 40, 3, 5, '#a08a5a'); tgR(242, y + 20, 1, 30, '#7a6a58'); tgR(241, y + 50, 3, 5, '#a08a5a'); }
    tgR(XL, iy - 12, VW, 12, '#6b5f6e'); tgR(XL, iy - 12, VW, 2, '#8a7e90'); tgR(XL, iy - 1, VW, 1, '#3a3240'); for (let x = Math.floor(XL / 8) * 8 + 2; x < XR; x += 8) tgR(x, iy - 4, 4, 3, '#4d4352');
  }
  // the hall below: scaffolds, cables, lights, pipes
  if (Y(-20) > 0) {
    for (const [x0, h] of [[XL + 14, 96], [XR - 36, 70]]) {
      tgR(x0, Y(h), 2, Y(0) - Y(h), '#7d8196'); tgR(x0 + 26, Y(h), 2, Y(0) - Y(h), '#7d8196');
      for (let wy = 8; wy < h; wy += 16) { tgR(x0, Y(wy), 28, 2, '#9ea3b8'); } for (let wy = 8; wy < h - 16; wy += 32) for (let i = 0; i < 26; i++) tgR(x0 + 1 + i, Y(wy + 2 + i * 14 / 26 * ((wy / 32) % 2 ? 1 : 1)), 1, 1, '#6a6f84');
      for (let wy = 24; wy < h; wy += 32) tgR(x0 - 2, Y(wy), 32, 3, '#a4784a');
    }
    for (const [lx, hang] of [[86, 18], [234, 22]]) { const y = Y(150); tgR(lx, y, 1, hang, '#16141e'); tgR(lx - 4, y + hang, 9, 4, '#d9a441'); tgR(lx - 2, y + hang + 4, 5, 2, '#fff2b0'); ctx.globalAlpha = 0.1; ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.moveTo(lx - 2, y + hang + 5); ctx.lineTo(lx + 3, y + hang + 5); ctx.lineTo(lx + 28, y + hang + 70); ctx.lineTo(lx - 27, y + hang + 70); ctx.fill(); ctx.globalAlpha = 1; }
    tgR(XL, Y(118), VW, 3, '#4a4e62'); tgR(XL, Y(118), VW, 1, '#6a6f84');
    for (let i = 0; i < 10; i++) { const x0 = XL + i * 46 + 6, cc = ['#16141e', '#d9733a', '#3a6ab0', '#16141e'][i % 4]; for (let t = 0; t <= 20; t++) { const x = x0 + t * 2, y = Y(116) + Math.round(Math.sin(t / 20 * Math.PI) * (8 + (i % 3) * 5)); tgR(x, y + 1, 2, 2, cc); } }
    tgR(XL, Y(60), VW, 2, '#5c7aa8'); tgR(XL, Y(65), VW, 2, '#c25a4a'); for (let x = XL + 20; x < XR; x += 60) { tgR(x, Y(68), 2, 10, '#3a3e50'); }
    for (let x = Math.floor(XL / 16) * 16; x < XR; x += 16) { tgR(x, Y(30), 8, 4, '#e8c23a'); tgR(x + 8, Y(30), 8, 4, '#17121f'); }
    tgR(60, Y(52), 14, 12, '#e8c23a'); tgR(63, Y(49), 8, 6, '#17121f');
    // the platform edge with unfinished tiles
    tgR(XL, Y(12), VW, 14, '#4a4c5c'); tgR(XL, Y(12), VW, 1, '#8a8ca0');
    for (let c = Math.floor(XL / 8); c < Math.ceil(XR / 8); c++) for (let rr = 0; rr < 3; rr++) { const miss = mgHash(c * 3 + rr + 11) > 0.62 || (c > 14 && c < 26 && rr > 0); if (!miss) tgR(c * 8 + 1, Y(11) + rr * 4 + 1, 6, 3, (c + rr) % 2 ? '#c9c3b8' : '#b3ada3'); else if (mgHash(c + rr * 7) > 0.8) tgR(c * 8 + 3, Y(11) + rr * 4, 1, 4, '#9a5a3a'); }
    tgR(XL, Y(12), VW, 2, '#e8c23a'); for (let x = XL; x < XR; x += 6) tgR(x, Y(12), 3, 2, '#c9a22a');
    // pallets of tiles, drums, cones, tripod lights
    tgR(66, Y(24), 22, 12, '#d8d4c8'); tgR(66, Y(24), 22, 1, '#f0ece0'); ctx.globalAlpha = 0.35; tgR(66, Y(24), 22, 12, '#9ac0e0'); ctx.globalAlpha = 1; tgR(64, Y(12), 26, 2, '#a4784a');
    tgR(230, Y(22), 14, 10, '#d9733a'); tgR(228, Y(22), 18, 2, '#a4784a'); tgR(228, Y(14), 18, 2, '#a4784a'); tgR(235, Y(19), 4, 4, '#17121f');
    for (const x of [100, 218, 46]) { tgR(x, Y(12) - 8, 5, 8, '#e8581a'); tgR(x + 1, Y(12) - 6, 3, 2, '#f6ecd9'); tgR(x - 1, Y(12) - 1, 7, 1, '#2b2842'); }
    for (const x of [XL + 8, XR - 14]) { for (let i = 0; i < 4; i++) { tgR(x + 3 + (i < 2 ? -i * 2 : i - 2), Y(12) - 14 + i * 3, 1, 3, '#7d8196'); } tgR(x + 3, Y(12) - 44, 1, 32, '#7d8196'); tgR(x - 3, Y(12) - 50, 13, 6, '#d9a441'); tgR(x - 1, Y(12) - 50, 9, 3, '#fff2b0'); ctx.globalAlpha = 0.09; ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.moveTo(x + 4, Y(12) - 45); ctx.lineTo(x + 4 + (x < 160 ? 70 : -70), Y(12) + 2); ctx.lineTo(x + 4 + (x < 160 ? 20 : -20), Y(12) + 2); ctx.fill(); ctx.globalAlpha = 1; }
    // the unfinished tracks
    tgR(XL, Y(0), VW, 12, '#3a3836'); for (let x = XL; x < XR; x += 3) if (mgHash(x) > 0.35) tgR(x, Y(0) + 6 + Math.floor(mgHash(x + 5) * 4), 2, 1, '#5a5652');
    for (let x = Math.floor(XL / 12) * 12 + 4; x < XR; x += 12) { if ((x > 74 && x < 110) || (x > 214 && x < 236) || mgHash(x * 0.3) > 0.9) continue; tgR(x, Y(0) + 2, 7, 4, '#6b5a48'); tgR(x, Y(0) + 2, 7, 1, '#85715a'); }
    tgR(XL, Y(0), 74 - XL, 2, '#a8acbe'); tgR(XL, Y(0), 74 - XL, 1, '#d8dcec'); tgR(236, Y(0), XR - 236, 2, '#a8acbe'); tgR(236, Y(0), XR - 236, 1, '#d8dcec'); tgR(150, Y(0), 60, 2, '#a8acbe');
    for (let i = 0; i < 5; i++) tgR(14 + i * 5, Y(0) - 9 + (i % 2) * 0, 4, 9, '#6b5a48');
    for (let t = 0; t < 120; t++) { const x = 4 + t, y = Y(0) + 5 + Math.round(Math.sin(t / 7) * 2); tgR(x, y, 1, 1, '#d9733a'); }
  }
}
function tgCage(m, cam) {
  const X0 = TG_X0, W = TG_W * TG_C, y0 = TG_FY - TG_H * TG_C - 4, y1 = TG_FY;
  ctx.globalAlpha = 0.62; tgR(X0, y0, W, y1 - y0, '#0e0c18'); ctx.globalAlpha = 1;
  ctx.globalAlpha = 0.07; for (let c = 1; c < TG_W; c++) tgR(X0 + c * TG_C, y0, 1, y1 - y0, '#f6ecd9'); for (let r = 1; r < TG_H; r++) tgR(X0, y1 - r * TG_C, W, 1, '#f6ecd9'); ctx.globalAlpha = 1;
  for (const px of [X0 - 4, X0 + W + 1]) { tgR(px, y0, 3, y1 - y0 + 6, '#6f7a96'); tgR(px, y0, 1, y1 - y0 + 6, '#a4b0cc'); for (let y = y0 + 6; y < y1; y += 36) { tgR(px, y, 3, 2, '#e8c23a'); } }
  for (let y = y0 + 8; y < y1 - 20; y += 36) for (let i = 0; i < 9; i++) { tgR(X0 - 4 + i, y + i * 2, 1, 2, '#4a5470'); tgR(X0 + W + 3 - i, y + i * 2, 1, 2, '#4a5470'); }
  tgR(X0 - 8, y1, W + 16, 5, '#59607a'); tgR(X0 - 8, y1, W + 16, 1, '#a4b0cc'); for (let x = X0 - 8; x < X0 + W + 8; x += 8) { tgR(x, y1 + 1, 4, 3, '#e8c23a'); tgR(x + 4, y1 + 1, 4, 3, '#17121f'); }
  tgR(X0 - 4, 0, 1, y0, '#17121f'); tgR(X0 + W + 2, 0, 1, y0, '#17121f');
  for (const lx of [X0 - 10, X0 + W + 4]) { tgR(lx, y0 - 4, 7, 5, '#d9a441'); tgR(lx + 1, y0 - 3, 5, 2, '#fff2b0'); }
  ctx.globalAlpha = 0.07; ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.moveTo(X0 - 8, y0); ctx.lineTo(X0 - 6, y0); ctx.lineTo(X0 + 40, y1); ctx.lineTo(X0 - 30, y1); ctx.fill(); ctx.beginPath(); ctx.moveTo(X0 + W + 6, y0); ctx.lineTo(X0 + W + 8, y0); ctx.lineTo(X0 + W + 30, y1); ctx.lineTo(X0 + W - 40, y1); ctx.fill(); ctx.globalAlpha = 1;
}
function tgStar(cx, cy, r, glow) {
  ctx.globalAlpha = 0.12 + glow * 0.1; ctx.fillStyle = '#cfe0ff'; ctx.beginPath(); ctx.arc(cx, cy, r + 8, 0, 6.2832); ctx.fill(); ctx.globalAlpha = 1;
  for (let a = 0; a < 360; a += 3) { const x = cx + Math.cos(a * 0.01745) * r, y = cy + Math.sin(a * 0.01745) * r; tgR(x - 1, y - 1, 2, 2, '#e8eef8'); }
  for (const a of [-90, 30, 150]) for (let i = 0; i <= r - 1; i++) { const x = cx + Math.cos(a * 0.01745) * i, y = cy + Math.sin(a * 0.01745) * i, w = Math.max(1, Math.round(5 * (1 - i / r))); tgR(x - w / 2, y - w / 2, w, w, '#e8eef8'); }
}
function tgTopRender(m) {
  const T0 = story.t, oy = VH - 180; ctx.fillStyle = '#0f0e28'; ctx.fillRect(XL, 0, VW, VH); ctx.save(); ctx.translate(0, oy);
  const bands = ['#0f0e28', '#12102c', '#161432', '#1a1838', '#1e1c3e', '#232048', '#28254f', '#2d2a58'];
  bands.forEach((c, i) => tgR(XL, i * 18 + (i ? 0 : -60), VW, 19 + (i ? 0 : 60), c));
  for (let i = 0; i < 46; i++) { const x = XL + Math.round(mgHash(i + 3) * VW), y = Math.round(mgHash(i + 50) * 110) - 20; if (RM || Math.floor(T0 * 1.3 + i) % 5) tgR(x, y, 1, 1, i % 3 ? '#9d95c9' : '#f6ecd9'); }
  tgR(262, 20, 9, 9, '#f6ecd9'); tgR(264, 19, 8, 8, '#2a2a62');
  // the city far below
  for (let i = 0; i < 62; i++) { const x = XL + i * 7 - 4, h = 14 + Math.floor(mgHash(i + 77) * 24); tgR(x, 150 - h, 8, h, i % 2 ? '#1e1c40' : '#191736'); for (let k = 0; k < 3; k++) if (mgHash(i * 5 + k) > 0.55 && (RM || Math.floor(T0 * 0.5 + i + k) % 7)) tgR(x + 2 + (k % 2) * 3, 150 - h + 3 + k * 5, 2, 2, mgHash(i + k) > 0.5 ? '#f3d98a' : '#ffb05c'); }
  // the tower top with the mast and the star
  tgR(136, 66, 48, 90, '#4d4352'); for (let y = 66; y < 150; y += 8) { tgR(136, y, 48, 1, '#3a3240'); for (let x = 136 + (y / 8 % 2) * 8; x < 184; x += 16) tgR(x, y + 1, 1, 7, '#3a3240'); }
  tgR(132, 60, 56, 8, '#6b5f6e'); tgR(132, 60, 56, 2, '#8a7e90');
  tgR(150, 74, 20, 26, '#1e2a5a'); tgR(152, 72, 16, 2, '#1e2a5a'); tgR(158, 74, 4, 26, '#7a6a78'); tgR(150, 100, 20, 2, '#7a6a78');
  tgR(158, 40, 4, 22, '#6a6f84'); tgR(158, 40, 1, 22, '#9ea3b8');
  tgStar(160, 26, 13, RM ? 0 : Math.sin(T0 * 2.4) * 0.5 + 0.5);
  // the platform
  tgR(XL, 150, VW, 40, '#6b5f6e'); tgR(XL, 150, VW, 3, '#8a7e90'); for (let x = Math.floor(XL / 16) * 16; x < XR; x += 16) tgR(x, 156, 1, 34, '#5a4f5c'); for (let y = 162; y < 190; y += 9) tgR(XL, y, VW, 1, '#5a4f5c');
  for (let x = Math.floor(XL / 20) * 20 + 4; x < XR; x += 20) { tgR(x, 134, 6, 16, '#8a8095'); tgR(x, 134, 6, 2, '#a99fb4'); tgR(x + 1, 138, 1, 12, '#6a6078'); } tgR(XL, 130, VW, 4, '#a99fb4'); tgR(XL, 130, VW, 1, '#c9c0d4');
  // the thing to pick up (a placeholder for now)
  const ix = 250, bob = RM ? 0 : Math.round(Math.sin(T0 * 3) * 1.5);
  if (!m.got) { ctx.globalAlpha = 0.16 + 0.08 * Math.sin(T0 * 3); ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.arc(ix, 143, 13, 0, 6.2832); ctx.fill(); ctx.globalAlpha = 1; tgR(ix - 6, 140 + bob, 12, 10, '#e0505c'); tgR(ix - 6, 140 + bob, 12, 2, '#ff9aa2'); tgR(ix - 1, 140 + bob, 2, 10, '#ffd45e'); tgR(ix - 6, 144 + bob, 12, 2, '#ffd45e'); tgR(ix - 4, 137 + bob, 4, 3, '#ffd45e'); tgR(ix, 137 + bob, 4, 3, '#ffd45e'); if (RM || Math.floor(T0 * 4) % 2) tgR(ix + 8, 134, 1, 3, '#fff6c0'); }
  // the player
  const px0 = Math.round(m.tx), py0 = 150, pose = m.walk ? (Math.floor(m.anim) % 2 ? 'walk1' : 'walk3') : 'stand';
  ctx.globalAlpha = 0.28; tgR(px0 - 4, py0, 8, 1, '#17121f'); ctx.globalAlpha = 1;
  ctx.drawImage(FR[m.dir][pose], px0 - 9, py0 - 25);
  if (m.got) { const k = Math.min(1, m.gt / 0.6), iy = 150 - 8 - k * 34 - (m.gt > 0.6 ? Math.sin((m.gt - 0.6) * 4) * 1.5 : 0); ctx.globalAlpha = 0.22; ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.arc(px0, iy + 5, 12, 0, 6.2832); ctx.fill(); ctx.globalAlpha = 1; tgR(px0 - 6, iy, 12, 10, '#e0505c'); tgR(px0 - 6, iy, 12, 2, '#ff9aa2'); tgR(px0 - 1, iy, 2, 10, '#ffd45e'); tgR(px0 - 6, iy + 4, 12, 2, '#ffd45e'); tgR(px0 - 4, iy - 3, 4, 3, '#ffd45e'); tgR(px0, iy - 3, 4, 3, '#ffd45e'); }
  ctx.restore();
  p.x = px0; p.y = py0; p.z = 0; p.vx = 0; p.vy = 0; p.moving = false; p.dir = m.dir; view.cx = 0; view.cy = 0;
}
function tgRender() {
  const m = story.mg; if (!m) return; tgSprites();
  const ox = Math.floor((VW - 320) / 2); XL = -ox; XR = XL + VW; TG_FY = VH - 12;
  ctx.save(); ctx.translate(ox, 0);
  if (m.phase === 'top') { ctx.restore(); ctx.save(); ctx.translate(ox, 0); tgTopRender(m); ctx.restore(); drawSnow(); }
  else {
    const cam = m.sa * TG_K;
    tgBack(m, cam); tgCage(m, cam);
    const cx = (c) => TG_X0 + c * TG_C, cy = (r) => TG_FY - (r + 1) * TG_C;
    // the stack
    for (let r = 0; r < TG_H; r++) for (let c = 0; c < TG_W; c++) { const v = m.g[r][c]; if (!v) continue; tgCell(v, cx(c), cy(r)); }
    if (m.clr) { const f = Math.floor(m.clr.t * 16) % 2; for (const r of m.clr.rows) { ctx.globalAlpha = f ? 0.85 : 0.4; tgR(TG_X0, cy(r), TG_W * TG_C, TG_C, '#ffffff'); ctx.globalAlpha = 1; } }
    // the falling piece and where it will land
    const c = m.cur;
    if (c) {
      let gy = c.y; while (tgFits(m.g, c.k, c.r, c.x, gy - 1)) gy--;
      if (gy !== c.y) for (const [dx, dy] of tgCells(c.k, c.r)) { ctx.globalAlpha = 0.28; tgR(cx(c.x + dx), cy(gy + dy), TG_C, TG_C, TG_COL[c.k]); ctx.globalAlpha = 0.6; tgR(cx(c.x + dx) + 1, cy(gy + dy) + 1, TG_C - 2, TG_C - 2, '#0e0c18'); ctx.globalAlpha = 1; }
    }
    // the player on the highest point
    const px0 = Math.round(TG_X0 + m.px * TG_C), py0 = Math.round(TG_FY - m.py * TG_C);
    const pose = m.air ? 'jump' : m.walk ? (Math.floor(m.anim) % 2 ? 'walk1' : 'walk3') : 'stand';
    ctx.globalAlpha = 0.28; tgR(px0 - 4, py0, 8, 1, '#17121f'); ctx.globalAlpha = 1;
    ctx.drawImage(FR[m.dir][pose], px0 - 9, py0 - 25);
    const c2 = m.cur;
    if (c2) for (const [dx, dy] of tgCells(c2.k, c2.r)) if (c2.y + dy < TG_H) tgCell(c2.k, cx(c2.x + dx), cy(c2.y + dy));
    // dust and pieces of rubble
    for (const q of m.parts) { ctx.globalAlpha = Math.min(1, q.life * 2); tgR(q.x, q.y, 2, 2, q.col); ctx.globalAlpha = 1; }
    // the climb gauge on the left
    { const gx = 92, g1 = TG_FY - 4, g0 = Math.max(50, g1 - 120), h = g1 - g0;
      tgR(gx - 2, g0 - 2, 8, h + 4, '#17121f');
      TG_ZONES.slice(0, 4).forEach((z, i) => { const ya = g1 - Math.round(TG_ZONES[i + 1] / TG_GOAL * h), yb = g1 - Math.round(z / TG_GOAL * h); ctx.globalAlpha = 0.5; tgR(gx, ya, 4, yb - ya, TG_ZCOL[i]); ctx.globalAlpha = 1; });
      const my = g1 - Math.round(Math.min(1, m.sa / TG_GOAL) * h); tgR(gx, my, 4, g1 - my, '#f6ecd9'); tgR(gx - 2, my - 1, 8, 3, '#ffd45e');
      tgR(gx - 1, g0 - 8, 6, 1, '#f6ecd9'); tgR(gx + 1, g0 - 12, 2, 5, '#f6ecd9'); tgR(gx - 1, g0 - 10, 6, 1, '#f6ecd9'); }
    // the next piece
    { const bx = 228, by = 16; ctx.globalAlpha = 0.7; tgR(bx, by, 34, 26, '#0e0c18'); ctx.globalAlpha = 1; tgR(bx, by, 34, 1, '#f6ecd9'); tgR(bx, by + 25, 34, 1, '#f6ecd9'); tgR(bx, by, 1, 26, '#f6ecd9'); tgR(bx + 33, by, 1, 26, '#f6ecd9');
      if (m.next) { const cs = TG_SH[m.next], minx = Math.min(...cs.map(q => q[0])), maxx = Math.max(...cs.map(q => q[0])), miny = Math.min(...cs.map(q => q[1])), maxy = Math.max(...cs.map(q => q[1])); const w = (maxx - minx + 1) * 6, hh = (maxy - miny + 1) * 6; for (const [dx, dy] of cs) { const x = Math.round(bx + 17 - w / 2 + (dx - minx) * 6), y = Math.round(by + 13 - hh / 2 + (maxy - dy) * 6); tgR(x, y, 6, 6, '#17121f'); tgR(x + 1, y + 1, 4, 4, TG_COL[m.next]); tgR(x + 1, y + 1, 4, 1, '#ffffff'); } } }
    p.x = px0; p.y = py0; p.z = 0; p.vx = 0; p.vy = 0; p.moving = false; p.dir = m.dir; view.cx = 0; view.cy = 0;
    ctx.restore();
    if (cam > 160) drawSnow();
  }
  if (story.fade > 0) { ctx.globalAlpha = Math.min(1, story.fade); ctx.fillStyle = INK; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1; }
}

registerMinigame({ key: 'tg', update: tgUpdate, render: tgRender, pad: m => m.phase === 'top' ? 'lr' : 'station', audio: 'station_climb', minVW: 320 });

export { tgStart };
