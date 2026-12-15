/* Achievements: medals, unlocking, detection once per frame, the list in the menu. */
import { $ } from '../engine/canvas.js';
import { r, sprite } from '../engine/gfx.js';
import { down } from '../engine/input.js';
import { tr } from '../engine/i18n.js';
import { maps, story } from './state.js';
import { tone } from '../engine/audio/synth.js';
import { p } from './player.js';
import { menuOpen, onMenuOpen } from './ui/menu.js';
import { focusSoon } from './ui/overlays.js';
import { daw } from '../scenes/studio/daw.js';
import { SB_TOTAL } from './silver-bells.js';

/* ==========================================================================================
   ACHIEVEMENTS: a small joke, not a collect-them-all system.
   - Six of them, kept in memory only (story.ach); a reload resets everything.
   - Unlocking slides in a little medal toast with a chime (#achT).
   - The menu lists ONLY the ones found (no count, no empty slots, nothing at all until the first one).
     In developer mode the missing ones show greyed out, with their names only (no hints).
   - Detection reads the game's own state once per frame (achTick, called from part_z.js).
   ========================================================================================== */
const ACH = [
  { k: 'work', n: { en: 'Work-Life-Balance', de: 'Work-Life-Balance' } },
  { k: 'animals', n: { en: 'Animal-Friend', de: 'Tierfreund' } },
  { k: 'bells', n: { en: 'Dedicated Bell Ringer', de: 'Hingebungsvoller Glöckner' } },
  { k: 'careful', n: { en: 'Careful Driver', de: 'Vorsichtiger Fahrer' } },
  { k: 'schumi', n: { en: '100 things 80', de: '100 Sachen 80' } },
  { k: 'loud', n: { en: 'You won the loudness war', de: 'Du hast den Loudness War gewonnen' } }
];
story.ach = {};

/* ---------- medal icons: a gold disc with a tiny pixel picture, in the game's palette ---------- */
const ACH_PIC = {
  work: g => { r(g, 2, 3, 1, 7, '#7d5545'); r(g, 13, 3, 1, 7, '#7d5545'); for (let x = 3; x < 13; x++) r(g, x, 5 + Math.round(Math.sin((x - 3) / 9 * Math.PI) * 3), 1, 1, '#e8707c'); r(g, 6, 6, 4, 2, '#5f9c80'); r(g, 9, 5, 2, 2, '#f0c9a0'); }, // someone in a hammock
  animals: g => { r(g, 6, 7, 4, 4, '#3a2a3c'); r(g, 4, 4, 2, 3, '#3a2a3c'); r(g, 7, 3, 2, 3, '#3a2a3c'); r(g, 10, 4, 2, 3, '#3a2a3c'); r(g, 7, 8, 2, 2, '#e8707c'); }, // a paw with a heart pad
  bells: g => { r(g, 7, 2, 2, 1, '#7d5545'); r(g, 6, 3, 4, 2, '#f7dd8c'); r(g, 5, 5, 6, 3, '#f7dd8c'); r(g, 4, 8, 8, 2, '#f7dd8c'); r(g, 4, 8, 8, 1, '#fff6e6'); r(g, 7, 10, 2, 2, '#7d5545'); r(g, 6, 3, 1, 5, '#fff6e6'); }, // a bell
  careful: g => { r(g, 3, 7, 10, 3, '#fff6e6'); r(g, 5, 5, 6, 2, '#fff6e6'); r(g, 6, 5, 4, 1, '#7ec8ff'); r(g, 4, 10, 2, 2, '#2b2a3a'); r(g, 10, 10, 2, 2, '#2b2a3a'); r(g, 3, 8, 1, 1, '#e8707c'); r(g, 12, 8, 1, 1, '#e8707c'); }, // the white car
  schumi: g => { r(g, 4, 3, 7, 3, '#d4333f'); r(g, 3, 5, 9, 4, '#d4333f'); r(g, 3, 9, 8, 2, '#d4333f'); r(g, 8, 6, 4, 2, '#2b2a3a'); r(g, 4, 4, 3, 1, '#f7a0a8'); r(g, 0, 5, 2, 1, '#fff6e6'); r(g, 0, 8, 2, 1, '#fff6e6'); }, // a red racing helmet with speed lines
  loud: g => { r(g, 3, 6, 2, 4, '#3a2a3c'); r(g, 5, 5, 2, 6, '#3a2a3c'); r(g, 7, 3, 1, 10, '#3a2a3c'); r(g, 9, 6, 1, 4, '#e8707c'); r(g, 11, 4, 1, 8, '#e8707c'); r(g, 13, 2, 1, 12, '#e8707c'); } // a speaker at full blast
};
const ACH_MEDAL = {};
function achMedal(k) {
  if (ACH_MEDAL[k]) return ACH_MEDAL[k];
  const c = sprite(18, 18, g => {
    r(g, 5, 0, 8, 18, '#b07a2c'); r(g, 0, 5, 18, 8, '#b07a2c'); r(g, 2, 2, 14, 14, '#b07a2c');           // dark rim
    r(g, 5, 1, 8, 16, '#e6b44a'); r(g, 1, 5, 16, 8, '#e6b44a'); r(g, 3, 3, 12, 12, '#e6b44a');           // gold
    r(g, 5, 2, 8, 14, '#fff3cf'); r(g, 2, 5, 14, 8, '#fff3cf'); r(g, 4, 4, 10, 10, '#fff3cf');           // face
    r(g, 5, 1, 4, 1, '#f7dd8c'); r(g, 3, 3, 2, 1, '#f7dd8c');                                            // shine
    g.save(); g.translate(1, 1); ACH_PIC[k](g); g.restore();
  });
  return (ACH_MEDAL[k] = c);
}
// the canvas takes the full sprite incl. its outline (20x20), so the medal is round on all sides
function achIcon(k) { const md = achMedal(k), c = document.createElement('canvas'); c.width = md.width; c.height = md.height; c.className = 'achi'; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(achMedal(k), 0, 0); c.setAttribute('aria-hidden', 'true'); return c; }

