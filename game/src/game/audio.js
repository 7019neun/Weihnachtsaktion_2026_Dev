/* Which audio scene the game is in, worked out once per frame and handed to gameAudio (engine/audio/audio.js).
   Audio scene ids are the names sound design uses for its files (docs/AUDIO-INTEGRATION.md):
   a walking scene is its map's name, a mini-game names its own (registerMinigame({ audio })), the title screen is 'title'. */
import { cur } from '../engine/tilemap.js';
import { gameAudio } from '../engine/audio/audio.js';
import { snd } from '../engine/audio/synth.js';
import { story } from './state.js';
import { activeMinigame } from './minigames.js';
import { menuOpen } from './ui/menu.js';

/* walking scenes whose audio scene is not simply the map's name (none yet; e.g. { garden: 'garden_spring' }) */
const MAP_AUDIO = {};

function audioScene() {
  if (!story.started) return 'title';
  if (story.mg) { const g = activeMinigame(story.mg); return (g && g.audio) || null; }
  return cur && cur.name ? (MAP_AUDIO[cur.name] || cur.name) : null;
}

/* away: the phone is held upright, the game waits for it to be turned (suspends all audio).
   The menu only turns the music down, except while the developer menu is open: there the mixer must be audible. */
let devPanel = null;
function syncAudio(away) {
  devPanel = devPanel || document.getElementById('dp');
  const kind = away ? 'away' : menuOpen && !(devPanel && !devPanel.hidden) ? 'menu' : null;
  gameAudio.sync({ scene: audioScene(), paused: !!kind, pauseKind: kind, enabled: snd });
}

export { audioScene, syncAudio };
