/* Market mission: world units, gravity, the song, roof colours and the shared state of the jump and run. */
import { JB } from '../../engine/audio/sounds.js';

/* ---------- the christmas market: a Mario-style jump and run ---------- */
/* world units: x runs right, y is the height above the cobbles (up is positive), one tile = T = 16 */
let MGL = 7200, MG_POLE = 6000, MG_FIN = 6200;
const MG_GRAV = 720, MG_WALK = 64, MG_RUN = 105, MG_FLAGH = 120;
let mgLevel = null, MGS = null;
const MG_SONG = (() => { let t = 0; return JB.map(([f, d], i) => { const n = { t, f, d, dir: ['left', 'left', 'left', 'right', 'right', 'right', 'left', 'up', 'down', 'left', 'right'][i] }; t += d + 0.03; return n; }); })();
const MG_ROOFS = [['#c8404c', '#f6ecd9'], ['#3f8a5a', '#f6ecd9'], ['#3d6fb0', '#f6ecd9'], ['#e0a83a', '#c8404c'], ['#7a4aa0', '#f6ecd9']];
const mgShade = (h, f) => { const n = parseInt(h.slice(1), 16); return '#' + [16, 8, 0].map(sh => { const v = (n >> sh) & 255; return Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f).toString(16).padStart(2, '0'); }).join(''); };

const mgHash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
function setMGS(v) { MGS = v; return v; }
function setMGL(v) { MGL = v; return v; }
function setMG_POLE(v) { MG_POLE = v; return v; }
function setMG_FIN(v) { MG_FIN = v; return v; }
function setMgLevel(v) { mgLevel = v; return v; }

export { MGL, MGS, MG_FIN, MG_FLAGH, MG_GRAV, MG_POLE, MG_ROOFS, MG_RUN, MG_SONG, MG_WALK, mgHash, mgLevel, mgShade, setMGL, setMGS, setMG_FIN, setMG_POLE, setMgLevel };
