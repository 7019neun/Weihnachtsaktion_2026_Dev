/* Dialogue: speech bubbles, lines, advancing. */
import { $ } from '../engine/canvas.js';
import { RM, lang, tr } from '../engine/i18n.js';
import { setGearAt } from './gear.js';
import { NAMES, UI } from '../data/texts.js';
import { stopVoice, voiceLetters, voiceLine } from './voice.js';
import { dialogLine, stopDialog } from './dialog-audio.js';

/* ---------- dialogue ---------- */
const dlg = { open: false, lines: [], i: 0, shown: 0, full: '', done: null, shownInt: -1, auto: false };
function dlgOpen() { return dlg.open; }
function setLine() {
  const l = dlg.lines[dlg.i]; dlg.full = l[lang]; dlg.shown = RM ? dlg.full.length : 0; dlg.shownInt = -1;
  setGearAt(l.fx === 'gear' ? performance.now() : 0);
  $('dn').textContent = l.who ? tr(NAMES[l.who]) : ''; $('dn').hidden = !l.who;
  $('sr').textContent = (l.who ? tr(NAMES[l.who]) + ': ' : '') + dlg.full; $('dh').textContent = tr(UI).next;
  chorusEls(l);
  dlg.rec = dialogLine(dlg.lines, dlg.i);   // a recorded line plays its recording (dialog-audio.js), without typed syllables
  // Santa's "..." on the phone: little random replies on his voice sampler, and the dots bounce while he talks
  dlg.mumble = voiceLine(l.who, dlg.full);
  if (dlg.mumble) {
    dlg.shown = dlg.full.length; dlg.shownInt = dlg.full.length;
    const d1 = $('d1'); d1.textContent = ''; const w = document.createElement('span'); w.className = 'mdots';
    for (const ch of dlg.full) { const c = document.createElement('span'); c.className = 'md'; c.textContent = ch; w.appendChild(c); }
    d1.appendChild(w); $('d2').textContent = '';
  }
}
/* a chorus line (l.chorus: the speakers): everyone says it at the same time. The first speaker gets the main bubble,
   the others a copy of it over their own heads (ui/layout.js places them); one ENTER moves on for all of them. */
function chorusEls(l) {
  document.querySelectorAll('.dlg.cheer').forEach(e => e.remove());
  if (!l || !l.chorus) return;
  for (const who of l.chorus.slice(1)) {
    const d = document.createElement('div'); d.className = 'dlg office cheer'; d.dataset.who = who;
    d.innerHTML = '<div class="dn"></div><p class="dt"><span class="c1"></span><span class="c2 rest"></span></p><i class="o1"></i><i class="o2"></i>';
    d.querySelector('.dn').textContent = tr(NAMES[who]); d.querySelector('.c2').textContent = dlg.full;
    d.addEventListener('pointerdown', e => { e.preventDefault(); advance(); });
    $('dlg').after(d);
  }
}
/* opt.auto: a cutscene moves the bubbles on itself (advance(true)); ENTER and taps don't (scenes/cutscenes/intro.js) */
function say(lines, done, opt) { dlg.lines = lines; dlg.i = 0; dlg.done = done || null; dlg.auto = !!(opt && opt.auto); $('dlg').classList.toggle('auto', dlg.auto); dlg.open = true; $('dlg').hidden = false; setLine(); }
function advance(force) {
  if (!dlg.open || (dlg.auto && !force)) return;
  if (dlg.shown < dlg.full.length) { dlg.shown = dlg.full.length; return; }
  dlg.i++;
  if (dlg.i >= dlg.lines.length) { dlg.open = false; stopDialog(); stopVoice(); chorusEls(null); setGearAt(0); $('dlg').hidden = true; const d = dlg.done; dlg.done = null; if (d) d(); }
  else setLine();
}
$('dlg').addEventListener('pointerdown', e => { e.preventDefault(); advance(); });
function tickDialog(dt) {
  if (!dlg.open) return;
  dlg.shown = Math.min(dlg.full.length, dlg.shown + dt * 48);
  const k = Math.floor(dlg.shown);
  if (k !== dlg.shownInt) {
    if (dlg.shownInt >= 0 && k > dlg.shownInt && !dlg.rec) voiceLetters(dlg.lines[dlg.i] && dlg.lines[dlg.i].who, dlg.full, dlg.shownInt, k); // the speaker's voice (voice.js)
    dlg.shownInt = k; $('d1').textContent = dlg.full.slice(0, k); $('d2').textContent = dlg.full.slice(k);
    document.querySelectorAll('.dlg.cheer').forEach(d => { d.querySelector('.c1').textContent = dlg.full.slice(0, k); d.querySelector('.c2').textContent = dlg.full.slice(k); });
  }
}

export { advance, dlg, dlgOpen, say, tickDialog };
