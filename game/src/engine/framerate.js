/* Frame rate cap (Settings > Frame rate).
   The browser calls the main loop once per screen refresh (60, 90, 120, 144 Hz ...). The game draws only every n-th
   of those calls, n chosen so the frames stay evenly spaced: a cap of 60 on a 144 Hz screen draws every 2nd refresh
   (72 fps), not an uneven 60 that would alternate between 2 and 3 refreshes per frame and judder. The result is
   never below the cap: 60 on 60 Hz = 60, on 90 Hz = 90, on 120 Hz = 60, on 144 Hz = 72.
   Movement uses the real time between drawn frames, so the cap changes smoothness, not speed.

     60    the default (phones and desktop)
     30    battery saver: half the work, noticeably less smooth
     max   every refresh (for testing on fast screens)

   While the pause menu is open nothing moves, so the game draws at most MENU_FPS. */
const OPTIONS = [60, 30, 0];          // the order the Settings button cycles through; 0 = max
const DEFAULT_FPS = 60;
const MENU_FPS = 30;
const KEY = 'fp-fps';

let cap = DEFAULT_FPS;
try { const v = parseInt(localStorage.getItem(KEY), 10); if (OPTIONS.includes(v)) cap = v; } catch (e) {}

/* the screen's refresh interval, measured from the browser's own frame times: the 20th percentile of the last 61 gaps
   (a device that drops frames makes some gaps two or three refreshes long; the short ones are the screen) */
const gaps = new Float32Array(61);
let nGaps = 0, refreshMs = 1000 / 60, lastCall = 0, lastDrawn = -1e9;
function measure(now) {
  if (lastCall) {
    const g = now - lastCall;
    if (g > 2 && g < 50) {                            // a hidden tab or a long stall says nothing about the screen
      gaps[nGaps++ % gaps.length] = g;
      if (nGaps >= 15 && nGaps % 15 === 0) {
        const s = Array.from(gaps.subarray(0, Math.min(nGaps, gaps.length))).sort((a, b) => a - b);
        refreshMs = s[Math.floor(s.length * 0.2)];
      }
    }
  }
  lastCall = now;
}

/* call once per requestAnimationFrame; true = draw this frame. idle: nothing moves (menu open) */
function frameDue(now, idle) {
  if (now < lastDrawn) lastDrawn = lastCall = 0;     // a clock that went back (never in a browser; tests)
  measure(now);
  let fps = cap;
  if (idle) fps = fps ? Math.min(fps, MENU_FPS) : MENU_FPS;
  if (!fps) { lastDrawn = now; return true; }
  const every = Math.max(1, Math.floor((1000 / refreshMs) / fps + 0.05));   // refreshes per drawn frame (never below the cap)
  if (now - lastDrawn >= every * refreshMs - refreshMs * 0.5) { lastDrawn = now; return true; }
  return false;
}

function setFpsCap(v) { cap = OPTIONS.includes(v) ? v : DEFAULT_FPS; try { localStorage.setItem(KEY, String(cap)); } catch (e) {} return cap; }
/* the next option (the Settings button) */
function cycleFpsCap() { return setFpsCap(OPTIONS[(OPTIONS.indexOf(cap) + 1) % OPTIONS.length]); }
const fpsCap = () => cap;
/* what the screen does with the cap: { refreshHz, fps } (fps actually drawn) */
function fpsInfo() {
  const hz = 1000 / refreshMs;
  return { refreshHz: Math.round(hz), fps: cap ? Math.round(hz / Math.max(1, Math.floor(hz / cap + 0.05))) : Math.round(hz), cap };
}

export { cycleFpsCap, fpsCap, fpsInfo, frameDue, setFpsCap };
