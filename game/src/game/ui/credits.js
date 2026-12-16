/* The credits (Dec 8): a scene of their own, so they can get their own music later (audio scene 'credits',
   game/audio.js). Opened from the menu (Settings > Credits) and from the end card; Back (or ESC) goes back there. */
import { $ } from '../../engine/canvas.js';
import { setPrev } from '../../engine/clock.js';
import { focusSoon, onOverlayEscape, setOv } from './overlays.js';
import { setMenu, showPage } from './menu.js';
import { kfLogoCanvas } from '../../sprites/logo.js';
import { RM, tr } from '../../engine/i18n.js';
import { CREDITS, CREDITS_TITLE } from '../../data/credits.js';
import { gameAudio } from '../../engine/audio/audio.js';

/* ---------- (Dec 15) the credit scroll: the roles and names from data/credits.js, in the current language ----------
   It scrolls up by itself; at the end the credits close by themselves, like Back. Its speed adapts to the list: (Dec 16) it keeps time
   with the credits' music (below), however many roles and names data/credits.js has, and on any screen size. Touching,
   dragging or the mouse wheel takes over and the scroll goes on by itself CR_IDLE seconds later.
   Reduced motion: no auto scroll, the list just scrolls by hand. */
/* (Dec 16) The credits open on the group photo (a backdrop a scene registers: scenes/photo/group-photo.js, setCreditsBackdrop): it
   shows alone for CR_PHOTO seconds, then the credits fade in over it, a little see-through (css/09-endcard-scoreboard.css), and the
   photo goes on behind them. Their music (audio scene 'credits', game/audio.js) starts as they open, with the photo, and the scroll
   keeps time with it: it starts when the credits are in, reaches the last name CR_END_PAUSE seconds before the music's end and the
   credits close when it ends. Its clock is the soundtrack's own position (gameAudio.music()), so a slow load or the tab in the
   background never puts them out of step; without it (no sound, not loaded yet) the time since opening, against CR_DURATION
   (the credits track's length, assets/audio/soundtrack/ke_st_credits). */
const CR_DURATION = 77.3, CR_PHOTO = 2, CR_FADE = 0.6, CR_START = CR_PHOTO + CR_FADE, CR_IDLE = 2.5, CR_END_PAUSE = 1; // seconds
let backdrop = null;
/** a scene registers the picture the credits open on: { start(), tick(dt), stop() } (scenes/photo/group-photo.js) */
function setCreditsBackdrop(b) { backdrop = b; }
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
let crRaf = 0, crLast = 0, crIdle = 0, crPos = 0, crT = 0, crClock = 0, crT0 = 0, crShown = false, crMusic = null; // crMusic: follow the soundtrack (null: not decided yet)
/* where the credits are in time (s since they opened): the credits soundtrack's position while it plays, else the clock; never
   backwards, and its end once the loop has come round (dur: the length to keep time with) */
function crTime(now) {
  crClock = (now - crT0) / 1000;                                                // real time since they opened (slow frames don't hold it back)
  const mu = gameAudio.music(); let on = !!(mu && mu.scene === 'credits');
  if (on && crMusic === null) crMusic = mu.position <= crClock + 1.5;           // only a soundtrack that started with this opening (not one already halfway)
  on = on && crMusic === true;
  let t = on ? mu.position : crClock;
  if (on && crT > 5 && t < crT - 5) t = mu.duration;                         // the loop came round: the music is over
  crT = Math.max(crT, t);
  return { t: crT, dur: on ? mu.duration : CR_DURATION };
}
function crTick(now) {
  crRaf = requestAnimationFrame(crTick);
  const el = $('crscroll'), dt = Math.min(0.05, (now - (crLast || now)) / 1000); crLast = now;
  if (backdrop) backdrop.tick(dt);                                            // the photo goes on behind the credits
  const { t, dur } = crTime(now);
  if (!crShown && crClock >= CR_PHOTO) { crShown = true; $('credits').classList.remove('crwait'); focusSoon($('crback')); } // in, over the photo
  if (t >= dur) { closeCredits(); return; }                                    // the music is over: back to where they were opened
  if (RM || !crShown) return;                                                  // reduced motion: scrolled by hand only
  if (crIdle > 0) { crIdle -= dt; crPos = el.scrollTop; return; }
  const max = el.scrollHeight - el.clientHeight; if (max <= 0) return;
  const k = Math.max(0, Math.min(1, (t - CR_START) / Math.max(1, dur - CR_END_PAUSE - CR_START)));
  crPos += (k * max - crPos) * Math.min(1, dt * 6); el.scrollTop = crPos;     // with the music; after a hand scroll it glides back
}
function crStart() { fillCredits(); const el = $('crscroll'); el.scrollTop = 0; crPos = 0; crIdle = 0; crT = 0; crClock = 0; crT0 = performance.now(); crMusic = null; crShown = false; crLast = 0; if (!crRaf) crRaf = requestAnimationFrame(crTick); }
function crStop() { if (crRaf) cancelAnimationFrame(crRaf); crRaf = 0; }
['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(ev => $('crscroll').addEventListener(ev, () => { crIdle = CR_IDLE; }, { passive: true }));

let from = null; // where the credits were opened: 'menu' or 'end' (null: closed)
const creditsOpen = () => !!from;
function openCredits(src) {
  from = src;
  if (src === 'menu') setMenu(false); else $('endc').hidden = true;
  if (backdrop) backdrop.start();                                              // (Dec 16) the group photo first, the credits over it after CR_PHOTO
  $('credits').classList.add('crwait'); $('credits').hidden = false; setOv('credits'); crStart();
}
function closeCredits() {
  if (!from) return; const src = from; from = null;
  $('credits').hidden = true; $('credits').classList.remove('crwait'); crStop(); if (backdrop) backdrop.stop();
  if (src === 'menu') { setOv(null); setMenu(true); showPage('mpset', 'mcred'); }
  else { $('endc').hidden = false; setOv('end'); focusSoon($('ecred')); }
  setPrev(performance.now());
}
kfLogoCanvas($('crlogo'), 32, 16, '#3a2a3c'); // the mark, as on the end card
$('crback').addEventListener('click', closeCredits);
$('mcred').addEventListener('click', () => openCredits('menu'));
$('ecred').addEventListener('click', () => openCredits('end'));
onOverlayEscape('credits', closeCredits);

export { closeCredits, creditsOpen, openCredits, setCreditsBackdrop };
