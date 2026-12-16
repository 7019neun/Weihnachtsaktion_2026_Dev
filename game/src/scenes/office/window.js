/* (Dec 16) The office's back window, see-through: the forest behind the house (as the garden has it above the house: snowy pines,
   bushes, snow on the ground) on a bright winter day, with the weather live in the frame. Everything in it is the particle
   system's (engine/fx/):
     - Snowfall (Snowfall.js): a few flakes falling in the window's own small world, behind the glass;
     - fog: a pixel Emitter (Emitter.js) breathing mist out along the forest floor, drifting with the wind, and a hazeSheet
       (pixels.js) scrolling slowly behind it, a distant bank of mist between the trees.
   The window is a prop on the back wall (engine/world/Prop.js): its sprite is the view, its `after` draws the weather (clipped
   to the glass), then the frame and the glare on the glass over it. The weather runs on its own clock (Emitter.tick), as the
   chimney's smoke does. The light it lets in is a 'sky' light of the map (game/render/indoor-light.js). Reduced motion: the
   weather stands still. */
import { ctx } from '../../engine/canvas.js';
import { mk, px, r } from '../../engine/gfx.js';
import { RM } from '../../engine/i18n.js';
import { Emitter } from '../../engine/fx/Emitter.js';
import { Snowfall } from '../../engine/fx/Snowfall.js';
import { hazeSheet, rng } from '../../engine/fx/pixels.js';
import { BUSHES, WINTER_SET } from '../../sprites/trees.js';
import { HOUSE_COL as C } from './sprites.js';

const FW = 2;          // the frame's width (px)

