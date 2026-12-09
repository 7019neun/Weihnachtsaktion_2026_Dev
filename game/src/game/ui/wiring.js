/* Connects the buttons of the title screen and the menu. */
import { $ } from '../../engine/canvas.js';
import { setPrev } from '../../engine/clock.js';
import { lang, setLang } from '../../engine/i18n.js';
import { story } from '../state.js';
import { setSnd, snd, tone } from '../../engine/audio/synth.js';
import { setMenu, sndLabel } from './menu.js';
import { setOv, showHelp, showTitle, startGame } from './overlays.js';
import { closeDaw, daw, dawPlay, dawRefresh, finishStudio, startExport } from '../../scenes/studio/daw.js';
import { extraLang } from '../extras.js';
import { applyLang } from './layout.js';
import { openFromMenu, travelMap } from '../travel-map.js';

/* ---------- wiring ---------- */
function initUI() {
  travelMap.build();
  $('tplay').addEventListener('click', startGame); $('tplay2').addEventListener('click', startGame);
  $('thow').addEventListener('click', () => showHelp(true)); $('tback').addEventListener('click', () => showHelp(false));
  $('tlang').addEventListener('click', () => { setLang(lang === 'en' ? 'de' : 'en'); try { localStorage.setItem('fp-lang', lang); } catch (x) {} applyLang(); });
  $('tsnd').addEventListener('click', () => { setSnd(!snd); try { localStorage.setItem('fp-snd', snd ? '1' : '0'); } catch (x) {} sndLabel(); if (snd) tone(523.25, 0.3, 'sine', 0.1); extraLang(); });
  $('snd').addEventListener('click', () => { extraLang(); });
  // the map is part of the menu: it opens in the same moment the menu closes (no frame of the scene's music in
  // between) and closing it returns to the menu
  $('mmap').addEventListener('click', () => { setMenu(false); openFromMenu(() => setMenu(true)); });
  $('dplay').addEventListener('click', dawPlay); $('dclear').addEventListener('click', () => { daw.grid.forEach(r => r.fill(false)); dawRefresh(); });
  $('dclose').addEventListener('click', () => { if (!daw.busy) closeDaw(); }); $('dexp').addEventListener('click', startExport); $('dgo').addEventListener('click', finishStudio);
  $('ekeep').addEventListener('click', () => { $('endc').hidden = true; setOv(null); story.stage = 12; setPrev(performance.now()); });
  applyLang(); showTitle();
}

export { initUI };
