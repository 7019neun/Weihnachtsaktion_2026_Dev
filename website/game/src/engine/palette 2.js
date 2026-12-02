/* Colours: the greyscale ramp sprites are painted in, and the pastel ramps (R.*) they are recoloured with. */

/* ---------- greyscale ramp ---------- */
const K0 = '#0b0b0b', K1 = '#1c1c1c', K2 = '#2e2e2e', K3 = '#444444', K4 = '#5c5c5c', K5 = '#747474',
      K6 = '#8e8e8e', K7 = '#a8a8a8', K8 = '#c2c2c2', K9 = '#dcdcdc', K10 = '#f4f4f4';

const INK = '#2b2233';
function ramp(stops) { // [[idx, hex], ...] -> 11 colours, interpolated
  const out = new Array(11), H = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  stops.sort((a, b) => a[0] - b[0]);
  for (let i = 0; i < 11; i++) {
    let lo = stops[0], hi = stops[stops.length - 1];
    for (const s of stops) { if (s[0] <= i) lo = s; if (s[0] >= i) { hi = s; break; } }
    if (lo === hi || lo[0] === hi[0]) { out[i] = lo[1]; continue; }
    const t = (i - lo[0]) / (hi[0] - lo[0]), A = H(lo[1]), B = H(hi[1]);
    out[i] = '#' + A.map((v, k) => Math.round(v + (B[k] - v) * t).toString(16).padStart(2, '0')).join('');
  }
  return out;
}
const KLIST = [K0, K1, K2, K3, K4, K5, K6, K7, K8, K9, K10];
const KMAP = {}; KLIST.forEach((h, i) => { KMAP[parseInt(h.slice(1, 3), 16)] = i; });
let RAMP = null;
function remap(c, rp) {
  const g = c.getContext('2d'), im = g.getImageData(0, 0, c.width, c.height), d = im.data;
  const cols = rp.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    if (d[i] === d[i + 1] && d[i] === d[i + 2] && KMAP[d[i]] !== undefined) { const k = cols[KMAP[d[i]]]; d[i] = k[0]; d[i + 1] = k[1]; d[i + 2] = k[2]; }
  }
  g.putImageData(im, 0, 0); return c;
}
function tint(rp, fn) { const old = RAMP; RAMP = rp; try { return fn(); } finally { RAMP = old; } }
/* pastel christmas ramps (index = old grey level) */
const R = {};
R.green = ramp([[0, INK], [1, '#233b3a'], [2, '#2f4d45'], [3, '#3b6354'], [4, '#4d7a65'], [5, '#6a977a'], [6, '#88b196'], [7, '#a6c8ac'], [8, '#c3dcc4'], [9, '#e3efe0'], [10, '#ffffff']]);
R.bush = R.green.slice(); R.bush[9] = '#e8707c'; R.bush[8] = '#c3dcc4';
R.wood = ramp([[0, INK], [1, '#4a3434'], [2, '#6a4a40'], [3, '#8a6150'], [4, '#a8795f'], [5, '#c19478'], [6, '#d3ac90'], [7, '#e2c3a8'], [8, '#eed7c1'], [9, '#f7ebdc'], [10, '#ffffff']]);
R.house = ramp([[0, INK], [1, '#4e2f37'], [2, '#6a3a40'], [3, '#b0545c'], [4, '#c6686e'], [5, '#d58a84'], [6, '#e3ad9c'], [7, '#efc9b0'], [8, '#f4dcc4'], [9, '#f8ead6'], [10, '#ffffff']]);
R.straw = ramp([[0, INK], [3, '#a98b57'], [5, '#c9a96a'], [6, '#dcc080'], [7, '#ead29a'], [8, '#f3e1b3'], [9, '#f9eccb'], [10, '#ffffff']]);
R.xmas = ramp([[0, INK], [2, '#2f4d45'], [3, '#3e6e58'], [4, '#5b8f72'], [7, '#a6c8ac'], [8, '#e8707c'], [9, '#f6e7b4'], [10, '#f7dd8c']]);
R.gift = ramp([[0, INK], [3, '#6f8fc4'], [5, '#6fae8e'], [8, '#e8707c'], [10, '#f8ecc2']]);
R.snowman = ramp([[0, INK], [2, '#4b5a82'], [3, '#8a6150'], [4, '#ee9f5c'], [7, '#cbd8ea'], [9, '#e3ebf6'], [10, '#ffffff']]);
R.hen = ramp([[0, INK], [3, '#df6670'], [4, '#eea05c'], [8, '#ead7bd'], [9, '#f7e9d3'], [10, '#fffaf0']]);
R.catDark = ramp([[0, INK], [2, '#4a4458'], [4, '#706a88'], [10, '#f2e27a']]);
R.catLight = ramp([[0, INK], [1, '#4a3434'], [6, '#dd9a6a'], [9, '#f4c999'], [10, '#fff4e0']]);
R.heart = ramp([[0, INK], [10, '#f58aa0']]);
R.drop = ramp([[0, INK], [8, '#8cc4ea'], [10, '#c6e6f8']]);
R.train = ramp([[0, INK], [1, '#37333f'], [2, '#3d4660'], [3, '#5d6c92'], [4, '#e2ab34'], [5, '#8f8aa3'], [6, '#c7c3d3'], [7, '#e6e3ee'], [8, '#fbe38a'], [9, '#f7d45e'], [10, '#ffffff']]);
R.shelf = ramp([[0, INK], [1, '#4a3434'], [2, '#6a4a40'], [3, '#8a6150'], [4, '#a8795f'], [5, '#df6670'], [6, '#d3b070'], [7, '#78b394'], [8, '#7f9cc8'], [9, '#f2d98a'], [10, '#ffffff']]);
R.win = ramp([[0, INK], [2, '#7a5648'], [5, '#c9a58a'], [8, '#a9c8e6'], [10, '#ffffff']]);
R.bed = ramp([[0, INK], [3, '#5f7fb0'], [4, '#7f9cc8'], [6, '#8fb0d8'], [7, '#aac3e3'], [8, '#cfe0f2']]);
R.gate = R.wood;

export { INK, K0, K1, K10, K2, K3, K4, K5, K6, K7, K8, K9, R, RAMP, ramp, remap, tint };