/* ---------- unlocking ---------- */
let achQ = [], achBusy = false;
function achUnlock(k) {
  if (story.ach[k]) return; const a = ACH.find(x => x.k === k); if (!a) return;
  story.ach[k] = true; achQ.push(a); if (!achBusy) achNext();
}
function achNext() {
  const a = achQ.shift(); if (!a) { achBusy = false; return; }
  achBusy = true;
  const el = $('achT'); el.textContent = '';
  const ic = achIcon(a.k), tx = document.createElement('div'), l = document.createElement('small'), n = document.createElement('b');
  l.textContent = tr({ en: 'Achievement', de: 'Erfolg' }); n.textContent = tr(a.n); tx.append(l, n); el.append(ic, tx);
  el.hidden = false; el.classList.remove('out'); void el.offsetWidth; el.classList.add('in');
  [0, 0.09, 0.18, 0.3].forEach((d, i) => tone([783.99, 987.77, 1174.66, 1567.98][i], 0.22, 'triangle', 0.045, d)); tone(2093, 0.3, 'sine', 0.02, 0.42);
  setTimeout(() => { el.classList.remove('in'); el.classList.add('out'); setTimeout(() => { el.hidden = true; el.classList.remove('out'); achNext(); }, 450); }, 3600);
}

/* ---------- detection, once per frame ---------- */
let achBoost = 0, achCr = 0;
function achTick(dt) {
  const A = story.ach;
  // Work-Life-Balance: 5 seconds in the hammock in one go (Nov 10: was 15)
  if (!A.work && p.rest && p.rest.kind === 'hammock' && p.rest.t >= 5) achUnlock('work');
  // Animal-Friend: all 7 hens and both cats petted (garden cat, office cat)
  if (!A.animals) {
    const hens = maps.garden.actors.filter(a => a.kind === 'hen'), cats = [maps.garden, maps.office].map(m => m.actors.find(a => a.kind === 'cat')).filter(Boolean);
    if (hens.length === 7 && cats.length === 2 && hens.every(h => h.petted) && cats.every(c => c.petted)) achUnlock('animals');
  }
  const m = story.mg;
  // Dedicated Bell Ringer (Dec 10): all 30 little silver bells, hidden in the garden, the market, the station and the forest (game/silver-bells.js)
  if (!A.bells && story.sbells.size >= SB_TOTAL) achUnlock('bells');
  if (m && m.rc) {
    // Careful Driver: over the finish line without a crash and without scraping a wall
    if (!A.careful && m.phase === 'finish' && !m.cr && !m.scraped) achUnlock('careful');
    // 100 Sachen 80 (was "Michael Schumacher"): 15 seconds of boost in one go, without a crash or a wall scrape in between (only on a drive after the ending)
    const boosting = m.phase === 'race' && (down('up') || down('jump') || down('sprint'));
    const bump = (m.cr || 0) !== achCr || m.scrapeT > 0; achCr = m.cr || 0;
    achBoost = boosting && !bump ? achBoost + dt : 0;
    if (!A.schumi && story.stage >= 12 && achBoost >= 15) achUnlock('schumi');
  } else { achBoost = 0; achCr = 0; }
  // You won the loudness war: all 32 steps on, exported
  if (!A.loud && daw.busy && daw.grid.length === 4 && daw.grid.every(row => row.length === 8 && row.every(Boolean))) achUnlock('loud');
}

/* ---------- the achievements screen, opened from the menu (like the developer screen) ---------- */
function achRender() {
  const dev = !$('mdev').hidden, shown = ACH.filter(a => story.ach[a.k] || dev), list = $('machl');
  $('machb').hidden = !shown.length; // the menu button only exists once something is found (or in developer mode)
  list.textContent = '';
  shown.forEach(a => {
    const li = document.createElement('li'); if (!story.ach[a.k]) li.className = 'miss';
    const s = document.createElement('span'); s.textContent = tr(a.n);
    li.append(achIcon(a.k), s); list.appendChild(li);
  });
}
function setAch(open) {
  $('ap').hidden = !open;
  if (open) { achRender(); $('mp').hidden = true; focusSoon($('aback')); }
  else if (menuOpen) { $('mp').hidden = false; focusSoon($('machb')); }
}
$('machb').addEventListener('click', () => setAch(true));
$('aback').addEventListener('click', () => setAch(false));
$('ap').addEventListener('click', e => { if (e.target === $('ap')) setAch(false); });
window.addEventListener('keydown', e => { if (e.code === 'Escape' && !$('ap').hidden) { e.preventDefault(); e.stopImmediatePropagation(); setAch(false); } }, true);
/* ==========================================================================================
   ARCADE: "Stapel 21", the falling-blocks game that used to be the station level, now in the arcade machine.
   Close to the original: 10x20 board, the 7 classic pieces from a shuffled bag, a NEXT preview, a level up every
   10 lines with rising speed, classic scoring (40 / 100 / 300 / 1200 x (level + 1)), soft drop 1 point per row,
   hard drop 2 per row. Score instead of the old climb. Named "Stapel 21" (a nod to Stuttgart 21, and the
   "Tetris" name is a trademark).
   Controls: LEFT/RIGHT move (held: repeat), UP turn, B (SHIFT/X) turn the other way, DOWN soft drop, A (SPACE/ENTER) hard drop.
   Runs on the arcade screen (192x144) through the ARCADE_GAMES interface in part_j.js.
   ========================================================================================== */

onMenuOpen(achRender);

export { achTick };
