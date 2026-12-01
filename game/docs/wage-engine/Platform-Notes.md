# Platform notes

## Browser support

| Platform | Minimum |
|---|---|
| Chrome / Edge (Windows, macOS, Android) | 80 |
| Firefox | 76 |
| Safari (macOS, iOS, iPadOS) | 13.1 |
| Android WebView | 80 |

Older Safari uses fallbacks: `webkitAudioContext`, callback-style `decodeAudioData`, and an
equal-power `PannerNode` instead of `StereoPannerNode` (before 14.1, pan changes are immediate rather than faded).

## Autoplay: why sound starts on the first tap

Every browser keeps audio suspended until the user interacts with the page. The engine listens
for the first `pointerdown`, `pointerup`, `touchend`, `mousedown`, `keydown` or `click` and resumes audio then.

- Loading works before that, and `soundtrack.play()` can be called. The music then starts on the first tap.
- FX and stinger calls made before the first tap are **dropped**, so they don't all fire at once.
- The listeners stay attached because they cost almost nothing. On iOS, a phone call, Siri or an alarm
  interrupts audio, and the next tap brings it back.

The best user experience is a "Tap to start" screen, which most mobile web games have anyway.

Your own engine may already handle gestures. In that case set `autoUnlock: false` and call
`audio.unlock()` inside your handler.

## iOS specifics

- **Silent switch:** by default, Web Audio on iPhone is muted when the ring/silent switch is set to
  silent, like most native games. `ignoreMuteSwitch: true` plays anyway. It uses
  `navigator.audioSession` on Safari 16.4+, and a silent looping `<audio>` element on older iOS.
- **Background:** iOS suspends audio when Safari goes to the background. The engine suspends it as
  well (`suspendWhenHidden`) and resumes when the page becomes visible.
- **Memory:** see below. iOS reloads tabs that use too much memory.

## Memory budget

Browsers store decoded audio as 32-bit float, whatever the file format:

| Content | Memory |
|---|---|
| 1 s mono at 48 kHz | 0.19 MB |
| 60 s stereo layer at 48 kHz | 23 MB |
| 4 layers × 60 s stereo | **92 MB** |
| …during a crossfade (two scenes) | up to about 185 MB |
| 16 FX × 1 s stereo | 6 MB |
| sampler: 3 × 1.5 s mono + 37 rendered notes | about 11 MB |

Older iPhones may reload the tab somewhere above 200–300 MB per page. Recommendations:

1. Treat the 60 s limit as a maximum, not a target. 16–32 s loops are usually enough.
2. Deliver layers that don't need width (bass, percussion) as **mono**. That halves their memory.
3. Use one sample rate (44.1 or 48 kHz) for the whole project.
4. Preload the next scene only near the end of the current one if memory is tight.

`audio.cache.size` shows how many files are currently decoded.

## CPU

Typical per-frame cost is close to zero, because the engine schedules everything on the audio thread:

- Soundtrack: 4 looping sources and 5 gain nodes, regardless of how often layers change.
- FX: 1 source + 1 gain per voice (+1 panner if panned), capped by voice limits.
- Sampler: same as an FX per note. The first note of each pitch is rendered once (about 1 ms on a
  desktop CPU, a few ms on phones). `prerender()` moves that cost to loading time.
- Limiter: one `DynamicsCompressorNode`. Disable it with `limiter: false` if you mix carefully.

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| No sound at all | Audio is still locked: click or tap once. Check `audio.state` (`'running'`?). On iPhone, check the silent switch. |
| No sound for one scene's music | The soundtrack was rejected. Listen to `error` events or check `scene.soundtrack.issues`, and run the validator. |
| `play()` returns `null` | The name isn't in the scene's FX list, the file failed to load, or audio wasn't unlocked yet. |
| Click at the loop point | The file doesn't loop seamlessly (the validator warns about large jumps). Fix it in the DAW. |
| Layers sound out of time | All layers must be cut to the same length and start; the engine plays them sample-locked. |
| `sampler_noteOn` returns `null` | Not initialised, velocity 0, or the note is outside the key map (`sampler_get().noteRange`). |
| Sampler notes sound out of tune or in the wrong octave | Run `npm run check`: it measures every sample and prints the correct `rootNote` and `tune` for the description. With `sampler_init`, also check the `sr` argument. |
| Files 404 after moving assets | Files must sit in `soundtrack/`, `fx/`, `stinger/`, `sampler/` below `baseUrl` (or set `folders`). The validator reports misplaced files. |
| Files 404 on Linux servers | Case mismatch in file names. Use lowercase (the validator warns). |
| `fetch` errors when opening `index.html` directly | Serve over http(s), not `file://`. |
