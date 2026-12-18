/* (Dec 16) The garden: the opening night, the hens, the house; its own rule each frame: the silver bells. A walking place (game/core/WalkScene.js): its map is built by buildGarden on the first visit. */
import { WalkScene } from '../../game/core/WalkScene.js';
import { buildGarden, gardenBellTick } from './map.js';

class GardenScene extends WalkScene {
  constructor() { super('garden', buildGarden); this.playerBreath = true; } // (Dec 16) the cold night: your breath shows, like Dome's
  tick() { gardenBellTick(); }
}

export { GardenScene };
