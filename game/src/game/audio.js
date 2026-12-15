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
import { allHens, placedN } from './hens.js';
import { prepareMelody } from './melodies.js';
import { creditsOpen } from './ui/credits.js';
import { prepareVoice } from './voice.js';
import { SAMPLER_DUCK, SYNTH_SCENES } from '../AudioSettings.js';
import { setSynthSceneLevel } from '../engine/audio/synth.js';

/* walking scenes whose audio scene is not simply the map's name: a scene id, or a function of the story.
   The garden is dark (the garden soundtrack, the dark atmosphere) for the whole game, the hen hunt and the way to the
   office included, and turns bright only at the ending, when the mist lifts and the rainbow appears (stage 11,
   game/ui/ending.js startEnding; Dec 8: it was stage 6, when the hens were home). */
const MAP_AUDIO = {
  garden: () => (story.stage >= 11 ? 'garden_bright' : 'garden_dark'),
};
const mapAudio = name => { const m = MAP_AUDIO[name]; return typeof m === 'function' ? m() : (m || name); };

/* mini-games that use another scene's audio (soundtrack, FX, sampler, ambience) until they get their own delivery */
const SHARED = {
  forest_climb: 'forest',                              // the tree climb plays the forest soundtrack and its bird sampler
  market_run: 'market',                                // the market jump and run: the market atmosphere
};

/* the first rule that matches wins: screens and overlays before mini-games before walking scenes */
function audioScene() {
  if (!story.started) return 'title';                  // the title screen, before Play
  if (creditsOpen()) return 'credits';                 // the credits (Dec 8): their own scene, silent until delivered
  if (travelMap.isOpen) return 'map';                  // the travel map, over whatever scene is behind it
  if (story.mg) { const g = activeMinigame(story.mg), id = (g && g.audio) || null; return SHARED[id] || id; }
  return cur && cur.name ? mapAudio(cur.name) : null;
}

/* soundtrack layers that follow the game: audio scene id -> the layers that should play right now.
   A scene enters with these layers; when the result changes, the new mix fades in on the next bar.
   Scenes without a rule play their default (layer 0) and can still be changed with gameAudio.setLayer(s). */
const upTo = n => Array.from({ length: n }, (_, i) => i);   // upTo(3) = [0, 1, 2]
const LAYERS = {
  map: () => upTo(1 + recCount()),                     // the base, plus one layer per place whose sound is recorded
  garden_dark: gardenLayers,
};

/* the garden: the base, plus one layer per hen picked up in the hen hunt; all layers once all 7 are home on the roost
   (at the start 4 are home and 3 loose, so the third catch completes the mix) */
function gardenLayers() {
  if (placedN() >= 7) return upTo(4);
  return upTo(1 + allHens().filter(h => h.caught).length);
}
/* a mini-game may set its own layers (registerMinigame({ layers: m => [...] }), e.g. the tree climb by height);
   otherwise the LAYERS rule of its audio scene applies */
function audioLayers(scene) {
  if (story.started && !travelMap.isOpen && story.mg) {
    const g = activeMinigame(story.mg);
    if (g && g.layers) return g.layers(story.mg);
  }
  const f = LAYERS[scene]; return f ? f() : undefined;
}

/* away: the phone is held upright, the game waits for it to be turned (suspends all audio).
   The menu only turns the music down, except while the developer menu is open: there the mixer must be audible. */
let dawPanel = null, devPanel = null;
/* while a recording plays its melody through the sampler (the bird at the top of the forest climb), the soundtrack
   is ducked so the melody stands out; it comes back when the recording ends (or is cut off) */
/* level and fades: SAMPLER_DUCK in src/AudioSettings.js */
let ducked = false;

/* after a scene's audio is loaded, its likely next scenes are downloaded in the background (then all the others):
   compressed they are small, and the switch then only has to decode. Not decoded ahead: that would cost memory. */
const NEXT = {
  title: ['garden_dark', 'map'],
  intro: ['garden_dark', 'map'], // the intro cutscene has no sound of its own
  outro: ['office'], // nor does the outro
  garden_dark: ['garden_bright', 'office'],
  garden_bright: ['credits', 'forest', 'market', 'race'], // the end card's Credits button: its music ready first (Dec 15)
  map: ['forest', 'market', 'race', 'garden_bright'],
};
let lastScene, lastBackend;
/* scenes whose melody (MIDI + sampler, game/melodies.js) is loaded when the player is there */
const MELODY_FOR = { church: 'church', church_rosewindow: 'church', market: 'market', market_run: 'market',
  forest: 'forest', forest_climb: 'forest', station: 'station', station_climb: 'station', station_maze: 'station', studio: 'studio' };
function prefetchNext(scene) {
  const b = gameAudio.backend;                      // (again once the engine has started)
  if (scene === lastScene && b === lastBackend) return;
  if (b !== lastBackend) prepareVoice();            // the speech sounds: loaded once the engine is there
  lastScene = scene; lastBackend = b;
  if (MELODY_FOR[scene]) prepareMelody(MELODY_FOR[scene]);
  gameAudio.prefetch([...(NEXT[scene] || []), '*']);
}
function duckForSampler() {
  const want = !!(story.recording && story.recording.sampler);
  if (want === ducked) return;
  ducked = want; gameAudio.duckMusic(want ? SAMPLER_DUCK.level : 1, want ? SAMPLER_DUCK.fadeDown : SAMPLER_DUCK.fadeUp);
}

function syncAudio(away) {
  devPanel = devPanel || document.getElementById('dp'); dawPanel = dawPanel || document.getElementById('dawov');
  /* 'menu' pauses the soundtrack and the atmosphere (the sounds, samplers and instruments go on): the menu, and (Dec 9)
     the studio computer, so the KE Studio's own sounds play without the studio soundtrack under them */
  const daw = !!(dawPanel && !dawPanel.hidden);
  const kind = away ? 'away' : (menuOpen && !(devPanel && !devPanel.hidden)) ? 'menu' : daw ? 'studio' : null;   // menu: the band filter (AudioSettings.js MENU_AUDIO); studio: music ducks
  const scene = audioScene();
  gameAudio.sync({ scene, layers: audioLayers(scene), paused: !!kind, pauseKind: kind, enabled: snd });
  setSynthSceneLevel(scene && SYNTH_SCENES[scene] != null ? SYNTH_SCENES[scene] : 1);   // the synth's level in this scene (AudioSettings.js)
  duckForSampler();
  prefetchNext(scene);
}

export { LAYERS, MAP_AUDIO, MELODY_FOR, NEXT, SAMPLER_DUCK, SHARED, audioLayers, audioScene, syncAudio, upTo };
