/* Which audio scene the game is in (and which soundtrack layers it wants), worked out once per frame and handed to
   gameAudio (engine/audio/audio.js). Audio scene ids are the names sound design uses for its files:
   the title screen is 'title', the open travel map 'map', a mini-game names its own (registerMinigame({ audio })),
   a walking scene is its map's name. How to add your own: docs/AUDIO-SCENES-TUTORIAL.md */
import { cur } from '../engine/tilemap.js';
import { gameAudio } from '../engine/audio/audio.js';
import { snd } from '../engine/audio/synth.js';
import { story } from './state.js';
import { activeMinigame } from './minigames.js';
import { menuOpen } from './ui/menu.js';
import { travelMap } from './travel-map.js';
import { recCount } from './places.js';

/* walking scenes whose audio scene is not simply the map's name (none yet; e.g. { garden: 'garden_spring' }) */
const MAP_AUDIO = {};

/* the first rule that matches wins: screens and overlays before mini-games before walking scenes */
function audioScene() {
  if (!story.started) return 'title';                  // the title screen, before Play
  if (travelMap.isOpen) return 'map';                  // the travel map, over whatever scene is behind it
  if (story.mg) { const g = activeMinigame(story.mg); return (g && g.audio) || null; }
  return cur && cur.name ? (MAP_AUDIO[cur.name] || cur.name) : null;
}

/* soundtrack layers that follow the game: audio scene id -> the layers that should play right now.
   A scene enters with these layers; when the result changes, the new mix fades in on the next bar.
   Scenes without a rule play their default (layer 0) and can still be changed with gameAudio.setLayer(s). */
const upTo = n => Array.from({ length: n }, (_, i) => i);   // upTo(3) = [0, 1, 2]
const LAYERS = {
  map: () => upTo(1 + recCount()),                     // the base, plus one layer per place whose sound is recorded
};
function audioLayers(scene) { const f = LAYERS[scene]; return f ? f() : undefined; }

/* away: the phone is held upright, the game waits for it to be turned (suspends all audio).
   The menu only turns the music down, except while the developer menu is open: there the mixer must be audible. */
let devPanel = null;
function syncAudio(away) {
  devPanel = devPanel || document.getElementById('dp');
  const kind = away ? 'away' : menuOpen && !(devPanel && !devPanel.hidden) ? 'menu' : null;
  const scene = audioScene();
  gameAudio.sync({ scene, layers: audioLayers(scene), paused: !!kind, pauseKind: kind, enabled: snd });
}

export { LAYERS, MAP_AUDIO, audioLayers, audioScene, syncAudio, upTo };
