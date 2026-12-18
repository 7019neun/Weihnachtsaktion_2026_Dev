# Architecture

The game used to be one `index.html` (1.1 MB, about 7,000 lines, one script). It is now split into ES modules that
the build bundles back into a single HTML file. The game plays exactly as before: the same Playwright tests pass,
and every entry of the developer menu was compared against the original.

## Folders

```
index.html            markup only; the build fills in <!-- build:css --> and <!-- build:js -->
css/                  styles, in cascade order (main.css imports them; later files override earlier ones)
assets/
  fonts/              VT323.woff2 (inlined by the build)
  arcade/             the six arcade games that run as whole HTML documents (inlined as text)
  characters/         (Dec 16) the team as drawn, one PNG per frame: <who>-<front|back|left|right>-<sit|stand>.png (not in the build:
                      tools/gen-team.mjs turns them into src/sprites/team-data.js)
  audio/              soundtrack/ fx/ stinger/ sampler/ for the audio engine (copied to dist/audio/)
src/
  main.js             imports every part and starts the game
  engine/             the framework: nothing in here knows the story
  game/               the game's systems: state, player, story logic, HUD, UI, the travel map, audio scenes
  scenes/<place>/     one folder per place: its sprites, its map, its mission
  minigames/          what several scenes share (the rhythm strip)
  arcade/             games drawn on the arcade screen
  data/               texts and dialogue (English and German)
  sprites/            sprites used in more than one scene
  debug/              developer menu (audio-dev.js: its Audio section), test hook
  engine/wage/        the wage audio engine (imported as '@wage'); engine/audio/wage-backend.js connects it to gameAudio
tools/                build.mjs, serve.mjs, gen-team.mjs (the team's drawn sprites → src/sprites/team-data.js)
tests/                Playwright tests (npm test)
docs/                 this file, AUDIO-INTEGRATION.md, the audio engine's wiki and JSON schemas
```

## Layers

```
engine/      canvas, clock, palette, gfx, pixel fonts, random, tilemap, input, touch, i18n,
             audio/ (context, synth, sounds, the audio interface), travel-map (the class)
   ↑
game/        state, world, player, actors, hens, dialog, quest, HUD, effects, places, recording,
             minigames (registries), controls, travel-map (the instance), audio (scene ids), ui/, loop
   ↑
scenes/      garden, office, church, market, station, forest, studio, race, garage, cutscenes,
             photo (Dec 16: group_photo, the whole team in one picture; in the developer menu, Extras: as a print, and
             Dec 17 as wide as the screen, no border, upright phones too)
minigames/, arcade/, debug/
```

Two rules keep this readable:

1. **Imports only point downwards** (or sideways inside a layer). `engine/` imports nothing from the other folders.
2. **The import graph has no cycles.** ES modules run in the order of their imports, so a cycle would make the
   start-up order depend on which file happens to be imported first. Without cycles every module runs after
   everything it needs.

When a lower layer needs something from a higher one (the engine has to ask the game what ESC does, the main loop
has to run whichever mini-game is active), the higher layer **registers** itself. That is the place to look when
adding something:

| Registry / hook | Where | Who registers |
|---|---|---|
| `inputHooks` (ESC, H, SPACE, ENTER, menu blocks keys) | `engine/input.js` | `game/controls.js` |
| `touchHooks` (which buttons a scene shows, input mode, joystick) | `engine/touch.js` | `game/controls.js`, `debug/dev-menu.js` |
| `registerMinigame({ key, update, render, pad, audio })` | `game/minigames.js` | each mission module |
| `registerMission(place, start, on?)` | `game/minigames.js` | the first mini-game of each place |
| `registerUseHandler(fn)` (things you can use) | `game/interact.js` | `game/extras.js` |
| (Dec 16) an actor's own behaviour: a class with `update(dt)`, `draw(cx, cy)`, `pose()` | `engine/world/GameObject.js` | `game/objects/` (Hen, Cat, Bird, Visitor, Person), `scenes/garden/Dome.js`, `scenes/studio/Swobi.js` |
| `onOverlayEscape(kind, fn)` (ESC on an overlay) | `game/ui/overlays.js` | travel map, studio, arcade, scoreboard |
| `onMenuOpen(fn)` | `game/ui/menu.js` | `game/achievements.js` |
| `renderer.pipeline('walk').insertAfter(id, pass)` (a render step) | `game/render/pipelines.js` | a module that draws (see `docs/ARCHITECTURE-NEXT.md`) |
| `BUILD[name] = buildFn` (maps built on first visit) | `game/state.js` | `game/world.js`, `scenes/garage/garage.js` |

## Shared state

- `story` (`game/state.js`) holds where the story stands, as before.
- A module owns its own variables. When another module has to change one, it calls a setter that the owner exports
  (`setLang()`, `setPrev()`, `setNear()`, `setQSig()`, …). A plain assignment to an imported variable is
  not possible in ES modules, and the setters make such changes easy to find.

## The travel map

The map with the four places is one object that every scene uses:

