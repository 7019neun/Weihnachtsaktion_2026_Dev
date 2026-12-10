/* The pause menu and its sound switch. */
import { $ } from '../../engine/canvas.js';
import { setPrev } from '../../engine/clock.js';
import { KB, TC, setUseEdge } from '../../engine/input.js';
import { syncPads } from '../../engine/touch.js';
import { lang } from '../../engine/i18n.js';
import { UI } from '../../data/texts.js';
import { story } from '../state.js';
import { setSnd, snd, uiTone } from '../../engine/audio/synth.js';
import { VOL, setPlayerVolume } from '../../engine/audio/volume.js';
import { cycleFpsCap, fpsCap } from '../../engine/framerate.js';

/* (Dec 8) the menu's pages and their words */
UI.en.mSet = 'Settings'; UI.de.mSet = 'Einstellungen';
UI.en.mCred = 'Credits'; UI.de.mCred = 'Credits';
UI.en.mCredT = 'The Klangerfinder Team'; UI.de.mCredT = 'Das Klangerfinder-Team';
UI.en.mMusic = 'Music'; UI.de.mMusic = 'Musik';
UI.en.mSounds = 'Sounds'; UI.de.mSounds = 'Geräusche';
UI.en.mFps = 'Frame rate'; UI.de.mFps = 'Bildrate';
UI.en.mFpsSave = 'battery saver'; UI.de.mFpsSave = 'Akku sparen';   // (the button's tooltip; the label stays one line)

/* Settings > Frame rate: 60 fps, 30 fps (battery saver), max (engine/framerate.js) */
function fpsLabel() {
  const c = fpsCap(), b = $('mfps'); if (!b) return;
  b.textContent = UI[lang].mFps + ': ' + (c === 30 ? '30 · ' + (lang === 'de' ? 'Akku' : 'saver') : c ? c + ' fps' : 'max');
  b.title = c === 30 ? UI[lang].mFpsSave : '';
}
$('mfps').addEventListener('click', () => { cycleFpsCap(); fpsLabel(); });
function sndLabel() { const b = $('snd'); b.textContent = '♪ ' + UI[lang].mSndT + ': ' + (snd ? UI[lang].mOn : UI[lang].mOff); b.setAttribute('aria-pressed', snd ? 'true' : 'false'); }
fpsLabel();
$('snd').addEventListener('click', e => { setSnd(!snd); try { localStorage.setItem('fp-snd', snd ? '1' : '0'); } catch (x) {} sndLabel(); if (snd) uiTone(523.25, 0.3, 'sine', 0.1); });
/* the two volume sliders (Settings > Sound): Music and Sounds (engine/audio/volume.js) */
function volUI() {
  for (const [id, k] of [['mvmus', 'music'], ['mvsnd', 'sound']]) {
    const el = $(id), pc = Math.round(VOL[k] * 100); el.value = String(pc); el.style.setProperty('--p', pc + '%'); $(id + 'v').textContent = pc + ' %';
  }
}
for (const [id, k] of [['mvmus', 'music'], ['mvsnd', 'sound']]) $(id).addEventListener('input', () => { setPlayerVolume(k, $(id).value / 100); volUI(); });
$('mvsnd').addEventListener('change', () => { if (snd) uiTone(659.25, 0.18, 'sine', 0.08); }); // a short tone at the new Sounds level
volUI();
/* ---------- menu ---------- */
let menuOpen = false;
const MENU_OPENED = []; // fn() when the menu opens (the achievements list refreshes)
function onMenuOpen(fn) { MENU_OPENED.push(fn); }
/* the pages (Dec 8): main > Settings > Sound / Credits; Back (and ESC) goes up one page */
const PAGES = { mpmain: null, mpset: 'mpmain', mpsnd: 'mpset' }; // (Credits: a scene of its own, game/ui/credits.js)
let page = 'mpmain';
function showPage(id, focusId) {
  page = id; for (const k in PAGES) $(k).hidden = k !== id;
  if (id === 'mpmain') { $('rc').hidden = true; $('rst').hidden = false; }
  setTimeout(() => { try { const el = (focusId && $(focusId)) || [...$(id).querySelectorAll('button, input')].find(b => !b.hidden && b.offsetParent); if (el) el.focus(); } catch (x) {} }, 0);
}
/* one page up; false on the main page */
function menuBack() { const up = PAGES[page]; if (!up) return false; const from = { mpset: 'mset', mpsnd: 'msnd' }[page]; showPage(up, from); return true; }
function setMenu(open) {
  menuOpen = open; $('mp').hidden = !open; if (open) MENU_OPENED.forEach(f => f()); else $('ap').hidden = true; $('menu').setAttribute('aria-expanded', open ? 'true' : 'false');
  if (open) { $('mmap').hidden = !(story.stage === 7 || story.stage >= 12); /* between the missions, and again after the end card (Dec 10: replay the places) */ for (const k in KB) KB[k] = false; for (const k in TC) TC[k] = false; syncPads(); setUseEdge(false); volUI(); showPage('mpmain'); }
  else { try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (x) {} setPrev(performance.now()); }
}
/* ESC: a sub-page goes back one page, otherwise the menu opens or closes */
function toggleMenu() { if (menuOpen && menuBack()) return; setMenu(!menuOpen); }
$('menu').addEventListener('click', () => setMenu(true));
$('menuchip').addEventListener('click', () => setMenu(true)); // the big Menu button (sideways on touch, Dec 10)
$('mres').addEventListener('click', () => setMenu(false));
$('mp').addEventListener('click', e => { if (e.target === $('mp')) setMenu(false); });
$('mset').addEventListener('click', () => showPage('mpset'));
$('msnd').addEventListener('click', () => showPage('mpsnd'));
document.querySelectorAll('#mp .mbk').forEach(b => b.addEventListener('click', () => menuBack()));
$('rst').addEventListener('click', () => { $('rst').hidden = true; $('rc').hidden = false; try { $('rno').focus(); } catch (x) {} });
$('rno').addEventListener('click', () => { $('rc').hidden = true; $('rst').hidden = false; try { $('rst').focus(); } catch (x) {} });
$('ryes').addEventListener('click', () => { try { location.reload(); } catch (x) {} });

export { fpsLabel, menuBack, menuOpen, onMenuOpen, setMenu, showPage, sndLabel, toggleMenu };
