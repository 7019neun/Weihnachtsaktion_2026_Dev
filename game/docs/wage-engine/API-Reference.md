# API reference

Everything is exported from `src/index.js`. Times are in seconds, volumes are linear gain
(1 = unchanged), pan is −1…1, and notes are MIDI numbers (60 = C4).

---

## `AudioEngine`

```js
new AudioEngine(options?)
```

### Options

| Option | Default | |
|---|---|---|
| `baseUrl` | `''` | URL of the assets folder |
| `folders` | `{ soundtrack: 'soundtrack/', fx: 'fx/', stinger: 'stinger/', sampler: 'sampler/' }` | sub-folder per kind; `null` = flat folder |
| `resolveUrl` | `null` | `(fileName, kind) => url`, overrides `baseUrl`/`folders` (CDNs, hashed names); `kind` is `'soundtrack' \| 'fx' \| 'stinger' \| 'sampler'` |
| `fetch` | `globalThis.fetch` | custom loader (tests, service workers, asset packs) |
| `context` | new `AudioContext` | share an existing context (it won't be closed by `dispose()`) |
| `latencyHint` | `'interactive'` | |
| `maxLayers` | `4` | |
| `maxLoopSeconds` | `90` | longer soundtracks and ambiences are rejected |
| `maxFxPerScene` | `16` | |
| `strictFormat` | `true` | reject anything that isn't 16-bit PCM WAV |
| `strict` | `false` | `preload`/`enter` reject with `SceneLoadError` on any problem |
| `loadConcurrency` | `4` | parallel fetch + decode jobs |
| `deliveryFormats` | `'auto'` | compressed copies from `manifest.delivery`: `'auto'` = the formats this browser decodes (manifest order), an array of extensions (`['ogg', 'm4a']`), or `false` = WAV only. Always falls back to the next format and the WAV. |
| `canPlayType` | `HTMLAudioElement.canPlayType` | `(mime) => '' \| 'maybe' \| 'probably'` (tests) |
| `prefetchBudget` | `32 MB` | bytes `prefetch()` keeps in memory; more is left to the HTTP cache |
| `limiter` | `true` | limiter on the master bus |
| `autoUnlock` | `true` | resume audio on the first click/tap/key (and after iOS interruptions) |
| `suspendWhenHidden` | `true` | suspend while the tab is hidden |
| `ignoreMuteSwitch` | `false` | iOS: play even when the silent switch is on |
| `dropWhenSuspended` | `true` | drop FX/stinger plays while audio is locked |
| `fxVoicesPerSound` | `4` | |
| `fxMaxVoices` | `32` | per scene |
| `stingerDuck` | `0.3` | music level during stingers |
| `volumes` | all `1` | initial `{ master, music, fx, stinger, sampler }` |

### Methods

| Method | Returns | |
|---|---|---|
| `loadManifest(url)` | `Promise<this>` | fetch and set the manifest |
| `setManifest(obj)` | `this` | |
| `preload(scene)` | `Promise<Scene>` | load without playing; `scene` = name, definition or `Scene` |
| `enter(scene, { crossfade = 1, fadeIn = 0, layers, autoplay = true })` | `Promise<Scene>` | make active, start music, crossfade, unload the previous scene |
| `unload(scene, { stop = true, fade = 0.05 })` | | release a scene |
| `setVolume(bus, value, { fade = 0.05 })` | | `bus`: `'master' \| 'music' \| 'fx' \| 'stinger' \| 'sampler'` |
| `getVolume(bus)` | `number` | |
| `pause()` / `resume()` | `Promise` | suspend/resume all audio |
| `unlock()` | `Promise` | resume audio manually; call inside a user-gesture handler |
| `autoUnlock(target = document)` | | listen for gestures on another element |
| `resolveUrl(fileName, kind)` | `string` | |
| `sceneFiles(name)` | `string[]` | the (WAV) urls a manifest scene needs |
| `loadMidi(scene)` | `Promise<song\|null>` | `midi/ke_midi_[scene].midi`, parsed with `parseMidi` (cached; `null` if the manifest's `midi` list doesn't have it) |
| `prefetch(names)` | `Promise<{files, bytes}>` | download scenes' files without decoding, one at a time; a new call replaces the running one |
| `cancelPrefetch({ drop = false })` | | stop it (and free the bytes it holds) |
| `on(event, fn)` / `off(event, fn)` | unsubscribe fn | |
| `dispose()` | | unload everything and close the context |

### Properties

`ctx` (AudioContext) · `buses` (`{ master, music, fx, stinger, sampler }` GainNodes) · `cache` · `manifest` ·
`scenes` (Map) · `activeScene` · `state` (context state) · `unlocked` · `paused` · `deliveryFormats` (the formats tried here, best first) · `prefetched` (`{ files, bytes }`)

### Events

| Event | Payload |
|---|---|
| `'error'` | `{ scene, error }`. If nobody listens, errors are logged with `console.warn`. |
| `'scenechange'` | `{ from, to }` |
| `'statechange'` | `'suspended' \| 'running' \| 'interrupted' \| 'closed'` |
| `'formatfallback'` | `{ format, next }`: a delivery format did not decode in this browser |

### Compressed delivery (`manifest.delivery`)

Written by a build step (the game's `tools/audio-convert.mjs`); the WAV file names stay the ids:

```json
"delivery": { "formats": [{ "ext": "ogg", "mime": "audio/ogg; codecs=opus" }, { "ext": "m4a", "mime": "audio/mp4; codecs=\"mp4a.40.2\"" }],
  "files": { "soundtrack/ke_st_forest_layer_0.wav": { "frames": 2304000, "sampleRate": 48000, "channels": 2, "pad": 0.25,
    "ogg": "soundtrack/ke_st_forest_layer_0.c4371ede.ogg", "m4a": "soundtrack/ke_st_forest_layer_0.c4371ede.m4a" } } }
```

`frames`/`sampleRate`/`channels` are the source WAV's (it was validated at build time). `pad` (soundtracks): seconds of
the loop's end before it and of its start after it in the encoded file; the soundtrack loops exactly from `pad` to
`pad + frames / sampleRate`, so codec priming and padding stay outside the loop.

---

## `Scene`

Created by the engine. Don't construct it yourself.

| Member | |
|---|---|
| `name`, `def`, `state` (`'idle' \| 'loading' \| 'ready' \| 'unloaded'`), `errors` | |
| `soundtrack` | `Soundtrack` |
| `fx` | `FxBank` |
| `stingers` | `StingerBank` |
| `sampler` | `SceneSampler` |
| `load()` | idempotent |
| `stop({ fade = 0.3 })` | stop everything in the scene |

Scene definition: `{ name, layers?, layerInfo?, bars?, bpm?, beatsPerBar?, volume?, key?, fx?, stingers?, sampler? }`
(usually the manifest entry, which already includes the [soundtrack description](Audio-Descriptions.md)).
See [Scenes and soundtracks](Scenes-and-Soundtracks.md).

---

## `Soundtrack`

| Method | Default options | |
|---|---|---|
| `play({ layers, fadeIn, at })` | `fadeIn: 0` | returns `false` if not ready |
| `stop({ fade })` | `fade: 0.5` | |
| `setLayer(indexOrName, on, { fade, quantize, at })` | `fade: 1` | returns the change time |
| `toggleLayer(index, opts)` | | |
| `setLayers(indicesOrNames, { fade, quantize, at })` | `fade: 1` | |
| `setLayerVolume(index, volume, { fade })` | `fade: 0.1` | |
| `setVolume(volume, { fade })` | `fade: 0.1` | |
| `isLayerOn(index)` | | |
| `nextBoundary(quantize, from?)` | | `quantize`: `'beat' \| 'bar' \| 'loop' \| seconds` |

Properties: `ready`, `rejected`, `issues`, `playing`, `duration`, `position`, `barSeconds`, `beatSeconds`, `layers`, `bars`, `bpm`, `beatsPerBar`, `volume`.

---

## `FxBank` / `StingerBank` (extend `SoundBank`)

| Method | |
|---|---|
| `play(name, options)` → `Voice \| null` | options in [FX and stingers](FX-and-Stingers.md) |
| `stop({ fade = 0.05, name })` | |
| `has(name)` | |
| `names` | |

## `Voice`

`stop(fade = 0.02)` · `setVolume(v, fade = 0.05)` · `setPan(p, fade = 0.05)` · `ended` (Promise) · `onended` · `done` · `stopped` · `name` · `startTime`

---

## Sampler

### Functions

| | |
|---|---|
| `sampler_init(smp_buf, sr, options?)` → `Sampler` | |
| `sampler_noteOn(note, velocity = 100)` → voice \| `null` | |
| `sampler_noteOff(note, velocity = 0)` → `number` | |
| `sampler_allNotesOff()` | |
| `sampler_deinit()` | |
| `sampler_get()` → `Sampler \| null` | |
| `sampleZone(def)` → frozen `SampleZone` | `{ data \| variants, rootNote, name?, keyLow?, keyHigh?, tune?, gain?, loopStart?, loopEnd? }`; notes as MIDI or names; `variants`: 1–4 recordings of the note (round robin) |
| `loadSamplerDescription(url, { fetch })` → `{ instrument, zones, sampleRate, options }` | loads `ke_[instrument]_sampler.json` and its WAVs for `sampler_init` |

### `Sampler`

`new Sampler({ context, destination?, ...SAMPLER_DEFAULTS })`

`init(smpBuf, sr, { rootNotes })` · `noteOn(note, velocity = 100, when?)` (note: MIDI or name) · `noteOff(note, velocity?)` ·
`allNotesOff(fade = release)` · `prerender(notes?)` · `describe()` · `zoneFor(note)` ·
`setVolume(v, fade)` · `setPan(p, fade)` · `deinit()` · `dispose()` ·
`ready` · `noteRange` · `zones` · `voices` · `sampleRate` · `options`

`SAMPLER_DEFAULTS`: `rootNotes: null, range: 6, maxVoices: 16, attack: 0.003, release: 0.15, velocityCurve: 2, retrigger: true, roundRobin: 'cycle', volume: 1, pan: null`

A voice returned by `noteOn` has `note`, `velocity`, `variant` (round-robin index) and `startTime`.

### `SceneSampler` (`scene.sampler`)

`noteOn(note, velocity, when)` · `noteOff(note, velocity)` · `allNotesOff(fade)` · `ready` · `sampler` (the `Sampler`)

Definition: `'instrument'` (zones and options from `manifest.samplers`, i.e. the sampler description) or
`{ instrument, notes?, zones?: { [rootNote]: SampleZone fields }, prerender?, ...SAMPLER_DEFAULTS }` (overrides)

---

## Utilities

| Export | |
|---|---|
| `resampleCubic(input, step)` | cubic Hermite resampling of a `Float32Array` |
| `toFloat32(data)` | `Int16Array` / `number[]` → `Float32Array` |
| `parseWavHeader(buffer, totalBytes?)` | `{ format, channels, sampleRate, bitsPerSample, frames, duration, dataOffset, … }` |
| `decodeWav16(buffer)` | `{ channels: Float32Array[], sampleRate }` |
| `encodeWav16(channels, sampleRate)` | `ArrayBuffer` (16-bit PCM WAV) |
| `isPcm16(info)`, `describeFormat(info)` | |
| `fileName.{soundtrack,fx,stinger,sampler,soundtrackDescription,samplerDescription}(…)` | builds file names by the convention |
| `filePattern`, `ID_RE`, `DEFAULT_FOLDERS`, `MAX_ROUND_ROBIN` (4) | regular expressions and folder layout of the convention |
| `noteToMidi(note, middleC = 'C4')`, `midiToName(midi)` | `'Eb3'` ↔ `51`; `middleC: 'C3'` for Ableton/Cubase naming |
| `parseSamplerDescription(json)`, `parseSoundtrackDescription(json)` | validate descriptions → `{ description, errors, warnings }` |
| `DEFAULT_OPTIONS` | engine defaults |

## MIDI (`parseMidi`, `writeMidi`)

A light interpreter for Standard MIDI Files (type 0 and 1): notes, velocities, the tempo map, the time signature and
track names. Controllers, pitch bend, program changes and SysEx are skipped.

```js
const song = parseMidi(arrayBuffer);
// { notes: [{ time, duration, note, velocity, channel, track }], duration, bpm, timeSignature, ppq, tracks, format }
const bytes = writeMidi([{ time: 0, duration: 0.5, note: 60, velocity: 100 }], { bpm: 120 });   // type 0
```

Times are in seconds, following tempo changes. Note-ons with velocity 0 count as note-offs. The validator lists
`midi/ke_midi_[scene].midi` files in `manifest.midi` (`{ file, notes, seconds, bpm, range }`) and reports files that
don't parse or have no notes.

## Errors

All extend `KeAudioError`.

| Error | When |
|---|---|
| `AudioLoadError` | fetch failed (HTTP error, network) or decode failed; has `url` |
| `AudioFormatError` | file is not 16-bit PCM WAV; has `url` |
| `SoundtrackValidationError` | soundtrack broke the spec; has `scene` and `issues[]` |
| `SceneDefinitionError` | invalid scene definition, name or manifest |
| `SceneLoadError` | strict mode: something in the scene failed; has `errors[]` |
