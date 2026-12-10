/* The game's travel map: the one TravelMap instance every scene uses (import { travelMap }).
   Here it gets its picture (Stuttgart with the four places and the office), the places, which sounds are recorded,
   and what travelling means: a place with a mission starts it, any other place is entered with a fade. */
import { $ } from '../engine/canvas.js';
import { setPrev } from '../engine/clock.js';
import { px, r } from '../engine/gfx.js';
import { pixText } from '../engine/pixelfont.js';
import { cur, hash2, vnoise } from '../engine/tilemap.js';
import { TravelMap } from '../engine/travel-map.js';
import { pixIcon } from '../sprites/icons.js';
import { tr } from '../engine/i18n.js';
import { story } from './state.js';
import { startMission } from './minigames.js';
import { sfx, tone } from '../engine/audio/synth.js';
import { ovOpen, p } from './player.js';
import { dlg } from './dialog.js';
import { changeMap, enterMap } from './world.js';
import { PLACES, SPAWN, recCount, recDone } from './places.js';
import { focusSoon, onOverlayEscape, setOv } from './ui/overlays.js';

/* ---------- the picture: snow and parks, the Neckar, roads between the places, houses, the forest, the office ---------- */
function pline(g, x0, y0, x1, y1, col, w) { const dx = x1 - x0, dy = y1 - y0, n = Math.max(Math.abs(dx), Math.abs(dy)); for (let i = 0; i <= n; i++) r(g, Math.round(x0 + dx * i / n), Math.round(y0 + dy * i / n), w, w, col); }
function drawStuttgart(g, W, H, places) {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const n = vnoise(x / 20 + 5, y / 16 + 2) * 0.65 + vnoise(x / 7, y / 6 + 9) * 0.35; let col = '#e6eef6'; if (n > 0.62) col = '#bcd9bd'; else if (n > 0.5) col = '#d3e6d0'; else if (hash2(x, y) > 0.985) col = '#ffffff'; px(g, x, y, col); }
  for (let x = 0; x < W; x++) { const cy = Math.round(78 + 11 * Math.sin(x / 26 + 0.6) - x * 0.24); r(g, x, cy - 3, 1, 7, '#ffffff'); r(g, x, cy - 2, 1, 5, '#7fb8d8'); r(g, x, cy - 2, 1, 1, '#a6d3ea'); }
  const P = {}; places.forEach(pl => { P[pl.k] = pl; }); const KE = { x: 160, y: 88 };
  [[P.church, P.market], [P.market, P.station], [P.market, P.forest], [P.market, KE]].forEach(([a, b]) => { pline(g, a.x, a.y + 1, b.x, b.y + 1, '#b9aa98', 2); pline(g, a.x, a.y, b.x, b.y, '#f6ecd9', 2); });
  for (let i = 0; i < 46; i++) { const hx = 8 + hash2(i, 3) * 176, hy = 8 + hash2(i, 9) * 98; const dm = Math.min(...places.map(pl => Math.hypot(pl.x - hx, pl.y - hy))); if (dm > 36 || dm < 11) continue; if (P.forest && Math.hypot(P.forest.x - hx, P.forest.y - hy) < 30) continue; r(g, hx, hy, 5, 4, hash2(i, 1) > 0.5 ? '#f2d9b8' : '#e8c0b8'); r(g, hx, hy - 1, 5, 1, '#b4604f'); }
  for (let i = 0; i < 26; i++) { const tx = P.forest.x - 24 + hash2(i, 5) * 48, ty = P.forest.y - 16 + hash2(i, 6) * 30; if (Math.hypot(tx - P.forest.x, ty - P.forest.y) < 12) continue; r(g, tx + 2, ty + 5, 1, 2, '#8a6150'); r(g, tx + 1, ty + 3, 3, 2, '#3b6354'); r(g, tx + 2, ty + 1, 1, 2, '#4d7a65'); r(g, tx, ty + 4, 5, 1, '#4d7a65'); }
  r(g, KE.x - 4, KE.y - 4, 9, 9, '#c4565f'); r(g, KE.x - 3, KE.y - 3, 7, 7, '#fff6e6'); pixText(g, KE.x - 3, KE.y - 2, 'KE', '#c4565f');
  r(g, 170, 100, 1, 8, '#3a2a3c'); r(g, 168, 102, 5, 1, '#3a2a3c'); pixText(g, 169, 94, 'N', '#3a2a3c');
  g.strokeStyle = '#3a2a3c'; g.strokeRect(0.5, 0.5, W - 1, H - 1);
}

/* ---------- travelling: a mission starts, or the place is entered with a fade ---------- */
/* menu > Map (Dec 9): the map is a page of the menu. Closing it goes back to the menu; travelling does not. */
let returnTo = null, travelled = false;
/* (Dec 10) after the end card the places can be played again from the map. Where the player set off from (garden, office, …)
   is kept, so that closing the map after a replayed place (it opens by itself when the sound is done) brings them home. */
let home = null;
function openFromMenu(back) { returnTo = back; travelled = false; travelMap.open(); if (!travelMap.isOpen) { returnTo = null; back(); } }
function travel(k) {
  travelled = true; returnTo = null;
  if (!story.mg && cur) home = { name: cur.name, x: p.x, y: p.y, dir: p.dir };
  if (startMission(k)) return; // the place's mission (rose window, jump and run, …), see game/minigames.js
  if (cur.name === k && !story.mg) return;
  sfx('missionStart');
  if (story.mg) { story.fadeDir = 1; story.fadeCb = () => { story.mg = null; enterMap(k, SPAWN[k]); }; return; }
  changeMap(k, SPAWN[k]);
}

const travelMap = new TravelMap({
  el: { root: $('mapov'), canvas: $('mapcv'), body: $('mapbody'), go: $('mapgo'), close: $('mapx'), counter: $('mapn'), hint: $('maphint') },
  places: () => PLACES,
  drawArt: drawStuttgart,
  icon: pixIcon,
  travel,
  isDone: recDone,
  isHere: k => story.place === k,
  canOpen: () => !ovOpen && story.fadeDir === 0,
  available: () => story.stage === 7 || story.stage >= 12,                         // between the missions, and after the end card (Dec 10)
  busy: () => !!(story.recording || dlg.open || ovOpen || story.fadeDir !== 0),
  label: tr,
  counterText: () => tr({ en: 'Sounds', de: 'Klänge' }) + ' ' + recCount() + '/4',
  hintText: () => tr({ en: 'Choose a place. You can visit them in any order.', de: 'Wähle einen Ort. Du kannst sie in beliebiger Reihenfolge besuchen.' }),
  goText: k => 'ENTER · ' + (k ? tr(PLACES.find(x => x.k === k).n) : tr({ en: 'Choose a place', de: 'Wähle einen Ort' })),
  onOpen: () => { travelled = false; setOv('map'); },
  onClose: () => {
    setOv(null); setPrev(performance.now());
    const back = returnTo; returnTo = null;
    if (back) setTimeout(() => { if (!travelled) back(); }, 0);   // (goTo closes first, then travels: wait for that)
    else setTimeout(() => { // after the end card: closed over a finished place (not from the menu) -> back home
      if (travelled || story.stage < 12 || !story.mg || story.recording || !home || story.fadeDir !== 0) return;
      const h = home; story.fadeDir = 1; story.fadeCb = () => { story.mg = null; enterMap(h.name, { x: h.x, y: h.y, dir: h.dir }); };
    }, 0);
  },
  focus: focusSoon,
});
onOverlayEscape('map', () => travelMap.close());
export { openFromMenu };

export { travelMap };
