/* (Dec 16) Developer menu, "Fog & smoke" section: how strong the garden's GPU air is (engine/fx/volume-fog.js fogSet): the opacity of all of
   it, and how thick the ground fog, the mist banks and the smoke are. Changes show at once and are kept in this browser; "Copy
   values" gives the line to paste into engine/fx/volume-fog.js (FOG_DEFAULT) to make them the game's own. */
import { $ } from '../engine/canvas.js';
import { tr } from '../engine/i18n.js';
import { FOG_DEFAULT, fogInit, fogSet, saveFogSet } from '../engine/fx/volume-fog.js';

const L = {
  head: { en: 'Fog & smoke', de: 'Nebel & Rauch' },
  opacity: { en: 'Opacity', de: 'Deckkraft' }, ground: { en: 'Ground fog', de: 'Bodennebel' },
  mist: { en: 'Mist banks', de: 'Nebelbänke' }, smoke: { en: 'Smoke', de: 'Rauch' },
  reset: { en: 'Reset fog', de: 'Nebel zurücksetzen' }, copy: { en: 'Copy values', de: 'Werte kopieren' },
  copied: { en: 'Copied: paste into engine/fx/volume-fog.js (FOG_DEFAULT)', de: 'Kopiert: in engine/fx/volume-fog.js einfügen (FOG_DEFAULT)' },
  noGL: { en: 'No WebGL2 here: the simple pixel fog is used.', de: 'Kein WebGL2 hier: der einfache Pixelnebel wird benutzt.' },
};
const KEYS = [['opacity', 1], ['ground', 2], ['mist', 2], ['smoke', 2]]; // [setting, the fader's top]
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

const root = el('div', 'daud'); root.id = 'dfx';
const head = el('div', 'dh'), note = el('p', 'dast'), faders = el('div', 'dafad');
const reset = el('button', 'mb'); reset.type = 'button';
const copy = el('button', 'mb'); copy.type = 'button';
root.append(head, note, faders, reset, copy);
try { $('dp').querySelector('.mc').insertBefore(root, $('dback')); } catch (e) {}

function build() {
  head.textContent = tr(L.head); reset.textContent = tr(L.reset); copy.textContent = tr(L.copy);
  note.textContent = $('dp').hidden || fogInit() ? '' : tr(L.noGL); note.hidden = !note.textContent; // (WebGL2 is only tried once the panel is open)
  faders.textContent = '';
  for (const [k, top] of KEYS) {
    const row = el('label', 'darow'), name = el('span', null, tr(L[k]));
    const range = el('input'); range.type = 'range'; range.min = '0'; range.max = String(top); range.step = '0.01'; range.value = String(fogSet[k]);
    const out = el('output', null, Math.round(fogSet[k] * 100) + '%');
    range.addEventListener('input', () => { fogSet[k] = Number(range.value); out.textContent = Math.round(fogSet[k] * 100) + '%'; saveFogSet(); });
    row.append(name, range, out); faders.append(row);
  }
}
reset.addEventListener('click', () => { Object.assign(fogSet, FOG_DEFAULT); saveFogSet(); build(); });
copy.addEventListener('click', () => {
  const text = 'const FOG_DEFAULT = { ' + KEYS.map(([k]) => k + ': ' + Math.round(fogSet[k] * 100) / 100).join(', ') + ' };';
  try { console.log('[fog] ' + text); } catch (e) {}
  const done = () => { copy.textContent = tr(L.copied); setTimeout(() => { copy.textContent = tr(L.copy); }, 2500); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, done); else done();
});
// (re)labelled whenever the developer panel opens (its language may have changed)
new MutationObserver(() => { if (!$('dp').hidden) build(); }).observe($('dp'), { attributes: true, attributeFilter: ['hidden'] });
build();
