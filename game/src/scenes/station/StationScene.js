/* (Dec 16) The station: the ticket machine, the climb, the maze. A walking place (game/core/WalkScene.js): its map is built by buildStation on the first visit. */
import { WalkScene } from '../../game/core/WalkScene.js';
import { buildStation } from './map.js';

class StationScene extends WalkScene {
  constructor() { super('station', buildStation); }
}

export { StationScene };
