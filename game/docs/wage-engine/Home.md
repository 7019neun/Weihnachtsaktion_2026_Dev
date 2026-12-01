# ke-audio wiki

**ke-audio** is a small, dependency-free JavaScript audio engine for web games built from scenes.
It runs on the Web Audio API in every current desktop and mobile browser (Windows, macOS, iOS, Android).

Each game scene gets:

| Part | What it does |
|---|---|
| **Soundtrack** | Up to 4 loopable stem layers that play in sample-accurate sync. Game logic switches them on and off, optionally on the next beat, bar or loop. |
| **FX** | Up to 16 one-shot sounds (Foley, UI, actions) with panning, random pitch and volume, and voice limiting. |
| **Stingers** | Short win/lose jingles that duck or stop the music. |
| **Sampler** | A pitched instrument built from one sample per octave, transposed with cubic interpolation. |

It also ships with a **delivery validator** that checks sound designers' files against the
[audio delivery spec](Audio-Delivery-Spec.md), reads their [JSON audio descriptions](Audio-Descriptions.md)
(tempo, layer names, sampler root notes), measures sampler pitches, and generates the manifest the engine loads.

## Pages

1. [Getting started](Getting-Started.md): install, first scene, first sound
2. [Audio delivery spec](Audio-Delivery-Spec.md): file format, folder layout, naming, validator, manifest
3. [Audio descriptions](Audio-Descriptions.md): the JSON files for soundtracks and samplers
4. [Architecture](Architecture.md): classes, load flow, signal flow
5. [Scenes and soundtracks](Scenes-and-Soundtracks.md): scene lifecycle, layers, quantizing
6. [FX and stingers](FX-and-Stingers.md): one-shots, panning, voices, ducking
7. [Sampler](Sampler.md): `sampler_*` API, the `SampleZone` struct, interpolation, key maps
8. [API reference](API-Reference.md): every class, method and option
9. [Platform notes](Platform-Notes.md): browser support, autoplay, iOS, memory, troubleshooting

## Thirty-second example

```js
import { AudioEngine } from './ke-audio/src/index.js';

const audio = new AudioEngine({ baseUrl: '/audio/assets/' });   // soundtrack/, fx/, stinger/, sampler/
await audio.loadManifest('/audio/assets/manifest.json');

const scene = await audio.enter('forest', { layers: [0] });   // game loads the scene
scene.soundtrack.setLayer(1, true, { quantize: 'bar' });         // tension rises (or by name: setLayer('drums', ...))
scene.fx.play('jump', { pan: -0.3 });                           // player jumps, left of centre
scene.sampler.noteOn('Eb4', 100);                               // trumpet (key map from ke_trumpet_sampler.json)
const jingle = scene.stingers.play('win');                      // mission complete
await jingle.ended;
await audio.enter('menu');                                      // crossfade to the next scene
```

## Project layout

```
src/                 the library (import src/index.js)
  sampler/           Sampler class, cubic resampler, sampler_* API
tools/
  ke-audio-check.mjs delivery validator + manifest generator
  to16bit.mjs        24-bit -> 16-bit converter (TPDF dither)
  make-test-assets.mjs placeholder assets for the demo
audio/               demo page; audio/assets/ = soundtrack/ fx/ stinger/ sampler/ + manifest.json
source-audio/        (optional) 24-bit masters, not shipped
docs/schema/         JSON Schemas for the description files
test/                tests against a real Web Audio implementation
docs/wiki/           this wiki
```
