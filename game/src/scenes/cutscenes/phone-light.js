/* (Dec 16) The phone cutscenes' window and light (scenes/cutscenes/intro.js), drawn into the stage's own small canvas (1 stage
   pixel = 1 pixel), so the light stays as chunky as the pixel art when the stage is scaled up.

   The window: a night forest behind the house, as in the office's window (scenes/office/window.js): a dark sky with the moon and
   its halo, a far ridge of little pines, Nico's snowy pine (sprites/trees.js WINTER_SET) right outside the glass, a bush on the
   sill's level; snow falling in the window's own small world (engine/fx/Snowfall.js) and mist drifting low between the trees (a
   pixel Emitter, engine/fx/Emitter.js). The view is tinted for the night; the room's light leaves the glass as it is.

   The light (as in the office, game/render/indoor-light.js): the room's lights (engine/gfx/LightSet.js) make a light map that is
   multiplied over the dim night room: 'moon' (the window: a cool shaft falling to the desk, a pool where it lands), 'lamp' (the
   desk lamp: a warm pool on the desk and the wall), 'fairy' (the garland's bulbs, twinkling); then the shaft is screened over the
   picture, dust drifts in it, and the lamp and the bulbs glow. Reduced motion: no drifting, no twinkling. */
import { mk, px, r, sprite } from '../../engine/gfx.js';
import { RM } from '../../engine/i18n.js';
import { Light, LightSet } from '../../engine/gfx/LightSet.js';
import { Emitter } from '../../engine/fx/Emitter.js';
import { Snowfall } from '../../engine/fx/Snowfall.js';
import { rng } from '../../engine/fx/pixels.js';
import { BUSHES, WINTER_SET } from '../../sprites/trees.js';

const MIST_RAMP = ['#3e486a', '#4a5478', '#59648a', '#6a769c', '#7d89ad'];
const DUST_RAMP = ['#8a9ac0', '#a3b1d2', '#bcc8e2', '#d4ddef', '#eef3fb'];

/* a desk lamp, 14 x 16: a round brass foot, a jointed arm, a dark green shade tipped towards the desk, the bulb under it */
const DESK_LAMP = sprite(14, 16, g => {
  r(g, 1, 14, 9, 2, '#8a6a2a'); r(g, 2, 14, 7, 1, '#d8b060'); r(g, 4, 13, 3, 1, '#b8842f');
  for (let i = 0; i < 7; i++) px(g, 5 + Math.floor(i * 0.6), 12 - i, i % 3 ? '#b8842f' : '#e6c15a');   // the arm, up and to the right
  px(g, 9, 5, '#e6c15a'); px(g, 8, 4, '#b8842f'); px(g, 7, 3, '#b8842f');
  r(g, 2, 1, 7, 2, '#2f5a48'); r(g, 1, 3, 7, 2, '#2f5a48'); r(g, 0, 5, 6, 1, '#244638'); r(g, 3, 1, 4, 1, '#4f8a6e'); r(g, 2, 3, 2, 1, '#4f8a6e'); // the shade
  r(g, 1, 6, 4, 1, '#ffe9a8'); px(g, 2, 6, '#ffffff');                                                      // the bulb's light under it
});
const LAMP_GLOW = { x: 3, y: 7 };   // where its light comes from, in the sprite

