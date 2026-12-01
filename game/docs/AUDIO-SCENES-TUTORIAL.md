# Tutorial: adding your own audio scene

An **audio scene** is a soundtrack (up to 4 layers) plus the FX, stingers and sampler that belong to it. The game
asks for exactly one audio scene at a time (`src/game/audio.js`, once per frame); the wage audio engine crossfades
when the answer changes. Adding a scene always takes the same three steps:

1. **Files**: sound design delivers WAVs (and a JSON description) named after the scene's id.
2. **When**: one line in the game says when that id is the current scene.
3. **Layers** (optional): one line says which soundtrack layers play, depending on the game state.

As the example we use the travel map: id `map`, four layers, one more layer per recorded place.

---

## 1. Choose the id

Lowercase, `a-z 0-9 _`, no spaces: `map`, `studio_daw`, `garden_spring`. The id is the `[scene]` part of every
file name, so choose it before anything is exported.

Ids the game already asks for: `title`, `map`, every walking scene by its map name (`garden`, `office`, `church`,
`market`, `station`, `forest`, `studio`, `garage`) and the mini-games (`church_rosewindow`, `market_run`,
`station_maze`, `station_climb`, `forest_climb`, `race`). For those, step 2 is already done; just deliver files.

## 2. Deliver the files

Into `assets/audio/` (all 16-bit WAV, all layers exactly the same length, loopable, at most 72 s):

```
assets/audio/soundtrack/ke_st_map_layer_0.wav     base layer (always plays)
assets/audio/soundtrack/ke_st_map_layer_1.wav
assets/audio/soundtrack/ke_st_map_layer_2.wav
assets/audio/soundtrack/ke_st_map_layer_3.wav
assets/audio/soundtrack/ke_st_map.json            description (tempo, layer names), see below
assets/audio/fx/ke_fx_map_[name].wav              optional one-shots
assets/audio/stinger/ke_stinger_map_[name].wav    optional jingles
```

The description tells the engine the tempo, so layer changes land on the bar, and gives the layers names:

```json
{
  "$schema": "../../../docs/schema/ke-soundtrack.schema.json",
  "type": "ke-soundtrack",
  "scene": "map",
  "bpm": 100,
  "bars": 16,
  "layers": [
    { "layer": 0, "name": "base" },
    { "layer": 1, "name": "bells" },
    { "layer": 2, "name": "brass" },
    { "layer": 3, "name": "choir" }
  ]
}
```

Check: bars × 4 beats × 60 / bpm must equal the loop length (16 × 4 × 60 / 100 = 38.4 s). Masters in 24-bit?
`node src/engine/wage/tools/to16bit.mjs --out assets/audio/soundtrack masters/*.wav`.

Then, in the game folder:

```bash
npm run audio:check
```

It checks names, format, lengths and the description, and writes `assets/audio/manifest.json`. **The game only knows
scenes that are in the manifest**, so run it after every delivery. The new scene should now appear in its list.

## 3. Tell the game when the scene plays

Pick the case that fits:

| The scene is… | Do this | Where |
|---|---|---|
| a walking place with its own map | nothing: the id is the map's name | — |
| a walking place, but the files have another name | `MAP_AUDIO = { garden: 'dark_garden' }` | `src/game/audio.js` |
| a mini-game | `registerMinigame({ …, audio: 'my_game' })` | the mini-game's file |
| a screen or overlay (title, map, DAW, …) | one line in `audioScene()` | `src/game/audio.js` |

`audioScene()` checks its rules from top to bottom and the first match wins. Screens and overlays come first,
because they sit on top of whatever scene is behind them:

```js
function audioScene() {
  if (!story.started) return 'title';                  // the title screen, before Play
  if (travelMap.isOpen) return 'map';                  // the travel map, over whatever scene is behind it
  // your own, for example the DAW overlay in the studio:
  // if (!document.getElementById('dawov').hidden) return 'studio_daw';
  if (story.mg) { … return g.audio … }                 // mini-games
  return cur.name …                                    // walking scenes
}
```

Closing the overlay makes the rule false again, and the game falls back to the scene behind it automatically
(crossfade). You never call "stop" yourself.

## 4. Layers that follow the game (optional)

Without a rule a scene plays layer 0. A rule returns the layers that should play right now, and the game calls it
every frame:

```js
// src/game/audio.js
const LAYERS = {
  map: () => upTo(1 + recCount()),   // the base + one layer per recorded place: [0] … [0, 1, 2, 3]
};
```

- When the scene **starts**, it starts with these layers.
- When the result **changes** while the scene plays, the new mix fades in over 2 s, starting on the next bar
  (that's what the tempo in the description is for).
- Use layer names if the description has them: `() => recCount() >= 2 ? ['base', 'bells', 'brass'] : ['base']`.
- Indices that the delivery doesn't have are simply ignored, so a rule can be written before the files exist.
- Keep rules cheap (they run every frame) and read game state only, for example `story`, `recCount()` or the player.

More ideas: the race could add a layer per lap, or the garden one per hen back home.

## 5. One-off moments (optional)

For things that happen once rather than a state, call `gameAudio` where it happens. Every call returns `null` when
the sound isn't delivered, so keep the old synth as the fallback:

```js
import { gameAudio } from '../engine/audio/audio.js';

if (!gameAudio.stinger('win')) playJingle();                 // a mission is done
if (!gameAudio.fx('door', { pan: -0.4 })) tone(220, 0.1);    // FX of the current scene
gameAudio.setLayer('choir', true, { quantize: 'bar' });      // a single layer, independent of a rule
```

## 6. Try it

```bash
npm run audio:check
npm run dev            # open http://localhost:8080/#dev
```

Open the developer menu (`+`). The **Audio** section shows:

```
game: map · plays: map · layers 0 1 · 100 bpm · 12.4 / 38.4 s · running
```

- **game** is the id your rule produced. If it says *(no files)*, the id isn't in the manifest: check the file
  names, then run `npm run audio:check` again.
- **layers** is what your layer rule asked for.
- **Scene → any scene** plays a delivered soundtrack anywhere in the game, to audition it before step 3 is done.
  **Follow the game** hands control back.
- The layer buttons and the mixer change the sound live without touching any code.

Tests: `npm test` checks the scene ids (`tests/audio.js`, `tests/audio-scenes.js`). Add your scene's expectation
there, following the map example. `tests/audio-wage.js` checks the engine itself and needs http
(`npm run serve`, then `GAME_URL=http://localhost:8080/test.html npm test`).

## Checklist

| Problem | Cause |
|---|---|
| The developer menu says *(no files)* | Wrong file names, or `npm run audio:check` wasn't run after the delivery. |
| `audio:check` rejects the soundtrack | Layers of different length, not 16-bit, longer than 72 s, or no `layer_0`. The message says which. |
| Layer changes are late or early | The description's `bpm`/`bars` don't match the loop (`audio:check` warns). |
| The scene never starts | A rule above yours in `audioScene()` matches first. Overlays belong above mini-games and walking scenes. |
| Nothing plays at all | The page runs from `file://` (use `npm run dev`), or audio hasn't been unlocked by a first click or tap yet. |
