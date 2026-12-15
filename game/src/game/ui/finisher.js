/* The quest finisher (Dec 10): when a place's sound is complete (game/recording.js finishRecord), its item hovers in front
   of the dimmed scene, in a glow of the place's colour with godrays turning round it, a shadow below and a few twinkles;
   the success stinger plays (stinger/ke_stinger_mission_success.wav; a synth fanfare without it).
   "Accept trophy" / "Preis annehmen" (or ENTER / SPACE) plays stinger/ke_stinger_accept_trophy.wav (it cuts the success
   jingle short) and hands the item over: the player steps in with the tape recorder, the
   recorder pulls the item in through a funnel of light, flashes, its reels spin and the REC light glows, "+1 sound"; then
   the story goes on (the map, or Ari's call after the fourth sound). A second ENTER / SPACE / tap skips to the impact.

   Drawn on a canvas of its own over the game screen (same size in game pixels, same clip path), the texts and the button in
   HTML over it. While it is open the game is paused (setOv('finisher')); ESC still opens the menu, which pauses it too.
   Reduced motion: no turning rays, no hovering, and the item simply fades into the recorder. */
import { $, VH, VW, cv } from '../../engine/canvas.js';
import { RM, tr } from '../../engine/i18n.js';
import { tone } from '../../engine/audio/synth.js';
import { gameAudio } from '../../engine/audio/audio.js';
import { FR } from '../../sprites/player.js';
import { TRUMPET } from '../../scenes/market/sprites.js';
import { BIRD } from '../../scenes/forest/sprites.js';
import { JACK } from '../../scenes/station/sprites.js';
import { drawRecorder } from '../gear.js';
import { PLACES, REC_COLS, recFlags } from '../places.js';
import { focusSoon, setOv } from './overlays.js';
import { menuOpen } from './menu.js';

/* ---------- the church bell (the church's item; the game had no sprite for it): bronze, lit from the top left ---------- */
let CH_BELL = null;
function churchBell() {
  if (CH_BELL) return CH_BELL;
  const c = document.createElement('canvas'); c.width = 15; c.height = 17; const g = c.getContext('2d');
  const S = { 0: [6, 8], 1: [5, 9], 2: [4, 10], 3: [3, 11], 4: [3, 11], 5: [3, 11], 6: [3, 11], 7: [3, 11], 8: [3, 11], 9: [2, 12], 10: [2, 12], 11: [1, 13], 12: [0, 14], 13: [0, 14] };
  const P = ['#5a3418', '#7a4a24', '#a8682e', '#cf8f3e', '#e8b65a', '#f6dc8e', '#fff6d0'], O = '#2a1a14';
  const ins = (x, y) => !!S[y] && x >= S[y][0] && x <= S[y][1];
  const set = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
  for (let y = 0; y < 14; y++) for (let x = 0; x < 15; x++) {
    if (!ins(x, y)) continue;
    if (!ins(x - 1, y) || !ins(x + 1, y) || !ins(x, y - 1) || !ins(x, y + 1)) { set(x, y, O); continue; }
    const nx = (x + 0.5 - 7.5) / 7, ny = (y + 0.5 - 6) / 9, d = Math.max(0, -0.55 * nx - 0.45 * ny + 0.7);
    set(x, y, P[Math.max(1, Math.min(6, Math.round(d * 5.2)))]);
  }
  g.fillStyle = '#7a4a24'; g.fillRect(2, 10, 11, 1);                       // the rib round the lip
  g.fillStyle = '#fff6d0'; g.fillRect(4, 3, 1, 3); g.fillRect(5, 2, 1, 1); // the shine
  g.fillStyle = O; g.fillRect(6, 14, 3, 2); g.fillRect(7, 16, 1, 1);       // the clapper
  g.fillStyle = '#cf8f3e'; g.fillRect(7, 14, 1, 1);
  return (CH_BELL = c);
}

