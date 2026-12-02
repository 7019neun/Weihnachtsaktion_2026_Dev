# ke-audio – Web Audio engine for scene-based game audio

Dependency-free ES modules. Implements the KE Web Audio delivery spec:
per-scene soundtracks with up to 4 synced loop layers, up to 16 FX with panning, win/lose stingers,
and a pitched sampler with cubic interpolation.

**Full documentation: [docs/wiki](docs/wiki/Home.md)** · audio files: [delivery spec](docs/wiki/Audio-Delivery-Spec.md) and [JSON descriptions](docs/wiki/Audio-Descriptions.md)

```
src/            the engine (import src/index.js); src/sampler/ = sampler + cubic resampler
docs/wiki/      wiki documentation (Markdown, GitHub/GitLab-wiki compatible)
tools/          ke-audio-check.mjs (validator + manifest), to16bit.mjs (24 -> 16 bit), make-test-assets.mjs
audio/          demo page; audio/assets/{soundtrack,fx,stinger,sampler}/ + manifest.json
source-audio/   (optional) 24-bit masters, not shipped; convert with tools/to16bit.mjs
test/           tests against a real Web Audio implementation (offline rendering)
```

## Quick start

```js
import { AudioEngine } from './ke-audio/src/index.js';

const audio = new AudioEngine({ baseUrl: '/audio/assets/' });  // soundtrack/ fx/ stinger/ sampler/ below it
await audio.loadManifest('/audio/assets/manifest.json');       // unlocks itself on the first click/tap/key

// game engine loads a scene:
const scene = await audio.enter('forest', { crossfade: 1.5, layers: [0] });

// game logic:
scene.soundtrack.setLayer(1, true);                       // fade layer_1 in (1 s)
scene.soundtrack.setLayer(2, true, { quantize: 'bar' });  // ... on the next bar line
scene.soundtrack.setLayers([0, 3], { fade: 2 });          // set the whole mix
const v1 = scene.fx.play('jump', { randomPitch: 30, pan: -0.4 });
v1.setPan(0.5);                                           // pan live, e.g. to follow an object
scene.sampler.noteOn('Eb4', 100);                         // trumpet, key map from ke_trumpet_sampler.json
const v = scene.stingers.play('win');                     // ducks the music while playing
await v.ended;                                            // continue after the jingle
```

Preload the next scene during gameplay with `audio.preload('cave')`; `enter()` then switches instantly.

## Architecture

```
AudioEngine                    one per game: AudioContext, buses, buffer cache, unlock, scenes
└─ Scene                       one per game scene, created by engine.preload()/enter()
   ├─ soundtrack  Soundtrack   ┐
   ├─ fx          FxBank       │ all extend SceneComponent (scene, engine, ctx, load/stop/unload)
   ├─ stingers    StingerBank  │
   └─ sampler     Sampler      ┘ (stub)

layers -> layer gain -> soundtrack out -> music bus -> duck ┐
fx voices -> gain [-> panner] ------------> fx bus ---------┼-> master -> limiter -> speakers
stingers -> gain -----------------------> stinger bus -------┘
```

The scene *owns* its soundtrack/FX/stingers (composition) and they share the `SceneComponent`
base class – a soundtrack isn't a kind of scene, so it doesn't inherit from `Scene`.

**Why it's fast**

- All soundtrack layers start on the same AudioContext timestamp and loop natively in the
  audio thread. Layer on/off is only a gain ramp: no restarts, no timers, no drift.
  (A test proves sample-accuracy by phase cancellation.)
- No JavaScript runs on the audio path (no ScriptProcessor/AudioWorklet).
- FX are fire-and-forget source nodes with voice limits (4 per sound, 32 per scene; the oldest voice is stolen with a 15 ms fade).
- Buffers are decoded once, ref-counted and shared between scenes; previous scene buffers are freed after the crossfade.
- Header is checked before decoding, so files that break the spec are rejected without spending decode time or memory.
- Decoding is limited to 4 parallel jobs so mobile memory doesn't spike.

## Spec mapping

| Spec | Engine behaviour |
|---|---|
| ≤ 4 stems, `layer_0` = base | `layers: 3` → layer_0..2, or explicit `[0, 2]`. Missing layer_0 → soundtrack rejected |
| One layer only | `layers: 1` (default) – just layer_0 |
| All stems same length, else rejected | compared by exact sample count + sample rate from the WAV header; any mismatch rejects the whole soundtrack |
| Loop ≤ 60 s, changeable | `maxLoopSeconds` option |
| 16-bit PCM WAV | `strictFormat: true` (default) rejects anything else |
| ≤ 16 FX per scene | `maxFxPerScene` option; extras are ignored with an error |
| Naming convention | URLs built from it (`src/naming.js`); `resolveUrl` option for CDNs/hashed names |
| Tempo flexible | optional `bars` (bars per loop) or `bpm` per scene enables `quantize: 'beat' \| 'bar'`; `'loop'` and seconds always work |

