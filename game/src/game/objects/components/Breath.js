/* (Dec 16) Breath you can see in the cold (engine/world/Component.js; Character.emitsBreath): every `cycle` seconds a short breath
   out of the mouth, towards where the character faces, rising a little and drifting off. The same smoke as Dome's joint
   (game/objects/components/Smoking.js), only thinner, smaller and shorter-lived:
   - with WebGL2: live 3D puffs (engine/fx/Smoke3D.js) splatted into a small volume round the character that the GPU's air marches
     through (engine/fx/volume-fog.js): lit by the torch and the windows like the fog and Dome's smoke;
   - without: a little pixel puff at the mouth (engine/fx/Emitter.js).
   The mouth is in pixels from the feet, per direction ([dx, height]) and where the breath goes ([vx, vy, vz]); the height follows a
   jump (the owner's z). Reduced motion: no breath. Drawn after the character (Character.drawComponents: x, y its feet on the screen,
   already lifted by a jump). */
import { ctx } from '../../../engine/canvas.js';
import { RM } from '../../../engine/i18n.js';
import { Component } from '../../../engine/world/Component.js';
import { Emitter } from '../../../engine/fx/Emitter.js';
import { Smoke3D } from '../../../engine/fx/Smoke3D.js';
import { SMOKE_RAMP } from '../../../engine/fx/pixels.js';
import { fogVolume } from '../../../engine/fx/volume-fog.js';

/* the mouth (the player's and the team's sprites: 18 x 26, feet at 9, 25) and where the breath goes, per direction */
const MOUTH = { d: { at: [0, 17], v: [0, 5, 1.5] }, u: { at: [0, 18], v: [0, -5, 2] }, l: { at: [-4, 17], v: [-7, 1, 1.5] }, r: { at: [4, 17], v: [7, 1, 1.5] } };
const OUT = 0.9;   // how long a breath out lasts (s)

class Breath extends Component {
  /** @param {{ cycle?: number, mouth?: object }} [o] cycle: seconds from one breath to the next; mouth: MOUTH's layout for another sprite */
  constructor(o = {}) {
    super();
    this.cycle = o.cycle || 3.4; this.mouth = o.mouth || MOUTH;
    this.ph = Math.random() * this.cycle;     // not everyone in step
    this.t = 0; this.acc = 0; this.e3 = null; this.e2 = null; this.puffed = false;
  }
  /** breathing out right now (the first OUT seconds of each cycle) */
  breathing() { return !RM && (this.t + this.ph) % this.cycle < OUT; }
  draw(n, x, y) {
    if (!this.e3) this.e3 = new Smoke3D({ max: 120, life: [1.1, 1.8], r0: [0.8, 1.2], r1: [2.2, 3.2], d: [0.45, 0.65], wind: 1.5, drag: 1.1, diffuse: 3, lift: 2, fadeIn: 0.1, fadeOut: 0.6 });
    const S = this.e3, dt = S.tick(), M = this.mouth[n.dir] || this.mouth.d, z = n.z || 0;
    this.t += dt;
    if (this.breathing()) { this.acc += dt * 26; const k = Math.floor(this.acc); this.acc -= k; if (k) S.emit(n.x + M.at[0], n.y + 1, M.at[1] + z, k, M.v, [1.6, 1.4, 1.2], 0.8, 1.1); }
    S.step(dt);
    if (!fogVolume(S, n.x - 16, n.y - 16, 4)) this.pixels(n, x, y, M, dt);
  }
  /** @private without the GPU's air: a little pixel puff at the mouth, once per breath */
  pixels(n, x, y, M, dt) {
    if (!this.e2) this.e2 = new Emitter({ max: 60, life: [1.0, 1.6], vx: [-1.5, 1.5], vy: [-7, -4], wind: 1.5, sway: 1.2, swayF: 1.6, drag: 0.3, diffuse: 4,
      spread: 0.6, s0: [2, 3.4], s1: [0, 1.2], fadeIn: 0.05, fadeOut: 0.55, ramp: SMOKE_RAMP });
    const E = this.e2, z = n.z || 0, cx = n.x - x, cy = n.y - z - y;   // back to the map (the emitter works there), lifted by a jump
    const on = this.breathing();
    if (on && !this.puffed) E.puff(n.x + M.at[0] + Math.sign(M.v[0]) * 2, n.y - z - M.at[1] + 1, 8);
    this.puffed = on;
    E.step(dt); E.drawAt(cx, cy, ctx);
  }
}

export { Breath, MOUTH };