```js
import { travelMap } from '../../game/travel-map.js';

travelMap.open();            // show it (ignored while another overlay is open or a fade runs)
travelMap.close();
travelMap.goTo('church');    // close it and travel (starts the place's mission if it has one)
travelMap.openIn(1.8);       // open it in 1.8 s, e.g. after a recording
travelMap.tick(dt);          // in the update of every scene that may open it later
travelMap.refresh();         // after a language change
travelMap.isOpen, travelMap.selected
```

The class is `engine/travel-map.js` (`TravelMap`). It knows nothing about the story: the places, the picture, which
places are done and what travelling means are options. `game/travel-map.js` creates the game's instance with the
Stuttgart picture, the four places and the travel rules.

## The main loop

`game/loop.js` runs once per animation frame:

1. touch buttons for the scene (`padTick`), achievements;
2. a mini-game is running: `minigameUpdate` / `minigameRender` (the registry) and the rhythm strip;
   (Dec 16: the loop runs the active scene, `game/core/scenes.js`: each place is a `WalkScene`, each mini-game a
   `MinigameScene`, `engine/core/Scene.js`)
   otherwise the walking scene: `update` (`game/update.js`) and `renderWalk` (`game/render/pipelines.js`): the renderer
   (`engine/gfx/Renderer.js`) runs the 'walk' pipeline, an ordered list of render passes (`game/render/walk-passes.js`);
   a mini-game runs the 'minigame' pipeline (its own drawing, the rhythm strip, the phone);
   a map's lights (`map.lights`, `engine/gfx/LightSet.js`), height map (`map.heights`, `engine/world/HeightMap.js`) and
   particle effects (`map.effects`, `engine/fx/`) reach every pass through the frame;
   (Dec 16) indoors (`map.indoor`, the office) the IndoorLight pass (`game/render/indoor-light.js`) lights the room from its lights,
   and `map.around` draws what is round a map narrower than the screen;
3. the audio scene, pause and the sound switch go to the audio interface (`syncAudio`).

Errors never stop the game: each frame is caught, the last error shows in the developer menu.
The frame time `dt` is clamped to 0…50 ms. A negative step could occur in the original right after an overlay
closed; it made animation frames index `-1` (a rare "Cannot read properties of undefined (reading 'height')").

## Adding things

**A new place with a walking map**

1. `src/scenes/<place>/map.js`: `function buildX() { beginMap(…); …; return endMap('<place>', spawn); }`
2. Register the builder: `BUILD.<place> = buildX;` (or add it to the list in `game/world.js`).
3. Add a spawn point to `SPAWN` and, if it belongs on the travel map, an entry to `PLACES` in `game/places.js`.
4. Import the module in `src/main.js`.

**A drawn character sprite** (Dec 16: Alec, Ari, Dome, Fabio, Florian, Joel, Jonathan, Marion, Nico, Swobi)

1. Save the frame as `assets/characters/<who>-<view>-<pose>.png`: `who` the team id (`TEAM` in `scenes/office/map.js`, `'dome'`,
   `'swobi'`), `view` front/back/left/right (the direction d/u/l/r), `pose` sit/stand. 18 x 26 px with the outline, drawn like
   the generated frames (the feet at 9, 25); alpha is all or nothing (below 128: empty).
2. `node tools/gen-team.mjs` writes `src/sprites/team-data.js` (generated: never edited by hand).
3. The character's sprite set comes from `teamFrames(who, pal)` (`sprites/team.js`): the drawn frames, a direction drawn sitting
   or standing used for both, a side view mirrored for the other side, everything not drawn generated from `pal` as before
   (`buildFrames`, `sprites/player.js`).

**A new mini-game**

```js
function myStart() { story.mg = { my: true, phase: 'play', t: 0 }; }
registerMinigame({ key: 'my', update: myUpdate, render: myRender, pad: m => 'dpad', audio: 'place_mygame' });
registerMission('place', myStart);   // if travelling to 'place' should start it
```

`pad` names the on-screen buttons (`data-ctx` of `#touch`, see `css/06-touch.css`); `audio` is its audio scene id.

## Build, development, tests

```
npm install            esbuild and playwright
npm run build          dist/index.html (the game) and dist/test.html (the game plus window.__game for the tests)
npm run dev            rebuild on every change and serve dist/ at http://localhost:8080/
npm run serve          serve dist/ only
npm test               every test in tests/ against dist/test.html (GAME_URL=http://… to test over http)
npm test -- smoke      only the tests whose file name contains "smoke"
```

The build inlines styles, the font and the arcade games into one HTML file, as before; `assets/audio/` is copied
next to it because the audio engine fetches its files. Browsers block `fetch` on `file://`, so as soon as the
audio engine is in, open the game through `npm run serve` or `npm run dev`.

`window.__game` (only in `dist/test.html`): `story`, `p`, `dlg`, `ctx()` (touch button set), `rh()` (rhythm game),
`audio` (the audio interface), `map` (the travel map).

Not part of the build: the old `build.py` mentioned in the arcade comments (Content Security Policy hashes for the
arcade frames) was not available; if the published page needs a CSP, it has to be added to `tools/build.mjs`.
