/* The ending: after the jingle, the end card and the nudge towards the hammock. */
import { $, T } from '../../engine/canvas.js';
import { lang } from '../../engine/i18n.js';
import { SCENES } from '../../data/dialogue.js';
import { setQSig, story } from '../state.js';
import { thinkShow } from '../hud.js';
import { ovOpen, p } from '../player.js';
import { say } from '../dialog.js';
import { changeMap } from '../world.js';
import { focusSoon, runT0, runTime, setOv, setRunTime } from './overlays.js';

/* the ending */
function startAfter() {
  story.afterDone = true;
  say(SCENES.after, () => { story.stage = 10.5; changeMap('garden', { x: 11 * T, y: 29 * T + 8, dir: 'l' }); });
}
function startEnding() {
  story.end = { t: 0, card: false, h: 1 }; story.stage = 11; setQSig('#');
}
function runTimeText(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60), de = lang === 'de';
  const mm = de ? m + (m === 1 ? ' Minute' : ' Minuten') : m + (m === 1 ? ' minute' : ' minutes'), ss = de ? s + (s === 1 ? ' Sekunde' : ' Sekunden') : s + (s === 1 ? ' second' : ' seconds');
  const t = m ? mm + (de ? ' und ' : ' and ') + ss : ss, n = story.sbells.size; // and Santa's little bells found (game/silver-bells.js)
  return de ? 'Du hast Weihnachten in ' + t + ' gerettet und ' + n + ' von Santas kleinen Weihnachtsglöckchen gefunden'
    : 'You saved Christmas in ' + t + ' and found ' + n + " of Santa's little Christmas bells";
}
function showEnd() {
  if (runTime === null && runT0) setRunTime((performance.now() - runT0) / 1000); // the clock stops when the message appears
  const el = $('etime'); el.hidden = runTime === null; if (runTime !== null) el.textContent = runTimeText(runTime);
  $('endc').hidden = false; setOv('end'); focusSoon($('ekeep'));
}

/* ---------- a nudge towards the hammock: right after "Keep playing" on the end card ---------- */
$('ekeep').addEventListener('click', () => {
  if (story.garageKey) return;
  setTimeout(() => { if (story.stage >= 12 && !story.garageKey && !p.rest && !ovOpen) thinkShow({ en: 'Phew. After all this hard work, I should lie down for a bit.', de: 'Puh. Nach all der harten Arbeit sollte ich mich kurz hinlegen.' }, 4.5); }, 1200);
});

export { showEnd, startAfter, startEnding };
