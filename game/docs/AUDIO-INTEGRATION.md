# Audio: the wage audio engine in the game

The wage audio engine (`src/engine/wage`, documented in [`docs/wage-engine/`](wage-engine/Home.md)) is wired in.
This page describes how it is connected, the developer menu's Audio section, the audio scene ids sound design
delivers for, and an inventory of every sound the game makes (most of them are still the built-in synth).

**Adding your own audio scene, step by step: [AUDIO-SCENES-TUTORIAL.md](AUDIO-SCENES-TUTORIAL.md).**

## How it is connected

**All audio settings are in `src/AudioSettings.js`:** mixer levels (buses, atmospheres, FX, loops), engine options, transition and fade times, ducking, the race engine, which sampler plays which melody, the KE Studio tracks, the speech voices and the built-in synth. The developer menu's "Copy levels" output is pasted there.

| Piece | File | What it does |
|---|---|---|
| Engine | `src/engine/wage/` | The engine with its tools and tests. Game code imports it as `@wage` (alias in `tools/build.mjs` → `src/engine/wage/src/index.js`). |
| Start-up | `src/main.js` → `startWage()` in `src/engine/audio/wage-backend.js` | Fetches `audio/manifest.json` (= `assets/audio/manifest.json`, copied to `dist/audio/` by the build). Only if that works: creates the engine on the game's one `AudioContext`, routes the synth through it and makes it `gameAudio`'s backend. On `file://` or without a manifest nothing is created and the game sounds exactly as before. |
| Backend | `src/engine/audio/wage-backend.js` | Fulfils the `AudioBackend` contract (see below). Also offers `backend.dev` for the developer menu: mixer values, scene override, state. |
| One `AudioContext` | `src/engine/audio/context.js` | `acx()` creates it; the engine gets the same context. |
| Synth bus | `src/engine/audio/context.js` | All built-in synth voices play into one gain node. `startWage()` routes it into a gain of its own ("synth" in the mixer) that feeds the engine's master bus, so master volume, limiter and the "away" pause apply to the old sounds too. |
| Audio interface | `src/engine/audio/audio.js` | `gameAudio`: `enterScene`, `fx`, `stinger`, `setLayers`, `setLayer`, `noteOn`, `noteOff`, `allNotesOff`, `setPaused(paused, kind)`, `setEnabled`, `setVolume`, `setBackend`. Silent (`NULL_BACKEND`) until the engine is up. Every backend call is guarded, so audio errors never break the game. |
| Audio scenes | `src/game/audio.js` | Once per frame (`syncAudio` in `game/loop.js`) the game tells `gameAudio` its audio scene (`audioScene()`), the soundtrack layers it wants (`LAYERS`), whether it is paused and why (`'menu'` or `'away'` = phone held upright), and whether the sound switch is on. Only changes reach the backend; a change of layers fades in on the next bar. |
| Mini-game ids | `registerMinigame({ …, audio })` | Each mini-game names its own audio scene. |
| Assets | `assets/audio/{soundtrack,fx,stinger,sampler}/` | 16-bit WAVs and their JSON descriptions, in the layout of the delivery spec. |
| JSON schemas | `docs/schema/` | For `ke_st_[scene].json` and `ke_[instrument]_sampler.json` (`"$schema": "../../../docs/schema/ke-soundtrack.schema.json"`). |
| Validator | `npm run audio:check` | `src/engine/wage/tools/ke-audio-check.mjs assets/audio --manifest assets/audio/manifest.json`. **Run it after every delivery**: the game only knows what is in the manifest. |
| http server | `npm run dev`, `npm run serve` | The engine loads files with `fetch`, which browsers block on `file://`. |

### What the backend does

| `gameAudio` | wage audio engine |
|---|---|
| `enterScene(id)` | `audio.enter(id)` (crossfade) when sound design delivered that scene; for any other id the current music fades out |
| `fx(name, opts)` / `stinger(name, opts)` | the current scene's `fx.play` / `stingers.play` → voice, or `null` (not delivered: keep the synth as the fallback) |
| `setLayers(list, opts)` / `setLayer(l, on, opts)` | the current soundtrack's layers, by index or by name from its description |
| `noteOn` / `noteOff` / `allNotesOff` | the current scene's sampler (its `"sampler"` in `ke_st_[scene].json`) |
| `setPaused(true, 'menu')` | music bus to 0 (0.25 s); UI chimes of the synth stay audible. **Not while the developer menu is open**, so the mixer can be heard. |
| `setPaused(true, 'away')` | `audio.pause()`: the whole context is suspended (synth included) until the phone is turned back |
| `setEnabled(on)` | master bus to 0 / the mixer's master value (the sound switch in the menu) |
| `setVolume(bus, v)` | the mixer: `master`, `music`, `fx`, `stinger`, `sampler`, `synth` (0–1) |

