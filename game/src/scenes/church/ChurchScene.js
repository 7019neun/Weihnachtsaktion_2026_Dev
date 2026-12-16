/* (Dec 16) The church: the rose window. A walking place (game/core/WalkScene.js): its map is built by buildChurch on the first visit. */
import { WalkScene } from '../../game/core/WalkScene.js';
import { buildChurch } from './map.js';

class ChurchScene extends WalkScene {
  constructor() { super('church', buildChurch); }
}

export { ChurchScene };
