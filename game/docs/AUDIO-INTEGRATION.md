# Audio: preparing for the wage audio engine

The wage audio engine (`src/wage_engine`, documented in [`docs/wage-engine/`](wage-engine/Home.md)) is not wired in
yet. This page describes what is already prepared in the game, the audio scene ids sound design delivers for, the
steps to plug the engine in, and an inventory of every sound the game makes today.

## What is prepared

| Piece | File | What it does |
|---|---|---|
| One `AudioContext` | `src/engine/audio/context.js` | `acx()` creates it on first use. The audio engine gets the same context (`new AudioEngine({ context: acx() })`). |
| Synth bus | `src/engine/audio/context.js` | All built-in synth voices play into one gain node (`synthOut`) instead of straight into the speakers. `setSynthTarget(node)` routes that bus into a bus of the engine, so its master volume, pause and limiter apply to the old sounds too. |
| Audio interface | `src/engine/audio/audio.js` | `gameAudio`: `enterScene`, `fx`, `stinger`, `setLayers`, `setLayer`, `noteOn`, `noteOff`, `allNotesOff`, `setPaused`, `setEnabled`, `setVolume`, `setBackend`. The backend is silent for now (`NULL_BACKEND`). Every backend call is guarded, so audio errors never break the game. |
| Audio scenes | `src/game/audio.js` | Once per frame (`syncAudio` in `game/loop.js`) the game tells `gameAudio` which audio scene it is in, whether it is paused (menu open, phone held upright) and whether the sound switch is on. Only changes reach the backend. |
| Mini-game ids | `registerMinigame({ …, audio })` | Each mini-game names its own audio scene. |
| Asset folders | `assets/audio/{soundtrack,fx,stinger,sampler}/` | The layout of the delivery spec. The build copies `assets/audio/` to `dist/audio/`. |
| JSON schemas | `docs/schema/` | For `ke_st_[scene].json` and `ke_[instrument]_sampler.json`. In `assets/audio/<folder>/` the path is `"$schema": "../../../docs/schema/ke-soundtrack.schema.json"`. |
| Validator | `npm run audio:check` | Runs `src/wage_engine/tools/ke-audio-check.mjs assets/audio --manifest assets/audio/manifest.json` (adjust the path in `package.json` if the engine keeps its tools elsewhere). |
| Import alias | `tools/build.mjs` | Game code can `import { AudioEngine } from '@wage'`, which points to `src/wage_engine/src/index.js` (adjust if the entry file differs). |
| http server | `npm run serve`, `npm run dev` | The engine loads files with `fetch`, which browsers block on `file://`. Tests run over http with `GAME_URL=http://localhost:8080/test.html npm test`. |

## Audio scene ids

The id is the `[scene]` part of every file name (`ke_st_[scene]_layer_0.wav`, `ke_fx_[scene]_[name].wav`,
`ke_stinger_[scene]_[name].wav`).

| Id | When | Where it is decided |
|---|---|---|
| `title` | title screen (before Play) | `game/audio.js` |
| `garden` | the garden (start, hen hunt, ending, after the ending) | map name |
| `office` | the office (meeting, after the jingle) | map name |
| `church`, `market`, `station`, `forest` | walking around a place | map name |
| `studio` | the studio (incl. the DAW overlay) | map name |
| `garage` | the garage with the arcade machine | map name |
| `church_rosewindow` | church mission: the rose window puzzle (incl. its bell rhythm game) | `scenes/church/rose-window.js` |
| `market_run` | market mission: jump and run (incl. the trumpet rhythm game) | `scenes/market/jumprun.js` |
| `station_maze` | station mission, part 1: the S21 maze | `scenes/station/maze.js` |
| `station_climb` | station mission, part 2: the rooftop Tetris climb | `scenes/station/climb.js` |
| `forest_climb` | forest mission: the tree / TV tower climb | `scenes/forest/tree-climb.js` |
| `race` | the race back to the office (and the time trial after the ending) | `scenes/race/render.js` |

To give a walking scene a different id (for example a spring version of the garden after the ending), add it to
`MAP_AUDIO` in `src/game/audio.js` or extend `audioScene()` there.

A scene without delivered files is fine: the engine reports a missing scene as an `error` event and stays silent,
and the game keeps running.

## Plugging the engine in (next step, not done yet)

1. **Engine files.** The engine lives in `src/wage_engine/`. If its entry is not `src/wage_engine/src/index.js`, change
   the alias in `tools/build.mjs` and the path in the `audio:check` script.
2. **Deliveries.** Sound design puts 16-bit WAVs and their JSON descriptions into `assets/audio/…`;
   `npm run audio:check` validates them and writes `assets/audio/manifest.json`.
3. **A backend** `src/engine/audio/wage-backend.js` that fulfils the `AudioBackend` contract in
   `src/engine/audio/audio.js` on top of an `AudioEngine`:

   | `gameAudio` | wage audio engine |
   |---|---|
   | `enterScene(id)` | `audio.enter(id)` when `audio.manifest.scenes[id]` exists; otherwise stop the current soundtrack (or keep it, a design decision) |
   | `fx(name, opts)` / `stinger(name, opts)` | `audio.activeScene?.fx.play(name, opts)` / `…stingers.play(name, opts)` |
   | `setLayers(list, opts)` / `setLayer(l, on, opts)` | `audio.activeScene?.soundtrack.setLayers(…)` / `.setLayer(…)` |
   | `noteOn` / `noteOff` / `allNotesOff` | `audio.activeScene?.sampler.noteOn(…)` … |
   | `setPaused(p)` | see below |
   | `setEnabled(on)` | `audio.setVolume('master', on ? 1 : 0)` |
   | `setVolume(bus, v)` | `audio.setVolume(bus, v)` |

