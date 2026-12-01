/* Race time trial (after the ending): clock, crash counter and the scoreboard. */
import { $ } from '../../engine/canvas.js';
import { setPrev } from '../../engine/clock.js';
import { tr } from '../../engine/i18n.js';
import { story } from '../../game/state.js';
import { tone } from '../../engine/audio/synth.js';
import { startHomeCut } from '../cutscenes/home.js';
import { focusSoon, onOverlayEscape, setOv } from '../../game/ui/overlays.js';
import { rcAudioStop } from './audio.js';

/* ---------- time trial (drives after the ending): clock, crash counter and a scoreboard at the finish line ----------
   The best times are kept for this session only (a reload resets them, like everything else). */
const rcRuns = [];
function rcFmt(t) { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); }
function rcScoreShow(m) {
  rcAudioStop(m);
  const run = { t: m.rt || 0, cr: m.cr || 0, sc: m.scrapes || 0, id: rcRuns.length + 1 };
  const best = !rcRuns.length || run.t < Math.min(...rcRuns.map(r => r.t));
  rcRuns.push(run);
  $('rsTime').textContent = rcFmt(run.t);
  $('rsNew').hidden = !(best && rcRuns.length > 1);
  $('rsCr').textContent = run.cr; $('rsSc').textContent = run.sc;
  const list = $('rsList'); list.textContent = '';
  [...rcRuns].sort((a, b) => a.t - b.t).slice(0, 5).forEach((r, i) => {
    const li = document.createElement('li'); if (r === run) li.className = 'me';
    const a = document.createElement('span'), b = document.createElement('span'), c = document.createElement('span');
    a.textContent = (i + 1) + '.'; b.textContent = rcFmt(r.t); c.textContent = tr({ en: 'Crashes', de: 'Unfälle' }) + ' ' + r.cr;
    li.append(a, b, c); list.appendChild(li);
  });
  $('rscore').hidden = false; setOv('score'); focusSoon($('rsGo'));
  if (best) { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.18, 'triangle', 0.045, 0.35 + i * 0.1)); }
}
function rcScoreClose() {
  if ($('rscore').hidden) return;
  $('rscore').hidden = true; setOv(null); setPrev(performance.now());
  story.fadeDir = 1; story.fadeCb = () => { rcAudioStop(story.mg); story.mg = null; startHomeCut(true); }; // the short arrival, then the garden
}
$('rsGo').addEventListener('click', rcScoreClose);

onOverlayEscape('score', rcScoreClose);

export { rcFmt, rcScoreShow };
