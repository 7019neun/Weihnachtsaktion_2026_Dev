/* Developer menu: jump straight to any point of the story (#dev, five taps on the menu title, or +), and the Konami code. */
import { $, T } from '../engine/canvas.js';
import { CODES } from '../engine/input.js';
import { pads, touchHooks } from '../engine/touch.js';
import { PERCH_Y, SLOT_X } from '../scenes/garden/sprites.js';
import { tr } from '../engine/i18n.js';
import { maps, setQSig, story } from '../game/state.js';
import { p, setCamFocus } from '../game/player.js';
import { menuOpen, setMenu } from '../game/ui/menu.js';
import { allHens } from '../game/hens.js';
import { dlg } from '../game/dialog.js';
import { enyaq, train } from '../scenes/garden/map.js';
import { enterMap } from '../game/world.js';
import { SPAWN, SRC, recCount } from '../game/places.js';
import { showFinisher } from '../game/ui/finisher.js';
import { startHomeCut } from '../scenes/cutscenes/home.js';
import { setOv } from '../game/ui/overlays.js';
import { setGate, startMeeting } from '../game/interact.js';
import { daw, openDaw } from '../scenes/studio/daw.js';
import { rcStart } from '../scenes/race/race.js';
import { setQuestDirty } from '../game/recording.js';
import { invSync } from '../scenes/garage/garage.js';
import { travelMap } from '../game/travel-map.js';
import { startIntro, startOutro } from '../scenes/cutscenes/intro.js';
import { startGroupPhoto } from '../scenes/photo/group-photo.js'; // (Dec 16) only reachable from here for now
import './audio-dev.js'; // the Audio section: engine state, audio scene, layers, mixer
import './perf-monitor.js'; // the Performance section and overlay: frame times, CPU, memory, loading times, audio metrics
import './fx-dev.js'; // (Dec 16) the Fog & smoke section: the garden's GPU fog and smoke, how strong