4. **Start-up** (in `src/main.js`, before the main loop):

   ```js
   import { AudioEngine } from '@wage';
   import { acx, setSynthTarget } from './engine/audio/context.js';
   import { gameAudio } from './engine/audio/audio.js';
   import { createWageBackend } from './engine/audio/wage-backend.js';

   const audio = new AudioEngine({ context: acx(), baseUrl: 'audio/', ignoreMuteSwitch: true });
   setSynthTarget(audio.buses.fx);              // the old synth through the engine's fx bus, master and limiter
   audio.loadManifest('audio/manifest.json')
     .then(() => gameAudio.setBackend(createWageBackend(audio)))
     .catch(e => console.warn('[audio] no manifest, playing without the audio engine', e));
   ```

   The game already sets `navigator.audioSession.type = 'playback'` (iOS: play with the silent switch on), which
   matches `ignoreMuteSwitch: true`. The engine's `autoUnlock` resumes the shared context on the first tap or key.
5. **Pause.** `audio.pause()` suspends the whole shared context, so the synth falls silent too, including the chime
   of the sound switch inside the menu. Suggestion: `setPaused` turns the music bus down
   (`setVolume('music', 0, { fade: 0.2 })`) while the menu is open, and uses `audio.pause()` only while the phone is
   held upright. `syncAudio(away)` in `src/game/audio.js` is the place to tell the two apart.
6. **Sounds one by one.** Replace synth calls with `gameAudio.fx(…)` as files arrive. Because `fx` returns `null`
   when a sound is not loaded, the synth can stay as the fallback:

   ```js
   if (!gameAudio.fx('jump', { randomPitch: 30 })) mgJumpSound();
   ```

7. **Tests.** Run them over http: `npm run serve` in one terminal, `GAME_URL=http://localhost:8080/test.html npm test`
   in another. `tests/audio.js` checks the audio scene ids and that all synth sound still leaves through one bus.

## Inventory: the sounds the game makes today

Everything is synthesised (`src/engine/audio/synth.js`, `sounds.js`, `scenes/race/audio.js`). This is the list
sound design can replace, scene by scene.

| Scene / module | Sounds | Notes |
|---|---|---|
| Garden: hens (`game/hens.js`, `scenes/garden/finale.js`) | `bell` on the hen scale (`SCALE`, C4–B4), a finale chime | one note per hen on the roost; a pitched instrument → **sampler** candidate |
| Garden: hill (`scenes/garden/levels.js`) | 2 tones | level change on the stairs |
| Player (`game/player.js`) | 2 tones | falling into the cold water ("Brr!") |
| Using things (`game/interact.js`) | 11 tones | gates, petting, picking up and placing hens, meeting |
| Effects (`game/effects.js`) | tone, clack | the flashlight switching on |
| Recordings (`game/recording.js`, `playSrc`) | church bells (`bigBell`), trumpet "Jingle Bells" (`trumpetNote` + `JB`), ticket machine (`beep`, `noiseHit`), departure board (`clack`), drill (`thump`, `noiseHit`), station sounds, bird song (`birdSong`) | the four sounds the story is about → **real recordings**; also used by the studio |
| Bird (`game/bird.js`) | `birdSong`, `sweep` | the bird in the forest |
| Rhythm strip (`minigames/rhythm.js`) | `bigBell`, `sweep`, `thump`, `clack`, `noiseHit`, tones | hits and misses of the arrow rhythm games (church, forest, station) |
| Church mission (`scenes/church/rose-window.js`) | 9 tones, `rwBell` | turning rings, solved, bell |
| Market mission (`scenes/market/jumprun.js`, `jumprun-level.js`) | 42 tones, `mgJumpSound`, `mgBell`, `trumpetNote`, `bell` | jump, stomp, coins/bells, hurt, flag; the trumpet game → **sampler** (the engine's trumpet description) |
| Station maze (`scenes/station/maze.js`) | 11 tones, `noiseHit`, `sweep`, `clack` | steps, caught, goal |
| Station climb (`scenes/station/climb.js`) | 15 tones | rotate, drop, line clear, top out |
| Forest climb (`scenes/forest/tree-climb.js`) | 10 tones, `hjSpark`, `noiseHit`, `sweep` | bounce, fall, checkpoints |
| Race (`scenes/race/race.js`, `audio.js`, `scoreboard.js`) | engine drone (2 oscillators + filter), music (`rcMusic`), crashes (`noiseHit`), scrapes, tones | engine → looping FX with `setPan`/volume; music → **soundtrack layers** |
| Cutscene home (`scenes/cutscenes/home.js`) | tones, `sweep`, `clack` | car arriving, door |
| Studio DAW (`scenes/studio/daw.js`) | `bell`, `trumpetNote`, `chirp`, `thump`, `clack`, `tick`, `beep`, `playJingle` | the four lanes of the jingle → should use the same recordings as the missions |
| Garage, arcade (`scenes/garage/*.js`) | tones, `clack` | garage door, arcade menu |
| UI (`game/ui/*.js`, `game/travel-map.js`, `game/achievements.js`) | tones | menu, sound switch chime, title, travel, medal |

Open points for sound design:

- The delivery spec names **Eb major / C minor** as the key. The game's own melodies are in **C major**
  (the hen scale `SCALE`) and the trumpet plays Jingle Bells from `JB` (`engine/audio/sounds.js`). If the
  recordings are in Eb, these notes need to move as well, or the spec gets an exception.
- The six arcade games in `assets/arcade/` are whole documents with their own sound; they are not part of this.