/* the item per place and its scale (game pixels per sprite pixel) */
const ITEM = {
  church: { spr: () => churchBell(), k: 3 },
  market: { spr: () => TRUMPET, k: 4 },
  station: { spr: () => JACK, k: 2 },
  forest: { spr: () => BIRD.r.sing, k: 3 }
};
const TXT = {
  done: { en: 'Quest complete!', de: 'Quest geschafft!' },
  accept: { en: 'Accept trophy', de: 'Preis annehmen' },
  keys: { en: 'Enter / Space', de: 'Enter / Leertaste' },
  plus: { en: '+1 sound', de: '+1 Klang' }
};

/* ---------- timeline after "accept" (seconds) ---------- */
const T_RAYS = 0.3, T_UP0 = 0.15, T_UP = 0.35, T_FLY0 = 0.45, T_FLY = 0.5, T_HIT = 0.95, T_PULL0 = 0.4, T_END = 3.2; // (Dec 15) T_END was 1.75: the recorder with its new sound stays 1.45 s longer before the map (about 2 s after the item is in)

/* ---------- state ---------- */
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const cl = v => Math.max(0, Math.min(1, v)), ease = v => 1 - Math.pow(1 - cl(v), 3);
let F = null;          // the open finisher: { place, col, onDone, t, T (null until accepted), hit, last, jingle, acc }
let cvs = null, g = null, img = null, ui = null, raf = 0;

function build() {
  if (cvs) return;
  cvs = document.createElement('canvas'); cvs.id = 'fincv'; cvs.className = 'fincv'; cvs.setAttribute('aria-hidden', 'true');
  ui = document.createElement('div'); ui.id = 'finui'; ui.className = 'finui'; ui.setAttribute('role', 'dialog'); ui.setAttribute('aria-modal', 'true'); ui.setAttribute('aria-labelledby', 'finh');
  ui.innerHTML = '<div class="finpill" id="finpill"></div><div class="finh" id="finh"></div><div class="finpips" id="finpips"></div>'
    + '<button id="finok" class="mb prim finok" type="button"></button><div class="finkeys" id="finkeys"></div>';
  const fr = $('frame'), after = $('game').nextSibling;
  fr.insertBefore(cvs, after); fr.insertBefore(ui, after);
  g = cvs.getContext('2d');
  $('finok').addEventListener('click', accept);
  ui.addEventListener('pointerdown', e => { if (F && F.T != null) { e.preventDefault(); skip(); } });
  window.addEventListener('keydown', e => {
    if (!F || menuOpen || e.repeat || (e.code !== 'Enter' && e.code !== 'Space' && e.code !== 'NumpadEnter')) return;
    e.preventDefault(); if (F.T == null) accept(); else skip();
  });
}

/** Show the finisher for a place ('church' | 'market' | 'station' | 'forest'); title: what was recorded; onDone: the story goes on. */
function showFinisher(place, title, onDone) {
  build();
  const i = PLACES.findIndex(pl => pl.k === place);
  F = { place, col: hex(REC_COLS[Math.max(0, i)] || '#f3d98a'), colHex: REC_COLS[Math.max(0, i)] || '#f3d98a', onDone, t: 0, T: null, hit: false, last: performance.now() };
  setOv('finisher'); document.body.classList.add('infin');
  cvs.hidden = false; ui.hidden = false; ui.className = 'finui';
  $('finpill').textContent = tr(TXT.done); $('finh').textContent = tr(title); $('finok').textContent = tr(TXT.accept); $('finkeys').textContent = tr(TXT.keys);
  pips(false);
  focusSoon($('finok'));
  // the success stinger (ducks the music), else a synth fanfare
  F.jingle = gameAudio.uiStinger('mission_success');
  if (!F.jingle) [[523.25, 0], [659.25, 0.12], [783.99, 0.24], [1046.5, 0.38]].forEach(([f, d], k) => tone(f, k === 3 ? 0.5 : 0.16, 'triangle', 0.07, d));
  if (!raf) raf = requestAnimationFrame(frame);
}
function pips(plus) {
  const fl = recFlags();
  $('finpips').innerHTML = (plus ? '<span class="finplus">' + tr(TXT.plus) + ' · ' + fl.filter(Boolean).length + '/4</span>' : '')
    + '<span class="finrow">' + fl.map((on, i) => '<i style="background:' + (on ? REC_COLS[i] : '#3a2a3c') + '"></i>').join('') + '</span>';
}
function accept() {
  if (!F || F.T != null) return;
  F.T = 0; ui.classList.add('away');
  // the success jingle makes way for the accept stinger (else two synth clicks, and a third at the impact)
  if (F.jingle) { try { F.jingle.stop(0.15); } catch (e) {} F.jingle = null; }
  F.acc = gameAudio.uiStinger('accept_trophy');
  if (!F.acc) { tone(392, 0.06, 'square', 0.04); tone(587.33, 0.09, 'square', 0.04, 0.06); }
  try { if (document.activeElement) document.activeElement.blur(); } catch (e) {}
}
function skip() { if (F && F.T != null && F.T < T_HIT - 0.05) F.T = T_HIT - 0.05; }
function close() {
  const done = F && F.onDone; F = null;
  cvs.hidden = true; ui.hidden = true; ui.className = 'finui';
  setOv(null); document.body.classList.remove('infin');
  if (done) done();
}

