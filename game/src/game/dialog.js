/* Dialogue: speech bubbles, lines, advancing. */
import { $ } from '../engine/canvas.js';
import { RM, lang, tr } from '../engine/i18n.js';
import { setGearAt } from './gear.js';
import { NAMES, UI } from '../data/texts.js';
import { voiceLetters } from './voice.js';

/* ---------- dialogue ---------- */
const dlg = { open: false, lines: [], i: 0, shown: 0, full: '', done: null, shownInt: -1, auto: false };
function dlgOpen() { return dlg.open; }
function setLine() {
  const l = dlg.lines[dlg.i]; dlg.full = l[lang]; dlg.shown = RM ? dlg.full.length : 0; dlg.shownInt = -1;
  setGearAt(l.fx === 'gear' ? performance.now() : 0);
  $('dn').textContent = l.who ? tr(NAMES[l.who]) : ''; $('dn').hidden = !l.who;
  $('sr').textContent = (l.who ? tr(NAMES[l.who]) + ': ' : '') + dlg.full; $('dh').textContent = tr(UI).next;
}
/* opt.auto: a cutscene moves the bubbles on itself (advance(true)); ENTER and taps don't (scenes/cutscenes/intro.js) */
function say(lines, done, opt) { dlg.lines = lines; dlg.i = 0; dlg.done = done || null; dlg.auto = !!(opt && opt.auto); $('dlg').classList.toggle('auto', dlg.auto); dlg.open = true; $('dlg').hidden = false; setLine(); }
function advance(force) {
  if (!dlg.open || (dlg.auto && !force)) return;
  if (dlg.shown < dlg.full.length) { dlg.shown = dlg.full.length; return; }
  dlg.i++;
  if (dlg.i >= dlg.lines.length) { dlg.open = false; setGearAt(0); $('dlg').hidden = true; const d = dlg.done; dlg.done = null; if (d) d(); }
  else setLine();
}
$('dlg').addEventListener('pointerdown', e => { e.preventDefault(); advance(); });
function tickDialog(dt) {
  if (!dlg.open) return;
  dlg.shown = Math.min(dlg.full.length, dlg.shown + dt * 48);
  const k = Math.floor(dlg.shown);
  if (k !== dlg.shownInt) {
    if (dlg.shownInt >= 0 && k > dlg.shownInt) voiceLetters(dlg.lines[dlg.i] && dlg.lines[dlg.i].who, dlg.full, dlg.shownInt, k); // the speaker's voice (voice.js)
    dlg.shownInt = k; $('d1').textContent = dlg.full.slice(0, k); $('d2').textContent = dlg.full.slice(k);
  }
}

export { advance, dlg, dlgOpen, say, tickDialog };
