/* Tapping things instead of pressing ENTER, and keyboard extras. */
import { $, VW, cv } from '../engine/canvas.js';
import { interact } from '../engine/tilemap.js';
import { onUse } from '../engine/input.js';
import { touchMode } from '../engine/touch.js';
import { story } from './state.js';
import { toast } from './hud.js';
import { ovOpen, p } from './player.js';
import { view } from './draw.js';
import { menuOpen } from './ui/menu.js';
import { advance, dlg } from './dialog.js';
import { enabled, ipos, setNear } from './interact.js';
import { travelMap } from './travel-map.js';

/* ---------- touch: tap things instead of pressing ENTER ----------
   A tap on an object within reach uses it (hens, doors, the computer, the map board, bench, hammock, garage, arcade, car...).
   A tap anywhere also moves dialogue on, skips the arrival cutscene and gets you up from the bench or hammock.
   The "ENTER · ..." label itself can be tapped too; thought bubbles and tips close when tapped. */
cv.addEventListener('pointerdown', e => {
  if (!touchMode || story.mg || ovOpen || menuOpen || story.fadeDir !== 0) return;
  if (dlg.open) { e.preventDefault(); advance(); return; }
  if (story.cut || p.rest) { e.preventDefault(); onUse(); return; }
  const rc = cv.getBoundingClientRect(), sc = cv.clientWidth / VW, wx = (e.clientX - rc.left) / sc + view.cx, wy = (e.clientY - rc.top) / sc + view.cy;
  let best = null, bd = 1e9;
  for (const it of interact) {
    if (!enabled(it)) continue;
    const q = ipos(it), d = Math.hypot(wx - q.x, wy - q.y), hit = Math.max(16, Math.min(28, it.r));
    if (d < hit && d < bd) { bd = d; best = it; }
  }
  if (!best) return;
  const q = ipos(best);
  if (Math.hypot(p.x - q.x, (p.y - 4) - q.y) < best.r + 4) { e.preventDefault(); setNear(best); onUse(); }
});
$('prompt').addEventListener('pointerdown', e => { e.preventDefault(); onUse(); });
$('think').addEventListener('pointerdown', e => { e.preventDefault(); story.think = 0; });
$('toast').addEventListener('pointerdown', e => { e.preventDefault(); $('toast').hidden = true; });

/* keyboard extras (Nov 10): M opens or closes the map (only where the menu's Map button is offered: between missions);
   J, for developers (dev mode unlocked), shows the touch controls as an overlay on PC (clickable, the keyboard keeps working) */
window.addEventListener('keydown', e => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || !story.started) return;
  if (e.code === 'KeyM') {
    if (travelMap.isOpen) { e.preventDefault(); travelMap.close(); return; }
    if (story.stage === 7 && !story.mg && !ovOpen && !menuOpen && !dlg.open && !story.cut && story.fadeDir === 0) { e.preventDefault(); travelMap.open(); }
  } else if (e.code === 'KeyJ' && !$('mdev').hidden) {
    e.preventDefault(); document.body.classList.toggle('padsforce');
    toast(document.body.classList.contains('padsforce') ? 'Touch controls: on (J)' : 'Touch controls: off (J)', 1.5);
  }
});
