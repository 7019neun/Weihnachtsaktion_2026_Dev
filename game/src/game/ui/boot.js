/* The start screen and the "loading music" badge.
   Start screen: shown over the title screen while the title's music loads (the manifest, then the title soundtrack),
   then "Start". The tap / key that closes it also unlocks audio, which browsers allow only after a user gesture,
   so the title music starts at once. After BOOT_MAX_MS "Start" appears anyway (the music joins when it is there).
   Skipped in automated tests (navigator.webdriver) and with #noboot in the URL.
   Badge: when a scene's audio takes longer than BADGE_AFTER_MS to load, a small chip says so until it is there. */
import { $ } from '../../engine/canvas.js';
import { acx } from '../../engine/audio/context.js';
import { gameAudio } from '../../engine/audio/audio.js';
import { wageStatus } from '../../engine/audio/wage-backend.js';
import { UI } from '../../data/texts.js';
import { perfEvent } from '../../engine/perf.js';

Object.assign(UI.en, { bStart: 'Start', bLoad: 'Loading music …', bHint: 'Sound on!', aLoad: 'Loading music …' });
Object.assign(UI.de, { bStart: 'Start', bLoad: 'Musik wird geladen …', bHint: 'Ton an!', aLoad: 'Musik wird geladen …' });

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
let open = !!boot && !navigator.webdriver && !/(^|[#&])noboot\b/.test(location.hash);
let ready = false;
if (boot) boot.hidden = !open;

function start() {
  if (!open || !ready) return;
  open = false; boot.hidden = true;
  perfEvent('boot', 'start tapped', performance.now());
  const c = acx(); if (c && c.state !== 'running' && c.resume) c.resume().catch(() => {});
  const play = $('tplay'); if (play && !$('title').hidden) setTimeout(() => { try { play.focus(); } catch (e) {} }, 0);
}
function setReady() {
  if (ready) return; ready = true;
  perfEvent('boot', 'start screen ready', performance.now(), { waitedMs: Math.round(performance.now() - t0) });
  boot.classList.add('ready');
  $('bootgo').hidden = false;
  setTimeout(() => { try { $('bootgo').focus(); } catch (e) {} }, 0);
}
if (boot) {
  boot.addEventListener('click', start);
  // while it is open it gets every key (the title screen below already has "Play" focused)
  window.addEventListener('keydown', e => {
    if (!open) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (!e.repeat && (e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter')) start();
  }, true);
}

const badge = $('aload');
setInterval(() => {
  if (open && !ready && (audioReady() || performance.now() - t0 > BOOT_MAX_MS)) setReady();
  if (!badge) return;
  const d = dev(), show = !open && !!d && d.loadingFor > BADGE_AFTER_MS;
  if (badge.hidden === show) badge.hidden = !show;
}, POLL_MS);

export { audioReady };