The engine's own unlock primer plays into its master bus, so every sound reaches the speakers through one path
(limiter) — `tests/audio.js` checks that.

## Developer menu: Audio

Open the developer menu (`#dev` in the URL, `+`, five taps on the menu title, or the Konami code). Below the story
jumps is the **Audio** section (`src/debug/audio-dev.js`):

- **Status**: the scene the game asks for (and whether files exist for it), the scene that plays (forced or
  following the game, loading), its tempo, the loop position, and the context state. Without the engine it says
  why (`file://`, no manifest, …).
- **Scene**: *Follow the game* (default) or any delivered scene. A forced scene keeps playing wherever you walk,
  so a soundtrack can be auditioned in any place of the game. Back to *Follow the game* to hand control back.
  (FX, stingers and the sampler then come from the forced scene too.)
- **Layers**: one button per layer of the playing soundtrack (on/off, 0.4 s fade) and a level fader per layer.
- **Mixer**: a fader per bus: Master, Music, FX, Stinger, Sampler and the old Synth. *Reset mixer* sets all to 100 %.

The mixer values are not saved; a reload starts at 100 %. To test in the game itself, open the developer menu,
choose a scene, close the menu (Back): the choice stays until you set *Follow the game* again.

## Audio scene ids

The id is the `[scene]` part of every file name (`ke_st_[scene]_layer_0.wav`, `ke_fx_[scene]_[name].wav`,
`ke_stinger_[scene]_[name].wav`).

| Id | When | Where it is decided |
|---|---|---|
| `title` | title screen (before Play) | `game/audio.js` |
| `credits` | the credits (from the menu or the end card); silent until its files are delivered. Its music: `soundtrack/ke_st_credits_layer_0.wav` (+ `ke_st_credits.json`), see "Credits music" below | `game/audio.js` (`creditsOpen()`, `game/ui/credits.js`) |
| `map` | the travel map is open (over any scene); layers: the base + one per recorded place | `game/audio.js` (`LAYERS`) |
| `garden_dark` / `garden_bright` | the garden: dark for the whole game, bright only from the ending on, when the rainbow appears (`story.stage >= 11`) | `MAP_AUDIO` in `game/audio.js`. Dark: the garden soundtrack (layers = base + one per hen picked up) and `ke_amb_garden_dark`. Bright: `ke_amb_garden_bright`, its soundtrack `ke_st_garden_bright_layer_0.wav` when it is rendered |
| `office` | the office (meeting, after the jingle) | map name |
| `church`, `market`, `station`, `forest` | walking around a place | map name |
| `studio` | the studio (incl. the DAW overlay) | map name |
| `garage` | the garage with the arcade machine | map name |
| `church_rosewindow` | church mission: the rose window puzzle (incl. its bell rhythm game) | `scenes/church/rose-window.js` |
| `market_run` | market mission: jump and run (incl. the trumpet rhythm game) | `scenes/market/jumprun.js` |
| `station_maze` | station mission, part 1: the S21 maze | `scenes/station/maze.js` |
| `station_climb` | station mission, part 2: the rooftop Tetris climb | `scenes/station/climb.js` |
| `forest_climb` | forest mission: the tree / TV tower climb. **Plays `forest`** (soundtrack and bird sampler) until it gets its own files: `SHARED` in `game/audio.js` | `scenes/forest/tree-climb.js` |
| `race` | the race back to the office (and the time trial after the ending) | `scenes/race/render.js` |

To give a walking scene a different id (for example a spring version of the garden after the ending), add it to
`MAP_AUDIO` in `src/game/audio.js` or extend `audioScene()` there.

A scene without delivered files is fine: the engine reports a missing scene as an `error` event and stays silent,
and the game keeps running.

## The pause menu: band filter on the game bus

