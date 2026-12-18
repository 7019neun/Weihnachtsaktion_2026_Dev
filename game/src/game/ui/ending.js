/* The ending: after the jingle, the end card. (Dec 16: no nudge towards the hammock any more: the Garagekey is a secret.) */
import { $, T } from '../../engine/canvas.js';
import { lang } from '../../engine/i18n.js';
import { SCENES } from '../../data/dialogue.js';
import { setQSig, story } from '../state.js';
import { say } from '../dialog.js';
import { changeMap } from '../world.js';
import { focusSoon, runT0, runTime, setOv, setRunTime } from './overlays.js';
import { countUsage } from '../usage.js';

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
  countUsage('finish'); // (Dec 18) the play reached the end card: one anonymous +1 (game/usage.js)
  if (runTime === null && runT0) setRunTime((performance.now() - runT0) / 1000); // the clock stops when the message appears
  const el = $('etime'); el.hidden = runTime === null; if (runTime !== null) el.textContent = runTimeText(runTime);
  $('endc').hidden = false; setOv('end'); focusSoon($('ekeep'));
}

export { showEnd, startAfter, startEnding };
