/* (Dec 16) The contract every scene obeys: a walking place (the garden, the office, …), a mini-game, a cutscene. The engine
   knows nothing about which scenes there are; the game registers them with a SceneManager (engine/core/SceneManager.js) and
   says which one is active each frame.

   A scene:
     id                 its name ('garden', 'rw', …)
     load()             once, before its first use: build the map, make sprites (SceneManager.load)
     enter(spawn, from) every time you arrive;  exit(to): when you leave
     update(dt)         one step of its logic                     (must be implemented)
     render()           draws one frame (through the renderer)    (must be implemented)
     frame(dt, paused)  the loop's call: update unless paused, then render; a scene may change the order
     audioScene         the audio scene it wants (engine/audio), or null
     minVW, maxVH       what it needs of the view (0: nothing special): the layout zooms out or caps the height for it */
import { abstract } from './abstract.js';
import { perfMark } from '../perf.js';

class Scene {
  /** @param {string} id */
  constructor(id) { if (!id) throw new Error('a scene needs an id'); /** @type {string} */ this.id = id; this.loaded = false; }
  /** @returns {string|null} */ get audioScene() { return null; }
  get minVW() { return 0; }
  get maxVH() { return 0; }
  load() {}
  /** @param {any} [spawn] where to arrive  @param {Scene|null} [from] */
  enter(spawn, from) {}
  /** @param {Scene|null} [to] */
  exit(to) {}
  /** @param {number} dt seconds */
  update(dt) { abstract(this, 'update'); }
  render() { abstract(this, 'render'); }
  /** @param {number} dt  @param {boolean} paused (a menu or an overlay is open) */
  frame(dt, paused) { if (!paused) this.update(dt); perfMark('update'); this.render(); }
}

export { Scene };
