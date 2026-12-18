/* (Dec 16) A place you walk around in (engine/core/Scene.js): a tile map with its entities, actors and things to use, the
   player, the camera. Built once (load: the map's build function, scenes/<place>/map.js), entered with a spawn point.
   Each frame: the shared walking logic (game/update.js), then the place's own tick(dt); drawn by the 'walk' pipeline
   (game/render/walk-passes.js). A place subclasses it (scenes/<place>/<Place>Scene.js) and overrides tick for its own rules.
   (Dec 16) playerBreath: whether your breath shows there (cold: the garden), the player's emitsBreath (game/objects/Character.js) on arriving. */
import { Scene } from '../../engine/core/Scene.js';
import { useMap } from '../../engine/tilemap.js';
import { maps, setQSig, story } from '../state.js';
import { cam, p, parts } from '../player.js';
import { update } from '../update.js';
import { renderWalk } from '../render/pipelines.js';
import { walkScene } from './scenes.js';

class WalkScene extends Scene {
  /** @param {string} id  @param {() => object} build makes the map (engine/tilemap.js endMap) */
  constructor(id, build) { super(id); this.build = build; this.playerBreath = false; }
  /** the built map */
  get map() { return maps[this.id]; }
  load() { maps[this.id] = this.build(); }
  /** arrive at spawn ({ x, y, dir }): the map becomes the current one, the player stands there, the camera jumps */
  enter(spawn) {
    story.place = this.id; setQSig('#'); useMap(this.map);
    Object.assign(p, { x: spawn.x, y: spawn.y, z: 0, vz: 0, dir: spawn.dir, duck: false, land: 0, air: false, rest: null, lastDry: null }); cam.ok = false; parts.length = 0;
    p.emitsBreath = this.playerBreath;                                         // (Dec 16) your breath shows where it is cold
  }
  /** the place's own rules, each frame after the shared walking logic (the garden: its silver bells) */
  tick(dt) {}
  update(dt) {
    update(dt);
    const now = walkScene(); // the place you are on after this step (you may have just arrived)
    if (now instanceof WalkScene) now.tick(dt);
  }
  render() { renderWalk(); }
}

export { WalkScene };
