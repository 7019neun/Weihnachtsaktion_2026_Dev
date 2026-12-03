# Getting started

## 1. Add the library

ke-audio is plain ES modules with no build step or dependencies. Either copy the `src/` folder
into your project or add the package, then import from `src/index.js`:

```js
import { AudioEngine } from './ke-audio/src/index.js';
```

Bundlers (Vite, webpack, esbuild, Rollup) handle it as is. Without a bundler, load your game
script with `<script type="module">`.

> **Serve over http(s).** Browsers block `fetch()` and modules on `file://` URLs. For local work
> run `npm run demo`, `npx serve .` or `python3 -m http.server`.

## 2. Check and prepare the audio files

Put the delivered files into the [folder layout](Audio-Delivery-Spec.md#folder-layout)
(`soundtrack/`, `fx/`, `stinger/`, `sampler/`), together with their
[JSON descriptions](Audio-Descriptions.md), and run the validator:

```bash
node tools/ke-audio-check.mjs public/audio --manifest public/audio/manifest.json
# in this repo: npm run check
```

It reports every file that breaks the [delivery spec](Audio-Delivery-Spec.md), checks the
descriptions, measures sampler pitches and writes `manifest.json`, which lists every scene, layer,
FX, stinger and sampler. If any errors are found it exits with code 1, so you can run it in CI.

24-bit masters? Convert them first: `node tools/to16bit.mjs --out public/audio/soundtrack masters/*.wav`.

## 3. Create the engine once

```js
const audio = new AudioEngine({
  baseUrl: '/audio/',        // folder that contains soundtrack/, fx/, stinger/, sampler/
  strict: false,             // set true while developing: throw on bad assets
});
await audio.loadManifest('/audio/manifest.json');

audio.on('error', ({ scene, error }) => console.warn(scene?.name, error.message));
```

Create one engine for the whole game. It creates the `AudioContext`, and it resumes audio on the
player's first click, tap or key press, which every browser requires.

## 4. Enter scenes from your game engine

```js
async function onSceneLoaded(name) {
  const scene = await audio.enter(name, { crossfade: 1.5, layers: [0] });
  game.audioScene = scene;
}
```

`enter()` loads whatever is not loaded yet, starts the new soundtrack with the given layers,
crossfades from the previous scene and frees its memory afterwards.

To keep scene changes instant, preload the next scene while the current one is running:

```js
audio.preload('level-2');   // returns a promise; no need to await it
```

## 5. Trigger sounds from game logic

```js
const { soundtrack, fx, stingers, sampler } = game.audioScene;

soundtrack.setLayer(1, true);                     // fade layer_1 in over 1 s
soundtrack.setLayer('drums', true);               // ...or by name from the soundtrack description
soundtrack.setLayers([0, 2, 3], { quantize: 'bar' });
fx.play('coin', { randomPitch: 30 });
const engine = fx.play('engine', { loop: true }); // keep the voice to control it
engine.setPan(car.screenX);                       // -1 … 1
engine.stop(0.2);
stingers.play('lose', { stopMusic: true });
sampler.noteOn(63, 110); sampler.noteOff(63);
```

## 6. Pause, volume, shutdown

```js
audio.pause();                          // game pause menu: everything freezes in sync
audio.resume();
audio.setVolume('music', 0.6);          // buses: master, music, fx, stinger, sampler
audio.dispose();                        // when the game is closed
```

## Try the demo

```bash
npm install          # only needed for the tests
npm run assets       # regenerate placeholder assets + manifest
npm run demo         # then open http://localhost:8080/audio/
```

The demo builds itself from `audio/assets/manifest.json`. It has three scenes: "forest" (real
recording, 4 layers, 80 bpm), "demo" (4 named placeholder layers) and "cave" (1 layer). It also has
FX with a pan slider, stingers, a trumpet keyboard whose range and root markers come from
`ke_trumpet_sampler.json` (mouse, touch or computer keyboard), and bus volume faders.
