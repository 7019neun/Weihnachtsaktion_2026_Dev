/* (Dec 16) The game's renderer and its pipelines (engine/gfx/Renderer.js):
     'walk'      the walking scenes: game/render/walk-passes.js
     'minigame'  a running mini-game draws itself (its registered render), then the rhythm strip and Ari's phone
   renderWalk() / renderMinigame() build this frame's f and run the pipeline; the main loop (game/loop.js) calls them.
   To add a module to a picture: renderer.pipeline('walk').insertAfter('Air', new MyPass()). */
import { ctx } from '../../engine/canvas.js';
import { cur } from '../../engine/tilemap.js';
import { Renderer } from '../../engine/gfx/Renderer.js';
import { FnPass } from '../../engine/gfx/RenderPass.js';
import { cam, ovOpen, p } from '../player.js';
import { menuOpen } from '../ui/menu.js';
import { RM } from '../../engine/i18n.js';
import { FLAT } from '../../engine/world/HeightMap.js';
import { NO_LIGHTS } from '../../engine/gfx/LightSet.js';
import { view } from '../draw.js';
import { minigameRender } from '../minigames.js';
import { rhRender } from '../../minigames/rhythm.js';
import { drawCallPhone } from '../effects.js';
import { walkPasses } from './walk-passes.js';

const renderer = new Renderer();
renderer.define('walk', walkPasses());
renderer.define('minigame', [
  new FnPass('Minigame', () => minigameRender()),          // the active mini-game's own drawing (game/minigames.js)
  new FnPass('Rhythm', () => rhRender()),                  // the rhythm strip, when one runs (minigames/rhythm.js)
  new FnPass('Phone', () => drawCallPhone(view.cx, view.cy)),
]);

/* one frame object, reused. What every pass may read:
     ctx            the game's canvas
     cx, cy         the camera (whole pixels)
     map            the current map (engine/tilemap.js endMap)
     lights         its lights (engine/gfx/LightSet.js; none: an empty set)
     heights        its height map (engine/world/HeightMap.js; none: flat)
     player, still  the player; reduced motion
     dt             seconds since the last frame (0 while the game is paused: menu, overlays)
   and what passes leave for later ones: fogged (the GPU fog was drawn) */
const f = { ctx, cx: 0, cy: 0, map: null, lights: NO_LIGHTS, heights: FLAT, player: p, still: false, dt: 0, fogged: false };
let last = 0;
function frameFor(cx, cy) {
  const now = performance.now(); f.dt = last && !menuOpen && !ovOpen ? Math.min(0.05, Math.max(0, (now - last) / 1000)) : 0; last = now;
  f.cx = cx; f.cy = cy; f.map = cur; f.lights = (cur && cur.lights) || NO_LIGHTS; f.heights = (cur && cur.heights) || FLAT;
  f.still = RM; f.fogged = false;
  return f;
}

/* a walking scene: the camera (rounded to whole pixels, also kept in view for the rest of the game), then the passes */
function renderWalk() {
  const cx = Math.round(cam.x), cy = Math.round(cam.y); view.cx = cx; view.cy = cy;
  renderer.render('walk', frameFor(cx, cy));
}
function renderMinigame() { renderer.render('minigame', frameFor(view.cx, view.cy)); }

export { renderMinigame, renderWalk, renderer };