class ForestWindow {
  /** @param {{ x: number, y: number, w: number, h: number }} o the frame's outer rect on the wall (map px); two mullions, a transom */
  constructor({ x, y, w, h }) {
    Object.assign(this, { x, y, w, h, gx: x + FW, gy: y + FW, gw: w - 2 * FW, gh: h - 2 * FW });
    this.view = this.makeView(); this.frame = this.makeFrame(); this.glare = this.makeGlare();
    this.snow = new Snowfall(26, this.gh + 6);
    this.fog = new Emitter({ max: 140, life: [3.5, 6], vx: [2, 5], vy: [-1.2, 0.2], wind: 0.4, sway: 0.8, swayF: 0.6, drag: 0.08, diffuse: 1.4, spread: 2, s0: [2, 4], s1: [1, 3], fadeIn: 0.3, fadeOut: 0.45 });
    this.haze = hazeSheet({ w: 96, h: 12, density: 0.22, seed: 11, cell: 12 });
    this.t = 0;
    this.fog.prewarm(5, dt => this.breathe(dt));
  }
  /** the opening in the frame (the glass), map px */
  get glass() { return { x: this.gx, y: this.gy, w: this.gw, h: this.gh }; }
  /** @private mist breathed out along the forest floor, from a few spots between the trees */
  breathe(dt) { const k = this.fog; k.acc += 18 * dt; for (; k.acc >= 1; k.acc--) k.emit(-8 + Math.random() * (this.gw + 4), this.gh * 0.6 + Math.random() * this.gh * 0.28, 1); }
  /** @private the view: sky, far ridges of forest, pines and bushes, snow; in the glass's own pixels */
  makeView() {
    const W = this.gw, H = this.gh, [c, g] = mk(W, H), q = rng(77);
    for (let y = 0; y < H; y++) { const k = Math.min(1, y / (H * 0.62)); g.fillStyle = `rgb(${Math.round(150 + 72 * k)},${Math.round(184 + 52 * k)},${Math.round(214 + 30 * k)})`; g.fillRect(0, y, W, 1); }
    // far hills, then the forest's edge: rows of little pine tops, snow on their tips
    const ridge = (base, amp, col, tip, seed) => { const rr = rng(seed); let h = 0;
      for (let x = 0; x < W; x++) { h = Math.max(0, Math.min(amp, h + (rr() < 0.5 ? -1 : 1))); const top = base - h; r(g, x, top, 1, H - top, col); px(g, x, top, tip); } };
    const pinesRow = (base, col, snow, step, seed) => { const rr = rng(seed);
      for (let x0 = -2; x0 < W + 2; x0 += step + Math.floor(rr() * 3)) { const h = 5 + Math.floor(rr() * 4);
        for (let j = 0; j < h; j++) { const hw = Math.floor(j / 2); r(g, x0 - hw, base - h + j, hw * 2 + 1, 1, col); if (j % 3 === 1 && hw > 0) px(g, x0 - hw, base - h + j, snow); }
        px(g, x0, base - h, snow); } r(g, 0, base, W, H - base, col); };
    ridge(Math.round(H * 0.45), 3, '#b9c9d9', '#eef4fa', 3);
    pinesRow(Math.round(H * 0.66), '#7f97a6', '#dde7f0', 4, 5);
    pinesRow(Math.round(H * 0.84), '#4f6e6c', '#e8eff6', 5, 9);
    const put = (t, x, base, flip) => g.drawImage(flip ? t.flip : t.spr, Math.round(x - t.spr.width / 2), Math.round(base - t.spr.height + (t.spr.pad || 0)));
    put(WINTER_SET[0], 3, H + 5, false); put(WINTER_SET[1 % WINTER_SET.length], W - 2, H + 7, true);  // two near pines, cut by the frame
    r(g, 0, H - 3, W, 3, '#f4f8fc'); r(g, 0, H - 4, W, 1, '#dfe7f2');
    for (let i = 0; i < W; i += 3) if (q() < 0.5) px(g, i, H - 4, '#ffffff');
    put(BUSHES[0], W * 0.42, H + 4, false);
    c.pad = 0; return c;
  }
  /** @private the frame (the house's dark window frames), two mullions and a transom, and the sill below; the glass left open */
  makeFrame() {
    const { w, h } = this, [c, g] = mk(w + 4, h + 4), m1 = Math.round(w / 3), m2 = Math.round(2 * w / 3), tr = 9;
    r(g, 2, 0, w, h, C.frame); g.clearRect(2 + FW, FW, w - 2 * FW, h - 2 * FW);
    r(g, 2, 0, w, 1, C.frameHi); r(g, 2 + m1 - 1, FW, 2, h - 2 * FW, C.frame); r(g, 2 + m2 - 1, FW, 2, h - 2 * FW, C.frame); r(g, 2 + FW, tr, w - 2 * FW, 1, C.frame);
    r(g, 2 + m1 - 1, FW, 1, h - 2 * FW, C.frameHi); r(g, 2 + m2 - 1, FW, 1, h - 2 * FW, C.frameHi);
    r(g, 0, h, w + 4, 3, C.wood); r(g, 0, h, w + 4, 1, C.woodHi); r(g, 0, h + 2, w + 4, 1, C.woodLo); r(g, 1, h + 3, w + 2, 1, 'rgba(40,24,40,.25)'); // the sill
    return c;
  }
  /** @private a little glare on the glass: two thin diagonal streaks */
  makeGlare() {
    const W = this.gw, H = this.gh, [c, g] = mk(W, H);
    g.fillStyle = 'rgba(255,255,255,.28)'; for (let y = 0; y < H; y++) { g.fillRect(Math.round(W * 0.12 + H - y), y, 2, 1); g.fillRect(Math.round(W * 0.58 + H - y), y, 1, 1); }
    return c;
  }
  /** the weather in the glass, then the frame over it (the prop's `after`; cx, cy: the camera) */
  draw(cx, cy) {
    const dt = this.fog.tick(), still = RM, X = Math.round(this.gx - cx), Y = Math.round(this.gy - cy);
    if (!still) { this.t += dt; this.breathe(dt); this.fog.step(dt); }
    this.snow.step(still ? 0 : dt, 0, 0, this.gw, this.gh, null, still);
    ctx.save(); ctx.beginPath(); ctx.rect(X, Y, this.gw, this.gh); ctx.clip();
    { const hw = this.haze.width, o = Math.floor((this.t * 2.2) % hw); ctx.globalAlpha = 0.5; for (let x = -o; x < this.gw; x += hw) ctx.drawImage(this.haze, X + x, Y + Math.round(this.gh * 0.42)); ctx.globalAlpha = 1; }
    this.fog.drawAt(-X, -Y, ctx);
    this.snow.drawAt(-X, -Y, ctx);
    ctx.drawImage(this.glare, X, Y);
    ctx.restore();
    ctx.drawImage(this.frame, Math.round(this.x - cx) - 2, Math.round(this.y - cy));
  }
}

export { ForestWindow };
