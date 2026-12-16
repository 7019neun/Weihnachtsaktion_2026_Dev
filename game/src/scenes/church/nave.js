/* (Dec 16) The church round the rose window (scenes/church/rose-window.js): a nave seen down its length, in one-point perspective
   (the vanishing point at the rose window's centre), so it feels deep and spacious:
     - the back wall with the rose window and, left and right of it, two tall windows rounded off at the top: a stone frame with a
       keystone and a sill, glass of the same bright yellow as the house's lit windows (sprites/house-data.js), lead lines;
     - the side walls running towards you, their pillars, the vault's dark ribs above; the floor's tiles and the red runner in
       perspective; rows of pews, a little candle on each pew's end by the aisle; two tall candelabra beside the altar.
   Its light, as in the office (game/render/indoor-light.js): a light map multiplied over the dim church, built from its lights
   (engine/gfx/LightSet.js): 'window' lights (the tall windows: their shafts of light falling towards you onto the floor, a pool
   where they land, a glow round the glass), 'rose' (a faint coloured pool from the rose window), 'candle' lights (a flickering
   warm pool and a bloom round each flame: the candelabra and the altar's candles). The shafts are then screened over the picture,
   and dust drifts in them: a pixel Emitter (engine/fx/Emitter.js) with a warm ramp.
   Everything that stands still is drawn once per screen size (naveLayout); a frame draws the cached picture, then the light. */
import { VH, VW, ctx } from '../../engine/canvas.js';
import { mk } from '../../engine/gfx.js';
import { RM } from '../../engine/i18n.js';
import { Light, LightSet } from '../../engine/gfx/LightSet.js';
import { Emitter } from '../../engine/fx/Emitter.js';
import { bloom } from '../../game/bloom.js';

const SOFT = 2;                                                    // the shafts: drawn this many times smaller, then scaled up smoothly
const GLASS = '#ffe9a8', GLASS_HI = '#fff7d8', GLASS_LO = '#f8ceac', LEAD = '#9a6a3a';   // the house's bright yellow windows
const STONE = '#b9a98f', STONE_HI = '#e6dcc8', STONE_LO = '#8f806a', STONE_DK = '#6a5f52';
const DUST_RAMP = ['#e9c48e', '#f1d3a2', '#f7e1b8', '#fbecd0', '#fff8ea'];
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));

/* how big the rose window may be so the tall windows fit beside it (the puzzle asks for R0) */
function naveRadius(R0) {
  const bl = Math.max(14, Math.round(VW * 0.16)), half = VW / 2 - bl;
  return Math.max(28, Math.min(R0, Math.floor(half - 26 - 5)));
}

let LAY = null;
/* the layout and the picture that stands still, for this screen and this rose window (cx, cy: its centre, R: its radius, fy: the
   floor line at the back wall, by: the altar's top) */
