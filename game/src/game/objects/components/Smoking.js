/* (Dec 16) A cigarette (or joint) in a character's hand (engine/world/Component.js; Character.hasCigarette). Drawn after the
   character: the paper, the roach, the glowing tip (brighter while drawing on it). Its smoke:
   - with WebGL2: live 3D puffs (engine/fx/Smoke3D.js) splatted into a small volume round the character that the GPU's air marches
     through (engine/fx/volume-fog.js): a thin stream from the tip, and every `cycle` seconds a drag (the tip glows up) and a cloud
     breathed out of the mouth, blown to the side; lit by the torch and the windows, hidden behind what stands in front of it;
   - without: single pixels (engine/fx/Emitter.js), a little puff from the tip every ~0.55 s.
   The layout is in pixels from the character's feet (x, y on the screen): paper, tip, mouth ([dx, height]). The defaults are
   Dome's joint, in his right hand. mask(): the shape for a light that must leave it out (the house's window glow).
   (Dec 16) The tip is a small light too (ember: engine/gfx/LightSet.js, kind 'ember'), lit once shine(lights) puts it in a scene's
   lights (Dome outside: scenes/garden/Dome.js): the night cuts a little pool out of the dark round it and a faint red glow sits
   on it (game/effects.js), and the GPU's air (the fog, the smoke round the tip) is lit by it; it pulses with the tip and flares up
   on a drag. out() (and taking the component off) puts it out. */
import { ctx } from '../../../engine/canvas.js';
import { RM } from '../../../engine/i18n.js';
import { Component } from '../../../engine/world/Component.js';
import { Emitter } from '../../../engine/fx/Emitter.js';
import { Smoke3D } from '../../../engine/fx/Smoke3D.js';
import { SMOKE_RAMP } from '../../../engine/fx/pixels.js';
import { fogState, fogVolume } from '../../../engine/fx/volume-fog.js';
import { Light } from '../../../engine/gfx/LightSet.js';

const EMBER = { z: 13.5, R: [8, 15], col: [1, 0.42, 0.16] }; // the tip's light: its height, its reach (glowing … drawing on it), its colour
const JOINT = [[4, -12], [5, -12], [6, -12], [6, -13], [7, -12], [7, -13], [8, -12], [8, -13], [9, -12], [9, -13], [9, -14]];

