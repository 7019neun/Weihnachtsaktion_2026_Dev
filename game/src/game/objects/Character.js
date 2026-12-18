/* (Dec 16) Someone in a scene: the player, the team, the visitors, the animals (engine/world/GameObject.js). A direction (dir:
   'u' 'd' 'l' 'r'), a clock of its own (t), and attributes that switch components on and off, also while the game runs:

     hasCigarette   a cigarette (or joint) in the hand: glowing tip, a thin stream of smoke, now and then a drag and a cloud
                    breathed out (game/objects/components/Smoking.js; smoking: its settings, e.g. where the hand is)
     isStatic       never walks about (still turns and animates)
     holds          (Dec 16) something in one hand: { spr, at } (game/objects/components/Holding.js), null: nothing; Alec's trumpet
     emitsBreath    (Dec 16) breath you can see in the cold, every few seconds out of the mouth, towards where it faces
                    (game/objects/components/Breath.js; breath: its settings, e.g. { cycle } or another sprite's mouth); the player
                    breathes in the places that say so (WalkScene.playerBreath: the garden)
   (enablePathfinding, …: the next step, docs/ARCHITECTURE-NEXT.md)

     const dome = new Dome({ x, y, hasCigarette: true });   dome.hasCigarette = false;   // the joint and its smoke are gone */
import { GameObject } from '../../engine/world/GameObject.js';
import { Smoking } from './components/Smoking.js';
import { Holding } from './components/Holding.js';
import { Breath } from './components/Breath.js';

class Character extends GameObject {
  constructor(o) {
    super(o);
    if (this.dir == null) this.dir = 'd';
    if (this.t == null) this.t = 0;
  }
  get hasCigarette() { return !!this.get(Smoking); }
  set hasCigarette(v) { if (v && !this.hasCigarette) this.add(new Smoking(this.smoking)); else if (!v) this.remove(Smoking); }
  get holds() { const h = this.get(Holding); return h ? { spr: h.spr, at: h.at } : null; }
  set holds(v) { this.remove(Holding); if (v) this.add(new Holding(v)); }
  get emitsBreath() { return !!this.get(Breath); }
  set emitsBreath(v) { if (v && !this.emitsBreath) this.add(new Breath(this.breath)); else if (!v) this.remove(Breath); }
  get isStatic() { return !!this.static_; }
  set isStatic(v) { this.static_ = !!v; }
}

export { Character };
