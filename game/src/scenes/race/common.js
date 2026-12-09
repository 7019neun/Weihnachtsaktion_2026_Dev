/* Race: shared constants, colours and helpers. */

/* ---------- Race: back to the office, OutRun style, down Stuttgart's Hauptstätter Straße (B 14) ----------
   Pseudo-3D road: the track is a loop of 200-unit segments with curves, hills and four underpasses
   (Österreichischer Platz, Wilhelmsplatz, Charlottenplatz, Schillerstraße). Auto-gas, LEFT/RIGHT steer, UP boost, DOWN brake.
   No speedometer on purpose: the speed has to be felt (stripes, lamps, pillars, snow, a wall of buildings flying past).
   RIGHT-HAND TRAFFIC: the world is modelled with our carriageway at x -1..1 and the oncoming one at x > 1.35, and the
   whole road scene is drawn MIRRORED around the screen centre (rcMirror), so on screen we drive on the right like in Germany.
   Steering keys are swapped to match (screen right = world -x); the player's car and the HUD are drawn unmirrored. */
const RACE_ONLY = false;
const RC = { SEG: 200, U: 1100, CAMH: 1000, DRAW: 112, F: 150, TOP: 12000, CRUISE: 9300, BOOST: 11400, BRAKE: 6400, TRAFFIC: 5600, ONC: 6200, CLEAR: 1450, SLAB: 160, WL: -1.25, WR: 3.6, ZMIN: 110, CURV: 1.4 };
RC.DIST = RC.BOOST * 29; // Dec 9: the fastest possible run (boost all the way, no crash) takes 30 s from GO (about 2.2 s to get up to speed); at cruising speed about 36 s
const rcH = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const rcHexRGB = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const rcCss = c => 'rgb(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ')';
function rcShade(hex, k) { const c = rcHexRGB(hex).map(v => Math.max(0, Math.min(255, Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k))))); return '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''); }
const RC_HAZE = [200, 120, 104], RCF_N = 6;
const rcFogCache = {};
function rcFogCol(hex, lv) {
  let a = rcFogCache[hex];
  if (!a) { const c = rcHexRGB(hex); a = []; for (let i = 0; i < RCF_N; i++) { const t = (i / (RCF_N - 1)) * 0.82; a.push(rcCss([c[0] + (RC_HAZE[0] - c[0]) * t, c[1] + (RC_HAZE[1] - c[1]) * t, c[2] + (RC_HAZE[2] - c[2]) * t])); } rcFogCache[hex] = a; }
  return a[lv];
}
const RCC = {
  gr: ['#262b42', '#292f48'], sw: ['#8d97b4', '#9aa3bf'], kb: ['#a9aec0', '#8e94aa'], as: ['#2b2e3e', '#313546'], ln: '#e3e6f2',
  md: ['#70768c', '#7a8097'], md2: '#a4aabd', fl: '#20243a',
  wl: ['#6b7389', '#626a80'], cap: '#aab1c6', groove: '#4a5167',
  tw: '#515870', tw2: '#434a60', base: '#2c3145', lampA: '#ffe09a', lampB: '#c79442', ceil: '#242840', ceilL: '#f1d58a', slab: '#5b6279', slabT: '#8d93a8', slabS: '#262a3e'
};
const rcFill = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

export { RACE_ONLY, RC, RCC, RCF_N, RC_HAZE, rcCss, rcFill, rcFogCol, rcH, rcShade };