/* ---------- drawing ---------- */
function frame(now) {
  raf = 0; if (!F) return;
  raf = requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0, (now - F.last) / 1000)); F.last = now;
  if (!menuOpen) { F.t += dt; if (F.T != null) F.T += dt; }
  if (F.T != null && F.T >= T_HIT && !F.hit) {
    F.hit = true; pips(true); ui.classList.remove('away'); ui.classList.add('got');
    if (!F.acc) { tone(1318.5, 0.03, 'square', 0.04); tone(659.25, 0.05, 'square', 0.035, 0.03); tone(1046.5, 0.12, 'triangle', 0.05, 0.08); }
  }
  if (F.T != null && F.T >= T_END) { close(); return; }
  draw();
}

function draw() {
  const W = VW, H = VH;
  if (cvs.width !== W || cvs.height !== H) { cvs.width = W; cvs.height = H; img = null; }
  cvs.style.width = cv.style.width; cvs.style.height = cv.style.height; cvs.style.clipPath = cv.style.clipPath;
  if (!img) img = g.createImageData(W, H);
  const d = img.data, col = F.col, white = [255, 246, 230], T = F.T == null ? -1 : F.T, t = F.t;
  const it = ITEM[F.place] || ITEM.church, s = it.spr(), k0 = it.k;
  const cx0 = Math.round(W / 2), cy0 = Math.round(H * 0.375);

  // phases
  const rayK = T < 0 ? 1 : 1 - ease(T / T_RAYS);
  const upK = T < 0 ? 0 : ease((T - T_UP0) / T_UP);
  const flyK = T < 0 ? 0 : cl((T - T_FLY0) / T_FLY);
  const hit = T - T_HIT;
  const outK = T < 0 ? 0 : cl((T - (T_END - 0.3)) / 0.3);
  const bob = RM || flyK > 0 ? 0 : Math.round(Math.sin(t * Math.PI * 2 / 1.6) * 2);

  // the player with the recorder (from below), the recorder's slot between the reels
  const p = FR.d.stand, pk = 3, pw = p.width * pk, ph = p.height * pk;
  const feet = Math.round(H + ph * (1 - upK)) - 4;
  const rx = cx0 - 22, ry = feet - ph + 30 + (hit > 0 && hit < 0.25 ? Math.round(Math.sin(hit / 0.25 * Math.PI) * 3) : 0);
  const slot = [rx + 22, ry + 16];

  // the item: hovering, then pulled straight into the slot, faster and faster, shrinking and stretching
  const e = RM ? 0 : flyK * flyK * flyK;
  const bx = cx0 + (slot[0] - cx0) * e, by = cy0 + (slot[1] - cy0) * e;
  const wob = flyK > 0 && flyK < 1 && !RM ? Math.round(Math.sin(T * 60) * (1 - e)) : 0;
  const cx = Math.round(bx) + wob, cy = Math.round(by - bob);
  const kk = Math.max(0.5, k0 * (1 - e * 0.85)), st = 1 + e * 0.6;
  const iw = Math.max(1, Math.round(s.width * kk / Math.sqrt(st))), ih = Math.max(1, Math.round(s.height * kk * st));

  // light, per game pixel: dim the scene, godrays, glow, the suction funnel, the impact ring
  const rot = RM ? 0.4 : t * 0.35 + (T > 0 ? T * 3 : 0), N = 12, seg = Math.PI * 2 / N, R150 = 150 * rayK;
  const ray = mix(col, white, 0.35), glow = mix(col, white, 0.25), fun = mix(col, white, 0.4), ring = mix(col, white, 0.5);
  const pull = RM ? 0 : cl((T - T_PULL0) / 0.12) * (1 - cl((T - T_HIT) / 0.08));
  const vx = cx - slot[0], vy = cy - slot[1], L2 = vx * vx + vy * vy || 1, halfW = s.width * k0 * 0.45;
  const GL = [[16, 0.75], [24, 0.5], [34, 0.32], [48, 0.18], [64, 0.08]];
  for (let y = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++, o += 4) {
    const th = BAYER[y & 3][x & 3] / 16;
    // start: the scene dimmed (alpha over the game canvas); add() lays colours over it
    pr = 23; pg = 18; pb = 31; pa = 0.74;
    if (rayK > 0) {
      const dx = x + 0.5 - cx0, dy = y + 0.5 - cy0, rr = Math.hypot(dx, dy);
      if (rr < R150) {
        let an = Math.atan2(dy, dx) - rot; an = ((an % seg) + seg) % seg;
        if (an < seg * 0.42) { const f = 1 - rr / R150; add(ray, (f > 0.66 ? 0.24 : f > 0.4 ? 0.15 : f > 0.18 + th * 0.12 ? 0.08 : 0) * rayK); }
      }
      for (const [R, k] of GL) if (rr < (R - 3 + th * 6) * rayK) { add(glow, k); break; }
    }
    if (pull > 0) {
      const u = ((x + 0.5 - slot[0]) * vx + (y + 0.5 - slot[1]) * vy) / L2;
      if (u > 0 && u < 1.15) {
        const qx = slot[0] + vx * u, qy = slot[1] + vy * u, dist = Math.hypot(x + 0.5 - qx, y + 0.5 - qy), half = 2 + u * halfW;
        if (dist < half) { const ed = dist / half; add(fun, (ed < 0.35 ? 0.45 : ed < 0.7 ? 0.28 : ed < 1 - th * 0.25 ? 0.14 : 0) * pull); }
      }
    }
    if (hit > 0 && hit < 0.45) {
      const rr = Math.hypot(x + 0.5 - slot[0], (y + 0.5 - slot[1]) * 1.2), R = 6 + hit * 90, w = 4 * (1 - hit / 0.45);
      if (Math.abs(rr - R) < w + th * 2) add(ring, 0.8 * (1 - hit / 0.45));
    }
    if (outK > 0) add([35, 28, 43], outK * 0.6);
    d[o] = pr; d[o + 1] = pg; d[o + 2] = pb; d[o + 3] = Math.round(pa * 255);
  }
  g.putImageData(img, 0, 0);
  g.imageSmoothingEnabled = false;

  // the item's shadow (while it hovers): smaller when it is up
  if (flyK < 0.2) {
    const sw = (s.width * k0 * 0.5 - bob * 1.5) * (1 - flyK * 5), sy = cy0 + Math.round(s.height * k0 / 2) + 14;
    g.fillStyle = 'rgba(12,9,16,.6)';
    for (let yy = -3; yy <= 3; yy++) { const hw = Math.round(sw * Math.sqrt(1 - (yy / 3.5) ** 2)); if (hw > 0) g.fillRect(cx0 - hw, sy + yy, hw * 2, 1); }
  }
  // the player and the recorder
  if (upK > 0) {
    g.drawImage(p, cx0 - pw / 2, feet - ph, pw, ph);
    const spin = hit > 0 ? t * 2 + hit * 30 : t * 2, needle = hit > 0 ? Math.max(0.15, 1 - hit * 1.6) + Math.sin(t * 30) * 0.06 : 0.1;
    drawRecorder(rx, ry, t, { g, spin, needle, rec: hit > 0 });
    g.fillStyle = '#f4cfb0'; g.fillRect(rx - 1, ry + 14, 3, 4); g.fillRect(rx + 42, ry + 14, 3, 4);   // the hands
    if (hit > 0 && hit < 0.18) { g.globalAlpha = 0.85 * (1 - hit / 0.18); g.fillStyle = '#fff6e6'; g.fillRect(rx + 1, ry + 6, 42, 25); g.globalAlpha = 1; }
  }
  // suction streaks from all round into the slot
  if (pull > 0) {
    for (let i = 0; i < 14; i++) {
      const an = i * 0.449 + 0.3, ph2 = (T * 2.2 + i * 0.37) % 1, r1 = 70 * (1 - ph2) + 6, L = 10 * (1 - ph2) + 3;
      for (let j = 0; j < L; j++) {
        const rr = r1 + j; g.globalAlpha = Math.min(1, pull * (1 - j / L) * (0.7 + 0.6 * ph2)); g.fillStyle = j < 2 ? '#fff6e6' : F.colHex;
        g.fillRect(Math.round(slot[0] + Math.cos(an) * rr), Math.round(slot[1] + Math.sin(an) * rr * 0.75), j < 3 ? 2 : 1, j < 3 ? 2 : 1);
      }
    }
    g.globalAlpha = 1;
  }
  // the item, with afterimages while it is pulled
  if (flyK < 1 || RM) {
    const fade = RM && T > T_FLY0 ? 1 - cl((T - T_FLY0) / T_FLY) : 1;
    if (fade > 0 && !(RM && hit > 0)) {
      if (flyK > 0 && !RM) for (let i = 3; i >= 1; i--) {
        const e2 = Math.max(0, e - i * 0.07); g.globalAlpha = 0.18 * i / 3 * (1 - e);
        g.drawImage(s, Math.round(cx0 + (slot[0] - cx0) * e2 - iw / 2), Math.round(cy0 + (slot[1] - cy0) * e2 - ih / 2), iw, ih);
      }
      g.globalAlpha = fade; g.drawImage(s, Math.round(cx - iw / 2), Math.round(cy - ih / 2), iw, ih); g.globalAlpha = 1;
    }
  }
  // twinkles round the hovering item
  if (rayK > 0.3) {
    g.fillStyle = '#fff6e6';
    for (let i = 0; i < 6; i++) {
      const an = i * 1.047 + t * 0.6, rr = 34 + ((i * 7) % 11), ph2 = (t * 2 + i * 0.37) % 1; if (ph2 > 0.6) continue;
      const tx = Math.round(cx0 + Math.cos(an) * rr), ty = Math.round(cy0 + Math.sin(an) * rr * 0.8), L = ph2 < 0.3 ? 1 : 2;
      g.fillRect(tx, ty - L, 1, 2 * L + 1); g.fillRect(tx - L, ty, 2 * L + 1, 1);
    }
  }
  // impact sparks
  if (hit > 0 && hit < 0.6) {
    g.fillStyle = '#fff6e6';
    for (let i = 0; i < 10; i++) { const an = i * 0.628, rr = 10 + hit * 60; g.fillRect(Math.round(slot[0] + Math.cos(an) * rr), Math.round(slot[1] + Math.sin(an) * rr * 0.8), 1, 1); }
  }
}
/* one pixel's colour (pr, pg, pb) and coverage (pa) over the game screen; add(c, k): colour c with opacity k on top */
let pr = 0, pg = 0, pb = 0, pa = 0;
function add(c, k) {
  if (k <= 0) return;
  const na = pa + (1 - pa) * k;
  pr = (pr * pa * (1 - k) + c[0] * k) / na; pg = (pg * pa * (1 - k) + c[1] * k) / na; pb = (pb * pa * (1 - k) + c[2] * k) / na; pa = na;
}
function mix(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }

const finisherOpen = () => !!F;
export { finisherOpen, showFinisher };
