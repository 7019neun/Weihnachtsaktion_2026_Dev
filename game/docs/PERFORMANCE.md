# Performance monitor

Developer menu > **Performance** > "Monitor: on" (remembered on the device), or open the game with `#perf`
in the URL to have it on from the first frame. Code: `src/debug/perf-monitor.js` (overlay, section, report) and
`src/engine/perf.js` (the probes the game calls; with the monitor off a frame costs one check).

## The overlay (top left, updated 4x a second)

| Line | What it shows |
|---|---|
| FPS | frames per second, average frame time, 95th percentile, worst frame, dropped frames (took two frame times or more) over the last second |
| CPU | main-thread work per frame (ms and % of the frame) split into update / draw / audio, and long tasks (> 50 ms, Chromium) in the last 5 s |
| RAM | JS heap used / allocated (Chromium only), decoded audio in memory (files, MB, loading, failed), DOM elements |
| AUDIO | context state and sample rate, latency (base / output), render load of the audio thread (Chromium with `renderCapacity`), voices playing (FX, sampler, loops) |
|  | audio scene, the last scene load time, bytes prefetched, delivery format |

The graph: one bar per frame (green < 20 ms, yellow < 34 ms, red above), blue = the game's own work in that frame.
Lines at 16.7 ms (60 fps) and 33 ms (30 fps).

## What is logged

- **Loading times (always, also while the monitor is off):** first frame, start screen ready / tapped, audio manifest,
  engine ready, every audio scene (with `cached`), every decoded file (queue wait, download, decode, kB, prefetched),
  instruments, MIDI melodies, format fallbacks and audio errors.
- **Timeline:** one summary per second while the monitor is on (last 10 minutes).
- **Console log** (button): the overlay's lines every 5 s and every event as it happens, in the browser console.

## Report

"Copy report" (clipboard, and the console) or "Download report" (a JSON file). `perfReport()` in the console returns it too.
Contents: device (cores, memory class, screen, DPR, canvas size, network), page timing (TTFB, DOMContentLoaded, load,
first / largest contentful paint), resources by kind (count, kB, time, cached) and every file, the events, long tasks,
the current snapshot (frames over 5 s, memory, full audio metrics incl. the mixer) and the timeline.

## Limits

Browsers do not expose CPU cycles, CPU temperature or the GPU. The closest measures are the main thread's work per
frame, long tasks and the audio thread's render load. The JS heap is only reported by Chromium browsers (Chrome,
Edge, Android); on iPhone / Safari that line says n/a. Decoded audio is counted by the engine itself
(32-bit float per sample and channel, which is how browsers keep it), so it is right everywhere.

## Frame rate cap

Settings > Frame rate cycles **60 fps** (default) → **30 · battery saver** → **max**, remembered on the device
(`src/engine/framerate.js`). The game draws every n-th screen refresh so frames stay evenly spaced, and never below
the cap: 60 on a 60 Hz screen = 60, 90 Hz = 90, 120 Hz = 60, 144 Hz = 72. The refresh rate is measured from the
browser's frame times. While the pause menu is open it draws at most 30 fps. The overlay's first line shows
"cap 60 → 72 on 144 Hz".

## Minified build

`npm run build` minifies the script and styles in `dist/index.html` (1297 → 983 kB, gzip 449 → 404 kB);
`npm run dev` and `--no-minify` keep them readable, and `dist/test.html` is never minified.
A large part of the rest is the arcade games, inlined as HTML text (several hundred kB): loading them only when the arcade opens
would be the next saving at first load.

## Experimental: half-length loops (low RAM)

Developer menu > Audio > Experimental > "Half-length loops" (the page reloads; `#halfloops` in the URL works too).
Soundtracks and atmospheres then loop at half their length, so decoded audio needs half the memory.

- **Build** (`tools/audio-convert.mjs`, needs ffmpeg like the other compressed files): every soundtrack layer whose
  loop has a known, even number of bars (`bars`, or `bpm` + `beatsPerBar`) and is at least 16 s long, and every
  atmosphere of at least 16 s, gets a second compressed file `….half.<hash>.ogg/.m4a`: the first half of the loop.
  Its seam is crossfaded (equal power, 80 ms for music, 1 s for atmospheres) with what follows the half in the full
  loop, so the end of the half flows into its start the way it flowed into the second half, reverb tails included.
  Scenes with an odd number of bars (church_rosewindow: 33) or no bar information (market) stay full length.
- **Engine** (`reducedLoops` option): loads the half files where the delivery has them; a soundtrack's bar count is
  halved with it, so layer changes still land on bar lines. Without half files (npm run dev without conversion) it
  plays the full loops as before.
- **Musically** the second half of each loop is never heard in this mode. That suits loops whose halves are
  variations of the same phrase; a loop that builds over its whole length loses its second half. Listen to each scene
  before shipping it as the phone default.
