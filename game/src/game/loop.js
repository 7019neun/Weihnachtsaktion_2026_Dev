/* The main loop: one frame per animation frame, errors are caught and kept for the developer menu. */
import { $ } from '../engine/canvas.js';
import { prev, setPrev } from '../engine/clock.js';
import { setUseEdge, useEdge } from '../engine/input.js';
import { padTick } from '../engine/touch.js';
import { tr } from '../engine/i18n.js';
import { story } from './state.js';
import { activeMinigame, minigameRender, minigameUpdate } from './minigames.js';
import { ovOpen } from './player.js';
import { view } from './draw.js';
import { menuOpen } from './ui/menu.js';
import { advance, dlg } from './dialog.js';
import { setQuest } from './quest.js';
import { drawCallPhone } from './effects.js';
import { render } from './render.js';
import { RH, rhRender, rhUpdate } from '../minigames/rhythm.js';
import { update } from './update.js';
import { placeDlg, placePrompt, size } from './ui/layout.js';
import { achTick } from './achievements.js';
import { cur } from '../engine/tilemap.js';
import { gardenBellTick } from '../scenes/garden/map.js';
import { syncAudio } from './audio.js';
import { hintTick } from './ui/hints.js';
import { perfEvent, perfFrameBegin, perfFrameEnd, perfMark } from '../engine/perf.js';
import { frameDue } from '../engine/framerate.js';

/* ---------- go ---------- */
/* errors never stop the game: the next frame is booked first and each frame is caught.
   The last error is kept for the developer menu (Konami code), so a problem on a phone can be read off and reported. */
let errLast = '', errN = 0, viewNeedNow = '';
function noteErr(err) {
  errN++; const m = (err && (err.message || err.reason && err.reason.message || String(err))) || 'unknown error';
  const st = err && (err.stack || err.reason && err.reason.stack) ? String(err.stack || err.reason.stack).split('\n').slice(0, 3).join(' | ') : '';
  errLast = m + (st ? ' | ' + st : ''); try { console.error('[game]', errLast); } catch (e) {}
  const el = $('derr'); if (el) { el.hidden = false; el.textContent = tr({ en: 'Last error', de: 'Letzter Fehler' }) + ' (' + errN + '): ' + errLast; }
}
window.addEventListener('error', e => noteErr(e.error || e.message));
window.addEventListener('unhandledrejection', e => noteErr(e.reason));
let firstFrame = true;
function frame(now) {
  requestAnimationFrame(frame);
  if (!frameDue(now, menuOpen)) return;   // the frame rate cap (Settings > Frame rate, engine/framerate.js)
  if (firstFrame) { firstFrame = false; perfEvent('boot', 'first frame', performance.now()); }
  perfFrameBegin(now);   // performance monitor (engine/perf.js): one check while it is off
  try {
    padTick();
    const dt = Math.max(0, Math.min(0.05, (now - prev) / 1000)); setPrev(now); // never negative: after an overlay closes, prev can lie after this frame's timestamp
    achTick(dt);
    { const g = story.mg ? activeMinigame() : null, need = g ? (g.minVW || 0) + '/' + (g.maxVH || 0) : ''; if (need !== viewNeedNow) { viewNeedNow = need; size(); } } // a mini-game needs a wider or shorter view (upright): resize
    const away = false;
    document.body.classList.toggle('inmg', !!story.mg);
    document.body.classList.toggle('inrose', !!(story.mg && (story.mg.rw || story.mg.hj)));
    document.body.classList.toggle('inrace', !!(story.mg && story.mg.rc));
    if (story.mg && dlg.open && useEdge && !menuOpen && !ovOpen) { setUseEdge(false); advance(); } // ENTER goes on in speech bubbles inside mini-games too
    if (story.mg) { if (!menuOpen && !ovOpen && !away) { minigameUpdate(dt); rhUpdate(dt); } perfMark('update'); setUseEdge(false); if (story.mg) { minigameRender(); rhRender(); drawCallPhone(view.cx, view.cy); setQuest(); } placePrompt(); placeDlg(); perfMark('render'); }
    else { if (!menuOpen && !ovOpen && !away) { update(dt); if (cur && cur.name === 'garden') gardenBellTick(); } perfMark('update'); // the garden's silver bells
    render(); placePrompt(); placeDlg(); perfMark('render'); }
    hintTick(ovOpen); // a level hint that is due pauses the game (game/ui/hints.js)
    syncAudio(away); // the audio scene, pause and the sound switch (game/audio.js)
    perfMark('audio');
    document.body.classList.toggle('inrhythm', !!(RH || (story.mg && story.mg.song && story.mg.phase === 'rec'))); // the quest card makes room for the arrow strip
  } catch (err) { noteErr(err); setPrev(performance.now()); }
  perfFrameEnd();
}

export { frame };
