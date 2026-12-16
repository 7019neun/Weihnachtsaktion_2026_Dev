/* (Dec 16) The game's renderer and its pipelines (engine/gfx/Renderer.js):
     'walk'      the walking scenes: game/render/walk-passes.js
     'minigame'  a running mini-game draws itself (its registered render), then the rhythm strip and Ari's phone
   renderWalk() / renderMinigame() build this frame's f and run the pipeline; the main loop (game/loop.js) calls them.
   To add a module to a picture: renderer.pipeline('walk').insertAfter('Air', new MyPass()). */
import { ctx } from '../../engine/canvas.js';
import { cur } from '../../engine/tilemap.js';
import { Renderer } from '../../engine/gfx/Renderer.js';
import { FnPass } from '../../engine/gfx/RenderPass.js';
import { cam } from '../player.js';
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

/* one frame object, reused: what every pass may read, plus what passes leave for later ones (fogged) */
const f = { ctx, cx: 0, cy: 0, map: null, fogged: false };

/* a walking scene: the camera (rounded to whole pixels, also kept in view for the rest of the game), then the passes */
function renderWalk() {
  f.cx = Math.round(cam.x); f.cy = Math.round(cam.y); view.cx = f.cx; view.cy = f.cy;
  f.map = cur; f.fogged = false;
  renderer.render('walk', f);
}
function renderMinigame() { f.cx = view.cx; f.cy = view.cy; f.map = cur; f.fogged = false; renderer.render('minigame', f); }

export { renderMinigame, renderWalk, renderer };
