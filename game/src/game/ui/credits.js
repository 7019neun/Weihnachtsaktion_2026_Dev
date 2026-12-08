/* The credits (Dec 8): a scene of their own, so they can get their own music later (audio scene 'credits',
   game/audio.js). Opened from the menu (Settings > Credits) and from the end card; Back (or ESC) goes back there. */
import { $ } from '../../engine/canvas.js';
import { setPrev } from '../../engine/clock.js';
import { focusSoon, onOverlayEscape, setOv } from './overlays.js';
import { setMenu, showPage } from './menu.js';
import { kfLogoCanvas } from '../../sprites/logo.js';

let from = null; // where the credits were opened: 'menu' or 'end' (null: closed)
const creditsOpen = () => !!from;
function openCredits(src) {
  from = src;
  if (src === 'menu') setMenu(false); else $('endc').hidden = true;
  $('credits').hidden = false; setOv('credits'); focusSoon($('crback'));
}
function closeCredits() {
  if (!from) return; const src = from; from = null;
  $('credits').hidden = true;
  if (src === 'menu') { setOv(null); setMenu(true); showPage('mpset', 'mcred'); }
  else { $('endc').hidden = false; setOv('end'); focusSoon($('ecred')); }
  setPrev(performance.now());
}
kfLogoCanvas($('crlogo'), 32, 16, '#3a2a3c'); // the mark, as on the end card
$('crback').addEventListener('click', closeCredits);
$('mcred').addEventListener('click', () => openCredits('menu'));
$('ecred').addEventListener('click', () => openCredits('end'));
onOverlayEscape('credits', closeCredits);

export { closeCredits, creditsOpen, openCredits };
