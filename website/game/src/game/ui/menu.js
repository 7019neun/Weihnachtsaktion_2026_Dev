/* The pause menu and its sound switch. */
import { $ } from '../../engine/canvas.js';
import { setPrev } from '../../engine/clock.js';
import { KB, TC, setUseEdge } from '../../engine/input.js';
import { syncPads } from '../../engine/touch.js';
import { lang } from '../../engine/i18n.js';
import { UI } from '../../data/texts.js';
import { story } from '../state.js';
import { setSnd, snd, tone } from '../../engine/audio/synth.js';

function sndLabel() { const b = $('snd'); b.textContent = '♪ ' + UI[lang].mSndT + ': ' + (snd ? UI[lang].mOn : UI[lang].mOff); b.setAttribute('aria-pressed', snd ? 'true' : 'false'); }
$('snd').addEventListener('click', e => { setSnd(!snd); try { localStorage.setItem('fp-snd', snd ? '1' : '0'); } catch (x) {} sndLabel(); if (snd) tone(523.25, 0.3, 'sine', 0.1); });
/* ---------- menu ---------- */
let menuOpen = false;
const MENU_OPENED = []; // fn() when the menu opens (the achievements list refreshes)
function onMenuOpen(fn) { MENU_OPENED.push(fn); }
function setMenu(open) {
  menuOpen = open; $('mp').hidden = !open; if (open) MENU_OPENED.forEach(f => f()); else $('ap').hidden = true; $('menu').setAttribute('aria-expanded', open ? 'true' : 'false');
  if (open) { $('mmap').hidden = !(story.stage === 7); for (const k in KB) KB[k] = false; for (const k in TC) TC[k] = false; syncPads(); setUseEdge(false); $('rc').hidden = true; $('rst').hidden = false; setTimeout(() => { try { $('snd').focus(); } catch (x) {} }, 0); }
  else { try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (x) {} setPrev(performance.now()); }
}
function toggleMenu() { setMenu(!menuOpen); }
$('menu').addEventListener('click', () => setMenu(true));
$('mres').addEventListener('click', () => setMenu(false));
$('mp').addEventListener('click', e => { if (e.target === $('mp')) setMenu(false); });
$('rst').addEventListener('click', () => { $('rst').hidden = true; $('rc').hidden = false; try { $('rno').focus(); } catch (x) {} });
$('rno').addEventListener('click', () => { $('rc').hidden = true; $('rst').hidden = false; try { $('rst').focus(); } catch (x) {} });
$('ryes').addEventListener('click', () => { try { location.reload(); } catch (x) {} });

export { menuOpen, onMenuOpen, setMenu, sndLabel, toggleMenu };
