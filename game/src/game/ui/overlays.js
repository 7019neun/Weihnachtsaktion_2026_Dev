/* Overlays (start screen, map, studio, end card, …): which one is open, ESC on an overlay, focus, the start screen and starting the game. */
import { $ } from '../../engine/canvas.js';
import { setPrev } from '../../engine/clock.js';
import { kfLogoCanvas } from '../../sprites/logo.js';
import { KB, TC, setUseEdge } from '../../engine/input.js';
import { syncPads } from '../../engine/touch.js';
import { story } from '../state.js';
import { tone, uiTone } from '../../engine/audio/synth.js';
import { acx } from '../../engine/audio/context.js';
import { setOvOpen } from '../player.js';
import { menuOpen } from './menu.js';

/* ---------- overlays ---------- */
let ovKind = null;
const OV_ESC = {}; // ESC on an overlay: what closes it (each overlay registers itself)
function onOverlayEscape(kind, fn) { OV_ESC[kind] = fn; }
function setOv(kind) {
  ovKind = kind; setOvOpen(!!kind);
  if (kind) { for (const k in KB) KB[k] = false; for (const k in TC) TC[k] = false; syncPads(); setUseEdge(false); }
}
function escOverlay() {
  if (menuOpen) return false;
  if (ovKind === 'title') return true; // the start screen: nothing to close
  if (ovKind === 'end') return true;
  if (OV_ESC[ovKind]) { OV_ESC[ovKind](); return true; } // map, studio, arcade, scoreboard
  return false;
}
function focusSoon(el) { setTimeout(() => { try { el.focus(); } catch (e) {} }, 0); }

/* the start screen (its buttons and loading: ui/boot.js) */
function showStart() {
  document.body.classList.add('intitle'); setOv('title'); // its background: ui/start-pattern.js
}
const START_HOOKS = []; // things that start with Play (the intro cutscene: scenes/cutscenes/intro.js)
function onGameStart(fn) { START_HOOKS.push(fn); }
let runT0 = 0, runTime = null; // how long it took to save Christmas: from Play to the end card (Nov 10)
function startGame() {
  if (!runT0) runT0 = performance.now();
  acx(); document.body.classList.remove('intitle'); $('boot').hidden = true; setOv(null); story.started = true; setPrev(performance.now());
  uiTone(523.25, 0.12, 'triangle', 0.06); uiTone(659.25, 0.12, 'triangle', 0.06, 0.1); uiTone(783.99, 0.2, 'triangle', 0.06, 0.2); // the Play chime (UI bus)
  START_HOOKS.forEach(fn => fn());
}

// the Klangerfinder mark as the signature on the end card
kfLogoCanvas($('elogo'), 32, 16, '#3a2a3c'); // the wider updated mark (about 2:1)
function setRunTime(v) { runTime = v; return v; }

export { escOverlay, focusSoon, onGameStart, onOverlayEscape, runT0, runTime, setOv, setRunTime, showStart, startGame };
