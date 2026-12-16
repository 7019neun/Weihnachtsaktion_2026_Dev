/* (Dec 16) The Christmas market: the stalls, the trumpeter, the jump and run. A walking place (game/core/WalkScene.js): its map is built by buildMarket on the first visit. */
import { WalkScene } from '../../game/core/WalkScene.js';
import { buildMarket } from './map.js';

class MarketScene extends WalkScene {
  constructor() { super('market', buildMarket); }
}

export { MarketScene };
