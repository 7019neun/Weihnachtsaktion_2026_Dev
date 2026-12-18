/* Usage counter (Dec 18): tells the server that a play started (Start tapped) and that it reached the end card, nothing
   else: two anonymous +1s (api/count.php in the website's folder adds them up per day, in api/counts.json on the server). Nothing is stored on or read from the
   device for it (no cookie, no localStorage, no id), so "once" below means once per page load: a reload counts again.
   Not counted: automated tests, local addresses and file://, the developer menu's #dev, and #notrack in the URL. */
import { onGameStart } from './ui/overlays.js';

const ENDPOINT = new URL('../../api/count.php', location.href).href; // the game is at <site>/game/dist/, the counter at <site>/api/
const local = location.protocol === 'file:' || /^(localhost$|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[)|\.local$/.test(location.hostname);
const OFF = !!navigator.webdriver || local || /[#&](dev|notrack)\b/.test(location.hash);
const sent = new Set();

function countUsage(ev) {
  if (OFF || sent.has(ev)) return;
  sent.add(ev);
  try {
    if (navigator.sendBeacon && navigator.sendBeacon(ENDPOINT, ev)) return;
    fetch(ENDPOINT, { method: 'POST', body: ev, keepalive: true }).catch(() => {});
  } catch (e) {}
}

onGameStart(() => countUsage('start'));

export { countUsage };
