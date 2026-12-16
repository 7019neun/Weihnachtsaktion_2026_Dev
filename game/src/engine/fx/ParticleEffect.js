/* (Dec 16) The contract of a particle effect a scene owns (snow, falling leaves, sparks, …): a map lists its effects in
   map.effects, and the Particles pass (game/render/walk-passes.js) moves and draws them each frame:

     update(dt, f)   move: dt in seconds (0 while the game is paused); f the frame (its camera f.cx/f.cy, f.heights, f.player)
     draw(f)         draw into f.ctx

   Effects that someone drives by hand (the chimney's Emitter, Dome's Smoke3D) need not be in map.effects; they still follow
   the contract, so they can be. New kinds subclass it: engine/fx/SpriteParticles.js (sprites: leaves, petals, confetti),
   engine/fx/Snowfall.js (single pixels), engine/fx/Emitter.js (smoke made of pixels). */
import { abstract } from '../core/abstract.js';

class ParticleEffect {
  /** @param {number} dt seconds  @param {object} f the frame */
  update(dt, f) {}
  /** @param {object} f the frame */
  draw(f) { abstract(this, 'draw'); }
}

export { ParticleEffect };
