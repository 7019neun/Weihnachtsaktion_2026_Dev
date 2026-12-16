/* (Dec 16) The game's scenes (engine/core/SceneManager.js): every walking place registers itself (game/world.js, and the
   garage in its own file); a mini-game becomes a MinigameScene the first time it runs, from what it registered
   (game/minigames.js registerMinigame, which stays import-free so any file can register at load).
   The active one each frame: a running mini-game (story.mg) if there is one, otherwise the walking place you are on. */
import { SceneManager } from '../../engine/core/SceneManager.js';
import { cur } from '../../engine/tilemap.js';
import { story } from '../state.js';
import { activeMinigame } from '../minigames.js';
import { MinigameScene } from './MinigameScene.js';

const scenes = new SceneManager();
const MG = new Map(); // a mini-game's registration -> its scene
function minigameScene(def) {
  if (!def) return null;
  let s = MG.get(def); if (!s) { s = new MinigameScene(def); MG.set(def, s); scenes.register(s); }
  return s;
}
/* the walking place you are on (the current map's scene), or null */
function walkScene() { return cur && scenes.has(cur.name) ? scenes.get(cur.name) : null; }
scenes.setRule(() => (story.mg ? minigameScene(activeMinigame()) : walkScene()));

export { scenes, walkScene };
