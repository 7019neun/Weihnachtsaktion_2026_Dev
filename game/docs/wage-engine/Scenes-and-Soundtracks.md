# Scenes and soundtracks

## Scene lifecycle

```
preload()  →  'loading'  →  'ready'  →  enter() makes it active  →  unload()  →  'unloaded'
```

| Call | What happens |
|---|---|
| `audio.preload(scene)` | Fetches and decodes the files of the scene (if they aren't cached yet). Nothing plays. Resolves with the `Scene`. |
| `audio.enter(scene, opts)` | Calls `preload` if needed, makes the scene active, starts its soundtrack, crossfades out the previous scene and frees its memory. |
| `audio.unload(scene)` | Stops the scene and releases its buffers. `enter()` does this for the previous scene automatically. |

`scene` can be:

- a **name** from the manifest: `'forest'`,
- a **definition object**: `{ name: 'forest', layers: 3, fx: ['jump'], stingers: ['win'], bars: 16 }`,
- an existing **`Scene`** instance.

Manifest entries already contain everything from the scene's
[soundtrack description](Audio-Descriptions.md#soundtrack-description-soundtrackke_st_scenejson)
(`bpm`, `bars`, layer names, `sampler`). A definition can extend or override an entry:

```js
await audio.enter({ ...audio.manifest.scenes.forest, name: 'forest', volume: 0.8 });
```

### `enter()` options

| Option | Default | |
|---|---|---|
| `crossfade` | `1` | seconds to fade the old scene out and the new one in |
| `fadeIn` | `0` | fade-in when there is no previous scene |
| `layers` | current state (`[0]` initially) | layers audible at start |
| `autoplay` | `true` | `false` loads and activates without starting the soundtrack |

### Errors

Loading never throws by default. Problems are collected in `scene.errors` and emitted:

```js
audio.on('error', ({ scene, error }) => report(error));
```

With `new AudioEngine({ strict: true })`, `preload()` and `enter()` reject with a `SceneLoadError`
that lists all problems. This is recommended during development.

## Soundtrack

`scene.soundtrack` plays the layers `ke_st_[scene]_layer_0..3.wav`.

### How layers work

All layers start at the same `AudioContext` time and loop natively, so they stay locked
together to the sample, forever. A muted layer keeps playing silently, and switching it on is a
gain fade. The music therefore never restarts or jumps, and there is nothing to resynchronise.

```js
const st = scene.soundtrack;

st.play({ layers: [0], fadeIn: 2 });     // start (enter() usually does this)
st.setLayer(1, true);                    // fade layer_1 in (default 1 s)
st.setLayer(1, false, { fade: 3 });      // fade it out over 3 s
st.toggleLayer(2);
st.setLayers([0, 3]);                    // exact mix: only layer_0 and layer_3
st.setLayerVolume(2, 0.5);               // layer level (independent of on/off)
st.setVolume(0.8, { fade: 0.5 });        // whole soundtrack
st.stop({ fade: 2 });                    // default 0.5 s
```

Layers can be addressed by **index or name**. Names come from the soundtrack description
(`"layers": [{ "layer": 1, "name": "bass" }]`), and every method accepts them:

```js
st.setLayer('bass', true);
st.setLayers(['pad', 'hats'], { quantize: 'bar' });
st.isLayerOn('bass');
st.play({ layers: ['pad'] });
```

A layer `volume` in the description sets the layer's initial level (`setLayerVolume` changes it later).

A typical intensity system:

```js
const INTENSITY = [[0], [0, 1], [0, 1, 2], [0, 1, 2, 3]];
function setIntensity(level) {
  scene.soundtrack.setLayers(INTENSITY[level], { fade: 1.5, quantize: 'bar' });
}
```

### Quantizing (musical timing)

`setLayer`, `toggleLayer` and `setLayers` accept `quantize`, so a change starts on the next
musical boundary rather than immediately:

| `quantize` | Boundary | Needs |
|---|---|---|
| `'beat'` | next beat | `bars` or `bpm` |
| `'bar'` | next bar line | `bars` or `bpm` |
| `'loop'` | next loop start | nothing |
| number | next multiple of N seconds since the soundtrack started | nothing |

The tempo is flexible per soundtrack and is declared in its
[description](Audio-Descriptions.md): `bars` (bars in the loop, so bar length = loop length / bars)
and/or `bpm` (with `beatsPerBar`, default 4). The validator checks that they match the loop length.

The methods return the `AudioContext` time when the change happens, so you can schedule other
things against it:

```js
const t = st.setLayer(3, true, { quantize: 'bar' });
scene.fx.play('impact', { delay: t - audio.ctx.currentTime });
```

`at` schedules a change at an exact `AudioContext` time (combined with `quantize`, the change
happens on the first boundary at or after `at`).

### State

| Property | |
|---|---|
| `ready` | loaded and valid |
| `rejected`, `issues` | spec violations if rejected |
| `playing` | currently running |
| `duration` | loop length in seconds |
| `position` | seconds into the current loop |
| `barSeconds`, `beatSeconds` | grid (or `null`) |
| `isLayerOn(i)` | |
| `nextBoundary(quantize, from?)` | next boundary time |

### Single-layer soundtracks

A soundtrack can be just `layer_0` (`layers: 1`, which is the default). All of the API works as above.

### Scenes without music

Use `layers: 0` (or an empty array) for scenes that only use FX, stingers or the sampler.
