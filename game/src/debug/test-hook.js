/* window.__game for the Playwright tests (only in dist/test.html, never in dist/index.html). */
import '../main.js';
import { story } from '../game/state.js';
import { p } from '../game/player.js';
import { dlg } from '../game/dialog.js';
import { padCtxNow } from '../engine/touch.js';
import { RH } from '../minigames/rhythm.js';
import { gameAudio } from '../engine/audio/audio.js';
import { travelMap } from '../game/travel-map.js';

window.__game = { story, p, dlg, ctx: () => padCtxNow, rh: () => RH, audio: gameAudio, map: travelMap };
