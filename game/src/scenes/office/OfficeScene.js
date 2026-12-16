/* (Dec 16) The office: the team, the meeting room, the door to the studio. A walking place (game/core/WalkScene.js): its map is built by buildOffice on the first visit. */
import { WalkScene } from '../../game/core/WalkScene.js';
import { buildOffice } from './map.js';

class OfficeScene extends WalkScene {
  constructor() { super('office', buildOffice); }
}

export { OfficeScene };
