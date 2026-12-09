/* Connects the buttons of the start screen and the menu. */
import { $ } from '../../engine/canvas.js';
import { setPrev } from '../../engine/clock.js';
import { lang, setLang } from '../../engine/i18n.js';
import { story } from '../state.js';
import { setMenu } from './menu.js';
import { setOv, showStart } from './overlays.js';
import { closeDaw, daw, dawPlay, dawRefresh, finishStudio, startExport } from '../../scenes/studio/daw.js';
import { extraLang } from '../extras.js';
import { applyLang } from './layout.js';
import { openFromMenu, travelMap } from '../travel-map.js';

/* ---------- wiring ---------- */
function initUI() {
  travelMap.build();
  // the start screen: Start itself is handled in ui/boot.js (it unlocks audio and starts the game)
  $('tlang').addEventListener('click', () => { setLang(lang === 'en' ? 'de' : 'en'); try { localStorage.setItem('fp-lang', lang); } catch (x) {} applyLang(); });
  $('snd').addEventListener('click', () => { extraLang(); });
  // the map is part of the menu: it opens in the same moment the menu closes (no frame of the scene's music in
  // between) and closing it returns to the menu
  $('mmap').addEventListener('click', () => { setMenu(false); openFromMenu(() => setMenu(true)); });
  $('dplay').addEventListener('click', dawPlay); $('dclear').addEventListener('click', () => { daw.grid.forEach(r => r.fill(false)); dawRefresh(); });
  $('dclose').addEventListener('click', () => { if (!daw.busy) closeDaw(); }); $('dexp').addEventListener('click', startExport); $('dgo').addEventListener('click', finishStudio);
  $('ekeep').addEventListener('click', () => { $('endc').hidden = true; setOv(null); story.stage = 12; setPrev(performance.now()); });
  applyLang(); showStart();
}

export { initUI };
