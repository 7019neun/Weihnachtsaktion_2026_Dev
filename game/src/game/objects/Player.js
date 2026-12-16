/* (Dec 16) You (game/objects/Character.js): one instance, `p` (game/player.js), moved by game/player.js updatePlayer (walking,
   jumping on the hill's levels, ducking, sprinting, carrying hens) and drawn here: the shadow under your feet (smaller the higher
   you jump), sitting on a bench, clipped while walking in through a door (clipX). */
import { VH, VW, ctx } from '../../engine/canvas.js';
import { FR } from '../../sprites/player.js';
import { lowAt } from '../player.js';
import { shadow } from '../draw.js';
import { Character } from './Character.js';

class Player extends Character {
  /** the pose's name this frame (sprites/player.js frames) */
  poseName() {
    const p = this;
    if (p.air || p.z > lowAt(p.x, p.y) + 0.5) return 'jump';
    const i = Math.floor(p.anim) % 4;
    if (p.duck || p.land > 0) return p.moving && p.land <= 0 ? ['duckW1', 'duck', 'duckW3', 'duck'][i] : 'duck';
    return p.moving ? ['stand', 'walk1', 'stand', 'walk3'][i] : 'stand';
  }
  draw(cx, cy) {
    const p = this;
    if (p.hide) return;
    if (p.rest) { if (p.rest.kind === 'bench') { shadow(p.x - cx, p.y - cy, 0); ctx.drawImage(FR.d.sit, Math.round(p.x - cx) - 9, Math.round(p.y - cy) - 28); } return; }
    if (p.clipX != null) { ctx.save(); ctx.beginPath(); ctx.rect(Math.round(p.clipX - cx), 0, VW, VH); ctx.clip(); }
    const fl = lowAt(p.x, p.y); shadow(p.x - cx, p.y - fl - cy, p.z - fl);
    ctx.drawImage(FR[p.dir][this.poseName()], Math.round(p.x - cx) - 9, Math.round(p.y - p.z - cy) - 25);
    if (p.clipX != null) ctx.restore();
    this.drawComponents(Math.round(p.x - cx), Math.round(p.y - p.z - cy));
  }
}

export { Player };
