/* (Dec 16) The forest: the tree climb. A walking place (game/core/WalkScene.js): its map is built by buildForest on the first visit. */
import { WalkScene } from '../../game/core/WalkScene.js';
import { buildForest } from './map.js';

class ForestScene extends WalkScene {
  constructor() { super('forest', buildForest); }
}

export { ForestScene };
