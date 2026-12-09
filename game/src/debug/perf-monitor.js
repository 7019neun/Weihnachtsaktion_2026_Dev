/* Performance monitor (developer menu > Performance, or open the page with #perf).
   While it is on, a small overlay shows, updated four times a second:
     FPS and frame times (average, 95th percentile, worst, dropped frames) with a graph of the last frames,
     main-thread work per frame (update / render / audio: the CPU time the game takes, as a share of the frame),
     long tasks (> 50 ms, Chrome), JS memory (Chrome), decoded audio in memory, DOM size,
     the audio engine: context state, latency, render load (Chrome), voices playing, scene, loading times.
   It also logs: loading times (page, script, first frame, audio manifest, every audio scene / file / instrument /
   melody), one summary per second (10 minutes kept), and with "Console log" a line every 5 s in the console.
   "Copy report" / "Download report": everything as JSON (device, page timing, resources, events, timeline).

   Browsers do not expose CPU cycles or the GPU: the closest measures are the main thread's work per frame, long
   tasks and (Chrome) the audio thread's render load. Memory: JS heap only in Chromium; decoded audio is counted
   by the engine (32-bit float per sample). Probes in the game: engine/perf.js. */
import { $ } from '../engine/canvas.js';
import { tr } from '../engine/i18n.js';
import { gameAudio } from '../engine/audio/audio.js';
import { wageStatus } from '../engine/audio/wage-backend.js';
import { audioMetrics, onPerfEvent, perf, perfSetOn } from '../engine/perf.js';
import { fpsInfo } from '../engine/framerate.js';