Since Dec 10 the engine has a pre-master **game bus**: music, atmospheres, FX, stingers, samplers and the built-in
synth all go through it; UI sounds (`uiTone()` in `engine/audio/synth.js`: the menu's clicks, the Play chime) go
straight to master. When the pause menu opens, a highpass and a lowpass on the game bus glide to a band around
1 kHz within 1 s (the game keeps sounding, muffled); when it closes they open again within 0.5 s.
At rest the game bus takes a dry path, so nothing is coloured while you play.

- Settings: `MENU_AUDIO` in `src/AudioSettings.js` (centre, width in octaves, resonance, level, close / open time).
  `mode: 'duck'` brings back the old behaviour (music and atmospheres fade out).
- The KE Studio computer still ducks the music (its instruments must be heard clearly).
- Engine API: `audio.setGameFilter(on, { centerHz, octaves, resonance, level, time })`, `audio.buses.game`.

## Atmospheres (ambience)

A scene can have one looping atmosphere under its music: `assets/audio/ambience/ke_amb_[scene].wav` (16-bit, at most
90 s like a soundtrack loop). It plays on its own mixer bus (`ambience`, in the developer menu), is not turned down
by stingers or the menu, starts and stops with its scene and crossfades with it. A scene may have an atmosphere and
no soundtrack (today: `market`, `garden_bright`).

| Scene | Atmosphere |
|---|---|
| `garden_dark` / `garden_bright` | `ke_amb_garden_dark.wav` / `ke_amb_garden_bright.wav` |
| `forest` (also the tree climb) | `ke_amb_forest.wav` |
| `market` (also the jump and run: `SHARED.market_run`) | `ke_amb_market.wav` |
| `race` | `ke_amb_race.wav` |

The race's FX `ke_fx_race_honk_0..2.wav`: the car you hit honks (`rcCrash` in `scenes/race/race.js`), one of the three
in turn, a little pitch variation and panned to the side of the hit; the synth crash noise stays under it.

## Held loops: the race car's engine

A held loop is one recording that keeps playing while the game changes its pitch, volume and tone (a car engine,
a motor). File: `assets/audio/loop/ke_loop_[scene]_[name].wav`, a seamless loop (16-bit, like everything else).
`npm run audio:check` lists it with its scene (`loops engine`), the build encodes it with the same wrap-around pad as
the soundtracks, so the compressed file loops without a gap.

- **Engine:** `scene.loops.start(name, { rate, volume, tone, fadeIn })` returns a voice; `voice.set({ rate, volume, tone }, glide)`
  glides there (every frame is fine), `voice.setPitch(semitones)`, `voice.stop({ fade })`. One voice per name; the loops
  stop with their scene and are silent while the menu is open.
- **Game:** `gameAudio.loop('engine', {...})` returns a handle, or null until the scene's audio has loaded (keep a fallback
  and try again next frame).
- **Race:** `src/scenes/race/audio.js`. The pitch follows the speed (`rateIdle` 0.8 standing, `rateTop` 1.6 at top
  speed); speeding up adds up to `accelSemis` (+1.5), braking or rolling `brakeSemis` (-1), with a brighter or duller
  lowpass and a little more or less volume. All values are in `RACE_ENGINE` in `src/AudioSettings.js`; at a steady speed the volume ramps down (steadyAfter 1 s, then over steadyFade 2 s to steadyVolume). Until the
  recording has loaded, the old synth engine plays.
