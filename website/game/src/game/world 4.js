/* The maps of the game and switching between them (enterMap, changeMap with a fade). */
import { useMap } from '../engine/tilemap.js';
import { buildOffice } from '../scenes/office/map.js';
import { buildChurch } from '../scenes/church/map.js';
import { buildMarket } from '../scenes/market/map.js';
import { buildStation } from '../scenes/station/map.js';
import { buildForest } from '../scenes/forest/map.js';
import { buildStudio } from '../scenes/studio/map.js';
import { BUILD, maps, setQSig, story } from './state.js';
import { cam, p, parts } from './player.js';
import { buildGarden } from '../scenes/garden/map.js';

maps.garden = buildGarden(); maps.office = buildOffice();
Object.assign(BUILD, { church: buildChurch, market: buildMarket, station: buildStation, forest: buildForest, studio: buildStudio });
function ensureMap(name) { if (!maps[name]) maps[name] = BUILD[name](); return maps[name]; }
const gateTiles = [[17, 37], [18, 37]];
function enterMap(name, spawn) {
  ensureMap(name); story.place = name; setQSig('#'); useMap(maps[name]); Object.assign(p, { x: spawn.x, y: spawn.y, z: 0, vz: 0, dir: spawn.dir, duck: false, land: 0, air: false, rest: null, lastDry: null }); cam.ok = false; parts.length = 0;
}
function changeMap(name, spawn) {
  story.fadeDir = 1; story.fadeCb = () => { enterMap(name, spawn); };
}

export { changeMap, enterMap, gateTiles };
