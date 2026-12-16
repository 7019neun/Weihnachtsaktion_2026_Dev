/* (Dec 16) Light indoors: the IndoorLight pass of the walk pipeline (game/render/walk-passes.js), for maps that set map.indoor
   (the office). It reads the map's lights (engine/gfx/LightSet.js) by kind and builds a light map for the frame:

     ambient      the rooms without their lights: a little dim and cool (map.indoor.ambient), multiplied over the rooms only
                  (map.indoor.rects, or one rect), so the snow outside stays bright
     'sun'        a window the sun shines through (its rect on the wall, its panes): a shaft of warm light laid on the floor in
                  map.indoor.sun.dir, one patch per pane (the mullions leave stripes), fading out over sun.len px. What stands
                  in it casts a shadow along the same direction (its silhouette, sheared, like the torch's shadows in
                  game/effects.js): sprites, the team, the cat, you. The glass itself is left bright. `len`: its own
                  shaft length (a shallow room)
     'sky'        a window without sun (rect): a cool pool on the floor below it, its glass left bright, a soft glow round it
     'lamp'       a lamp: a pool of its colour on the floor round (x, y), R px; a bloom round where it shines from (sx, sy);
                  `spr`: drawn here, over everyone (a pendant hanging above the table), `flicker`: how much it twinkles
                  (fairy lights), `glow`: the bloom's radius (default R / 3), `dust`: dust drifts in its light too
     any light    `keep`: rects (map px) the light map leaves as they are (things that shine themselves: a monitor's screen)

   Then the sun is laid over once more, screened, so it glows warmer than white, and dust drifts in the shafts: a pixel
   Emitter (engine/fx/Emitter.js) with a warm ramp, its motes born inside the shafts. Each frame: two small canvases and a few
   full-screen composites. Reduced motion: no dust, no twinkling. */
import { VH, VW } from '../../engine/canvas.js';
import { mk } from '../../engine/gfx.js';
import { actors, ents } from '../../engine/tilemap.js';
import { RenderPass } from '../../engine/gfx/RenderPass.js';
import { Emitter } from '../../engine/fx/Emitter.js';
import { bloom } from '../bloom.js';
import { lowAt } from '../player.js';
import { FR } from '../../sprites/player.js';

const SOFT = 2;                                                       // the shafts are drawn this many times smaller, then scaled up smoothly
const DUST_RAMP = ['#e9c48e', '#f1d3a2', '#f7e1b8', '#fbeccf', '#fff8ea'];
const css = (c, a = 1) => `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${a})`;