- **Level:** `LOOPS.race.engine` in `src/AudioSettings.js`, live under Developer menu > Audio > "This scene".
- **Source:** the recording as delivered is kept in `source-audio/loop/ke_car_engine_0.wav`; the game file is a 2.63 s
  crossfaded loop cut from it (from 0.1 s, 0.25 s crossfade at a point that matches the engine's cycle).

## KE Studio: the samplers as instruments

The studio's DAW (`src/scenes/studio/daw.js`) plays its tracks with the delivered samplers, whatever audio scene is
on. Each sampler is loaded as its own engine scene without music (`instrument_<name>`), so it stays loaded through
scene changes until `gameAudio.unloadInstrument(name)`.

| Track | Sampler | Notes (the synth's) |
|---|---|---|
| Bells | `bell` (`range: 24`: C5..C6 from its C4 root) | C5 E5 G5 C6 G5 E5 G5 C5 |
| Trumpet | `trumpet` | E4 E4 E4 E4 G4 C4 D4 E4 |
| Machines | none yet: synth | |
| Bird | `bird` (round robin) | the synth's chirp contour as semitones above C4: C#4 E4 D4 F#4 C4 F4 C#4 F#4 |

They load when the DAW opens (only the notes above are resampled ahead). Until then, or without the engine, the synth
plays: `gameAudio.playNote(instrument, note, velocity)` returns `null` when it can't play, the same pattern as
`noteOn`. To change a track's notes, edit `SAMPLED` in `daw.js`.

## Melodies from MIDI: church bells, market trumpet

The rhythm games that record a melody, and the KE Studio, read it from a MIDI file and play it with a delivered sampler
(`src/game/melodies.js`):

| Scene | File (`assets/audio/midi/`) | Sampler | Plays in |
|---|---|---|---|
| church | `ke_midi_church.midi` (C3..C4, the bell ringers' peal) | `bell` (`range: 24`) | the bell rope rhythm game (`src/minigames/rhythm.js`), its playback |
| market | `ke_midi_market.midi` (Jingle Bells, C4..G4) | `trumpet` | the trumpet rhythm game in the jump and run (`src/scenes/market/jumprun.js`), its playback |
| forest | `ke_midi_forest.midi` (the bird's song, A3..G4) | `bird` (C4 = the recordings' own pitch) | the bird rhythm game at the top of the tree, its playback |
| station | `ke_midi_station.midi` (gong G4..G5; channel 10: 75 board flap, 76 drill) | `bell` for the gong, synth for the noises | the rhythm game on the station roof |
| studio | `ke_midi_studio.midi` (one eighth note per step, 8 steps) | channel 1 `bell`, 2 `trumpet`, 4 `bird`; channel 10 machines (36 kick, 38 snare, 42 hat, synth) | the KE Studio DAW's note for every step, and the jingle at the end |

Channel 10 (MIDI drums) never goes to a sampler: its notes pick a synth noise (`DRUMS` in `src/game/melodies.js`).

- **Notes and timing** come from the file: a note's start is when its arrow must be hit, its length is how long the
  trumpet holds it (bells ring out). The arrows are not in the file: the game's own arrow list is used in turn.
  More or fewer notes than before are fine.
- **When it loads:** the file and the sampler load as soon as the player is at the church or the market (map or
  mission, `MELODY_FOR` in `src/game/audio.js`). Until then, and without the audio engine, the built-in melody and
  the synth play, as before.
- **New melodies:** export a MIDI file from any DAW (one track, or several: all notes are used), name it
  `ke_midi_[scene].midi`, put it in `assets/audio/midi/`, run `npm run audio:check`. The check lists each file's
  notes, length and range. Keep the notes inside the sampler's range (bell: C2..C6; trumpet: F#3..F#6, its C4, C5 and C6 recordings ± 6 semitones).
- The two files in the repository were written from the melodies the game had built in, so the game plays exactly
  as before, now with the samplers.

## Loading: formats, start screen, prefetch, caching

The delivered WAVs are large (16-bit stereo, 48 kHz: about 190 KB per second; all scenes together about 130 MB).
Four things keep the waiting short, also on a phone over Wi-Fi:

**1. Compressed copies (`npm run build`, `tools/audio-convert.mjs`).** The build converts every WAV in `assets/audio`
into Opus (`.ogg`, about 11 times smaller) and AAC (`.m4a`, about 8 times smaller) in `dist/audio`, and adds a
`delivery` section to `dist/audio/manifest.json`. The engine plays the first format the browser can decode (Opus in
Chrome, Firefox, Edge, Android and Safari 17+; AAC everywhere else). If a file does not decode, it uses the next format
and finally the WAV, which stays in `dist/audio` as the last fallback.
- Soundtrack loops stay sample-exact: each file is encoded with 0.25 s of the loop's own end before it and of its
  start after it, and the engine loops exactly over the WAV's samples in between. The codec's own silence at the start
  and end never reaches the loop point.
- ffmpeg does the converting: `npm install` puts one in (`ffmpeg-static`). Instead you can use `FFMPEG_PATH=/path/to/ffmpeg`
  or an `ffmpeg` on the PATH. Without ffmpeg, the build ships the WAVs only, as before.
- Only new or changed WAVs are encoded (the cache is in `node_modules/.cache/audio-convert`), so the first build takes
  a few seconds and the next ones don't.
- `npm run build:wav` (or `AUDIO_CONVERT=0`) skips the conversion. To try a format, open the game with
  `deliveryFormats` set in `startWage` (`src/engine/audio/wage-backend.js`), e.g. `['m4a']`.
- The developer menu's status line shows which formats this browser uses (`dev.formats`).

**2. Start screen (`src/game/ui/boot.js`).** Shown over the title screen until the title music has loaded, then
"Start". The tap or key that closes it also unlocks audio, which browsers only allow after a user gesture, so the title
music starts at once. After 8 s "Start" appears anyway, and the music joins when it is there. Automated tests skip the
start screen (`navigator.webdriver`), and so does `#noboot` in the URL.

**3. Prefetch (`NEXT` in `src/game/audio.js`).** Once a scene's audio is loaded, the files of the scenes the player
probably goes to next download in the background, then those of all other scenes. They are only downloaded, not
decoded: decoded audio takes about 4 times the WAV's size in memory, so decoding everything up front could crash
mobile browsers.
- Up to 32 MB of compressed files stay in memory (`prefetchBudget`); anything more is left to the browser's cache.
- Switching scenes then only has to decode, which is quick.
- If a scene still takes longer than 1.2 s, a small "Loading music …" badge shows until it plays.

**4. Caching (`tools/cache-headers.mjs`).** One rule set for the dev server and for production:

| Files | Cache-Control | Why |
|---|---|---|
| `audio/**/*.<hash>.ogg` / `.m4a` | `public, max-age=31536000, immutable` | the name changes when the content does: keep it forever |
| `audio/**/*.wav` | `public, max-age=86400, must-revalidate` | the fallback |
| everything else (`index.html`, `manifest.json`) | `no-cache` | always revalidated (cheap `304` when unchanged), so a new build shows up at once |

- `npm run dev` / `npm run serve` send these headers, answer `304` to unchanged files, and gzip text (`index.html`
  goes from about 1.2 MB to 0.4 MB).
- The build writes the rules as `dist/_headers` (Netlify, Cloudflare Pages) and `dist/.htaccess` (Apache).
- **GitHub Pages** (how the site is published: `.github/workflows/pages.yml`) ignores both files and sends
  `Cache-Control: max-age=600` for everything. That still works: the hashed audio is cached for 10 minutes instead of a
  year, and the engine fetches `manifest.json` with `cache: 'no-cache'`, so a new deploy's file names are seen at once.
- For nginx:

  ```nginx
  location ~* "\.[0-9a-f]{8}\.(ogg|m4a)$" { add_header Cache-Control "public, max-age=31536000, immutable"; }
  location ~* "\.wav$"                     { add_header Cache-Control "public, max-age=86400, must-revalidate"; }
  location /                               { add_header Cache-Control "no-cache"; }
  types { audio/ogg ogg; audio/mp4 m4a; audio/wav wav; }
  ```

Testing from another device: `npm run dev` serves on all network interfaces, so a phone can open
`http://<your computer's IP>:8080/`.

## Next steps

1. **Deliveries.** Sound design puts 16-bit WAVs and their JSON descriptions into `assets/audio/…` (24-bit masters:
   `node src/engine/wage/tools/to16bit.mjs --out assets/audio/soundtrack <files>`), then `npm run audio:check`.
2. **Scene ids.** Files are named after the audio scene ids above. Deliveries with other names (today: `dark_garden`,
   `office_one`, `title_epic`, `fight`) play only when forced in the developer menu. To play one in a place, rename
   the files or add it to `MAP_AUDIO` in `src/game/audio.js` (for example `{ garden: 'dark_garden' }`).
3. **Sounds one by one.** Replace synth calls with `gameAudio.fx(…)` as files arrive. Because `fx` returns `null`
   when a sound is not loaded, the synth can stay as the fallback:

   ```js
   if (!gameAudio.fx('jump', { randomPitch: 30 })) mgJumpSound();
   ```

4. **Tests.** `npm test` (file://) runs the game without the engine, as before. Over http the engine is on:
   `npm run serve` in one terminal, `GAME_URL=http://localhost:8080/test.html npm test` in another.
   `tests/audio.js` checks the audio scene ids and the single path to the speakers; `tests/audio-wage.js` (http only)
   checks that the engine starts, the developer menu's Audio section, the scene override and the mixer.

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
| Bird (`game/objects/Bird.js`) | `birdSong`, `sweep` | the bird in the forest |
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

## Credits music

The credits (`game/ui/credits.js`, opened from Menu > Settings > Credits and from the end card) are their own audio scene,
`credits`. Everything is wired; only the files are missing, so the credits are silent for now:

1. Put the loop into `assets/audio/soundtrack/`: `ke_st_credits_layer_0.wav` (16-bit, at most 90 s, it loops while the
   credits are open). More layers are possible (`_layer_1` …), like any soundtrack; without a layer rule the scene plays layer 0.
2. Add its description `ke_st_credits.json` (bpm, bars, beatsPerBar, key: copy another `ke_st_*.json`).
3. Run `npm run audio:check` in `game/` (writes it into `manifest.json`).

Opening the credits crossfades from the scene's music into it, closing them crossfades back. After the ending its files
are downloaded first in the background (`NEXT.garden_bright` in `game/audio.js`), so it starts right away from the end
card. Its level: `LEVELS` / the mixer like every soundtrack. The scroll always takes `CR_DURATION` = 77 s from opening to the last name (`game/ui/credits.js`), whatever the list's length, so a 77 s piece fits it exactly.
