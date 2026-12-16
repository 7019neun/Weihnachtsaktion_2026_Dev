/* The start screen and the "loading music" badge.
   Start screen (Dec 9: the only screen before the game, the title screen is gone): title, the language switch
   (German by default) and, once the title's music has loaded (the manifest, then the title soundtrack), "Start".
   The tap / key on Start unlocks audio, which browsers allow only after a user gesture, and starts the game: the intro
   cutscene (scenes/cutscenes/intro.js). After BOOT_MAX_MS "Start" appears anyway (the music joins when it is there).
   In automated tests (navigator.webdriver) and with #noboot in the URL, Start is there at once.
   Badge: when a scene's audio takes longer than BADGE_AFTER_MS to load, a small chip says so until it is there. */
import { $ } from '../../engine/canvas.js';
import { acx } from '../../engine/audio/context.js';
import { gameAudio } from '../../engine/audio/audio.js';
import { wageStatus } from '../../engine/audio/wage-backend.js';
import { UI } from '../../data/texts.js';
import { perfEvent } from '../../engine/perf.js';
import { startGame } from './overlays.js';
import { drawStartPattern } from './start-pattern.js';

Object.assign(UI.en, { bStart: 'Start', bLoad: 'Loading music …', bHint: 'Sound on!', aLoad: 'Loading music …' });
Object.assign(UI.de, { bStart: 'Start', bLoad: 'Musik wird geladen …', bHint: 'Ton an!', aLoad: 'Musik wird geladen …' });
// the start screen's title and subtitle, broken the same way in both languages (shown with white-space: pre-line)
Object.assign(UI.en, { bTitle: 'Santa needs\nyour help', bSub: 'A Klangerfinder\nChristmas adventure' });
Object.assign(UI.de, { bTitle: 'Santa braucht\ndeine Hilfe', bSub: 'Ein Klangerfinder-\nWeihnachtsabenteuer' });

const BOOT_MAX_MS = 8000, BADGE_AFTER_MS = 1200, POLL_MS = 150;
const t0 = performance.now();
const dev = () => (gameAudio.backend && gameAudio.backend.dev) || null;

/* the title (or whatever the game asked for first) is loaded, or there is no engine to wait for */
function audioReady() {
  if (wageStatus.state === 'off' || wageStatus.state === 'failed') return true;
  const d = dev();
  return !!(d && wageStatus.state === 'on' && d.requested !== null && !d.loading);
}

const boot = $('boot');
const quick = navigator.webdriver || /(^|[#&])noboot\b/.test(location.hash); // tests, #noboot: no waiting for the music
let open = !!boot;
let ready = false;

function start() {
  if (!open || !ready) return;
  open = false;
  perfEvent('boot', 'start tapped', performance.now());
  const c = acx(); if (c && c.state !== 'running' && c.resume) c.resume().catch(() => {});
  startGame(); // hides the start screen, the intro cutscene begins
}
function setReady() {
  if (ready) return; ready = true;
  perfEvent('boot', 'start screen ready', performance.now(), { waitedMs: Math.round(performance.now() - t0) });
  boot.classList.add('ready');
  $('tplay').hidden = false; drawStartPattern(); // the text block grew: the pattern makes room
  setTimeout(() => { try { $('tplay').focus(); } catch (e) {} }, 0);
}
if (boot) {
  $('tplay').addEventListener('click', start);
  // while it is open it gets every key: ENTER / SPACE press the focused button (Start or the language), TAB moves between them
  window.addEventListener('keydown', e => {
    if (!open || e.code === 'Tab') return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (/^Arrow/.test(e.code) && !e.repeat) { ($(document.activeElement === $('tplay') ? 'tlang' : 'tplay')).focus({ focusVisible: true }); return; } /* the arrows (or a controller's D-pad) move between Start and the language */
    if (e.repeat || !(e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter')) return;
    if (document.activeElement === $('tlang')) $('tlang').click(); else start();
  }, true);
  if (quick) setReady();
}

const badge = $('aload');
setInterval(() => {
  if (open && !ready && (audioReady() || performance.now() - t0 > BOOT_MAX_MS)) setReady();
  if (!badge) return;
  const d = dev(), show = !open && !!d && d.loadingFor > BADGE_AFTER_MS;
  if (badge.hidden === show) badge.hidden = !show;
}, POLL_MS);

export { audioReady };
