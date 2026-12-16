/* (Dec 16) The studio: the desk and its screens, the sound logo. A walking place (game/core/WalkScene.js): its map is built by buildStudio on the first visit. */
import { WalkScene } from '../../game/core/WalkScene.js';
import { buildStudio } from './map.js';

class StudioScene extends WalkScene {
  constructor() { super('studio', buildStudio); }
}

export { StudioScene };
