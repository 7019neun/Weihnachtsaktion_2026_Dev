/* Market mission: pixel art for the tiles and the things that live on them. */
import { T } from '../../engine/canvas.js';
import { mk, px, r, sprite } from '../../engine/gfx.js';
import { MGS, MG_ROOFS, mgShade, setMGS } from './jumprun-common.js';

/* ---------- pixel art for the tiles and the things that live on them ---------- */
function mgSprites() {
  if (MGS) return MGS;
  const S = {}, O = '#2a1a22', SN = '#f3f6fb', SN2 = '#cfdcef';
  const tile = fn => { const [c, g] = mk(T, T); fn(g); return c; };
  const frame = (g, x, y, w, h, col) => { r(g, x, y, w, 1, col); r(g, x, y + h - 1, w, 1, col); r(g, x, y, 1, h, col); r(g, x + w - 1, y, 1, h, col); };
  const box = (g, base, lt, dk) => { r(g, 0, 0, 16, 16, O); r(g, 1, 1, 14, 14, base); r(g, 1, 1, 14, 1, lt); r(g, 1, 1, 1, 14, lt); r(g, 1, 14, 14, 1, dk); r(g, 14, 1, 1, 14, dk); };
  S.gtop = tile(g => { r(g, 0, 0, 16, 16, '#8b7f9e'); r(g, 0, 9, 16, 1, '#6d6283'); r(g, 0, 15, 16, 1, '#6d6283'); r(g, 5, 4, 1, 5, '#6d6283'); r(g, 12, 4, 1, 5, '#6d6283'); r(g, 0, 10, 1, 5, '#6d6283'); r(g, 8, 10, 1, 5, '#6d6283'); r(g, 1, 5, 3, 1, '#a396b6'); r(g, 6, 5, 5, 1, '#a396b6'); r(g, 2, 10, 5, 1, '#a396b6'); r(g, 9, 10, 6, 1, '#a396b6'); r(g, 0, 0, 16, 3, SN); r(g, 0, 3, 16, 1, SN2); r(g, 3, 4, 2, 1, SN2); r(g, 10, 4, 3, 1, SN2); });
  S.roofs = MG_ROOFS.map(pair => pair.map(col => tile(g => { const dk = mgShade(col, -0.32), lt = mgShade(col, 0.35);
    r(g, 0, 0, 16, 3, SN); r(g, 0, 3, 16, 1, SN2); r(g, 3, 4, 2, 1, SN2); r(g, 10, 4, 3, 1, SN2);
    r(g, 0, 4, 16, 8, col); r(g, 0, 4, 1, 12, dk); r(g, 1, 5, 1, 6, lt); r(g, 0, 10, 16, 2, dk);
    r(g, 0, 12, 16, 1, col); r(g, 1, 13, 14, 1, col); r(g, 3, 14, 10, 1, col); r(g, 5, 15, 6, 1, col);
    px(g, 0, 12, O); px(g, 0, 13, O); px(g, 1, 14, O); px(g, 2, 15, O); px(g, 15, 12, O); px(g, 15, 13, O); px(g, 14, 14, O); px(g, 13, 15, O); r(g, 3, 15, 2, 1, O); r(g, 11, 15, 2, 1, O); r(g, 5, 15, 6, 1, dk); })));
  S.gfill = tile(g => { r(g, 0, 0, 16, 16, '#8b7f9e'); r(g, 0, 7, 16, 1, '#6d6283'); r(g, 0, 15, 16, 1, '#6d6283'); r(g, 4, 0, 1, 7, '#6d6283'); r(g, 12, 0, 1, 7, '#6d6283'); r(g, 0, 8, 1, 7, '#6d6283'); r(g, 8, 8, 1, 7, '#6d6283'); r(g, 5, 1, 6, 1, '#a396b6'); r(g, 1, 9, 6, 1, '#a396b6'); r(g, 9, 9, 6, 1, '#a396b6'); });
  S.brick = tile(g => { box(g, '#b0703c', '#d29a62', '#8a5128'); for (let x = 2; x < 14; x++) px(g, x, (x % 4 < 2) ? 6 : 7, '#fff4e0'); px(g, 4, 3, '#d24550'); px(g, 11, 11, '#4aa860'); px(g, 8, 3, '#4aa860'); px(g, 3, 11, '#d24550'); px(g, 12, 3, '#d24550'); px(g, 7, 12, '#4aa860'); });
  const glyph = ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'];
  S.gift = [0, 1].map(f => tile(g => { box(g, '#f2b84a', '#ffe08a', '#c07f20'); [[2, 2], [13, 2], [2, 13], [13, 13]].forEach(([x, y]) => px(g, x, y, '#8a5a14')); glyph.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '#') { px(g, 6 + i, 5 + j, '#a35a14'); px(g, 5 + i, 4 + j, '#fff6d8'); } })); const tw = f ? [12, 4] : [3, 11]; px(g, tw[0], tw[1], '#ffffff'); px(g, tw[0] - 1, tw[1], '#fff3b0'); px(g, tw[0] + 1, tw[1], '#fff3b0'); }));
  S.used = tile(g => { box(g, '#85766f', '#a89896', '#625450'); [[3, 3], [12, 3], [3, 12], [12, 12]].forEach(([x, y]) => px(g, x, y, '#b3a39a')); r(g, 5, 5, 6, 6, '#76675f'); });
  const crate = snow => tile(g => { r(g, 0, 0, 16, 16, O); r(g, 1, 1, 14, 14, '#a8763e'); frame(g, 2, 2, 12, 12, '#7d522a'); for (let i = 3; i < 13; i++) { px(g, i, i, '#7d522a'); px(g, 15 - i, i, '#7d522a'); } r(g, 1, 1, 14, 1, '#c99358'); if (snow) { r(g, 0, 0, 16, 3, SN); r(g, 0, 3, 16, 1, SN2); r(g, 3, 4, 2, 1, SN2); r(g, 11, 4, 3, 1, SN2); } });
  S.crate = crate(false); S.crateTop = crate(true);
  // easy to see and inviting to jump (Nov 10): a red Christmas present with a gold ribbon and a bow, a light rim against the roofs
  S.present = tile(g => { r(g, 0, 2, 16, 14, '#fff6e6'); r(g, 1, 3, 14, 12, O); r(g, 2, 4, 12, 10, '#d4333f'); r(g, 2, 4, 12, 1, '#ee5a64'); r(g, 2, 13, 12, 1, '#9e2430');
    r(g, 7, 4, 2, 10, '#f2c744'); r(g, 2, 8, 12, 2, '#f2c744'); r(g, 7, 4, 1, 10, '#ffe27a'); r(g, 2, 8, 12, 1, '#ffe27a');
    r(g, 4, 0, 3, 3, '#f2c744'); r(g, 9, 0, 3, 3, '#f2c744'); r(g, 7, 1, 2, 3, '#ffe27a'); px(g, 5, 1, '#c99a2a'); px(g, 10, 1, '#c99a2a'); });
  S.barrel = {};
  S.getBarrel = h => S.barrel[h] || (S.barrel[h] = (() => {
    const [c, g] = mk(32, 16 * h), H = 16 * h;
    r(g, 0, 0, 32, H, O); r(g, 1, 1, 30, H - 1, '#9b6a38');
    r(g, 1, 3, 3, H - 3, '#7a4f28'); r(g, 28, 3, 3, H - 3, '#7a4f28'); r(g, 9, 3, 2, H - 3, '#b98446'); r(g, 21, 3, 1, H - 3, '#b98446');
    for (let x = 6; x < 29; x += 5) r(g, x, 3, 1, H - 3, '#7a4f28');
    for (let i = 0; i < h; i++) { for (const yy of [4, 12]) { r(g, 0, 16 * i + yy, 32, 2, '#4a4f66'); r(g, 1, 16 * i + yy, 30, 1, '#7a809c'); } }
    r(g, 11, H - 11, 10, 7, '#d24550'); r(g, 12, H - 10, 8, 5, '#f6ecd9'); r(g, 14, H - 9, 4, 1, '#d24550'); r(g, 14, H - 7, 4, 1, '#d24550');
    r(g, 0, 0, 32, 3, SN); r(g, 0, 3, 32, 1, SN2); r(g, 5, 4, 3, 1, SN2); r(g, 20, 4, 4, 1, SN2); r(g, 0, H - 1, 32, 1, O);
    return c;
  })());
  S.awn = {};
  S.getAwn = n => S.awn[n] || (S.awn[n] = (() => {
    const W = 16 * n, [c, g] = mk(W, 11);
    r(g, 0, 0, W, 1, O); r(g, 0, 1, W, 2, SN); r(g, 0, 3, W, 1, SN2);
    for (let s = 0; s < W; s += 8) {
      const col = (s / 8) % 2 ? '#f6ecd9' : '#c8404c', dk = (s / 8) % 2 ? '#d8c9b0' : '#8d2a35';
      r(g, s, 4, 8, 4, col); r(g, s, 7, 8, 1, dk); r(g, s + 1, 8, 6, 1, col); r(g, s + 2, 9, 4, 1, col);
      px(g, s, 8, O); px(g, s + 7, 8, O); px(g, s + 1, 9, O); px(g, s + 6, 9, O); r(g, s + 2, 10, 4, 1, O);
    }
    r(g, 0, 1, 1, 7, O); r(g, W - 1, 1, 1, 7, O); r(g, 0, 8, 1, 1, O);
    return c;
  })());
  { const [c, g] = mk(32, 10); r(g, 0, 0, 32, 8, O); r(g, 1, 1, 30, 6, '#c8404c'); r(g, 1, 1, 30, 1, '#ffe27a'); r(g, 1, 2, 30, 1, '#f2c744'); r(g, 1, 6, 30, 1, '#8d2a35'); r(g, 4, 3, 24, 1, '#e8707c'); r(g, 3, 8, 26, 2, O); r(g, 4, 8, 24, 1, '#d9d2e6'); r(g, 0, 5, 3, 4, O); r(g, 1, 5, 1, 3, '#d9d2e6'); r(g, 29, 5, 3, 4, O); r(g, 30, 5, 1, 3, '#d9d2e6'); for (const bx of [6, 14, 22]) { px(g, bx, 4, '#ffe27a'); px(g, bx + 1, 4, '#ffe27a'); } S.lift = c; }
  // enemies
  const snowF = f => sprite(12, 11, g => {
    [[4, 4], [2, 8], [1, 10], [0, 12], [0, 12], [0, 12], [0, 12], [0, 12], [1, 10], [2, 8]].forEach(([x, w], y) => r(g, x, y, w, 1, SN));
    r(g, 2, 8, 8, 1, SN2); r(g, 1, 7, 2, 1, SN2); r(g, 9, 7, 2, 1, SN2); r(g, 3, 9, 6, 1, SN2);
    // angry (Nov 10): brows slanting down to the middle, narrowed eyes, a frown, red cheeks
    px(g, 1, 2, '#2a1a22'); r(g, 2, 2, 2, 1, '#2a1a22'); r(g, 3, 3, 2, 1, '#2a1a22'); px(g, 10, 2, '#2a1a22'); r(g, 8, 2, 2, 1, '#2a1a22'); r(g, 7, 3, 2, 1, '#2a1a22');
    r(g, 3, 4, 2, 2, '#2a1a22'); r(g, 7, 4, 2, 2, '#2a1a22'); px(g, 4, 4, '#c8404c'); px(g, 7, 4, '#c8404c');
    r(g, 5, 6, 2, 2, '#ee9f5c'); px(g, 6, 7, '#d9803c');
    px(g, 3, 9, '#2a1a22'); r(g, 4, 8, 4, 1, '#2a1a22'); px(g, 8, 9, '#2a1a22');
    px(g, 1, 6, '#f2a0a8'); px(g, 10, 6, '#f2a0a8');
    if (f) { r(g, 2, 10, 4, 1, '#3a2a3c'); r(g, 8, 10, 3, 1, '#3a2a3c'); } else { r(g, 1, 10, 3, 1, '#3a2a3c'); r(g, 7, 10, 4, 1, '#3a2a3c'); }
  });
  S.snow = [snowF(0), snowF(1)];
  S.snowSq = sprite(12, 5, g => { r(g, 2, 0, 8, 1, SN); r(g, 0, 1, 12, 3, SN); r(g, 3, 2, 2, 1, '#2a1a22'); r(g, 7, 2, 2, 1, '#2a1a22'); r(g, 1, 4, 4, 1, '#3a2a3c'); r(g, 7, 4, 4, 1, '#3a2a3c'); r(g, 1, 3, 10, 1, SN2); });
  const spikeF = f => sprite(12, 12, g => {
    [[3, 6], [2, 8], [1, 10], [1, 10], [1, 10], [1, 10], [1, 10], [1, 10], [2, 8], [3, 6]].forEach(([x, w], y) => r(g, x, y + 1, w, 1, '#c8404c'));
    r(g, 3, 3, 2, 2, '#ff8f98'); r(g, 2, 8, 8, 1, '#8d2a35'); r(g, 3, 9, 6, 1, '#8d2a35');
    r(g, 3, 5, 2, 2, '#ffd45e'); r(g, 7, 5, 2, 2, '#ffd45e'); px(g, 4, 6, '#2a1a22'); px(g, 7, 6, '#2a1a22'); r(g, 3, 4, 3, 1, '#2a1a22'); r(g, 6, 4, 3, 1, '#2a1a22');
    const sp = '#e8e0f0';
    if (f) { px(g, 5, 0, sp); px(g, 6, 0, sp); px(g, 5, 11, sp); px(g, 6, 11, sp); px(g, 0, 5, sp); px(g, 0, 6, sp); px(g, 11, 5, sp); px(g, 11, 6, sp); px(g, 1, 1, sp); px(g, 10, 1, sp); px(g, 1, 10, sp); px(g, 10, 10, sp); }
    else { px(g, 5, 0, sp); px(g, 6, 0, sp); px(g, 4, 1, sp); px(g, 7, 1, sp); px(g, 0, 5, sp); px(g, 0, 6, sp); px(g, 11, 5, sp); px(g, 11, 6, sp); px(g, 1, 2, sp); px(g, 10, 2, sp); px(g, 1, 9, sp); px(g, 10, 9, sp); px(g, 5, 11, sp); px(g, 6, 11, sp); }
  });
  S.spike = [spikeF(0), spikeF(1)];
  const springF = f => { const [c, g] = mk(16, 14), by = f ? 4 : 0; r(g, 1, by, 14, 9, O); r(g, 2, by + 1, 12, 7, '#c8404c'); r(g, 2, by + 1, 12, 1, '#e8707c'); r(g, 7, by + 1, 2, 7, '#f2c744'); r(g, 2, by + 4, 12, 1, '#f2c744'); r(g, 5, by - 1 < 0 ? 0 : by - 1, 3, 1, '#f2c744'); r(g, 8, by - 1 < 0 ? 0 : by - 1, 3, 1, '#f2c744');
    r(g, 0, 12, 16, 2, O); r(g, 1, 12, 14, 1, '#8a7f9e'); if (f) { r(g, 3, 9 + by - 4 + 0, 10, 1, '#d9d2e6'); } else { r(g, 4, 9, 8, 1, '#d9d2e6'); r(g, 3, 10, 10, 1, '#6d6283'); r(g, 4, 11, 8, 1, '#d9d2e6'); } return c; };
  S.spring = [springF(0), springF(1)];
  const flakeF = f => sprite(11, 11, g => { const col = '#bfe3ff', ctr = '#ffffff'; r(g, 5, 0, 1, 11, col); r(g, 0, 5, 11, 1, col);
    if (f) { for (let i = 1; i < 10; i++) { px(g, i, i, col); px(g, 10 - i, i, col); } } else { px(g, 3, 1, col); px(g, 7, 1, col); px(g, 3, 9, col); px(g, 7, 9, col); px(g, 1, 3, col); px(g, 9, 3, col); px(g, 1, 7, col); px(g, 9, 7, col); }
    r(g, 4, 4, 3, 3, ctr); px(g, 5, 5, '#2a1a22'); });
  S.flake = [flakeF(0), flakeF(1)];
  // things to collect
  const heartRows = ['.XXX.XXX.', 'XXXXXXXXX', 'XXXXXXXXX', 'XXXXXXXXX', '.XXXXXXX.', '..XXXXX..', '...XXX...', '....X....'];
  const heart = (body, hi) => sprite(9, 8, g => { heartRows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === 'X') px(g, i, j, body); })); if (hi) { px(g, 1, 1, hi); px(g, 2, 1, hi); px(g, 1, 2, hi); px(g, 6, 1, hi); } });
  S.heartItem = sprite(9, 8, g => { heartRows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === 'X') px(g, i, j, '#c98a52'); })); r(g, 1, 1, 3, 1, '#fff4e0'); px(g, 1, 2, '#fff4e0'); r(g, 5, 1, 3, 1, '#fff4e0'); px(g, 7, 2, '#fff4e0'); px(g, 3, 4, '#d24550'); px(g, 5, 4, '#d24550'); px(g, 4, 5, '#4aa860'); });
  S.heartOn = heart('#e0505c', '#ff9aa2'); S.heartOff = heart('#3a2a3c', null);
  S.bell = sprite(8, 10, g => { r(g, 3, 0, 2, 1, '#f2c744'); r(g, 2, 1, 4, 1, '#f2c744'); r(g, 1, 2, 6, 3, '#f2c744'); r(g, 0, 5, 8, 2, '#f2c744'); r(g, 0, 7, 8, 1, '#c07f20'); r(g, 3, 8, 2, 2, '#a05a1c'); r(g, 2, 2, 1, 4, '#fff0a8'); r(g, 5, 4, 2, 3, '#e0a458'); });
  setMGS(S); return S;
}
const MG_DIM = new Map();
function mgDim(spr, a) { let d = MG_DIM.get(spr); if (!d) { const [c, g] = mk(spr.width, spr.height); g.drawImage(spr, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = a; g.fillStyle = '#2a2552'; g.fillRect(0, 0, spr.width, spr.height); d = c; MG_DIM.set(spr, d); } return d; }

export { mgDim, mgSprites };