function naveLayout(cx, cy, R, fy, by) {
  const key = [VW, VH, cx, cy, R, fy].join(',');
  if (LAY && LAY.key === key) return LAY;
  const RR = R + 5, bl = Math.max(14, Math.round(VW * 0.16)), br = VW - bl, vy = cy, s = cx - bl - RR;
  const ww = Math.max(10, Math.min(28, Math.round(s * 0.5))), wr = ww / 2;
  const wy0 = Math.max(6, Math.round(cy - RR * 0.9)), wy1 = fy - 14;
  const wins = [-1, 1].map(k => { const mx = Math.round(cx + k * (RR + s / 2)); return { x0: mx - (ww >> 1), x1: mx - (ww >> 1) + ww, y0: wy0, y1: wy1, mx }; });
  const Zw = y => (y - vy) / (fy - vy);                             // how much nearer than the back wall a floor row is (1: at the wall)
  const floorY = z => vy + (fy - vy) * z;
  const L = { key, cx, cy, R, RR, fy, by, bl, br, vy, wins, ww, Zw, floorY };
  const [bg, g] = mk(VW, VH), im = g.createImageData(VW, VH), D = im.data;
  // the side walls, the vault above them, the floor: pixel by pixel, in perspective
  const wallFar = hex('#3a3452'), wallNear = hex('#1f1b2e'), mortar = hex('#2a253c'), pil = hex('#4a4366'), pilHi = hex('#5e567e'), pilLo = hex('#2e2942');
  const vault = hex('#18151f'), rib = hex('#2c2740'), tileA = hex('#665a6a'), tileB = hex('#766878'), runner = hex('#8a3a4a'), runEdge = hex('#c9606e'), farF = hex('#3a3346');
  const half = (br - bl) / 2;
  for (let y = 0; y < VH; y++) for (let x = 0; x < VW; x++) {
    const o = (y * VW + x) * 4; let c = null;
    if (x >= bl && x < br && y <= fy) continue;                     // the back wall: drawn below
    const side = x < bl ? -1 : x >= br ? 1 : 0;
    const zw = side ? (cx - x) * -side < 0 ? 1 : Math.abs(cx - x) / (cx - (side < 0 ? bl : VW - br)) : 1;
    const Yw = side ? vy + (y - vy) / zw : y;                       // the height on the wall, as at the back wall
    if (side && Yw >= 0 && Yw <= fy) {                              // a side wall
      const zd = 1 / zw, k = Math.min(1, (zw - 1) / 1.6);           // zd: its distance (1: the back wall), k: how near (darker)
      c = mix(wallFar, wallNear, k);
      const row = Math.floor(Yw / 12), col = Math.floor(zd * 26 + (row & 1) * 0.5);
      if (Math.abs(Yw - row * 12) < 0.5 / zw + 0.3 || Math.abs(zd * 26 + (row & 1) * 0.5 - col) < 0.05) c = mix(mortar, wallNear, k * 0.6);
      for (const pz of [0.8, 0.6, 0.42, 0.28]) {                    // the pillars, in front of the wall
        const w = 0.045 * pz; if (Math.abs(zd - pz) < w) { const f = (zd - pz) / w; c = mix(f * side < -0.4 ? pilHi : f * side > 0.6 ? pilLo : pil, wallNear, k * 0.5); if (Yw < 14 && Yw > 9) c = mix(pilHi, wallNear, k * 0.4); }
      }
    } else if (side && Yw < 0) {                                    // the vault
      c = vault; const zd = 1 / zw; if ([0.8, 0.6, 0.42, 0.28].some(pz => Math.abs(zd - pz) < 0.012 * pz + 0.004)) c = rib;
    } else if (y > fy) {                                            // the floor
      const z = Zw(y), X = (x - cx) / z;
      if (Math.abs(X) > half) { c = vault; }
      else {
        const v = Math.floor(7 / z), u = Math.floor(X / 16 + 100), k = Math.min(1, (z - 1) / 1.5);
        c = (u + v) & 1 ? tileB : tileA;
        if (Math.abs(X) < 14) c = Math.abs(X) > 12 ? runEdge : runner;
        c = mix(farF, c, Math.min(1, 0.6 + k));
      }
    } else c = vault;
    D[o] = c[0]; D[o + 1] = c[1]; D[o + 2] = c[2]; D[o + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  // the back wall: bricks as before, a shadow where it meets the side walls
  g.fillStyle = '#2d2940'; g.fillRect(bl, 0, br - bl, fy + 1);
  g.fillStyle = '#37324d'; for (let y = 0; y < fy; y += 12) { g.fillRect(bl, y, br - bl, 1); for (let x = bl + ((y / 12) & 1) * 12; x < br; x += 24) g.fillRect(x, y, 1, 12); }
  g.fillStyle = 'rgba(10,8,20,.35)'; g.fillRect(bl, 0, 3, fy); g.fillRect(br - 3, 0, 3, fy);
  g.fillStyle = '#2a2639'; g.fillRect(bl, fy, br - bl, 1);
  // the tall windows: stone frame (an arch with a keystone), the yellow glass, lead lines, a sill
  for (const w of wins) drawTallWindow(g, w, wr);
  // the pews, far to near, left and right of the runner (not where the altar stands)
  const pewEnds = [];
  for (const zd of [0.7, 0.62, 0.55, 0.49, 0.43, 0.38, 0.33, 0.29, 0.25, 0.22]) {
    const z = 1 / zd, yF = Math.round(floorY(z)), h = Math.round(9 * z); if (yF - h > VH - 8) continue; // not just a sliver at the bottom
    if (yF - h < by + 22) continue;                                // not behind the altar
    for (const sd of [-1, 1]) {
      const xa = Math.round(cx + sd * 20 * z), xb = Math.round(cx + sd * (half - 10) * z), x0 = Math.min(xa, xb), w = Math.abs(xb - xa);
      g.fillStyle = '#2f2028'; g.fillRect(x0 - 1, yF - h - 1, w + 2, h + 2);
      g.fillStyle = '#5a3c34'; g.fillRect(x0, yF - h, w, h);
      g.fillStyle = '#7a5444'; g.fillRect(x0, yF - h, w, Math.max(1, Math.round(z)));
      g.fillStyle = '#46302a'; g.fillRect(x0, yF - Math.round(h * 0.45), w, Math.max(1, Math.round(z * 0.8)));
      g.fillStyle = '#3a2822'; const ew = Math.max(2, Math.round(2 * z)); g.fillRect(sd < 0 ? x0 + w - ew : x0, yF - h - Math.round(2 * z), ew, h + Math.round(2 * z));
      // a little candle on the pew's end by the aisle (its flame and light: the light, below)
      const ex = xa + sd * Math.round(ew / 2), ey = yF - h - Math.round(2 * z), ch = Math.max(2, Math.round(3 * z));
      g.fillStyle = '#b8842f'; g.fillRect(ex - 1, ey - 1, 3, 1); g.fillStyle = '#f6ecd9'; g.fillRect(ex, ey - 1 - ch, 1, ch); pewEnds.push({ x: ex, y: ey - 2 - ch, z });
    }
  }
  // the candelabra beside the altar: a brass pole, a tray, three candles (their flames are drawn with the light)
  const cand = [];
  for (const sd of [-1, 1]) {
    const x = Math.round(cx + sd * (RR * 0.62 + 16)), yF = by + 18, top = yF - 30;
    g.fillStyle = '#3a2f45'; g.fillRect(x - 5, yF - 2, 11, 2);
    g.fillStyle = '#b8842f'; g.fillRect(x - 4, yF - 3, 9, 2); g.fillRect(x, top + 6, 1, yF - top - 8); g.fillStyle = '#e6c15a'; g.fillRect(x - 1, top + 6, 1, yF - top - 8);
    g.fillStyle = '#b8842f'; g.fillRect(x - 7, top + 5, 15, 2); g.fillStyle = '#e6c15a'; g.fillRect(x - 7, top + 5, 15, 1);
    for (const dx of [-6, 0, 6]) { const h = dx ? 6 : 8; g.fillStyle = '#f6ecd9'; g.fillRect(x + dx - 1, top + 5 - h, 2, h); g.fillStyle = '#d8cdb8'; g.fillRect(x + dx, top + 5 - h, 1, h); cand.push({ x: x + dx, y: top + 4 - h }); }
  }
  L.bg = bg;
  // its lights (engine/gfx/LightSet.js)
  const lights = new LightSet(), zPool = Math.max(1.22, Math.min(1.4, Zw(fy + (VH - fy) * 0.3)));
  for (const w of wins) lights.add(new Light({ kind: 'window', x: w.mx, y: floorY(zPool), z: floorY(zPool) - (w.y0 + w.y1) / 2, R: ww * 2.4, col: [1, 0.85, 0.55], rect: w, zPool }));
  lights.add(new Light({ kind: 'rose', x: cx, y: floorY(Math.min(zPool, 1.25)), z: 0, R: RR * 1.1, col: [0.75, 0.55, 0.85] }));
  for (const [i, c] of cand.entries()) lights.add(new Light({ kind: 'candle', x: c.x, y: c.y + 30, z: 30, R: 30, col: [1, 0.72, 0.38], flicker: 0.25, ph: i * 1.7 }));
  for (const sd of [-26, 26]) lights.add(new Light({ kind: 'candle', x: cx + sd, y: by + 30, z: 35, R: 26, col: [1, 0.72, 0.38], flicker: 0.25, ph: sd, altar: true }));
  for (const [i, e] of pewEnds.entries()) lights.add(new Light({ kind: 'candle', x: e.x, y: e.y + 6 * e.z, z: 6 * e.z, R: 14 * e.z, col: [1, 0.7, 0.36], flicker: 0.3, ph: i * 2.3 + 1, small: true }));
  L.lights = lights;
  // the shafts: from the glass down to where they land on the floor, leaning outwards (the light comes towards you)
  L.shafts = wins.map(w => { const X0 = w.x0 - cx, X1 = w.x1 - cx, yp = floorY(zPool), sp = 1.1;
    return [[w.x0, w.y0 + wr], [w.x1, w.y0 + wr], [cx + X1 * zPool + (X1 - X0) * (sp - 1), yp], [cx + X0 * zPool - (X1 - X0) * (sp - 1), yp]]; });
  L.dust = new Emitter({ max: 110, life: [3, 6], vx: [-1.5, 1.5], vy: [-1.4, 0.8], sway: 1.8, swayF: 0.7, drag: 0.15, diffuse: 1.2, spread: 0, s0: [1, 4], s1: [0, 2], fadeIn: 0.35, fadeOut: 0.4, ramp: DUST_RAMP });
  return (LAY = L);
}
/* a tall window with a round top: w { x0, x1, y0, y1 }, wr its arch's radius */
function drawTallWindow(g, w, wr) {
  const cxw = (w.x0 + w.x1) / 2, inside = (x, y, ins) => { const r = wr - ins; if (y < w.y0 + wr) { const dx = x + 0.5 - cxw, dy = w.y0 + wr - (y + 0.5); return dx * dx + dy * dy <= r * r; } return y < w.y1 - ins && Math.abs(x + 0.5 - cxw) <= r; };
  const F = 3;
  for (let y = w.y0 - F; y < w.y1 + 1; y++) for (let x = w.x0 - F; x < w.x1 + F; x++) {
    const outer = (() => { const r = wr + F; if (y < w.y0 + wr) { const dx = x + 0.5 - cxw, dy = w.y0 + wr - (y + 0.5); return dx * dx + dy * dy <= r * r; } return Math.abs(x + 0.5 - cxw) <= r; })();
    if (!outer) continue;
    let c;
    if (!inside(x, y, 0)) { const left = x < cxw; c = y < w.y0 + 2 ? STONE_HI : left ? STONE_HI : STONE; if (!inside(x, y, -1)) c = left ? STONE : STONE_LO; if (!inside(x, y, -2)) c = STONE_DK; }
    else {
      const k = (y - w.y0) / (w.y1 - w.y0), lead = Math.abs(x + 0.5 - cxw) < 0.6 || ((y - w.y0 - wr) % 9 === 0 && y > w.y0 + wr) || (y < w.y0 + wr && Math.abs(Math.hypot(x + 0.5 - cxw, w.y0 + wr - y - 0.5) - wr * 0.55) < 0.5);
      c = lead ? LEAD : k < 0.18 ? GLASS_HI : k > 0.8 ? GLASS_LO : GLASS;
      if (!lead && ((x + y) % 11 === 0)) c = GLASS_HI;
    }
    g.fillStyle = c; g.fillRect(x, y, 1, 1);
  }
  g.fillStyle = STONE_HI; g.fillRect(Math.round(cxw) - 2, w.y0 - F - 1, 4, 4); g.fillStyle = STONE_LO; g.fillRect(Math.round(cxw) - 2, w.y0 - F + 2, 4, 1); // the keystone
  g.fillStyle = STONE; g.fillRect(w.x0 - F - 2, w.y1, w.x1 - w.x0 + 2 * F + 4, 3); g.fillStyle = STONE_HI; g.fillRect(w.x0 - F - 2, w.y1, w.x1 - w.x0 + 2 * F + 4, 1); // the sill
  g.fillStyle = 'rgba(10,8,20,.3)'; g.fillRect(w.x0 - F - 1, w.y1 + 3, w.x1 - w.x0 + 2 * F + 2, 2);
}

function naveBack(L) { ctx.drawImage(L.bg, 0, 0); }

/* the light, over the picture so far (cx, cy, R: the rose window, which stays as bright as it is); t: the clock */
let CV = null;
function naveLight(L, t) {
  if (!CV || CV.L.width !== VW || CV.L.height !== VH) { const [Lc, lg] = mk(VW, VH), [Sc, sg] = mk(VW, VH), [s, ssg] = mk(Math.ceil(VW / SOFT) + 2, Math.ceil(VH / SOFT) + 2); CV = { L: Lc, lg, S: Sc, sg, s, ssg }; }
  const { lg, L: Lc, sg, S, s, ssg } = CV, still = RM, dt = L.dust.tick();
  const tw = l => (l.flicker && !still ? 1 - l.flicker * (0.5 + 0.5 * Math.sin(t * (9 + (l.ph % 3)) + l.ph * 5) * Math.sin(t * 3.7 + l.ph)) : 1);
  // the shafts (white by alpha), soft
  ssg.setTransform(1, 0, 0, 1, 0, 0); ssg.clearRect(0, 0, s.width, s.height); ssg.setTransform(1 / SOFT, 0, 0, 1 / SOFT, 0, 0);
  for (const q of L.shafts) {
    const gr = ssg.createLinearGradient(0, q[0][1], 0, q[2][1]); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(0.6, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,.15)');
    ssg.fillStyle = gr; ssg.beginPath(); q.forEach(([x, y], i) => (i ? ssg.lineTo(x, y) : ssg.moveTo(x, y))); ssg.closePath(); ssg.fill();
  }
  sg.globalCompositeOperation = 'copy'; sg.imageSmoothingEnabled = true; sg.drawImage(s, 0, 0, s.width * SOFT, s.height * SOFT); sg.imageSmoothingEnabled = false;
  sg.globalCompositeOperation = 'source-in'; sg.fillStyle = 'rgb(255,214,140)'; sg.fillRect(0, 0, VW, VH); sg.globalCompositeOperation = 'source-over';
  // the light map: the dim church, plus its lights; the glass stays bright
  lg.globalCompositeOperation = 'source-over'; lg.fillStyle = '#857aa6'; lg.fillRect(0, 0, VW, VH);
  lg.globalCompositeOperation = 'lighter';
  const pool = (x, y, R, col, a, sy = 1) => { lg.save(); lg.translate(x, y); lg.scale(1, sy); const gr = lg.createRadialGradient(0, 0, 0, 0, 0, R); gr.addColorStop(0, `rgba(${col.map(v => Math.round(v * 255)).join(',')},${a})`); gr.addColorStop(0.45, `rgba(${col.map(v => Math.round(v * 255)).join(',')},${a * 0.5})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); lg.fillStyle = gr; lg.fillRect(-R, -R, 2 * R, 2 * R); lg.restore(); };
  lg.globalAlpha = 0.75; lg.drawImage(S, 0, 0); lg.globalAlpha = 1;
  for (const l of L.lights.kind('window')) { const w = l.rect; pool(l.x, l.y, l.R * l.zPool, l.col, 0.7, 0.28); pool((w.x0 + w.x1) / 2, (w.y0 + w.y1) / 2, (w.y1 - w.y0) * 0.7, l.col, 0.35, 1.1); }
  for (const l of L.lights.kind('rose')) pool(l.x, l.y, l.R, l.col, 0.22, 0.25);
  for (const l of L.lights.kind('candle')) { const k = tw(l); pool(l.sx, l.sy, l.R, l.col, 0.55 * k); pool(l.sx, l.y - 8, l.R * 1.3, l.col, 0.25 * k, 0.3); }
  lg.globalCompositeOperation = 'source-over'; lg.fillStyle = '#fff';
  for (const l of L.lights.kind('window')) { const w = l.rect; lg.beginPath(); lg.rect(w.x0, w.y0 + L.ww / 2, w.x1 - w.x0, w.y1 - w.y0 - L.ww / 2); lg.arc((w.x0 + w.x1) / 2, w.y0 + L.ww / 2, L.ww / 2, 0, Math.PI * 2); lg.fill(); }
  lg.beginPath(); lg.arc(L.cx, L.cy, L.R + 1, 0, Math.PI * 2); lg.fill();
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(Lc, 0, 0); ctx.restore();
  // the shafts glowing in the air, the dust in them, the windows' and the flames' blooms, the flames
  ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = 0.5; ctx.drawImage(S, 0, 0); ctx.restore();
  const E = L.dust;
  if (!still && dt > 0) {
    E.acc += 16 * L.shafts.length * dt;
    for (; E.acc >= 1; E.acc--) { const q = L.shafts[Math.floor(Math.random() * L.shafts.length)], u = Math.random(), v = Math.random();
      const ax = q[0][0] + (q[1][0] - q[0][0]) * u, ay = q[0][1], bx = q[3][0] + (q[2][0] - q[3][0]) * u, by = q[3][1]; E.emit(ax + (bx - ax) * v, ay + (by - ay) * v, 1); }
    E.step(dt);
  }
  ctx.save(); ctx.globalAlpha = 0.85; E.drawAt(0, 0, ctx); ctx.restore();
  for (const l of L.lights.kind('window')) { const w = l.rect; bloom((w.x0 + w.x1) / 2, (w.y0 + w.y1) / 2, (w.y1 - w.y0) * 0.55, 0.28, '255,214,140'); }
  for (const l of L.lights.kind('candle')) {
    const k = tw(l), x = Math.round(l.sx), y = Math.round(l.sy), fl = still ? 1 : 1 + (Math.floor(t * 9 + l.ph) & 1);
    bloom(x, y - 1, l.small ? 6 : l.altar ? 11 : 9, 0.6 * k, '255,190,90');
    ctx.fillStyle = '#ffb845'; ctx.fillRect(x, y - fl, 1, 1 + fl); ctx.fillStyle = '#ffd25a'; ctx.fillRect(x, y - fl - 1, 1, 1); ctx.fillStyle = '#fff6c8'; ctx.fillRect(x, y, 1, 1);
  }
}

export { naveBack, naveLayout, naveLight, naveRadius };
