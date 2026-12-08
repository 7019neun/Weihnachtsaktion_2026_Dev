/* The quest card at the top left. */
import { $ } from '../engine/canvas.js';
import { NOTE_COL } from '../scenes/garden/sprites.js';
import { RM, lang, tr } from '../engine/i18n.js';
import { qSig, setQSig, story } from './state.js';
import { placedN } from './hens.js';
import { REC_COLS, missionQuest, recCount, recFlags } from './places.js';

/* ---------- quest card ---------- */
const QT = { en: 'Quest', de: 'Aufgabe' }, NO = { en: '', de: '' }; // the card shows the goal only (Dec 8)
function questInfo() {
  const st = story.stage;
  if (story.fin || story.meet || st < 3 || st === 5 || st >= 10) return null;
  if (st < 4) return { k: 'q1', h: { en: 'Check the hen pen', de: 'Sieh im Hühnerstall nach' }, s: { en: '', de: '' } };
  if (st === 4) return {
    k: 'q2', n: Math.max(0, placedN() - 4), max: 3, cols: NOTE_COL.slice(4), h: { en: 'Collect all 3 missing hens.', de: 'Sammle die 3 fehlenden Hühner ein.' },
    s: NO
  };
  if (st === 6) return { k: 'q3', h: { en: 'Go into the office', de: 'Geh ins Büro' }, s: { en: '', de: '' } };
  if (st === 7 && story.mg) { const mq = missionQuest(); if (mq) return Object.assign(mq, { n: recCount(), on: recFlags(), max: 4, cols: REC_COLS }); }
  if (st === 7) return { k: 'q5' + story.place, n: recCount(), on: recFlags(), max: 4, cols: REC_COLS, h: { en: 'Record four sounds', de: 'Nimm vier Klänge auf' }, s: NO };
  if (st === 8.5) return { k: 'q6r', h: { en: 'Race back to the office', de: 'Rase zurück ins Büro' }, s: NO };
  if (st === 9) return { k: 'q6', h: { en: 'Make the jingle', de: 'Bau den Jingle' }, s: NO };
  return null;
}
let qKN = '';
function setQuest() {
  const q = questInfo(), el = $('quest');
  const sig = q ? q.k + '|' + (q.n == null ? '' : q.n) + '|' + q.h.en + '|' + q.s.en + '|' + lang : '';
  if (sig === qSig) return; setQSig(sig);
  if (!q) { el.hidden = true; qKN = ''; return; }
  el.hidden = false;
  $('qt').textContent = tr(QT); $('qh').textContent = tr(q.h); $('qs').textContent = ''; // the goal only (Dec 8)
  const pips = $('qp'); pips.innerHTML = '';
  if (q.n != null) for (let i = 0; i < (q.max || 7); i++) { const d = document.createElement('i'); if (q.on ? q.on[i] : i < q.n) d.style.background = (q.cols || NOTE_COL)[i]; pips.appendChild(d); }
  const kn = q.k + '|' + (q.n == null ? '' : q.n);
  if (kn !== qKN) { setQOpen(false); if (!RM) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); } } // a new goal: closed again, the tag glows
  qKN = kn;
}

/* (Dec 8) the card is closed (only the QUEST tag); tapping it shows the goal and the progress squares, tapping again closes it */
function setQOpen(open) { const el = $('quest'); if (el.classList.contains('open') !== open) el.classList.remove('flash'); /* no slide-in when it opens or closes: the tag stays put */ el.classList.toggle('open', open); el.setAttribute('aria-expanded', open ? 'true' : 'false'); }
{ const el = $('quest'); el.setAttribute('role', 'button'); el.setAttribute('tabindex', '0'); setQOpen(false);
  el.addEventListener('click', e => { e.preventDefault(); setQOpen(!el.classList.contains('open')); });
  el.addEventListener('keydown', e => { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); e.stopPropagation(); setQOpen(!el.classList.contains('open')); } }); }

export { setQuest };