class PhoneLight {
  /** @param {{ win: { x, y, w, h }, lamp: { x, y }, garland: number[][] }} o stage geometry: the window's frame, the lamp's top left,
      the garland's bulbs ([x, y, colour index]) */
  constructor({ win, lamp, garland }) {
    this.win = win; this.lamp = lamp; this.iw = win.w - 4; this.ih = win.h - 4;
    this.view = this.makeView(); this.live = mk(this.iw, this.ih);
    this.snow = new Snowfall(10, this.ih + 4);
    this.mist = new Emitter({ max: 60, life: [3, 5], vx: [1.2, 3], vy: [-0.4, 0.2], sway: 0.5, drag: 0.05, diffuse: 0.8, spread: 1, s0: [1, 4], s1: [0, 2], fadeIn: 0.3, fadeOut: 0.45, ramp: MIST_RAMP });
    this.dust = new Emitter({ max: 40, life: [2.5, 4.5], vx: [-0.6, 0.6], vy: [-0.5, 0.4], sway: 0.6, swayF: 0.8, drag: 0.1, diffuse: 0.5, spread: 0, s0: [1, 4], s1: [0, 2], fadeIn: 0.35, fadeOut: 0.4, ramp: DUST_RAMP });
    this.mist.prewarm(4, dt => this.breathe(dt));
    const L = new LightSet(), W = win;
    L.add(new Light({ kind: 'moon', x: W.x + W.w / 2, y: 40, z: 40 - (W.y + 4), R: 26, col: [0.45, 0.55, 0.85] }));
    L.add(new Light({ kind: 'lamp', x: lamp.x + LAMP_GLOW.x, y: 40, z: 40 - (lamp.y + LAMP_GLOW.y), R: 34, col: [1, 0.72, 0.4] }));
    garland.forEach(([x, y, c], i) => L.add(new Light({ kind: 'fairy', x, y: y + 6, z: 6, R: 6, col: [[1, 0.45, 0.5], [1, 0.86, 0.45], [0.55, 0.78, 1]][c % 3], ph: i * 1.9 })));
    this.lights = L;
    this.shaft = [[W.x + 2, W.y + W.h - 2], [W.x + W.w - 2, W.y + 2], [W.x + W.w + 26, 40], [W.x + 8, 40]]; // from the panes down to the desk, leaning right (the moon is up on the left)
    this.LC = null;
  }
  /** @private mist breathed out low between the trees */
  breathe(dt) { const k = this.mist; k.acc += 7 * dt; for (; k.acc >= 1; k.acc--) k.emit(-4 + Math.random() * (this.iw + 2), this.ih - 3 - Math.random() * 5, 1); }
  /** @private the night view, in the glass's own pixels: sky, moon, a far ridge of pines, the near pine, a bush; tinted for the night */
  makeView() {
    const W = this.iw, H = this.ih, [c, g] = mk(W, H), q = rng(23);
    for (let y = 0; y < H; y++) { const k = y / H; g.fillStyle = `rgb(${Math.round(14 + 22 * k)},${Math.round(18 + 30 * k)},${Math.round(46 + 44 * k)})`; g.fillRect(0, y, W, 1); }
    for (let i = 0; i < 6; i++) px(g, Math.floor(q() * W), Math.floor(q() * H * 0.45), '#9aa6d0');          // stars
    const mx = 4, my = 3;                                                                                     // the moon and its halo
    g.fillStyle = 'rgba(200,210,255,.12)'; g.beginPath(); g.arc(mx + 1, my + 1, 4.5, 0, 7); g.fill();
    r(g, mx, my, 3, 3, '#f6eccc'); px(g, mx, my, '#d9d0b0'); px(g, mx + 2, my + 2, '#fffbe8');
    // the far ridge: little pines, snow on their tips
    for (let x0 = -1; x0 < W + 2; x0 += 3 + Math.floor(q() * 2)) { const h = 3 + Math.floor(q() * 3), b = H - 5;
      for (let j = 0; j < h; j++) { const hw = j >> 1; r(g, x0 - hw, b - h + j, hw * 2 + 1, 1, '#1d2747'); } px(g, x0, b - h, '#8f9cc4'); }
    r(g, 0, H - 5, W, 5, '#1d2747');
    r(g, 0, H - 3, W, 3, '#b8c4e0'); for (let x = 0; x < W; x += 2) if (q() < 0.5) px(g, x, H - 4, '#9aa8cc'); // snow on the ground
    // Nico's snowy pine right outside, cut by the frame, and a bush: tinted for the night
    const night = (t, flip) => { const s = flip ? t.flip : t.spr, [nc, ng] = mk(s.width, s.height); ng.drawImage(s, 0, 0); ng.globalCompositeOperation = 'source-atop'; ng.fillStyle = 'rgba(16,20,58,.66)'; ng.fillRect(0, 0, s.width, s.height); return nc; };
    const pine = night(WINTER_SET[0], true), bush = night(BUSHES[0], false);
    g.drawImage(pine, W - 7, H - pine.height + 8);                                     // only its left branches show, at the frame's right
    g.drawImage(bush, -bush.width + 9, H - bush.height + 6);
    c.pad = 0; return c;
  }
  /** the window's glass with the weather (into the stage canvas G at the stage's origin OX, OY); t: the clock, dt: the step */
  drawWindow(G, OX, OY, dt) {
    const { iw, ih } = this, [lc, lg] = this.live, still = RM;
    if (!still) { this.breathe(dt); this.mist.step(dt); }
    this.snow.step(still ? 0 : dt, 0, 0, iw, ih, null, still);
    lg.globalCompositeOperation = 'copy'; lg.drawImage(this.view, 0, 0); lg.globalCompositeOperation = 'source-over';
    this.mist.drawAt(0, 0, lg); this.snow.drawAt(0, 0, lg);
    G.drawImage(lc, OX + this.win.x + 2, OY + this.win.y + 2);
  }
  /** the light over the whole stage canvas (OW x OH, the stage's origin at OX, OY); t: the clock, dt: the step */
  drawLight(G, OX, OY, OW, OH, t, dt) {
    if (!this.LC || this.LC[0].width !== OW || this.LC[0].height !== OH) this.LC = [mk(OW, OH), mk(OW, OH)];
    const [[Lc, lg], [Sc, sg]] = this.LC, still = RM, W = this.win, X = x => OX + x, Y = y => OY + y;
    const tw = l => (still ? 1 : 0.55 + 0.45 * Math.max(0, Math.sin(t * 2.2 + l.ph)));
    // the moon's shaft (white by alpha)
    sg.setTransform(1, 0, 0, 1, 0, 0); sg.clearRect(0, 0, OW, OH);
    const s0 = this.shaft, gr = sg.createLinearGradient(X(W.x), Y(W.y), X(W.x + 20), Y(40)); gr.addColorStop(0, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,.12)');
    sg.fillStyle = gr; sg.beginPath(); s0.forEach(([x, y], i) => (i ? sg.lineTo(X(x), Y(y)) : sg.moveTo(X(x), Y(y)))); sg.closePath(); sg.fill();
    sg.globalCompositeOperation = 'source-in'; sg.fillStyle = 'rgb(150,175,235)'; sg.fillRect(0, 0, OW, OH); sg.globalCompositeOperation = 'source-over';
    // the light map: the night room, plus its lights; the glass stays as it is
    lg.globalCompositeOperation = 'source-over'; lg.fillStyle = '#6e6896'; lg.fillRect(0, 0, OW, OH);
    lg.globalCompositeOperation = 'lighter';
    const pool = (x, y, R, col, a, sy = 1) => { lg.save(); lg.translate(X(x), Y(y)); lg.scale(1, sy); const c = col.map(v => Math.round(v * 255)).join(','), q = lg.createRadialGradient(0, 0, 0, 0, 0, R); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(0.45, `rgba(${c},${a * 0.5})`); q.addColorStop(1, `rgba(${c},0)`); lg.fillStyle = q; lg.fillRect(-R, -R, 2 * R, 2 * R); lg.restore(); };
    lg.globalAlpha = 0.38; lg.drawImage(Sc, 0, 0); lg.globalAlpha = 1;
    for (const l of this.lights.kind('moon')) pool(l.x + 12, l.y, l.R, l.col, 0.45, 0.35);
    for (const l of this.lights.kind('lamp')) { pool(l.sx, l.sy, l.R, l.col, 0.85); pool(l.x - 4, l.y, l.R * 0.9, l.col, 0.55, 0.3); }
    for (const l of this.lights.kind('fairy')) pool(l.sx, l.sy, l.R, l.col, 0.5 * tw(l));
    lg.globalCompositeOperation = 'source-over'; lg.fillStyle = '#fff'; lg.fillRect(X(W.x + 2), Y(W.y + 2), W.w - 4, W.h - 4);
    G.save(); G.globalCompositeOperation = 'multiply'; G.drawImage(Lc, 0, 0); G.restore();
    // the shaft in the air, the dust in it, the glows
    G.save(); G.globalCompositeOperation = 'screen'; G.globalAlpha = 0.22; G.drawImage(Sc, 0, 0); G.restore();
    const E = this.dust;
    if (!still && dt > 0) {
      E.acc += 5 * dt;
      for (; E.acc >= 1; E.acc--) { const u = Math.random(), v = Math.random(), q = s0; const ax = q[0][0] + (q[1][0] - q[0][0]) * u, ay = q[0][1] + (q[1][1] - q[0][1]) * u, bx = q[3][0] + (q[2][0] - q[3][0]) * u, by = q[3][1] + (q[2][1] - q[3][1]) * u; E.emit(ax + (bx - ax) * v, ay + (by - ay) * v, 1); }
      E.step(dt);
    }
    G.save(); G.globalAlpha = 0.7; E.drawAt(-OX, -OY, G); G.restore();
    const glow = (x, y, R, c, a) => { const q = G.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), R); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(1, `rgba(${c},0)`); G.fillStyle = q; G.fillRect(X(x) - R, Y(y) - R, 2 * R, 2 * R); };
    G.save(); G.globalCompositeOperation = 'screen';
    for (const l of this.lights.kind('lamp')) glow(l.sx, l.sy, 7, '255,200,110', 0.55);
    for (const l of this.lights.kind('fairy')) glow(l.sx, l.sy, 3, l.col.map(v => Math.round(v * 255)).join(','), 0.6 * tw(l));
    G.restore();
  }
}

export { DESK_LAMP, PhoneLight };
