/* The walking places of the game and switching between them (enterMap, changeMap with a fade). (Dec 16) Each place is a scene
   (game/core/WalkScene.js, one subclass per place: scenes/<place>/<Place>Scene.js), registered here with the game's scenes
   (game/core/scenes.js); the garden and the office are built at load, the others on their first visit. */
import { story } from './state.js';
import { scenes, walkScene } from './core/scenes.js';
import { GardenScene } from '../scenes/garden/GardenScene.js';
import { OfficeScene } from '../scenes/office/OfficeScene.js';
import { ChurchScene } from '../scenes/church/ChurchScene.js';
import { MarketScene } from '../scenes/market/MarketScene.js';
import { StationScene } from '../scenes/station/StationScene.js';
import { ForestScene } from '../scenes/forest/ForestScene.js';
import { StudioScene } from '../scenes/studio/StudioScene.js';
import { GarageScene } from '../scenes/garage/GarageScene.js';

[new GardenScene(), new OfficeScene(), new ChurchScene(), new MarketScene(), new StationScene(), new ForestScene(), new StudioScene(), new GarageScene()].forEach(s => scenes.register(s));
scenes.load('garden'); scenes.load('office');
const gateTiles = [[17, 37], [18, 37]];
/* arrive in a place at spawn ({ x, y, dir }) at once (built first if it is not yet) */
function enterMap(name, spawn) {
  const from = walkScene(), to = scenes.load(name);
  if (from && from !== to) from.exit(to);
  to.enter(spawn, from);
}
/* go to a place through the black fade */
function changeMap(name, spawn) {
  story.fadeDir = 1; story.fadeCb = () => { enterMap(name, spawn); };
}

export { changeMap, enterMap, gateTiles };
