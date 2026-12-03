# Sampler

A simple pitched sampler. You give it one recording per octave (3 octaves for the trumpet), and it
plays every note in between by transposing the nearest recording with **cubic interpolation**.

There are three ways to use it:

| Interface | When to use |
|---|---|
| [`sampler_*` functions](#c-style-api) | one shared sampler, simple C-style calls |
| [`Sampler` class](#sampler-class) | several samplers, full control, or no engine at all |
| [`scene.sampler`](#scene-sampler) | loads the scene's instrument automatically, using its [JSON description](Audio-Descriptions.md) |

## C-style API

```js
import {
  sampler_init, sampler_noteOn, sampler_noteOff, sampler_allNotesOff, sampler_deinit,
} from './ke-audio/src/index.js';

sampler_init(smp_buf, sr);           // load the samples
sampler_noteOn(note, velocity);      // play
sampler_noteOff(note, velocity);     // release
sampler_allNotesOff();               // release everything
sampler_deinit();                    // stop, clear the buffers, free the memory
```

| Function | Returns | |
|---|---|---|
| `sampler_init(smp_buf[], sr, options?)` | the `Sampler` | `smp_buf`: array of samples (see below); `sr`: their sample rate in Hz. Replaces a previous instance. |
| `sampler_noteOn(note, velocity = 100)` | voice or `null` | `note`: MIDI 0–127 (60 = C4); `velocity`: 1–127. Velocity 0 acts as noteOff (MIDI convention). |
| `sampler_noteOff(note, velocity = 0)` | number of released voices | fades out over `release` seconds. The release velocity is accepted for MIDI compatibility but not used yet. |
| `sampler_allNotesOff()` | | releases every note |
| `sampler_deinit()` | | stops all notes immediately, drops all sample data and rendered notes, disconnects the sampler |
| `sampler_get()` | `Sampler \| null` | the shared instance (for `setVolume`, `setPan`, `prerender`, `describe`) |

The functions play through the **sampler bus** of the most recently created `AudioEngine`, so
create the engine first. Without an engine, pass a context as the third argument:
`sampler_init(smp_buf, sr, { context: myAudioContext })`. All other `options` are
[sampler options](#options).

Calls made before `sampler_init` or after `sampler_deinit` do nothing and return `null` or `0`, so they never throw.

### Example: from the JSON description (recommended)

```js
import { AudioEngine, loadSamplerDescription, sampler_init, sampler_noteOn } from './ke-audio/src/index.js';

const audio = new AudioEngine();
const { zones, sampleRate, options } = await loadSamplerDescription('/audio/assets/sampler/ke_trumpet_sampler.json');
sampler_init(zones, sampleRate, options);   // zones = SampleZone structs with the PCM data loaded

sampler_noteOn(67, 100);   // G4: played from the C5 sample, 5 semitones down
```

### Example: building the structs yourself

```js
import { decodeWav16, sampleZone, sampler_init } from './ke-audio/src/index.js';

const load = async (f) => decodeWav16(await (await fetch(`/audio/assets/sampler/${f}`)).arrayBuffer());
const [low, mid, high] = await Promise.all(['c2', 'c3', 'c4'].map((n) => load(`ke_trumpet_sampler_${n}.wav`)));

sampler_init([
  sampleZone({ name: 'trumpet_low',  data: low.channels,  rootNote: 'C4', keyLow: 'E3', tune: -7 }),
  sampleZone({ name: 'trumpet_mid',  data: mid.channels,  rootNote: 'C5', tune: -7 }),
  sampleZone({ name: 'trumpet_high', data: high.channels, rootNote: 'C6', tune: -7 }),
], low.sampleRate);
```

`decodeWav16()` turns a 16-bit PCM WAV into `Float32Array` channels without using Web Audio.

## The sample buffer array (`smp_buf`)

Each element is either a **`SampleZone` struct** (recommended) or bare PCM data.

### `SampleZone` struct

A `SampleZone` describes one sample: its **fundamental note** and its **function** in the
instrument, meaning which keys it plays and how.

| Field | Type | Default | |
|---|---|---|---|
| `data` | PCM (see below) | **required** | the audio |
| `rootNote` | MIDI 0–127 or name (`'C4'`) | **required** | fundamental note of the recording |
| `name` | string | `null` | label for debugging and UIs |
| `keyLow` | MIDI or name | derived | lowest note this sample plays |
| `keyHigh` | MIDI or name | derived | highest note this sample plays |
| `tune` | cents | `0` | fine-tune applied on playback (`-12` if the recording is 12 cents sharp) |
| `gain` | ≥ 0 | `1` | level of this sample, to balance samples against each other |
| `loopStart`, `loopEnd` | samples | off | sustain loop in source samples; the note loops until released |
| `variants` | 1–4 × PCM | | instead of `data`: [round robin](#round-robin), several recordings of the same note |

Create one with the factory, which validates the fields and returns a frozen object:

```js
import { sampleZone } from './ke-audio/src/index.js';

const low = sampleZone({ name: 'low', data: pcmLow, rootNote: 51, keyLow: 40, keyHigh: 56, tune: -6 });
```

Plain objects with the same fields are also accepted (`{ data, rootNote }`), and `root` works as
an alias for `rootNote`. Note names use scientific pitch (C4 = 60). In a [JSON description](Audio-Descriptions.md)
the same struct is written per zone, with a `file` instead of `data`.

**PCM data** can be:

- `Float32Array` (−1…1), `Int16Array` (16-bit PCM, as in the delivered WAVs) or `number[]`, which is mono
- an array of those, with one array per channel (stereo samples)
- an `AudioBuffer`

All samples passed to one `sampler_init` call share the sample rate `sr`.

### Bare PCM

```js
sampler_init([pcmC3, pcmC4, pcmC5], 48000);                              // roots 48, 60, 72
sampler_init([pcmLow, pcmMid, pcmHigh], 48000, { rootNotes: [60, 72, 84] });
```

Without structs, the root notes come from `options.rootNotes`. The default is `48, 60, 72` (C3,
C4, C5), with one octave per buffer.

## Round robin

A note played several times in a row sounds mechanical when it is always the same recording (the "machine gun"
effect). With round robin, a zone holds up to **4 recordings of the same note**, and every `noteOn` takes the next
one. Each MIDI note keeps its own counter, so alternating notes still cycle independently.

```js
sampler_init([
  sampleZone({ name: 'bird', rootNote: 'C4', variants: [chirp0, chirp1, chirp2, chirp3] }),
], 48000, { roundRobin: 'cycle' });

sampler_noteOn(60);   // chirp0
sampler_noteOn(60);   // chirp1
sampler_noteOn(64);   // chirp0, transposed (note 64 has its own counter)
```

| Option `roundRobin` | |
|---|---|
| `'cycle'` (default) | 0, 1, 2, 3, 0, … per note |
| `'random'` | a random variant, never the same one twice in a row |

- **Files:** `ke_[instrument]_sampler_[note]_[n].wav`, for example `ke_bird_sampler_c4_0.wav` … `_c4_3.wav`. The
  validator groups files with the same note into one zone and sorts them by `n`. At most 4 per note.
- **Description:** one zone with `"files": [ … ]` instead of `"file"` (see [Audio descriptions](Audio-Descriptions.md)).
- Variants may differ in length and timbre. Root note, key range, tune, gain and loop points are shared by the zone.
- `voice.variant` tells which recording a `noteOn` played; `describe()` lists `variants` per zone.
- Memory: every variant is rendered per note, so 4 variants use 4× the memory of one (`prerender()` renders all).

## Key map

The key map defines which sample plays which note:

1. A zone with `keyLow` / `keyHigh` plays exactly that range.
2. A zone without a range covers the notes closer to its root than to any other root. On a tie
   the **higher** root wins, because transposing down sounds more natural than transposing up.
   The lowest and highest zones extend `range` semitones (default 6) beyond their root.
3. If explicit ranges overlap, the zone with the nearest root plays the note.
4. Notes outside every zone are ignored (`noteOn` returns `null`).

The trumpet (roots C4 / C5 / C6, `keyLow: "E3"` on the lowest zone, other ranges derived):

| Zone | Root | Plays | Max transposition |
|---|---|---|---|
| trumpet_low | C4 (60) | E3–F4 (52–65) | −8 … +5 |
| trumpet_mid | C5 (72) | F#4–F5 (66–77) | −6 … +5 |
| trumpet_high | C6 (84) | F#5–F#6 (78–90) | −6 … +6 |

You can inspect the map at runtime:

```js
console.table(sampler_get().describe());
// [{ name, rootNote, keyLow, keyHigh, tune, gain, looped }, …]
```

## Cubic interpolation

To play a note, the sample has to be read faster or slower:

```
step = 2^((note − rootNote) / 12 + tune / 1200) × (sr / contextSampleRate)
```

The same pass also converts the sample rate. This is why `sampler_init` needs `sr`: a 44.1 kHz
sample on a 48 kHz device is converted while it is transposed, at no extra cost.

Reading at fractional positions needs interpolation. The sampler uses **4-point cubic Hermite
(Catmull-Rom)**:

```
for each output sample i:
  pos = i × step;  k = floor(pos);  f = pos − k
  y = ((c3·f + c2)·f + c1)·f + x[k]
  c1 = ½(x[k+1] − x[k−1])
  c2 = x[k−1] − 2.5·x[k] + 2·x[k+1] − ½·x[k+2]
  c3 = ½(x[k+2] − x[k−1]) + 1.5(x[k] − x[k+1])
```

It passes exactly through the original samples, and on a 220 Hz sine transposed by +5 semitones
it stays within 2·10⁻⁵ of the ideal waveform. That's clearly better than linear interpolation,
which dulls the high end, at a fraction of the cost of windowed-sinc. At the sample edges, the
first and last samples are repeated, so nothing is read outside the buffer.

`resampleCubic(input, step)` is exported if you need it elsewhere.

### Render once, play many times

Each note is resampled **once**, on its first `noteOn`, into its own `AudioBuffer`, which is then
cached. After that, a note costs the same as an FX: one `AudioBufferSourceNode`. That means:

- no DSP and no AudioWorklet at play time, so it works on every browser and device,
- the same sound everywhere (browsers' built-in `playbackRate` interpolation differs),
- the first note of each pitch costs a little CPU (about 1 ms for a 1.5 s mono sample on a desktop CPU,
  a few ms on phones). To avoid
  even that, call `sampler_get().prerender()` during loading. It renders the whole range (or pass
  a list of notes).

Memory: each rendered note is about as large as its sample. 37 notes × 1.5 s mono at 48 kHz
comes to about 10 MB. `sampler_deinit()` frees all of it.

> Transposing **up** by up to 6 semitones can fold very high harmonics back down (aliasing),
> because there is no anti-alias filter. With one sample per octave and bright brass this is
> rarely audible. If it is, record extra roots or set `keyHigh` so that zones transpose down instead.

## Playing behaviour

| Behaviour | Default | Option |
|---|---|---|
| velocity → level | `(velocity / 127)²` | `velocityCurve` (1 = linear, 0 = ignore velocity) |
| attack | 3 ms fade-in (no clicks) | `attack` |
| release after noteOff | 150 ms | `release` |
| a new note | **monophonic**: every note ends the one before it (20 ms fade at the new note's start), so notes never overlap, also when scheduled ahead | `mono: false` for polyphony, `monoFade` |
| same note again (polyphonic) | the old note is released in 20 ms | `retrigger: false` lets them overlap |
| polyphony (`mono: false`) | 16 notes; the oldest (preferably releasing) note is stolen | `maxVoices` |
| sample end without a loop | the note ends by itself | add `loopStart`/`loopEnd` to sustain |

`noteOn(note, velocity, when)` also accepts an `AudioContext` time for sample-accurate sequencing:

```js
const s = sampler_get(), t = audio.ctx.currentTime + 0.1, beat = 0.5;
[63, 67, 70, 75].forEach((n, i) => s.noteOn(n, 100, t + i * beat)); // Eb major arpeggio (mono: one note at a time)
```

## Options

Passed to `sampler_init(smp_buf, sr, options)`, `new Sampler(options)` or the scene definition.

| Option | Default | |
|---|---|---|
| `rootNotes` | `48, 60, 72…` | root notes for bare PCM buffers |
| `range` | `6` | semitones beyond the outer roots (zones without an explicit range) |
| `maxVoices` | `16` | |
| `attack` | `0.003` | seconds |
| `release` | `0.15` | seconds |
| `velocityCurve` | `2` | |
| `mono` | `true` | monophonic: a new note ends the previous one. `false` = polyphonic |
| `monoFade` | `0.02` | seconds the previous note fades out under the new one (mono) |
| `retrigger` | `true` | polyphonic only |
| `roundRobin` | `'cycle'` | `'cycle'` or `'random'`, for zones with several `variants` |
| `volume` | `1` | sampler output level |
| `pan` | none | output pan −1…1 |

Plus `engine`, `context` and `destination` for `sampler_init`, and `context` (required) and
`destination` for `new Sampler()`.

## Sampler class

The functions above wrap this class. Use it directly for several instruments, or without the engine:

```js
import { Sampler, sampleZone } from './ke-audio/src/index.js';

const trumpet = new Sampler({ context: audio.ctx, destination: audio.buses.sampler, release: 0.25 });
trumpet.init([sampleZone({ data: pcm, rootNote: 63 })], 48000);
trumpet.prerender();
trumpet.noteOn(65, 90);
trumpet.noteOff(65);
trumpet.setVolume(0.8);
trumpet.setPan(-0.2);
trumpet.deinit();   // free the data; init() may be called again
trumpet.dispose();  // deinit + disconnect; the instance can't be used afterwards
```

Members: `init(smpBuf, sr, opts?)`, `noteOn(note, velocity?, when?)`, `noteOff(note, velocity?)`,
`allNotesOff(fade?)`, `prerender(notes?)`, `describe()`, `zoneFor(note)`, `setVolume(v, fade?)`,
`setPan(p, fade?)`, `deinit()`, `dispose()`, `ready`, `noteRange`, `zones`, `voices`.

## Scene sampler

A scene gets its instrument from its soundtrack description (`"sampler": "trumpet"` in
`ke_st_forest.json`). The samples, root notes, key ranges and options come from
`sampler/ke_trumpet_sampler.json`. The validator merges both into the manifest, so no code is needed:

```js
const scene = await audio.enter('forest');   // trumpet loaded with its key map
```

Without a description, the root notes are taken from the file names
(`ke_trumpet_sampler_60.wav` or `_c4.wav`, C4 = 60), and the validator warns.

Scene definitions can still override the description:

```js
audio.manifest.scenes.forest.sampler = {
  instrument: 'trumpet',
  release: 0.3,                                    // overrides the description's release
  prerender: true,
  zones: { 72: { keyLow: 'F4', tune: -9 } },       // SampleZone fields by root note
};

const scene = await audio.enter('forest');
scene.sampler.noteOn(63, 100);          // or noteOn('Eb4', 100)
scene.sampler.noteOff(63);
scene.sampler.allNotesOff();
scene.sampler.sampler;   // the underlying Sampler instance
```

Files used by several scenes are loaded once. When the scene is unloaded, its notes are released
and its memory is freed.