/* a silhouette (black copy) of a sprite, made once */
const SIL = new WeakMap();
function silhouette(spr) {
  let s = SIL.get(spr); if (s) return s;
  const [c, g] = mk(spr.width, spr.height); g.drawImage(spr, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
  SIL.set(spr, c); return c;
}

/* the four corners of a pane's patch of sunlight on the floor (map px): from the wall line (y) along dir, len px long */
function patch(x0, x1, y, d, len, off) {
  const ax = d[0] * off, ay = d[1] * off, bx = d[0] * (off + len), by = d[1] * (off + len);
  return [[x0 + ax, y + ay], [x1 + ax, y + ay], [x1 + bx, y + by], [x0 + bx, y + by]];
}

class IndoorLight extends RenderPass {
  static id = 'IndoorLight';
  constructor() { super(); this.cv = null; }
  enabled(f) { return !!(f.map && f.map.indoor); }
  /** @private the frame's canvases (the screen's size; the shafts' at 1/SOFT) */
  canvases() {
    if (this.cv && this.cv.L.width === VW && this.cv.L.height === VH) return this.cv;
    const sw = Math.ceil(VW / SOFT) + 2, sh = Math.ceil(VH / SOFT) + 2, [L, lg] = mk(VW, VH), [S, sg] = mk(VW, VH), [H, hg] = mk(VW, VH), [s, ssg] = mk(sw, sh), [W, wg] = mk(VW, VH);
    return (this.cv = { L, lg, S, sg, H, hg, s, ssg, W, wg });
  }
  draw(f) {
    const { ctx, cx, cy, map, lights } = f, I = map.indoor, C = this.canvases(), t = performance.now() / 1000;
    const rooms = I.rects || [I.rect], roomPath = g => { g.beginPath(); for (const R of rooms) g.rect(R.x - cx, R.y - cy, R.w, R.h); };
    const suns = lights.kind('sun'), skies = lights.kind('sky'), lamps = lights.kind('lamp'), sun = I.sun || { dir: [0, -1], len: 80, off: 4, col: [1, 0.85, 0.6] };
    const d = (() => { const L = Math.hypot(sun.dir[0], sun.dir[1]) || 1; return [sun.dir[0] / L, sun.dir[1] / L]; })();

    // 1. the sunlight on the floor (S: white by its alpha), soft: drawn small, scaled up
    const { s, ssg, S, sg } = C;
    ssg.setTransform(1, 0, 0, 1, 0, 0); ssg.clearRect(0, 0, s.width, s.height); ssg.setTransform(1 / SOFT, 0, 0, 1 / SOFT, 0, 0);
    const shafts = [];
    for (const L of suns) {
      const W = L.rect, panes = L.panes || [[W.x, W.x + W.w]];
      for (const [a, b] of panes) {
        const q = patch(a, b, W.y, d, L.len ?? sun.len, sun.off ?? 4); shafts.push(q);
        const g0 = q[0], g1 = q[3], gr = ssg.createLinearGradient(g0[0] - cx, g0[1] - cy, g1[0] - cx, g1[1] - cy);
        gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        ssg.fillStyle = gr; ssg.beginPath(); q.forEach(([x, y], i) => (i ? ssg.lineTo(x - cx, y - cy) : ssg.moveTo(x - cx, y - cy))); ssg.closePath(); ssg.fill();
      }
    }
    sg.setTransform(1, 0, 0, 1, 0, 0); sg.globalCompositeOperation = 'copy'; sg.imageSmoothingEnabled = true; sg.drawImage(s, 0, 0, s.width * SOFT, s.height * SOFT); sg.imageSmoothingEnabled = false;
    sg.globalCompositeOperation = 'destination-in'; sg.fillStyle = '#000'; roomPath(sg); sg.fill(); // only inside the rooms
    sg.globalCompositeOperation = 'source-over';
    if (shafts.length) this.shadows(f, C, d, sun.k ?? 1.1, shafts);

    // 2. the light map: the room's ambient, plus the sun, the sky and the lamps; white outside the room
    const { L, lg } = C;
    lg.globalCompositeOperation = 'source-over'; lg.fillStyle = '#fff'; lg.fillRect(0, 0, VW, VH);
    lg.fillStyle = I.ambient || '#c4bcd6'; roomPath(lg); lg.fill();
    lg.globalCompositeOperation = 'lighter';
    if (shafts.length) { const { W, wg } = C; wg.globalCompositeOperation = 'copy'; wg.drawImage(S, 0, 0); wg.globalCompositeOperation = 'source-in'; wg.fillStyle = css(sun.col); wg.fillRect(0, 0, VW, VH); wg.globalCompositeOperation = 'source-over'; lg.drawImage(W, 0, 0); }
    const pool = (x, y, R, col, a, sy = 1) => {
      if (x + R < 0 || x - R > VW || y + R * sy < 0 || y - R * sy > VH) return;
      lg.save(); lg.translate(x, y); lg.scale(1, sy);
      const gr = lg.createRadialGradient(0, 0, 0, 0, 0, R); gr.addColorStop(0, css(col, a)); gr.addColorStop(0.4, css(col, a * 0.55)); gr.addColorStop(1, css(col, 0));
      lg.fillStyle = gr; lg.fillRect(-R, -R, 2 * R, 2 * R); lg.restore();
    };
    const tw = l => (l.flicker && !f.still ? 1 - l.flicker * (0.5 + 0.5 * Math.sin(t * (2.3 + (l.ph || 0) % 1.7) + (l.ph || 0) * 7)) : 1);
    for (const l of skies) pool(l.x - cx, l.y - cy, l.R, l.col, 0.5, 0.6);
    for (const l of lamps) { const k = tw(l); pool(l.x - cx, l.y - cy, l.R, l.col, (l.a ?? 0.45) * k, l.flat ?? 0.65); if (l.z) pool(l.sx - cx, l.sy - cy, (l.glow || l.R / 3) * 1.6, l.col, 0.35 * k); }
    lg.globalCompositeOperation = 'source-over'; lg.fillStyle = '#fff';
    for (const l of [...suns, ...skies]) if (l.rect && l.glass !== false) { const g = l.glassRect || l.rect; lg.fillRect(Math.round(g.x - cx), Math.round(g.y - cy), g.w, g.h); } // the glass shows the bright day
    for (const l of lights.all) if (l.keep) for (const g of l.keep) lg.fillRect(Math.round(g.x - cx), Math.round(g.y - cy), g.w, g.h); // what shines itself
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(L, 0, 0); ctx.restore();

    // 3. the sun once more, screened (warmer than white), the dust in it, the lamps' blooms and what hangs from the ceiling
    if (shafts.length) { ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = sun.glow ?? 0.32; ctx.drawImage(C.W, 0, 0); ctx.restore(); }
    const motes = shafts.concat(lamps.filter(l => l.dust).map(l => { const r = l.R * 0.45, x = l.x, y = l.y + r * 0.6; return [[x - r, y], [x + r, y], [x + r, y - 2 * r], [x - r, y - 2 * r]]; }));
    if (motes.length) this.dust(f, motes);
    for (const l of skies) bloom(l.sx - cx, l.sy - cy, l.glow || l.R * 0.6, 0.18, '205,225,255');
    for (const l of lamps) {
      const k = tw(l), c255 = l.col.map(v => Math.round(Math.min(1, v) * 255)).join(',');
      if (l.spr) ctx.drawImage(l.spr, Math.round(l.sx - cx - l.spr.width / 2), Math.round(l.sy - cy - (l.sprY ?? l.spr.height)));
      bloom(l.sx - cx, l.sy - cy, l.glow || l.R / 3, (l.bloom ?? 0.55) * k, c255);
      if (l.bulb !== false) { ctx.globalAlpha = 0.85 * k; ctx.fillStyle = '#fff6dc'; ctx.fillRect(Math.round(l.sx - cx) - 1, Math.round(l.sy - cy), 2, 1); ctx.globalAlpha = 1; }
    }
  }
  /** @private shadows: everything standing in a shaft casts its silhouette away from the window (d), k px of shadow per px of
      height (an entity's shadowH: how tall it really is, when its sprite is mostly seen from above: the table); its own
      silhouette is then cut out again (the lit side stays lit) and the shadows are taken out of the sunlight S */
  shadows(f, C, d, k, shafts) {
    const { cx, cy } = f, { H, hg, sg } = C;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const q of shafts) for (const [x, y] of q) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const inside = (x, y) => x > x0 - 6 && x < x1 + 6 && y > y0 - 4 && y < y1 + 40;   // feet a little below the shafts still cast into them
    const casters = [];
    for (const e of ents) if (!e.hidden && e.spr && e.kind !== 'decal' && e.kind !== 'wall' && !e.noShadow && inside(e.cx, e.base)) casters.push({ spr: e.spr, x: e.x - (e.spr.pad || 0), y: e.top - (e.spr.pad || 0), fx: e.cx, fy: e.base, h: e.shadowH });
    for (const n of actors) { if (n.hidden || n.gone) continue; const P = n.pose && n.pose(); if (P && P.spr && inside(P.fx, P.fy)) casters.push({ spr: P.spr, x: P.x, y: P.y, fx: P.fx, fy: P.fy, h: n.sit ? 16 : undefined }); }
    const p = f.player;
    if (p && !p.hide && !p.rest && inside(p.x, p.y)) { const spr = FR[p.dir][p.poseName()]; casters.push({ spr, x: Math.round(p.x) - 9, y: Math.round(p.y - p.z) - 25, fx: p.x, fy: p.y - lowAt(p.x, p.y) }); }
    if (!casters.length) return;
    hg.setTransform(1, 0, 0, 1, 0, 0); hg.globalCompositeOperation = 'source-over'; hg.clearRect(0, 0, VW, VH);
    for (const o of casters) {
      const fx = o.fx - o.x, fy = Math.min(o.spr.height, Math.round(o.fy - o.y)); if (fy < 2) continue;
      const kk = k * Math.min(fy, o.h ?? fy) / fy, X = o.fx - cx, Y = o.fy - cy;
      hg.setTransform(1, 0, -kk * d[0], -kk * d[1], X - fx + kk * d[0] * fy, Y + kk * d[1] * fy);
      hg.drawImage(silhouette(o.spr), 0, 0, o.spr.width, fy, 0, 0, o.spr.width, fy);
    }
    hg.setTransform(1, 0, 0, 1, 0, 0); hg.globalCompositeOperation = 'destination-out';
    for (const o of casters) hg.drawImage(silhouette(o.spr), Math.round(o.x - cx), Math.round(o.y - cy));
    hg.globalCompositeOperation = 'source-over';
    sg.globalCompositeOperation = 'destination-out'; sg.globalAlpha = 0.78; sg.drawImage(H, 0, 0); sg.globalAlpha = 1; sg.globalCompositeOperation = 'source-over';
  }
  /** @private dust in the shafts: motes born at random inside them, drifting slowly, catching the light */
  dust(f, shafts) {
    const I = f.map.indoor;
    if (!I.dustFx) I.dustFx = new Emitter({ max: 120, life: [3, 6], vx: [-1.6, 0.8], vy: [-2.2, -0.4], sway: 1.6, swayF: 0.7, drag: 0.15, diffuse: 1.2, spread: 0, s0: [1, 4], s1: [0, 2], fadeIn: 0.35, fadeOut: 0.4, ramp: DUST_RAMP });
    const E = I.dustFx, rate = (I.dust ?? 10) * shafts.length;
    if (!f.still && f.dt > 0) {
      E.acc += rate * f.dt;
      for (; E.acc >= 1; E.acc--) {
        const q = shafts[Math.floor(Math.random() * shafts.length)], u = Math.random(), v = Math.pow(Math.random(), 1.6) * 0.85;
        const ax = q[0][0] + (q[1][0] - q[0][0]) * u, ay = q[0][1] + (q[1][1] - q[0][1]) * u, bx = q[3][0] + (q[2][0] - q[3][0]) * u, by = q[3][1] + (q[2][1] - q[3][1]) * u;
        E.emit(ax + (bx - ax) * v, ay + (by - ay) * v - 6 - Math.random() * 16, 1);   // a little above the floor: in the air
      }
      E.step(f.dt);
    }
    f.ctx.save(); f.ctx.globalAlpha = 0.8; E.drawAt(f.cx, f.cy, f.ctx); f.ctx.restore();
  }
}

export { IndoorLight };
