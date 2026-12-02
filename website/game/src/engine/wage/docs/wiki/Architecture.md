# Architecture

## Classes

```mermaid
classDiagram
  class AudioEngine {
    ctx: AudioContext
    buses
    cache: BufferCache
    manifest
    activeScene
    enter() preload() unload()
    setVolume() pause() resume()
  }
  class Scene {
    name
    soundtrack
    fx
    stingers
    sampler
    load() stop() unload()
  }
  class SceneComponent {
    scene
    engine
    load() stop() unload()
  }
  class Soundtrack
  class SoundBank
  class FxBank
  class StingerBank
  class SceneSampler
  class Sampler {
    init() noteOn() noteOff()
    allNotesOff() deinit()
  }
  class Voice
  AudioEngine "1" o-- "*" Scene
  Scene *-- Soundtrack
  Scene *-- FxBank
  Scene *-- StingerBank
  Scene *-- SceneSampler
  SceneComponent <|-- Soundtrack
  SceneComponent <|-- SoundBank
  SoundBank <|-- FxBank
  SoundBank <|-- StingerBank
  SceneComponent <|-- SceneSampler
  SceneSampler *-- Sampler
  SoundBank ..> Voice : creates
```

- A **`Scene` owns its parts** (composition). The parts share the `SceneComponent` base class,
  which gives them access to the scene, the engine, the `AudioContext` and the buffer cache.
- **`Sampler`** is standalone and needs only an `AudioContext`. `SceneSampler` loads it from the
  files of a scene, and the `sampler_*` functions wrap one shared instance.
- **`BufferCache`** decodes each file once and counts references to it. A file used by two scenes is
  loaded once and freed when no scene needs it any more.

## Scene load flow

```mermaid
flowchart TD
  A[Game boot<br/>new AudioEngine + loadManifest] --> B["audio.enter(scene)"]
  B --> C[Load each file<br/>cache hit, or fetch + decode]
  C --> D{Spec check<br/>16-bit PCM, equal length, ≤ 60 s}
  D -- pass --> E[Soundtrack ready<br/>all layers start together]
  D -- fail --> F[Soundtrack rejected<br/>silent + error event]
  E --> G[Crossfade<br/>old scene fades out, buffers freed]
  F --> G
```

- The WAV header is read **before** decoding, so a file that breaks the spec costs no decode time or memory.
- At most 4 files decode at the same time (`loadConcurrency`), which limits peak memory on phones.
- Errors never break the game. The failing part stays silent and an `error` event is emitted
  (unless `strict: true`).
- If `enter()` is called again before loading finishes, only the last call wins and the skipped scene is unloaded.

## Signal flow

```mermaid
flowchart LR
  L["Soundtrack layers 0-3<br/>(one gain each)"] --> SO[Soundtrack out] --> MB[Music bus] --> DK[Duck gain] --> M
  FX["FX voices<br/>gain → optional panner"] --> FB[FX bus] --> M
  ST[Stinger voices] --> SB[Stinger bus] --> M
  SA["Sampler notes<br/>gain → sampler out → optional panner"] --> SAB[Sampler bus] --> M
  M[Master] --> LIM[Limiter] --> OUT((Speakers))
```

## Why it is fast

| Technique | Effect |
|---|---|
| All soundtrack layers start on the same `AudioContext` time and loop natively (`AudioBufferSourceNode.loop`) | Sample-accurate sync with no drift. Switching a layer is only a gain ramp, with no restarts or timers. |
| No JavaScript on the audio path (no ScriptProcessor or AudioWorklet) | Everything runs on the browser's audio thread; the game's main thread never blocks audio |
| Fire-and-forget source nodes, voice limits, nodes disconnected when they end | Constant cost even when a sound is triggered every frame |
| Panner nodes only for sounds that pan | No extra nodes for the common case |
| Sampler notes resampled once (cubic) and cached | Playing a note costs the same as playing an FX |
| Ref-counted buffer cache, release after crossfade | Only the current (and next) scene stays in memory |
| Context suspended while the tab is hidden | No CPU or battery use in the background |

## Timing model

Everything is scheduled on the `AudioContext` clock (`audio.ctx.currentTime`). That's why:

- `pause()` / `resume()` (which suspend the context) keep every layer in sync,
- `quantize` can compute exact bar lines from the soundtrack start time,
- `at` / `when` parameters accept `AudioContext` time for sample-accurate scheduling.