class Smoking extends Component {
  /** @param {{ paper?: number[][], cycle?: number, mouth?: number[] }} [o] */
  constructor(o = {}) {
    super();
    this.paper = o.paper || JOINT; this.cycle = o.cycle || 5.2; this.mouth = o.mouth || [1, 18];
    this.e2 = null; this.e3 = null; this.acc = 0; this.puffT = 0;
    /** the tip as a light; in a scene's lights only between shine() and out() */
    this.ember = new Light({ kind: 'ember', x: 0, y: 0, z: EMBER.z, R: 0, col: [0, 0, 0], a: 0 }); this.lit = null;
  }
  /** lights the tip in a scene's lights (a LightSet), if it is not lit there already */
  shine(lights) { if (this.lit === lights) return; this.out(); lights.add(this.ember); this.lit = lights; }
  /** puts the tip's light out */
  out() { if (this.lit) { this.lit.remove(this.ember); this.lit = null; } }
  detach() { this.out(); }
  /** the light follows the tip and pulses with it: dim, glowing, bright while drawing on it (as draw() paints the tip) */
  update(dt, n) {
    if (!this.lit) return;
    const L = this.ember, a = this.inhaling(n) ? 1 : RM || Math.floor(n.t * 2.5) % 3 ? 0.55 : 0.75;
    L.x = n.x + 10.5; L.y = n.y + 1; L.sx = L.x; L.sy = L.y - L.z;          // where the smoke's thin stream starts (smoke3D)
    L.a = a; L.R = EMBER.R[0] + (EMBER.R[1] - EMBER.R[0]) * (a - 0.55) / 0.45;
    L.col = EMBER.col.map(c => c * (0.15 + 0.35 * a));   // gentle: the smoke round the tip is lit by the windows already
  }
  /** drawing on it (the first 0.9 s of each cycle; the owner's clock t) */
  inhaling(n) { return !RM && n.t % this.cycle < 0.9; }
  draw(n, x, y) {
    ctx.fillStyle = '#f6ecd9'; for (const [dx, dy] of this.paper) ctx.fillRect(x + dx, y + dy, 1, 1);
    ctx.fillStyle = '#c9a77c'; ctx.fillRect(x + 4, y - 12, 1, 1); ctx.fillStyle = '#d8ccb8'; ctx.fillRect(x + 7, y - 12, 3, 1);
    const glow = RM || Math.floor(n.t * 2.5) % 3; ctx.fillStyle = glow ? '#e8707c' : '#f0b26a'; ctx.fillRect(x + 10, y - 14, 1, 2); ctx.fillStyle = glow ? '#f0b26a' : '#ffe08a'; ctx.fillRect(x + 10, y - 13, 1, 1);
    if (this.inhaling(n)) { ctx.fillStyle = '#ffb347'; ctx.fillRect(x + 10, y - 14, 1, 2); ctx.fillStyle = '#fff2b0'; ctx.fillRect(x + 10, y - 13, 1, 1); ctx.fillRect(x + 11, y - 14, 1, 1); } // the tip glows up
    this.smoke3D(n, x, y);
  }
  /* its shape in plain colour on g (the caller's fillStyle), for a light to leave it out */
  mask(g, n, x, y) {
    for (const [dx, dy] of this.paper) g.fillRect(x + dx, y + dy, 1, 1); g.fillRect(x + 10, y - 14, 1, 2);
    if (!fogState.active()) this.pixels(n, x, y, g, true);   // (the GPU's smoke is lit on its own: not in the mask)
  }
  /** @private the 3D smoke; without the GPU's air this frame the pixel smoke */
  smoke3D(n, x, y) {
    if (!this.e3) this.e3 = new Smoke3D({ max: 260, life: [1.6, 2.6], r0: [1.2, 1.8], r1: [3.0, 4.4], d: [0.5, 0.75], wind: 2.5, drag: 0.8, diffuse: 4, lift: 1.5 });
    const S = this.e3, dt = S.tick();
    if (!RM) {
      const ph = n.t % this.cycle, ex = ph >= 1.25 && ph < 2.45, rate = ex ? 34 : ph >= 0.9 ? 12 : 0;
      this.acc += dt * rate; const k = Math.floor(this.acc); this.acc -= k;
      if (k && ex) S.emit(n.x + this.mouth[0] + 2, n.y + 1, this.mouth[1], k, [7, 2, 3.5], [2.6, 2.2, 1.8], 1.1, 1.9);   // out of the mouth, blown to the side
      else if (k) S.emit(n.x + 10.5, n.y + 1, 13.5, k, [0.5, 0, 6], [0.8, 0.6, 1], 1);                                // a thin stream from the tip
    }
    S.step(dt);
    if (!fogVolume(S, n.x - 16, n.y - 16, 4)) this.pixels(n, x, y);
  }
  /** @private the pixel smoke, on g (mask: in plain colour) */
  pixels(n, x, y, g = ctx, mask = false) {
    if (!this.e2) this.e2 = new Emitter({ max: 160, life: [1.8, 2.8], vx: [0, 4], vy: [-10, -6], wind: 2.5, sway: 1.6, swayF: 1.6, drag: 0.25, diffuse: 6,
      spread: 0.7, s0: [3, 4.2], s1: [0, 1.4], fadeIn: 0.05, fadeOut: 0.5, ramp: SMOKE_RAMP });
    const E = this.e2, cx = n.x - x, cy = n.y - y;                 // back to the map: the emitter works in the map's coordinates
    if (mask) { E.drawAt(cx, cy, g, true); return; }
    const dt = E.tick();
    if (!RM) { this.puffT -= dt; if (this.puffT <= 0) { this.puffT = 0.45 + Math.random() * 0.25; E.puff(n.x + 11, n.y - 15, 14); } }
    E.step(dt); E.drawAt(cx, cy, g);
  }
}

export { JOINT, Smoking };
