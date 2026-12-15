/* The credits (Dec 8): a scene of their own, so they can get their own music later (audio scene 'credits',
   game/audio.js). Opened from the menu (Settings > Credits) and from the end card; Back (or ESC) goes back there. */
import { $ } from '../../engine/canvas.js';
import { setPrev } from '../../engine/clock.js';
import { focusSoon, onOverlayEscape, setOv } from './overlays.js';
import { setMenu, showPage } from './menu.js';
import { kfLogoCanvas } from '../../sprites/logo.js';
import { RM, tr } from '../../engine/i18n.js';
import { CREDITS, CREDITS_TITLE } from '../../data/credits.js';

/* ---------- (Dec 15) the credit scroll: the roles and names from data/credits.js, in the current language ----------
   It scrolls up by itself; (Dec 15) at the end, after a short pause, the credits close by themselves, like Back. (Dec 15) Its speed adapts to the list:
   from opening the credits to the last name it always takes CR_DURATION seconds (the short wait at the start included),
   however many roles and names data/credits.js has, and on any screen size. Touching,
   dragging or the mouse wheel takes over and the scroll goes on by itself CR_IDLE seconds later.
   Reduced motion: no auto scroll, the list just scrolls by hand. */
const CR_DURATION = 77, CR_START = 1.2, CR_IDLE = 2.5, CR_END_PAUSE = 1; // seconds: the whole scroll, the wait before it starts
function fillCredits() {
  const list = $('crlist'); list.textContent = '';
  const add = (cls, text) => { const d = document.createElement('div'); d.className = cls; d.textContent = text; list.appendChild(d); return d; };
  add('crhead', tr(CREDITS_TITLE));
  for (const c of CREDITS) {
    const names = (c.names || []).map(n => String(n).trim()).filter(Boolean); if (!names.length) continue; // roles without names wait in the list
    const g = document.createElement('div'); g.className = 'crgroup'; list.appendChild(g);
    const r = document.createElement('div'); r.className = 'crrole'; r.textContent = tr(c.role); g.appendChild(r);
    for (const n of names) { const d = document.createElement('div'); d.className = 'crname'; d.textContent = n; g.appendChild(d); }
  }
}
let crRaf = 0, crLast = 0, crIdle = 0, crPos = 0, crHold = 0;
function crTick(now) {
  crRaf = requestAnimationFrame(crTick);
  const el = $('crscroll'), dt = Math.min(0.05, (now - (crLast || now)) / 1000); crLast = now;
  if (crIdle > 0) { crIdle -= dt; crPos = el.scrollTop; return; }
  const max = el.scrollHeight - el.clientHeight; if (max <= 0) return;
  if (crPos >= max) { crHold += dt; if (crHold >= CR_END_PAUSE) closeCredits(); return; } // the end: back to where they were opened (no loop)
  crPos = Math.min(max, crPos + max / (CR_DURATION - CR_START) * dt); el.scrollTop = crPos; // px a second: the whole height in the time left
}
function crStart() { fillCredits(); const el = $('crscroll'); el.scrollTop = 0; crPos = 0; crIdle = CR_START; crHold = 0; crLast = 0; if (!RM && !crRaf) crRaf = requestAnimationFrame(crTick); }
function crStop() { if (crRaf) cancelAnimationFrame(crRaf); crRaf = 0; }
['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(ev => $('crscroll').addEventListener(ev, () => { crIdle = CR_IDLE; }, { passive: true }));

let from = null; // where the credits were opened: 'menu' or 'end' (null: closed)
const creditsOpen = () => !!from;
function openCredits(src) {
  from = src;
  if (src === 'menu') setMenu(false); else $('endc').hidden = true;
  $('credits').hidden = false; setOv('credits'); crStart(); focusSoon($('crback'));
}
function closeCredits() {
  if (!from) return; const src = from; from = null;
  $('credits').hidden = true; crStop();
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
