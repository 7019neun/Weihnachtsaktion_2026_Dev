/* Performance probes: the cheap part of the performance monitor (src/debug/perf-monitor.js), used by the game itself.
   - Events (always recorded, a few hundred at most): loading times and other milestones, e.g. the audio manifest,
     each audio scene, file, instrument and melody. perfEvent('audio-scene', 'forest', 412, { files: 9 }).
   - Frames (only while the monitor is on): the main loop calls perfFrameBegin / perfMark / perfFrameEnd, which store
     the frame interval and the time spent in update, render and audio (main-thread work = what the CPU did for us).
   Everything here is guarded: with the monitor off a frame costs one boolean check. */

const now = () => performance.now();
const N = 1200;                                   // frames kept (20 s at 60 fps)
const SECTIONS = ['update', 'render', 'audio'];

const perf = {
  on: false,
  t0: now(),                                       // page start (ms since navigation start: performance.now())
  events: [],                                      // { t, kind, name, ms, ...extra }
  maxEvents: 600,
  frames: {
    n: 0,                                          // frames written in total (index = n % N)
    at: new Float64Array(N),                       // timestamp
    interval: new Float32Array(N),                 // ms since the frame before (1000 / fps)
    work: new Float32Array(N),                     // ms of main-thread work in the frame (update + render + audio + rest)
    update: new Float32Array(N), render: new Float32Array(N), audio: new Float32Array(N),
  },
  size: N,
};

let begin = 0, lastMark = 0, lastFrame = 0;
const cur = { update: 0, render: 0, audio: 0 };

function perfFrameBegin(ts) {
  if (!perf.on) return;
  begin = lastMark = now();
  perf._ts = ts;
  cur.update = cur.render = cur.audio = 0;
}
/* time since the last mark goes to this section */
function perfMark(section) {
  if (!perf.on || !begin) return;
  const t = now(); cur[section] = (cur[section] || 0) + (t - lastMark); lastMark = t;
}
function perfFrameEnd() {
  if (!perf.on || !begin) return;
  const t = now(), F = perf.frames, i = F.n % N;
  const ts = perf._ts || begin;
  F.at[i] = ts; F.interval[i] = lastFrame ? ts - lastFrame : 0; lastFrame = ts;
  F.work[i] = t - begin;
  for (const s of SECTIONS) F[s][i] = cur[s];
  F.n++; begin = 0;
}
function perfSetOn(on) { perf.on = !!on; begin = 0; lastFrame = 0; }

/* a milestone or a loading time (ms may be null for a plain milestone) */
function perfEvent(kind, name, ms, extra) {
  const e = { t: Math.round(now()), kind, name, ms: ms == null ? null : Math.round(ms * 10) / 10, ...(extra || {}) };
  perf.events.push(e);
  if (perf.events.length > perf.maxEvents) perf.events.splice(0, perf.events.length - perf.maxEvents);
  for (const fn of perf._listeners || []) { try { fn(e); } catch (x) {} }
  return e;
}
function onPerfEvent(fn) { (perf._listeners || (perf._listeners = new Set())).add(fn); return () => perf._listeners.delete(fn); }

/* audio engine metrics, provided by the audio backend (engine/audio/wage-backend.js) once it runs */
let audioProbe = null;
function setAudioProbe(fn) { audioProbe = fn; }
function audioMetrics() { try { return audioProbe ? audioProbe() : null; } catch (e) { return { error: e.message }; } }

export { audioMetrics, onPerfEvent, perf, perfEvent, perfFrameBegin, perfFrameEnd, perfMark, perfSetOn, setAudioProbe };
