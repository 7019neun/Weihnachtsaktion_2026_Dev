/* (Dec 16) The small garage after the ending: the arcade, the way back out. A walking place (game/core/WalkScene.js): its map is built by buildGarage on the first visit. */
import { WalkScene } from '../../game/core/WalkScene.js';
import { buildGarage } from './garage.js';

class GarageScene extends WalkScene {
  constructor() { super('garage', buildGarage); }
}

export { GarageScene };