const KEY = 'fp-perf';
const opts = { on: false, log: false };
try { Object.assign(opts, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
if (/(^|[#&])perf\b/.test(location.hash)) opts.on = true;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(opts)); } catch (e) {} };

const MB = b => (b / 1048576).toFixed(1);
const r1 = v => Math.round(v * 10) / 10;
const pct = a => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * 0.95))]; };   // 95th percentile

/* ---------------------------------------------------------------- browser observers (from page load) */

const longTasks = [];                                  // { t, ms }
const paint = {};
try { performance.setResourceTimingBufferSize && performance.setResourceTimingBufferSize(2000); } catch (e) {}
function observe(type, fn) {
  try {
    if (!(PerformanceObserver.supportedEntryTypes || []).includes(type)) return false;
    new PerformanceObserver(l => l.getEntries().forEach(fn)).observe({ type, buffered: true });
    return true;
  } catch (e) { return false; }
}
const hasLongTasks = observe('longtask', e => { longTasks.push({ t: Math.round(e.startTime), ms: Math.round(e.duration) }); if (longTasks.length > 500) longTasks.shift(); });
observe('paint', e => { paint[e.name] = Math.round(e.startTime); });
observe('largest-contentful-paint', e => { paint['largest-contentful-paint'] = Math.round(e.startTime); });

/* ---------------------------------------------------------------- audio render load (Chrome: AudioContext.renderCapacity) */

const render = { average: null, peak: null, underrun: null, ctx: null };
function watchRenderLoad() {
  const d = gameAudio.backend && gameAudio.backend.dev, ctx = d && d.audio && d.audio.ctx;
  if (!ctx || render.ctx === ctx || !ctx.renderCapacity) return;
  render.ctx = ctx;
  try {
    ctx.renderCapacity.addEventListener('update', e => { render.average = e.averageLoad; render.peak = e.peakLoad; render.underrun = e.underrunRatio; });
    ctx.renderCapacity.start({ updateInterval: 1 });
  } catch (e) {}
}

/* ---------------------------------------------------------------- measures */

/* the frames of the last ms milliseconds */
function frameStats(ms = 1000) {
  const F = perf.frames, N = perf.size, n = Math.min(F.n, N), end = F.n;
  const now = performance.now(), iv = [], wk = [], sec = { update: 0, render: 0, audio: 0 };
  for (let k = 1; k <= n; k++) {
    const i = (end - k) % N; if (now - F.at[i] > ms) break;
    if (F.interval[i] > 0) iv.push(F.interval[i]);
    wk.push(F.work[i]); sec.update += F.update[i]; sec.render += F.render[i]; sec.audio += F.audio[i];
  }
  if (!wk.length) return null;
  const avg = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
  const ivAvg = avg(iv) || 16.7, wAvg = avg(wk);
  return {
    frames: wk.length,
    fps: iv.length ? r1(1000 / ivAvg) : 0,
    frameMs: r1(ivAvg), frameP95: r1(pct(iv)), frameMax: r1(Math.max(0, ...iv)),
    dropped: iv.filter(v => v > ivAvg * 1.7 && v > 20).length,         // frames that took the time of two or more
    workMs: r1(wAvg), workP95: r1(pct(wk)), workMax: r1(Math.max(...wk)),
    busy: Math.round(100 * wAvg / ivAvg),                               // main thread busy with the game, % of the frame
    updateMs: r1(sec.update / wk.length), renderMs: r1(sec.render / wk.length), audioMs: r1(sec.audio / wk.length),
  };
}
function memory() {
  const m = performance.memory;
  return m ? { jsUsedMB: +MB(m.usedJSHeapSize), jsTotalMB: +MB(m.totalJSHeapSize), jsLimitMB: +MB(m.jsHeapSizeLimit) } : null;
}
function audioNow() {
  const a = audioMetrics();
  if (a) a.renderLoad = render.average == null ? null : { average: r1(render.average * 100), peak: r1(render.peak * 100), underrun: render.underrun };
  return a || { engine: wageStatus.state, note: wageStatus.note };
}
function longTasksSince(t) { let n = 0, ms = 0; for (const l of longTasks) if (l.t >= t) { n++; ms += l.ms; } return { n, ms }; }

/* ---------------------------------------------------------------- timeline: one summary per second while on */

const timeline = [];                                    // 600 = 10 minutes
let tick = null, logTick = null, hudTick = null;
function sample() {
  const f = frameStats(1000), a = audioNow(), m = memory(), lt = longTasksSince(performance.now() - 1000);
  timeline.push({
    t: Math.round(performance.now()), fps: f && f.fps, frameMs: f && f.frameMs, frameMax: f && f.frameMax, dropped: f && f.dropped,
    workMs: f && f.workMs, busy: f && f.busy, longTasks: lt.n, jsMB: m && m.jsUsedMB,
    audioMB: a && a.decoded ? +MB(a.decoded.bytes) : null, voices: a && a.voices ? a.voices.total : null,
    renderLoad: a && a.renderLoad ? a.renderLoad.average : null, scene: a && a.scene,
  });
  if (timeline.length > 600) timeline.shift();
}

/* ---------------------------------------------------------------- the overlay */

const hud = document.createElement('div'); hud.id = 'perfhud'; hud.hidden = true;
hud.style.cssText = 'position:fixed;left:max(4px,env(safe-area-inset-left));top:max(4px,env(safe-area-inset-top));z-index:9999;'
  + 'pointer-events:none;background:rgba(16,12,22,.78);color:#e8f0e0;font:11px/1.35 ui-monospace,Menlo,Consolas,monospace;'
  + 'padding:5px 7px;border-radius:4px;white-space:pre;max-width:96vw;overflow:hidden;';
const hudText = document.createElement('div');
const graph = document.createElement('canvas'); graph.width = 240; graph.height = 44;
graph.style.cssText = 'display:block;margin-top:4px;width:240px;height:44px;';
hud.append(hudText, graph);
document.body.appendChild(hud);

function hudLines() {
  const f = frameStats(1000), m = memory(), a = audioNow(), lt = longTasksSince(performance.now() - 5000);
  const L = [];
  if (f) {
    const fi = fpsInfo();
    L.push(`FPS ${f.fps.toFixed(0).padStart(3)} (cap ${fi.cap || 'max'} → ${fi.fps} on ${fi.refreshHz} Hz)  frame ${f.frameMs} ms  p95 ${f.frameP95}  max ${f.frameMax}  dropped ${f.dropped}`);
    L.push(`CPU ${f.workMs} ms/frame (${f.busy}%)  upd ${f.updateMs}  draw ${f.renderMs}  audio ${f.audioMs}  long tasks ${hasLongTasks ? lt.n + '/5s' : 'n/a'}`);
  } else L.push('waiting for frames…');
  const dom = document.getElementsByTagName('*').length;
  const aMem = a && a.decoded ? `audio ${MB(a.decoded.bytes)} MB (${a.decoded.files} files${a.decoded.pending ? ', ' + a.decoded.pending + ' loading' : ''}${a.decoded.failed ? ', ' + a.decoded.failed + ' failed' : ''})` : 'audio –';
  L.push(`RAM ${m ? `JS ${m.jsUsedMB}/${m.jsTotalMB} MB` : 'JS n/a'}  ${aMem}  DOM ${dom}`);
  if (a && a.state) {
    const lat = `${a.baseLatencyMs ?? '–'}/${a.outputLatencyMs ?? '–'} ms`;
    const load = a.renderLoad ? `  load ${a.renderLoad.average}% (peak ${a.renderLoad.peak}%)` : '';
    const v = a.voices || {};
    L.push(`AUDIO ${a.state} ${a.sampleRate / 1000}k  latency ${lat}${load}  voices ${v.total} (fx ${v.fx} smp ${v.sampler} loop ${v.loops})`);
    L.push(`      scene ${a.scene || '–'}${a.loading ? ' (loading ' + a.loading + ')' : ''}  last load ${a.lastSceneLoad ? a.lastSceneLoad.name + ' ' + a.lastSceneLoad.ms + ' ms' : '–'}  prefetched ${MB(a.prefetched ? a.prefetched.bytes : 0)} MB  ${a.format || ''}${a.halfLoops ? '  HALF LOOPS' : ''}`);
  } else L.push(`AUDIO ${a ? a.engine : '–'}`);
  return L;
}
function drawGraph() {
  const g = graph.getContext('2d'), W = graph.width, H = graph.height, F = perf.frames, N = perf.size;
  g.clearRect(0, 0, W, H);
  const y = ms => H - Math.min(H, ms / 50 * H);             // 0..50 ms
  g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(140,220,140,.5)'; g.beginPath(); g.moveTo(0, y(16.7)); g.lineTo(W, y(16.7)); g.stroke();
  g.strokeStyle = 'rgba(240,120,110,.5)'; g.beginPath(); g.moveTo(0, y(33.3)); g.lineTo(W, y(33.3)); g.stroke();
  const n = Math.min(F.n, N, W);
  for (let k = 0; k < n; k++) {
    const i = (F.n - 1 - k) % N, x = W - 1 - k;
    const iv = F.interval[i], wk = F.work[i];
    g.fillStyle = iv > 34 ? '#f07a6e' : iv > 20 ? '#f0c96e' : '#7fd28a';
    g.fillRect(x, y(iv), 1, H - y(iv));
    g.fillStyle = '#7fb8f0'; g.fillRect(x, y(wk), 1, H - y(wk));   // blue: the game's own work
  }
  g.fillStyle = 'rgba(255,255,255,.7)'; g.font = '9px monospace'; g.fillText('16.7', 2, y(16.7) - 2); g.fillText('33', 2, y(33.3) - 2);
}
function hudUpdate() { watchRenderLoad(); hudText.textContent = hudLines().join('\n'); drawGraph(); if (panelOpen()) panelText.textContent = hudText.textContent; }

/* ---------------------------------------------------------------- on / off, console log */

function apply() {
  perfSetOn(opts.on);
  hud.hidden = !opts.on;
  clearInterval(tick); clearInterval(hudTick); clearInterval(logTick); tick = hudTick = logTick = null;
  if (opts.on) { tick = setInterval(sample, 1000); hudTick = setInterval(hudUpdate, 250); }
  if (opts.on && opts.log) logTick = setInterval(() => { try { console.log('[perf]\n' + hudLines().join('\n')); } catch (e) {} }, 5000);
  labels();
}
onPerfEvent(e => {
  if (opts.on && opts.log) { try { console.log('[perf]', e.kind, e.name, e.ms != null ? e.ms + ' ms' : '', e); } catch (x) {} }
});

/* ---------------------------------------------------------------- the report */

function resources() {
  const all = performance.getEntriesByType('resource');
  const kind = r => (/\/audio\/|\.(wav|ogg|m4a|mp3|midi?)(\?|$)/.test(r.name) ? 'audio' : /\.js(\?|$)/.test(r.name) ? 'script'
    : /\.css(\?|$)/.test(r.name) ? 'css' : /\.(png|jpe?g|gif|svg|webp|avif)(\?|$)/.test(r.name) ? 'image' : /\.(woff2?|ttf|otf)(\?|$)/.test(r.name) ? 'font' : 'other');
  const sum = {};
  const list = all.map(r => ({
    name: r.name.replace(location.origin, ''), kind: kind(r), start: Math.round(r.startTime), ms: Math.round(r.duration),
    transferKB: Math.round((r.transferSize || 0) / 1024), sizeKB: Math.round((r.decodedBodySize || r.encodedBodySize || 0) / 1024),
    cached: !r.transferSize && !!r.decodedBodySize,
  }));
  for (const r of list) {
    const s = sum[r.kind] || (sum[r.kind] = { count: 0, transferKB: 0, sizeKB: 0, totalMs: 0, slowestMs: 0, cached: 0 });
    s.count++; s.transferKB += r.transferKB; s.sizeKB += r.sizeKB; s.totalMs += r.ms; s.slowestMs = Math.max(s.slowestMs, r.ms); if (r.cached) s.cached++;
  }
  return { summary: sum, list };
}
function pageTiming() {
  const n = performance.getEntriesByType('navigation')[0];
  if (!n) return null;
  return {
    type: n.type, ttfb: Math.round(n.responseStart), html: Math.round(n.responseEnd), domInteractive: Math.round(n.domInteractive),
    domContentLoaded: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd), transferKB: Math.round((n.transferSize || 0) / 1024),
    ...paint,
  };
}
function report() {
  const nav = navigator, c = nav.connection || {};
  const cv = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0];
  return {
    generated: new Date().toISOString(), uptimeS: Math.round(performance.now() / 1000),
    device: {
      userAgent: nav.userAgent, platform: nav.platform, cores: nav.hardwareConcurrency || null, memoryGB: nav.deviceMemory || null,
      screen: `${screen.width}x${screen.height}`, viewport: `${innerWidth}x${innerHeight}`, dpr: devicePixelRatio,
      canvas: cv ? `${cv.width}x${cv.height}` : null, network: c.effectiveType ? { type: c.effectiveType, downlinkMbps: c.downlink, rttMs: c.rtt, saveData: c.saveData } : null,
    },
    page: pageTiming(),
    resources: resources(),
    events: perf.events,
    longTasks,
    now: { frameRate: fpsInfo(), frames: frameStats(5000), memory: memory(), audio: audioNow(), dom: document.getElementsByTagName('*').length },
    timeline,
  };
}
function copyReport() {
  const text = JSON.stringify(report(), null, 1);
  try { console.log('[perf] report', JSON.parse(text)); } catch (e) {}
  const done = ok => flash(copyBtn, ok ? L.copied : L.inConsole);
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => done(true), () => done(false)); else done(false);
}
function downloadReport() {
  const blob = new Blob([JSON.stringify(report(), null, 1)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `perf-santa-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.json`;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
function resetData() {
  timeline.length = 0; longTasks.length = 0; perf.frames.n = 0;
  flash(resetBtn, L.cleared);
}

/* ---------------------------------------------------------------- developer menu section */

const L = {
  head: { en: 'Performance', de: 'Performance' },
  on: { en: 'Monitor: on', de: 'Monitor: an' }, off: { en: 'Monitor: off', de: 'Monitor: aus' },
  logOn: { en: 'Console log: on', de: 'Konsolen-Log: an' }, logOff: { en: 'Console log: off', de: 'Konsolen-Log: aus' },
  copy: { en: 'Copy report', de: 'Bericht kopieren' }, copied: { en: 'Copied (JSON)', de: 'Kopiert (JSON)' },
  inConsole: { en: 'In the console', de: 'In der Konsole' },
  download: { en: 'Download report', de: 'Bericht herunterladen' },
  reset: { en: 'Reset', de: 'Zurücksetzen' }, cleared: { en: 'Cleared', de: 'Geleert' },
  idle: { en: 'Off. Switch on for the overlay; loading times are recorded anyway.', de: 'Aus. Einschalten für die Anzeige; Ladezeiten werden immer erfasst.' },
};
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const root = el('div', 'daud'); root.id = 'dperf';
const head = el('div', 'dh');
const panelText = el('p', 'dast'); panelText.style.cssText = 'white-space:pre-wrap;font-family:ui-monospace,Menlo,monospace;font-size:13px;';
const row1 = el('div', 'dalay'), row2 = el('div', 'dalay');
const btn = (id, fn) => { const b = el('button', 'mb'); b.type = 'button'; b.id = id; b.addEventListener('click', fn); return b; };
const onBtn = btn('dperfon', () => { opts.on = !opts.on; save(); apply(); });
const logBtn = btn('dperflog', () => { opts.log = !opts.log; save(); apply(); });
const copyBtn = btn('dperfcopy', copyReport), dlBtn = btn('dperfdl', downloadReport), resetBtn = btn('dperfreset', resetData);
row1.append(onBtn, logBtn); row2.append(copyBtn, dlBtn, resetBtn);
root.append(head, panelText, row1, row2);
try { $('dp').querySelector('.mc').insertBefore(root, $('dback')); } catch (e) {}

const panelOpen = () => { const p = $('dp'); return !!(p && !p.hidden); };
function flash(b, label) { b.textContent = tr(label); setTimeout(labels, 2000); }
function labels() {
  head.textContent = tr(L.head);
  onBtn.textContent = tr(opts.on ? L.on : L.off); onBtn.classList.toggle('prim', opts.on);
  logBtn.textContent = tr(opts.log ? L.logOn : L.logOff); logBtn.disabled = !opts.on;
  copyBtn.textContent = tr(L.copy); dlBtn.textContent = tr(L.download); resetBtn.textContent = tr(L.reset);
  if (!opts.on) panelText.textContent = tr(L.idle);
}
/* the labels follow the language whenever the developer panel opens */
try { new MutationObserver(() => { if (panelOpen()) { labels(); if (opts.on) hudUpdate(); } }).observe($('dp'), { attributes: true, attributeFilter: ['hidden'] }); } catch (e) {}

apply();

/* for the console: perfReport() returns the report object */
try { window.perfReport = report; } catch (e) {}

export { frameStats, report };
