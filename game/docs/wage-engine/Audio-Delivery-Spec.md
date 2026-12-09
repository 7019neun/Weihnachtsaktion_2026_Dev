# Audio delivery spec

This is the contract between sound design and development. Files that break it are rejected by
the validator, and the engine refuses to play them.

## General

| | |
|---|---|
| Key | Eb major / C minor |
| Tempo | Flexible (per soundtrack, declared in its [description](Audio-Descriptions.md)) |
| Format | WAV, **16-bit PCM**, mono or stereo. Masters in 24-bit can be converted with [`to16bit`](#converting-24-bit-masters). |
| Sample rate | 44.1 kHz or 48 kHz; use the same rate within a soundtrack and within a sampler |
| File names | lowercase, `a-z 0-9 _ -` (web servers are case-sensitive) |

## Folder layout

```
audio/assets/
├── soundtrack/   ke_st_[scene]_layer_{0..3}.wav     ke_st_[scene].json            (description)
├── fx/           ke_fx_[scene]_[name].wav
├── stinger/      ke_stinger_[scene]_[name].wav
├── sampler/      ke_[instrument]_sampler_[note].wav ke_[instrument]_sampler.json  (description)
├── midi/         ke_midi_[scene].midi                                            (melodies)
├── ambience/     ke_amb_[scene].wav                                               (atmosphere loop, <= 90 s)
├── loop/         ke_loop_[scene]_[name].wav                                       (held loop, pitch follows the game: car engine)
└── manifest.json                                    (generated, don't edit)

source-audio/                                         (optional: 24-bit masters, not shipped)
```

Each kind of file must be in its folder; the validator reports misplaced files as errors. The
engine finds the files through its `folders` option, which matches this layout by default. For a
single flat folder, use `new AudioEngine({ folders: null })` and `ke-audio-check --flat`.

## Soundtracks

- Every scene has its own soundtrack of **at most 4 stem files**.
- The first stem is always the base layer: `layer_0`. A soundtrack without `layer_0` is rejected.
- **Single-layer soundtracks** are fine: deliver only `layer_0` and leave the other layers out.
- All files must be **seamlessly loopable**.
- All layers of a soundtrack must have **exactly the same length** (same number of samples and the
  same sample rate). Otherwise the whole soundtrack is rejected.
- Maximum loop length is **60 seconds**. The limit can be changed with the engine option `maxLoopSeconds`
  and the validator flag `--max-loop`.
- Optional: `ke_st_[scene].json` declares the tempo, layer names and volumes, and the scene's
  sampler (see [Audio descriptions](Audio-Descriptions.md)).

## FX / Foley

Separate one-shot files, **at most 16 per scene** (`maxFxPerScene`, `--max-fx`). Keep them short.

## Stingers

Short jingles for winning or losing a mission, per scene.

## Sampler

A pitched instrument with one sample per octave across 3 octaves. The engine transposes every other
note from the nearest sample (see [Sampler](Sampler.md)).

- `[note]` in the file name is a MIDI number (`60`) or a note name (`c4`, `eb3`, `f#5`).
- **Round robin:** up to 4 recordings of the same note, numbered at the end: `ke_bird_sampler_c4_0.wav`,
  `_c4_1.wav`, `_c4_2.wav`, `_c4_3.wav`. The sampler plays them in turn.
- **Recommended:** `ke_[instrument]_sampler.json` declares the exact root note, key range, fine-tune,
  gain and loop points of every sample. File names are then only labels.
- Without a description, the root note comes from the file name (C4 = 60).
- The validator **measures the pitch** of every sample and warns if it doesn't match the declared
  root note (+ tune). It also suggests the right values.

## Naming convention

| Type | Folder | Pattern | Example |
|---|---|---|---|
| Soundtrack layer | `soundtrack/` | `ke_st_[scene]_layer_{0,1,2,3}.wav` | `ke_st_forest_layer_0.wav` |
| Soundtrack description | `soundtrack/` | `ke_st_[scene].json` | `ke_st_forest.json` |
| FX | `fx/` | `ke_fx_[scene]_[name].wav` | `ke_fx_forest_door_open.wav` |
| Stinger | `stinger/` | `ke_stinger_[scene]_[name].wav` | `ke_stinger_forest_win.wav` |
| Sampler sample | `sampler/` | `ke_[instrument]_sampler_[note].wav` | `ke_trumpet_sampler_c4.wav`, `ke_trumpet_sampler_60.wav` |
| Sampler round robin | `sampler/` | `ke_[instrument]_sampler_[note]_[n].wav` (n = 0–3) | `ke_bird_sampler_c4_0.wav` … `_c4_3.wav` |
| Sampler description | `sampler/` | `ke_[instrument]_sampler.json` | `ke_trumpet_sampler.json` |
| Ambience (atmosphere loop) | `ambience/` | `ke_amb_[scene].wav` | `ke_amb_garden_dark.wav` |
| Held loop (live pitch) | `loop/` | `ke_loop_[scene]_[name].wav` | `ke_loop_race_engine.wav` |
| Melody (MIDI) | `midi/` | `ke_midi_[scene].midi` (Standard MIDI File, type 0 or 1) | `ke_midi_church.midi` |

Scene and sound names may contain underscores. The validator matches FX and stinger files to the
longest scene name that has a soundtrack, so `ke_fx_dark_forest_door_open.wav` belongs to the
scene `dark_forest` if `ke_st_dark_forest_layer_0.wav` exists. For a scene without a soundtrack it can only guess: it
splits at the last underscore (`ke_stinger_gran_turismo_win.wav` → scene `gran_turismo`, sound `win`)
and warns, so keep sound names of such scenes to one word.

## Validator

```bash
node tools/ke-audio-check.mjs <assets-dir> [--manifest out.json] [--max-loop 60] [--max-fx 16] [--max-layers 4] [--flat]
npm run check      # = audio/assets with manifest
```

**Errors** (exit code 1):

- names that match no pattern, names that differ only in upper/lower case, files in the wrong folder
- not 16-bit PCM, or an unreadable WAV
- soundtrack without `layer_0`, a layer index above 3, layers with different lengths or sample rates, a loop that is too long
- more than 16 FX in a scene
- invalid JSON or invalid description fields (each with a specific message)
- a description that refers to a missing WAV, layer or sampler; samples of one instrument with different sample rates

**Warnings:**

- uppercase letters, unusual sample rates, layer gaps (layer_0 + layer_2 without layer_1)
- a large jump between the last and first sample of a loop (likely click)
- FX/stingers for a scene without soundtrack
- **sampler pitch:** a sample (every round-robin variant) doesn't sound at its declared root note (± 30 cents), or is noticeably out of tune; off for `"pitched": false`
- sampler WAVs that the description doesn't use; samplers without a description
- tempo that doesn't fit the loop length (for example `bars` × `beatsPerBar` at `bpm` ≠ loop length)

Example output for the demo assets:

```
KE audio check: audio/assets
18 WAV files, 4 descriptions, 3 scenes

  cave           1 layer(s), 8.00 s loop    120 bpm, 4 bars    1 FX, 0 stingers, sampler trumpet
  demo           4 layer(s), 16.00 s loop   120 bpm, 8 bars    3 FX, 2 stingers, sampler trumpet
  forest         4 layer(s), 48.00 s loop   80 bpm, 16 bars    0 FX, 0 stingers, sampler trumpet

  sampler trumpet
    ke_trumpet_sampler_c2.wav      root C4 (60)    tune   -7 ct   measured 262.8 Hz
    ke_trumpet_sampler_c3.wav      root C5 (72)    tune   -7 ct   measured 525.3 Hz
    ke_trumpet_sampler_c4.wav      root C6 (84)    tune   -7 ct   measured 1050.7 Hz

✓ delivery OK
```

## Converting 24-bit masters

```bash
node tools/to16bit.mjs --out audio/assets/soundtrack source-audio/soundtrack/*.wav
```

`to16bit` converts 24/32-bit integer and 32-bit float WAVs to 16-bit PCM with TPDF dither (noise
around −96 dBFS) and never overwrites its input. Keep the masters in `source-audio/` and ship only
the 16-bit files.

## Manifest

The validator merges the WAV facts and the descriptions into `manifest.json`, which the game loads
with a single request (`audio.loadManifest(url)`):

```json
{
  "version": 2,
  "scenes": {
    "forest": {
      "layers": [0, 1, 2, 3], "loopSeconds": 48, "fx": [], "stingers": [],
      "bpm": 80, "bars": 16, "beatsPerBar": 4, "sampler": "trumpet"
    },
    "demo": {
      "layers": [0, 1, 2, 3], "loopSeconds": 16, "fx": ["coin", "hit", "jump"], "stingers": ["lose", "win"],
      "key": "Eb major", "bpm": 120, "bars": 8, "sampler": "trumpet",
      "layerInfo": [{ "layer": 0, "name": "pad" }, { "layer": 1, "name": "bass" }, { "layer": 2, "name": "arp", "volume": 0.9 }, { "layer": 3, "name": "hats" }]
    }
  },
  "samplers": {
    "trumpet": {
      "options": { "release": 0.25 },
      "zones": [
        { "file": "ke_trumpet_sampler_c2.wav", "name": "trumpet_low", "rootNote": 60, "keyLow": 52, "tune": -7 },
        { "file": "ke_trumpet_sampler_c3.wav", "name": "trumpet_mid", "rootNote": 72, "tune": -7 },
        { "file": "ke_trumpet_sampler_c4.wav", "name": "trumpet_high", "rootNote": 84, "tune": -7 }
      ]
    }
  }
}
```

Regenerate it after every delivery (`npm run check`). Values can still be overridden in code
before entering a scene, for example `audio.manifest.scenes.forest.volume = 0.8`.
