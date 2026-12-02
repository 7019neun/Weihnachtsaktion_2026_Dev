/* The quest card at the top left. */
import { $ } from '../engine/canvas.js';
import { kt } from '../engine/touch.js';
import { NOTE_COL } from '../scenes/garden/sprites.js';
import { RM, lang, tr } from '../engine/i18n.js';
import { qSig, setQSig, story } from './state.js';
import { carrying, placedN } from './hens.js';
import { REC_COLS, missionQuest, placeHint, recCount, recFlags } from './places.js';

/* ---------- quest card ---------- */
const QT = { en: 'Quest', de: 'Aufgabe' };
function questInfo() {
  const st = story.stage;
  if (story.fin || story.meet || st < 3 || st === 5 || st >= 10) return null;
  if (st < 4) return { k: 'q1', h: { en: 'Check the hen pen', de: 'Sieh im Hühnerstall nach' }, s: { en: '', de: '' } };
  if (st === 4) return {
    k: 'q2', n: Math.max(0, placedN() - 4), max: 3, cols: NOTE_COL.slice(4), h: { en: 'Collect all 3 missing hens.', de: 'Sammle die 3 fehlenden Hühner ein.' },
    s: carrying() ? { en: 'Carry up to 3 hens, then set them on the roost.', de: 'Du kannst bis zu 3 Hühner tragen. Setz sie auf die Stange.' } : { en: 'Check the whole property.', de: 'Schau auf dem ganzen Grundstück nach.' }
  };
  if (st === 6) return { k: 'q3', h: { en: 'Go into the office', de: 'Geh ins Büro' }, s: { en: '', de: '' } };
  if (st === 7 && story.mg) { const mq = missionQuest(); if (mq) return Object.assign(mq, { n: recCount(), on: recFlags(), max: 4, cols: REC_COLS }); }
  if (st === 7) return { k: 'q5' + story.place, n: recCount(), on: recFlags(), max: 4, cols: REC_COLS, h: { en: 'Record four sounds', de: 'Nimm vier Klänge auf' }, s: placeHint() };
  if (st === 8.5) return { k: 'q6r', h: { en: 'Race back to the office', de: 'Rase zurück ins Büro' }, s: kt({ en: 'LEFT / RIGHT steers. UP boosts, DOWN brakes. Dodge the traffic!', de: 'LINKS / RECHTS lenkt. HOCH gibt Gas, RUNTER bremst. Weich dem Verkehr aus!' }, { en: 'Steer with the joystick. Push up to boost, pull down to brake. Dodge the traffic!', de: 'Lenk mit dem Joystick. Nach oben gibt Gas, nach unten bremst. Weich dem Verkehr aus!' }) };
  if (st === 9) return { k: 'q6', h: { en: 'Make the jingle', de: 'Bau den Jingle' }, s: { en: 'Turn on the PC and arrange your four sounds. Then export.', de: 'Schalte den PC ein und ordne deine vier Klänge an. Dann exportiere.' } };
  return null;
}
let qKN = '';
function setQuest() {
  const q = questInfo(), el = $('quest');
  const sig = q ? q.k + '|' + (q.n == null ? '' : q.n) + '|' + q.h.en + '|' + q.s.en + '|' + lang : '';
  if (sig === qSig) return; setQSig(sig);
  if (!q) { el.hidden = true; qKN = ''; return; }
  el.hidden = false;
  $('qt').textContent = tr(QT); $('qh').textContent = tr(q.h); $('qs').textContent = tr(q.s);
  const pips = $('qp'); pips.innerHTML = '';
  if (q.n != null) for (let i = 0; i < (q.max || 7); i++) { const d = document.createElement('i'); if (q.on ? q.on[i] : i < q.n) d.style.background = (q.cols || NOTE_COL)[i]; pips.appendChild(d); }
  const kn = q.k + '|' + (q.n == null ? '' : q.n);
  if (kn !== qKN && !RM) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
  qKN = kn; qWake();
}

/* the quest card fades out after 5 s; hovering or pressing it brings it back */
let qTimer = 0, qHold = false;
function qWake() { const el = $('quest'); el.classList.remove('dim'); clearTimeout(qTimer); qTimer = setTimeout(() => { if (!qHold) el.classList.add('dim'); }, 5000); }
{ const el = $('quest'), hold = () => { qHold = true; el.classList.remove('dim'); clearTimeout(qTimer); }, free = () => { qHold = false; qWake(); };
  el.addEventListener('pointerenter', hold); el.addEventListener('pointerdown', hold); el.addEventListener('pointerleave', free);
  el.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') free(); }); el.addEventListener('pointercancel', free); }

export { setQuest };