A rejected soundtrack or a missing FX file never breaks the game: that part stays silent and
an `error` event is emitted (`audio.on('error', ({scene, error}) => …)`). Use `strict: true`
during development to throw instead.

## Audio files, descriptions, validator

```
audio/assets/soundtrack/  ke_st_[scene]_layer_{0..3}.wav   ke_st_[scene].json           (tempo, layer names, sampler)
audio/assets/fx/          ke_fx_[scene]_[name].wav
audio/assets/stinger/     ke_stinger_[scene]_[name].wav
audio/assets/sampler/     ke_[instrument]_sampler_[note].wav ke_[instrument]_sampler.json (root notes, key map, tune)
```

```
npm run check                                   # validate + write audio/assets/manifest.json
node tools/to16bit.mjs --out <dir> masters/*.wav  # 24-bit masters -> 16-bit with TPDF dither
```

The validator checks naming, folders, 16-bit PCM, layer lengths, loop length, FX count and the JSON
descriptions, measures the pitch of every sampler sample against its declared root note, and merges
everything into `manifest.json` (one request at runtime). Exits 1 on errors, so it can run in CI.
JSON Schemas for editor autocompletion are in `docs/schema/`.

## API summary

**AudioEngine(options)** – see `DEFAULT_OPTIONS` in `src/AudioEngine.js` for all options.
`loadManifest(url)` · `setManifest(obj)` · `preload(scene)` · `enter(scene, {crossfade, fadeIn, layers, autoplay})` ·
`unload(scene)` · `setVolume('master'|'music'|'fx'|'stinger'|'sampler', v, {fade})` · `pause()` · `resume()` ·
`unlock()` · `dispose()` · events `error`, `scenechange`, `statechange`

**Soundtrack** – `play({layers, fadeIn, at})` · `stop({fade})` · `setLayer(indexOrName, on, {fade, quantize, at})` ·
`toggleLayer(i, opts)` · `setLayers([indicesOrNames], opts)` · `setLayerVolume(i, v)` · `setVolume(v)` ·
`nextBoundary(q)` · `playing` · `position` · `duration`

**FxBank / StingerBank** – `play(name, {volume, pan, rate, detune, randomPitch, randomVolume, delay, offset, loop})` → `Voice | null`;
stingers additionally accept `{duck, duckFade, restoreFade, stopMusic, musicFade, exclusive}`.
`stop({fade, name})` · `has(name)` · `names`

**Voice** – `stop(fade)` · `setVolume(v, fade)` · `ended` (Promise) · `onended`

## Browser / device support

Chrome/Edge 80+, Firefox 76+, Safari/iOS 13.1+, Android Chrome/WebView 80+.

- **Autoplay:** every browser starts audio suspended until a user gesture. The engine listens for
  the first click/tap/key and resumes; it keeps listening so audio recovers after iOS interruptions
  (calls, Siri). You can load and even call `soundtrack.play()` before that – music starts on the
  first tap. FX/stinger calls before unlock are dropped (instead of all firing at once).
- **iOS silent switch:** by default the game respects the mute switch, like native games.
  `ignoreMuteSwitch: true` plays anyway (uses `navigator.audioSession` or the silent-`<audio>` trick on older iOS).
- **Hidden tab:** audio is suspended and resumed automatically (`suspendWhenHidden`).
- Pan uses `StereoPannerNode`, or an equal-power `PannerNode` on Safari < 14.1.

## Memory budget (important on phones)

Browsers keep decoded audio as 32-bit float. A 60 s stereo 48 kHz layer uses about **23 MB**, so
a full 4-layer, 60 s soundtrack takes about **92 MB**, and about twice that during a crossfade or
while preloading. Older iPhones may reload the tab near that limit. Recommendations: keep loops as
short as the music allows, deliver layers that don't need stereo as mono (half the memory), and
use 44.1 kHz or 48 kHz consistently across the project.

## Sampler

```js
sampler_init([
  sampleZone({ name: 'low',  data: pcmLow,  rootNote: 51 }),   // struct: fundamental note + key range,
  sampleZone({ name: 'mid',  data: pcmMid,  rootNote: 63 }),   // tune, gain, loop points
  sampleZone({ name: 'high', data: pcmHigh, rootNote: 75 }),
], 48000);
sampler_noteOn(67, 100); sampler_noteOff(67); sampler_allNotesOff(); sampler_deinit();
```

Each note is resampled once with 4-point cubic Hermite interpolation (transposition and sample-rate
conversion in one pass), then cached and played as a plain buffer. See [docs/wiki/Sampler.md](docs/wiki/Sampler.md).

## Development

```
npm install          # dev dependency: node-web-audio-api (tests only)
npm test
npm run assets       # regenerate demo assets + manifest
npm run demo         # serves the folder, open http://localhost:8080/audio/
```
