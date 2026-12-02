# Audio descriptions (JSON)

WAV files carry audio, but not musical meaning. A sampler needs to know which note each recording
plays, and the engine needs a soundtrack's tempo to switch layers on the bar. Sound design writes
that information into small JSON files next to the WAVs:

| File | Folder | Describes |
|---|---|---|
| `ke_st_[scene].json` | `soundtrack/` | tempo, bars, layer names and volumes, the scene's sampler |
| `ke_[instrument]_sampler.json` | `sampler/` | root note, key range, tuning, gain, loop points of every sample; playing options |

Both are optional. The validator checks them and merges them into `manifest.json`, so the game still
loads only one file. Note names (`"C4"`, `"Eb3"`, `"F#5"`) and MIDI numbers (`60`) can be used
anywhere a note is expected.

**Why not put the audio itself in JSON?** PCM as JSON is 3–4× larger than WAV, slow to parse on
the main thread, and can't be auditioned in a DAW. WAV holds the audio; JSON describes it.

## Editor support

JSON Schemas are in `docs/schema/`. Add a `$schema` line, and VS Code (and most editors) will
autocomplete and check the fields while you type:

```json
{ "$schema": "../../../docs/schema/ke-sampler.schema.json", ... }
```

---

## Sampler description: `sampler/ke_[instrument]_sampler.json`

```json
{
  "$schema": "../../../docs/schema/ke-sampler.schema.json",
  "type": "ke-sampler",
  "instrument": "trumpet",
  "description": "Trumpet, one sample per octave.",
  "release": 0.25,
  "zones": [
    { "file": "ke_trumpet_sampler_c2.wav", "name": "trumpet_low",  "rootNote": "C4", "keyLow": "E3", "tune": -7 },
    { "file": "ke_trumpet_sampler_c3.wav", "name": "trumpet_mid",  "rootNote": "C5", "tune": -7 },
    { "file": "ke_trumpet_sampler_c4.wav", "name": "trumpet_high", "rootNote": "C6", "tune": -7 }
  ]
}
```

### Top level

| Field | Default | |
|---|---|---|
| `type` | | `"ke-sampler"` (optional, for clarity) |
| `instrument` | from the file name | must match `ke_[instrument]_sampler.json` |
| `description` | | free text |
| `middleC` | `"C4"` | name of MIDI note 60 **in this file**: `"C4"` (scientific, Logic, Pro Tools) or `"C3"` (Ableton, Cubase, FL Studio) |
| `release` | `0.15` | fade-out after note off, seconds |
| `attack` | `0.003` | fade-in, seconds |
| `velocityCurve` | `2` | level = (velocity/127)^curve; `1` linear, `0` ignore velocity |
| `maxVoices` | `16` | polyphony |
| `range` | `6` | semitones playable beyond the outer roots when `keyLow`/`keyHigh` are not set |
| `retrigger` | `true` | a repeated note releases the previous one |
| `roundRobin` | `"cycle"` | zones with several `files`: play them in order (`"cycle"`) or `"random"` (never the same twice in a row) |
| `pitched` | `true` | `false` for recordings without a clear pitch (birdsong, noises): the validator skips its pitch check, and `rootNote` is only the reference for transposing |
| `volume`, `pan` | `1`, none | instrument level and position |
| `zones` | **required** | one entry per sample, see below |

### Zones: one per sample

Each zone is the [`SampleZone` struct](Sampler.md#samplezone-struct) in JSON form:

| Field | | |
|---|---|---|
| `file` | **required** (or `files`) | WAV file name in the same folder |
| `files` | | **round robin**: 1–4 recordings of the same note, played in turn (`["…_c4_0.wav", "…_c4_1.wav"]`) |
| `rootNote` | **required** | the pitch the recording actually plays |
| `name` | | label, shown in tools and errors |
| `keyLow`, `keyHigh` | derived | the notes this sample plays (its function in the key map) |
| `tune` | `0` | correction in cents (`-7` if the recording is 7 cents sharp) |
| `gain` | `1` | balance samples against each other |
| `loopStart`, `loopEnd` | off | sustain loop in samples (read from the DAW's sample-position display) |

### Round robin

Several recordings of the same note go into **one** zone as `files` (two zones with the same `rootNote` are an
error):

```json
{
  "instrument": "bird",
  "pitched": false,
  "roundRobin": "cycle",
  "zones": [
    { "name": "bird", "rootNote": "C4",
      "files": ["ke_bird_sampler_c4_0.wav", "ke_bird_sampler_c4_1.wav", "ke_bird_sampler_c4_2.wav", "ke_bird_sampler_c4_3.wav"] }
  ]
}
```

Without a description, the validator builds the same zone from the file names (`_c4_0` … `_c4_3`).

### The pitch check

The validator measures the fundamental frequency of every sample and compares it with
`rootNote` and `tune`. This matters because file names and note numbering are easy to get wrong. For
example, the trumpet files are named `c2`/`c3`/`c4`, but the recordings actually sound at C4/C5/C6. If
the description were wrong, the validator would say:

```
sampler/ke_trumpet_sampler_c2.wav: declared root C2 (36) but sounds at 262.8 Hz = C4 (60) +7 ct
  - 2 octave(s) higher than declared. Set "rootNote": "C4", "tune": -7
```

---

## Soundtrack description: `soundtrack/ke_st_[scene].json`

```json
{
  "$schema": "../../../docs/schema/ke-soundtrack.schema.json",
  "type": "ke-soundtrack",
  "scene": "demo",
  "key": "Eb major",
  "bpm": 120,
  "bars": 8,
  "sampler": "trumpet",
  "layers": [
    { "layer": 0, "name": "pad" },
    { "layer": 1, "name": "bass" },
    { "layer": 2, "name": "arp", "volume": 0.9 },
    { "layer": 3, "name": "hats" }
  ]
}
```

| Field | Default | |
|---|---|---|
| `type` | | `"ke-soundtrack"` |
| `scene` | from the file name | must match `ke_st_[scene].json` |
| `description`, `key` | | free text (shown in tools) |
| `bpm` | | tempo |
| `bars` | | bars in the loop. Together with `bpm` the validator checks that it matches the loop length. |
| `beatsPerBar` | `4` | |
| `volume` | `1` | soundtrack level |
| `sampler` | | instrument this scene plays (`scene.sampler`) |
| `layers` | | per layer: `layer` (0–3), `name`, `volume` |

With `bpm`/`bars`, the game can quantize layer changes to beats and bars. With layer names,
game code reads like the music:

```js
scene.soundtrack.setLayer('bass', true, { quantize: 'bar' });
scene.soundtrack.setLayers(['pad', 'hats']);
```

---

## Using descriptions at runtime without the manifest

For the C-style sampler API, a description can be loaded directly:

```js
import { loadSamplerDescription, sampler_init, sampler_noteOn } from './ke-audio/src/index.js';

const { zones, sampleRate, options } = await loadSamplerDescription('/audio/assets/sampler/ke_trumpet_sampler.json');
sampler_init(zones, sampleRate, options);
sampler_noteOn(67, 100);
```

`parseSamplerDescription(json)` and `parseSoundtrackDescription(json)` return
`{ description, errors, warnings }` with the same checks the validator runs, for custom tooling.

## Workflow

1. Sound design exports 16-bit WAVs (or converts 24-bit masters with `to16bit`) into the right folders.
2. They write or update the JSON descriptions.
3. `npm run check` validates everything, measures sampler pitches and writes `manifest.json`.
4. The game picks up the new tempo, layer names and key maps without any code change.
