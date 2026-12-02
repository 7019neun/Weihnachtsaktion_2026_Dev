# FX and stingers

## FX

`scene.fx` plays the one-shot files `ke_fx_[scene]_[name].wav` (at most 16 per scene).

```js
scene.fx.play('jump');
scene.fx.play('footstep', { randomPitch: 50, randomVolume: 0.3 }); // natural variation
scene.fx.play('door', { volume: 0.7, pan: 0.6, delay: 0.25 });
```

### `play(name, options)` → `Voice | null`

| Option | Default | Meaning |
|---|---|---|
| `volume` | `1` | linear gain |
| `pan` | centre (no panner) | `-1` left … `0` centre … `1` right |
| `rate` | `1` | playback rate (changes pitch and length) |
| `detune` | `0` | pitch offset in cents |
| `randomPitch` | `0` | random ± cents on each play; avoids the "machine-gun" effect on repeated sounds |
| `randomVolume` | `0` | random level reduction 0–1 on each play |
| `delay` | `0` | seconds from now |
| `offset` | `0` | start position in the file, in seconds |
| `loop` | `false` | loop until `voice.stop()` (for engines, ambiences, alarms) |

`play()` returns `null` (and logs one warning per name) when the sound isn't loaded. It also
returns `null` before the first user gesture has unlocked audio, so sounds don't pile up and all
fire at once on the first tap (option `dropWhenSuspended`).

## Panning

Every FX and stinger can be panned:

- **At start:** `fx.play('shot', { pan: -0.8 })`
- **While playing:** `voice.setPan(value, fade = 0.05)`. Use this for sounds that follow a moving object.

```js
const car = scene.fx.play('engine_loop', { loop: true, pan: 0 });

function update() {                          // every frame
  const pan = (carX / screenWidth) * 2 - 1;  // map the screen position to -1…1
  car.setPan(pan, 0.05);                     // smoothed, no zipper noise
}
```

Panning is equal-power, so a sound keeps its loudness as it moves. A panner node is only created
for voices that use panning. Browsers without `StereoPannerNode` (Safari before 14.1) get an
equivalent equal-power `PannerNode`, with the same API but without the fade.

Mapping a game position to `pan` is up to the game: for example screen X, or the angle between the
camera and the source. Sounds directly at the player usually stay at `0`.

## Voices and voice stealing

Each `play()` creates a lightweight **voice**. Limits keep CPU use constant:

| Option (engine) | Default | |
|---|---|---|
| `fxVoicesPerSound` | `4` | at most 4 overlapping copies of the same sound |
| `fxMaxVoices` | `32` | at most 32 FX voices per scene |

When a limit is reached, the **oldest** voice is faded out in 15 ms (no click) and the new one starts.

### Voice

| | |
|---|---|
| `voice.stop(fade = 0.02)` | stop with a short fade |
| `voice.setVolume(v, fade = 0.05)` | |
| `voice.setPan(p, fade = 0.05)` | |
| `voice.ended` | promise that resolves when the sound has finished |
| `voice.onended` | callback alternative |
| `voice.done`, `voice.stopped` | state |

Fire-and-forget is fine. Voices clean up after themselves, and you only need to keep a reference
if you want to control the sound later.

### Bank methods

```js
scene.fx.stop();                   // all FX of the scene
scene.fx.stop({ name: 'alarm' });  // all voices of one sound
scene.fx.has('jump');              // loaded?
scene.fx.names;                    // ['jump', 'coin', …]
```

## Stingers

`scene.stingers` plays `ke_stinger_[scene]_[name].wav`, the short win/lose jingles. It takes all FX
options, plus:

| Option | Default | Meaning |
|---|---|---|
| `duck` | `0.3` (engine option `stingerDuck`) | music level while the stinger plays; `1` = no ducking |
| `duckFade` | `0.05` | seconds to duck |
| `restoreFade` | `0.8` | seconds to bring the music back |
| `stopMusic` | `false` | stop the soundtrack instead of ducking (for example game over) |
| `musicFade` | `0.3` | fade for `stopMusic` |
| `exclusive` | `true` | stop any stinger that is still playing |

```js
// Mission complete: duck the music, wait for the jingle, then change scene
const v = scene.stingers.play('win', { duck: 0.2 });
await v?.ended;
await audio.enter('map');

// Mission failed: stop the music and let the jingle stand alone
scene.stingers.play('lose', { stopMusic: true, musicFade: 0.5 });
```

Ducking is counted per stinger, so the music comes back only after the last ducking stinger has ended.
