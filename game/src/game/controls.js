/* The game side of the controls: which on-screen buttons a scene needs, and what ESC, H, SPACE and ENTER do. */
import { inputHooks } from '../engine/input.js';
import { touchHooks } from '../engine/touch.js';
import { setQSig, story } from './state.js';
import { activeMinigame } from './minigames.js';
import { ovOpen, p, setShowHB, showHB } from './player.js';
import { menuOpen, toggleMenu } from './ui/menu.js';
import { dlg, dlgOpen } from './dialog.js';
import { escOverlay } from './ui/overlays.js';
import { RH } from '../minigames/rhythm.js';

/* ---------- the on-screen buttons and keys of the game ---------- */
/* which buttons the current scene needs */
function padCtx() {
  { const g = story.mg && activeMinigame(story.mg); if (g && g.cutscene) return 'none'; } // a cutscene plays by itself: no buttons
  if (story.cut || (typeof dlg !== 'undefined' && dlg.open)) return 'enter'; // cutscene or a speech bubble: the ENTER button to go on
  const m = story.mg; if (!m) return 'walk';
  if (typeof RH !== 'undefined' && RH) return 'rhythm'; // a rhythm recording: bigger arrows with a smart hit area (Nov 30)
  const g = activeMinigame(m); return g ? g.pad(m) : 'market'; // each mini-game names its buttons (game/minigames.js)
}
function toggleHB() { setShowHB(!showHB); }

/* the engine asks, the game answers (engine/input.js, engine/touch.js) */
inputHooks.escape = () => { if (!escOverlay()) toggleMenu(); };
inputHooks.blocked = () => ovOpen || menuOpen;
inputHooks.debugKey = toggleHB;
inputHooks.dialogOpen = dlgOpen;
inputHooks.jump = () => { p.buf = 0.12; };
touchHooks.context = padCtx;
touchHooks.modeChanged = () => { setQSig('#'); };
