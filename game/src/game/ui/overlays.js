/* Overlays (title screen, map, studio, end card, …): which one is open, ESC on an overlay, focus, the title screen and starting the game. */
import { $ } from '../../engine/canvas.js';
import { setPrev } from '../../engine/clock.js';
import { HEN } from '../../sprites/story.js';
import { kfLogoCanvas } from '../../sprites/logo.js';
import { KB, TC, setUseEdge } from '../../engine/input.js';
import { syncPads } from '../../engine/touch.js';
import { NOTE_COL } from '../../scenes/garden/sprites.js';
import { story } from '../state.js';
import { tone } from '../../engine/audio/synth.js';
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
  if (ovKind === 'title') { if (!$('thelp').hidden) showHelp(false); return true; }
  if (ovKind === 'end') return true;
  if (OV_ESC[ovKind]) { OV_ESC[ovKind](); return true; } // map, studio, arcade, scoreboard
  return false;
}
function focusSoon(el) { setTimeout(() => { try { el.focus(); } catch (e) {} }, 0); }

/* title screen */
function drawTitleHen() {
  const c = $('thc'), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.clearRect(0, 0, 40, 30);
  g.drawImage(HEN.r[0], 22, 14); g.drawImage(HEN.l[0], 4, 14);
  const hat = (x, y, flip) => { const f = flip ? -1 : 1, X = (dx, w) => flip ? x - dx - w + 1 : x + dx; g.fillStyle = '#d4333f'; g.fillRect(X(0, 4), y + 1, 4, 2); g.fillRect(X(1, 3), y, 3, 1); g.fillRect(X(3, 3), y + 1, 3, 1); g.fillStyle = '#fff6e6'; g.fillRect(X(-1, 6), y + 3, 6, 1); g.fillRect(X(5, 2), y + 1, 2, 2); };
  hat(5, 13, false); hat(32, 13, true);
  g.fillStyle = '#fff6e6'; for (let i = 0; i < 7; i++) { g.fillStyle = NOTE_COL[i]; g.fillRect(8 + i * 3 + (i > 3 ? 0 : 0), 8, 2, 2); }
}
function showHelp(on) { $('tmain').hidden = on; $('thelp').hidden = !on; focusSoon(on ? $('tplay2') : $('thow')); }
function showTitle() {
  document.body.classList.add('intitle'); $('title').hidden = false; setOv('title'); drawTitleHen();
  const sn = $('snow'); if (!sn.children.length) for (let i = 0; i < 36; i++) { const f = document.createElement('i'); f.style.left = (i * 97 % 100) + '%'; f.style.animationDuration = (6 + (i * 7) % 9) + 's'; f.style.animationDelay = '-' + ((i * 5) % 11) + 's'; f.style.width = f.style.height = (2 + (i % 3) * 2) + 'px'; sn.appendChild(f); }
  focusSoon($('tplay'));
}
const START_HOOKS = []; // things that start with Play (the intro cutscene: scenes/cutscenes/intro.js)
function onGameStart(fn) { START_HOOKS.push(fn); }
let runT0 = 0, runTime = null; // how long it took to save Christmas: from Play to the end card (Nov 10)
function startGame() {
  if (!runT0) runT0 = performance.now();
  acx(); document.body.classList.remove('intitle'); $('title').hidden = true; setOv(null); story.started = true; setPrev(performance.now());
  tone(523.25, 0.12, 'triangle', 0.06); tone(659.25, 0.12, 'triangle', 0.06, 0.1); tone(783.99, 0.2, 'triangle', 0.06, 0.2);
  START_HOOKS.forEach(fn => fn());
}

// the Klangerfinder mark on the title screen and as the signature on the end card
kfLogoCanvas($('tlogo'), 32, 16, '#fff6e6'); kfLogoCanvas($('elogo'), 32, 16, '#3a2a3c'); // the wider updated mark (about 2:1)
function setRunTime(v) { runTime = v; return v; }

export { escOverlay, focusSoon, onGameStart, onOverlayEscape, runT0, runTime, setOv, setRunTime, showHelp, showTitle, startGame };