/* ---------- developer menu: jump straight to a level (tap the menu title 5 times, press + or open the page with #dev) ---------- */
const DEV_ITEMS = [
  { g: { en: 'Story', de: 'Story' } },
  { k: 'intro', n: { en: 'Intro: the phone call', de: 'Intro: der Anruf' } },
  { k: 'outro', n: { en: 'Outro: Ari calls Santa', de: 'Outro: Ari ruft Santa an' } },
  { k: 'g0', n: { en: 'Garden: very start', de: 'Garten: ganz am Anfang' } },
  { k: 'hens', n: { en: 'Garden: hen hunt (4/7 home)', de: 'Garten: Hühnersuche (4/7 daheim)' } },
  { k: 'homeall', n: { en: 'Garden: all hens home', de: 'Garten: alle Hühner daheim' } },
  { k: 'meeting', n: { en: 'Office: the meeting starts', de: 'Büro: Besprechung beginnt' } },
  { k: 'map', n: { en: 'Map, no sounds recorded yet', de: 'Karte, noch keine Klänge' } },
  { g: { en: 'Missions: start', de: 'Missionen: Start' } },
  { k: 'church', n: { en: 'Church (rose window)', de: 'Kirche (Rosenfenster)' } },
  { k: 'market', n: { en: 'Christmas market (jump and run)', de: 'Weihnachtsmarkt (Jump and Run)' } },
  { k: 'station', n: { en: 'Stuttgart Hbf (maze)', de: 'Hauptbahnhof (Labyrinth)' } },
  { k: 'forest', n: { en: 'Forest (tree climb)', de: 'Wald (Baumklettern)' } },
  { g: { en: 'Missions: end (sound recorded)', de: 'Missionen: Ende (Klang aufgenommen)' } },
  { k: 'end-church', n: { en: 'Church done', de: 'Kirche geschafft' } },
  { k: 'end-market', n: { en: 'Market done', de: 'Markt geschafft' } },
  { k: 'end-station', n: { en: 'Station done', de: 'Bahnhof geschafft' } },
  { k: 'end-forest', n: { en: 'Forest done', de: 'Wald geschafft' } },
  { g: { en: 'Finale', de: 'Finale' } },
  { k: 'all4', n: { en: 'All 4 sounds, Ari calls', de: 'Alle 4 Klänge, Ari ruft an' } },
  { k: 'race', n: { en: 'Race back to the office', de: 'Rennen zurück ins Büro' } },
  { k: 'homecut', n: { en: 'Race end: arriving home', de: 'Rennende: Ankunft zu Hause' } },
  { k: 'studio', n: { en: 'Studio', de: 'Studio' } },
  { k: 'daw', n: { en: 'Studio: DAW open', de: 'Studio: DAW offen' } },
  { k: 'after', n: { en: 'Office: after the jingle', de: 'Büro: nach dem Jingle' } },
  { k: 'ending', n: { en: 'Garden: the ending', de: 'Garten: das Ende' } },
  { k: 'free', n: { en: 'Garden: after the ending', de: 'Garten: nach dem Ende' } },
  { k: 'garage', n: { en: 'Garage (after the ending, with key)', de: 'Garage (nach dem Ende, mit Schlüssel)' } },
  { g: { en: 'Extras', de: 'Extras' } },
  { k: 'group-photo', n: { en: 'Group photo', de: 'Gruppenfoto' } },
  { k: 'group-photo-full', n: { en: 'Group photo (full view)', de: 'Gruppenfoto (ganzer Bildschirm)' } },
];
(() => { const L = $('dlist'); for (const it of DEV_ITEMS) { if (it.g) { const h = document.createElement('div'); h.className = 'dh'; h.dataset.g = '1'; L.appendChild(h); } else { const b = document.createElement('button'); b.type = 'button'; b.className = 'mb'; b.dataset.dev = it.k; L.appendChild(b); } } })();
const HEN0 = allHens().map(h => ({ id: h.id, x: h.x, y: h.y, st: h.st, slot: h.slot, dir: h.dir, petted: h.petted }));
function devUnlock() { $('mdev').hidden = false; }
function devLabels() {
  const kids = $('dlist').children; let i = 0;
  for (const it of DEV_ITEMS) { const el = kids[i++]; el.textContent = tr(it.g || it.n); }
}
function setDev(open) {
  $('dp').hidden = !open; if (open) { $('mp').hidden = true; $('dpt').textContent = tr({ en: 'Developer', de: 'Entwickler' }); $('dback').textContent = tr({ en: 'Back', de: 'Zurück' }); devLabels(); try { document.querySelector('#dp [data-dev]').focus(); } catch (x) {} }
  else if (menuOpen) $('mp').hidden = false;
}
const DEV_HOME = { x: 11 * T, y: 29 * T + 8, dir: 'l' };
function devHens(allHome) {
  const hs = allHens();
  for (const h of hs) { const o = HEN0.find(q => q.id === h.id); Object.assign(h, { x: o.x, y: o.y, st: o.st, slot: o.slot, dir: o.dir, petted: o.petted, caught: false, lift: 0, tx: null, ty: null, hop: null, react: 0, flee: 0, freeze: 0, fcd: 0 }); }
  if (allHome) { let k = 4; for (const h of hs) if (h.st === 'loose') { Object.assign(h, { st: 'perched', slot: k, x: SLOT_X[k], y: PERCH_Y, dir: k % 2 ? 'r' : 'l', petted: true }); k++; } }
}
function devReset(stage, rec, home) {
  $('dp').hidden = true; setMenu(false);
  if (dlg.open) { dlg.open = false; dlg.lines = []; dlg.done = null; $('dlg').hidden = true; }
  try { travelMap.close(); } catch (e) {} $('endc').hidden = true; $('dawov').hidden = true; setOv(null); daw.busy = false;
  story.meet = false; story.busy = false; story.recording = null; story.callT = 0; story.callT2 = 0; travelMap.cancelOpen(); story.fin = null; story.end = null; story.afterDone = false; $('rec').hidden = true;
  if (story.fadeDir !== 0) { story.fadeDir = 0; story.fade = 0; story.fadeCb = null; }
  if (story.cut) { story.cut = null; setCamFocus(null); if (enyaq) enyaq.x = 12 * T + 3; p.hide = false; }
  if (stage < 12) { story.garageKey = false; story.garageOpened = false; } invSync();
  if (stage > 0 && story.arr.phase < 8) { story.arr.phase = 8; if (train) train.hidden = true; p.hide = false; } // dev jumps skip the train arrival
  story.started = true; story.stage = stage; story.mg = story.mg && stage === 7 ? story.mg : null;
  setGate(stage >= 2); devHens(!!home);
  if (rec === 'none') story.rec = { church: false, market: false, forest: false, station: { ticket: false, flap: false, drill: false } };
  else if (rec === 'all') story.rec = { church: true, market: true, forest: true, station: { ticket: true, flap: true, drill: true } };
  story.gloom = stage >= 12 ? 0 : 1; story.rainbow = 0;

  setQSig('#');
}
function devEnter(name, spawn, after) {
  story.fadeDir = 1;
  story.fadeCb = () => { story.mg = null; enterMap(name, spawn); if (after) after(); };
}
function devGo(k) {
  const lv = { church: 1, market: 1, station: 1, forest: 1 };
  if (lv[k]) { devReset(7, 'keep', true); travelMap.goTo(k); return; }
  if (k === 'outro') { devReset(10, 'all', true); startOutro(); return; }
  if (k === 'intro') { devReset(0, 'none', false); story.introDone = false; devEnter('garden', maps.garden.start, () => startIntro()); return; }
  if (k === 'g0') { devReset(0, 'none', false); devEnter('garden', maps.garden.start); }
  else if (k === 'hens') { devReset(4, 'none', false); devEnter('garden', DEV_HOME); }
  else if (k === 'homeall') { devReset(6, 'none', true); devEnter('garden', DEV_HOME); }
  else if (k === 'meeting') { devReset(6, 'none', true); devEnter('office', maps.office.start, () => startMeeting()); }
  else if (k === 'map') { devReset(7, 'none', true); devEnter('garden', DEV_HOME, () => setTimeout(() => travelMap.open(), 450)); }
  else if (k.startsWith('end-')) {
    const id = k.slice(4); devReset(7, 'keep', true);
    if (id === 'station') story.rec.station = { ticket: true, flap: true, drill: true }; else story.rec[id] = true;
    const n = recCount(); setQuestDirty();
    // (Dec 10) the quest finisher first, as after a real recording (game/ui/finisher.js)
    const got = { church: SRC.rope.got, market: SRC.trumpet.got, station: SRC.hbf.got, forest: SRC.bird.got }[id];
    devEnter('garden', DEV_HOME, () => setTimeout(() => showFinisher(id, got, () => { if (n >= 4) { story.busy = true; story.callT = 1.0; } else travelMap.openIn(0.05); }), 450));
  }
  else if (k === 'all4') { devReset(7, 'all', true); devEnter('garden', DEV_HOME, () => { story.busy = true; story.callT = 1.0; }); }
  else if (k === 'race') { devReset(8.5, 'all', true); story.fadeDir = 1; story.fadeCb = () => { story.mg = null; rcStart(); }; }
  else if (k === 'homecut') { devReset(8.5, 'all', true); story.fadeDir = 1; story.fadeCb = () => { story.mg = null; startHomeCut(); }; }
  else if (k === 'studio') { devReset(9, 'all', true); devEnter('studio', SPAWN.studio); }
  else if (k === 'daw') { devReset(9, 'all', true); devEnter('studio', SPAWN.studio, () => setTimeout(openDaw, 600)); }
  else if (k === 'after') { devReset(10, 'all', true); devEnter('office', maps.office.start); }
  else if (k === 'ending') { devReset(10.5, 'all', true); devEnter('garden', DEV_HOME); }
  else if (k === 'free') { devReset(12, 'all', true); devEnter('garden', DEV_HOME); }
  else if (k === 'group-photo-full') { devReset(12, 'all', true); story.fadeDir = 1; story.fadeCb = () => { story.mg = null; enterMap('garden', DEV_HOME); startGroupPhoto(() => enterMap('garden', DEV_HOME), { full: true }); }; } // (Dec 17) no border, as wide as the screen
  else if (k === 'group-photo') { devReset(12, 'all', true); story.fadeDir = 1; story.fadeCb = () => { story.mg = null; enterMap('garden', DEV_HOME); startGroupPhoto(() => enterMap('garden', DEV_HOME)); }; } // ENTER: back to the garden
  else if (k === 'garage') { devReset(12, 'all', true); story.garageKey = true; invSync(); devEnter('garage', SPAWN.garage); }
}
$('mdev').textContent = 'Developer'; $('mdev').addEventListener('click', () => setDev(true));
$('dback').addEventListener('click', () => setDev(false));
document.querySelectorAll('#dp [data-dev]').forEach(b => b.addEventListener('click', () => devGo(b.dataset.dev)));
$('dp').addEventListener('click', e => { if (e.target === $('dp')) setDev(false); });
{ let taps = 0, last = 0; $('mt').addEventListener('click', () => { const n = performance.now(); taps = n - last < 1500 ? taps + 1 : 1; last = n; if (taps >= 5) { taps = 0; devUnlock(); } }); }
window.addEventListener('keydown', e => { if ((e.key === '+' || e.code === 'NumpadAdd') && !e.repeat && story.started && !e.ctrlKey && !e.metaKey) { e.preventDefault(); devUnlock(); if (!$('dp').hidden) { $('dp').hidden = true; setMenu(false); } else { if (!menuOpen) setMenu(true); setDev(true); } } });
try { if (/[#&]dev\b/.test(location.hash)) devUnlock(); } catch (x) {}
/* the developer menu on phones too: the Konami code  up up down down left right left right JUMP ENTER  (touch buttons or keyboard) */
let konamiLast = [];
function konamiStep(k) {
  if (!story.started) return;
  konamiLast.push(k); if (konamiLast.length > 10) konamiLast.shift();
  if (konamiLast.join(',') === 'up,up,down,down,left,right,left,right,jump,use') { konamiLast = []; devUnlock(); setTimeout(() => { if (!menuOpen) setMenu(true); setDev(true); }, 250); } // after the key or tap, so ENTER does not click the first entry
}
window.addEventListener('keydown', e => { const k = CODES[e.code]; if (k && !e.repeat) konamiStep(k); }, true);
pads.forEach(b => b.addEventListener('pointerdown', () => konamiStep(b.dataset.k)));
touchHooks.stickDir = konamiStep;

export { devUnlock };
