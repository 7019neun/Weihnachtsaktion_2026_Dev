/* The per-frame update of the walking scenes. */
import { $, T } from '../engine/canvas.js';
import { cur } from '../engine/tilemap.js';
import { down, setUseEdge, useEdge } from '../engine/input.js';
import { kt } from '../engine/touch.js';
import { TRAIN_W, ZZ } from '../scenes/garden/sprites.js';
import { RM } from '../engine/i18n.js';
import { SCENES, TH } from '../data/dialogue.js';
import { story } from './state.js';
import { thinkShow, tip } from './hud.js';
import { frozen, p, parts, setFrozen, updatePlayer } from './player.js';
import { walkHintTick } from './walk-hint.js';
import { lvlTick } from '../scenes/garden/levels.js';
import { advance, dlg, say, tickDialog } from './dialog.js';
import { updateFinale } from '../scenes/garden/finale.js';
import { train } from '../scenes/garden/map.js';
import { updateActors } from './actors.js';
import { updateArrival } from '../scenes/cutscenes/arrival.js';
import { setQuest } from './quest.js';
import { endHomeCut, updateHomeCut } from '../scenes/cutscenes/home.js';
import { findNear, restUp, setNear, startMeeting, useThing } from './interact.js';
import { startAfter, startEnding } from './ui/ending.js';
import { hamKeyTick } from '../scenes/garage/garage.js';
import { updateNew } from './extras.js';

/* ---------- main update ---------- */
function update(dt) {
  story.t += dt;
  if (story.fadeDir > 0) { story.fade = Math.min(1, story.fade + dt * 4.5); if (story.fade >= 1) { const cb = story.fadeCb; story.fadeCb = null; story.fadeDir = -1; if (cb) cb(); } }
  else if (story.fadeDir < 0) { story.fade = Math.max(0, story.fade - dt * 4.5); if (story.fade <= 0) story.fadeDir = 0; }
  setFrozen(dlg.open || story.fadeDir !== 0 || !!story.cut || story.meet || !!story.fin || story.busy || !!story.recording || story.arr.phase < 3 || (story.arr.phase === 3 && train.x + TRAIN_W > p.x - 12));
  if (story.think > 0) { story.think -= dt; story.thinkT += dt; }
  if (story.toast > 0) { story.toast -= dt; if (story.toast <= 0) { const t = $('toast'); t.classList.add('off'); setTimeout(() => { if (story.toast <= 0) t.hidden = true; }, 650); } }
  tickDialog(dt);
  if (useEdge) { setUseEdge(false); if (dlg.open) advance(); else if (story.cut) { if (story.cut.ph !== 'drive' || story.cut.t > 0.4) endHomeCut(); } else if (p.rest) { if (p.rest.t > 0.25) restUp(); } else if (!frozen) useThing(); }
  if (p.rest) {
    p.rest.t += dt; hamKeyTick();
    if (p.rest.t > 0.4 && (down('left') || down('right') || down('up') || down('down') || down('jump'))) restUp();
    else if (p.rest.kind === 'hammock' && !RM) { p.rest.z -= dt; if (p.rest.t > 1 && p.rest.z <= 0) { p.rest.z = 1.5; parts.push({ x: p.x + 9, y: p.y - 24, vx: 5, vy: -9, life: 1.9, max: 1.9, spr: ZZ, g: 0 }); } }
  }
  updatePlayer(dt); updateHomeCut(dt); updateActors(dt); updateArrival(dt); updateFinale(dt); updateNew(dt);
  if (cur.name === 'garden' && !frozen) {
    walkHintTick(dt);
    if (story.stage === 4 && cur.name === 'garden' && Math.hypot(p.x - 6 * T, p.y - 15.5 * T) < 56) tip('jump', kt({ en: 'Hold SPACE to jump over the water.', de: 'Halte LEERTASTE gedrückt, um übers Wasser zu springen.' }, { en: 'Hold JUMP to jump over the water.', de: 'Halte SPRUNG gedrückt, um übers Wasser zu springen.' }), 6);
  }
  if (cur.name === 'garden' && !frozen) {
    if (story.stage === 2 && p.y < 36.2 * T) { story.stage = 3; thinkShow(TH.check, 4.5); }
    else if (story.stage === 3 && p.x < 9 * T + 4 && p.y > 27 * T && p.y < 31 * T) { story.stage = 3.2; p.dir = 'l'; say(SCENES.pen, () => { story.stage = 4; }); }
  }
  setQuest(); lvlTick();
  if (!frozen) findNear(); else setNear(null);
  if (p.rest && !frozen) setNear({ id: 'restend', x: p.x, y: p.y, r: 0 });
  if (cur.name === 'office' && story.stage <= 6 && !story.fin && !story.meet && p.y < 11.6 * T && story.fadeDir === 0) startMeeting(); // also before all hens are home
  if (cur.name === 'office' && story.stage === 10 && !story.afterDone && story.fadeDir === 0) startAfter();
  if (cur.name === 'garden' && story.stage === 10.5 && story.fadeDir === 0 && !story.end) startEnding();
}

export { update };
