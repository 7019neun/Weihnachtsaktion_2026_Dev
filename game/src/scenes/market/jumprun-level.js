/* Market mission: the level, built from tiles. */
import { T } from '../../engine/canvas.js';
import { MG_ROOFS, mgHash, setMGL, setMG_FIN, setMG_POLE } from './jumprun-common.js';
import { sbGot } from '../../game/silver-bells.js';

/* ---------- the level, built from tiles (1 tile = 16 px, rows count up from the cobbles) ---------- */
function mgBuild() {
  const L = { top: [], sol: [], plats: [], lifts: [], springs: [], blocks: [], en: [], coins: [], cps: [], decor: [], lamps: [], trees: [], pines: [], items: [], parts: [], cells: 0, w: 0, sb: [] };
  const hw = 5.5;
  const gap = (c, n) => { for (let i = 0; i < n; i++) L.top[c + i] = null; };
  const rise = (c, n, h) => { for (let i = 0; i < n; i++) L.top[c + i] = h * T; };
  const blk = (c, r, t, n) => { const b = { t, c, r, n: n || 1, bump: 0 }; L.blocks.push(b); L.sol.push({ x0: c * T, x1: c * T + T, y0: r * T, y1: r * T + T, b }); };
  const crate = (c, h) => L.sol.push({ x0: c * T, x1: c * T + T, y0: -300, y1: h * T, k: 'crate', h });
  const stairs = (c, h, dir) => { for (let i = 0; i < h; i++) crate(c + i, dir > 0 ? i + 1 : h - i); };
  const barrel = (c, h) => L.sol.push({ x0: c * T, x1: c * T + 2 * T, y0: -300, y1: h * T, k: 'barrel', h });
  const awn = (c, n, r) => L.plats.push({ x0: c * T, x1: (c + n) * T, y: r * T, n });
  const enemy = (k, c, c0, c1, y) => L.en.push({ k, x: c * T + 8, y: y || 0, vx: 0, vy: 0, dir: Math.random() < 0.5 ? 1 : -1, sp: k === 'snow' ? 12 : 10, /* slower (Nov 10): was 21 / 17 */ x0: c0 * T + hw, x1: c1 * T - hw, hw, h: 11, sq: 0, dead: false, t: Math.random() * 3 });
  const snow = (c, c0, c1, y) => enemy('snow', c, c0, c1, y);
  const fly = () => {}; // no flying enemies any more (Nov 10)
  const flyOld = (c, y) => L.en.push({ k: 'fly', x: c * T + 8, x0: c * T + 8, y: y, y0: y, vx: 0, vy: 0, dir: 1, hw: 5, h: 9, sq: 0, dead: false, t: Math.random() * 3, ph: Math.random() * 6 });
  const spring = c => { const s = { x0: c * T, x1: c * T + T, y0: -300, y1: 14, k: 'spring', p: 0 }; L.sol.push(s); L.springs.push(s); };
  const bell = (x, y) => L.coins.push({ x, y, got: false }); // the old gold bells (sections no longer used; Dec 10: the run has none)
  /* the silver bells (game/silver-bells.js): x in px, y the height of the bell's middle; 'market:0' … 'market:7' */
  const sbell = (x, y) => L.sb.push({ id: 'market:' + L.sb.length, x, y });
  const sblk = (c, r) => { const id = 'market:' + L.sb.length; L.sb.push({ id, block: true }); const b = { t: sbGot(id) ? 'used' : 'sgift', c, r, n: 1, bump: 0, id }; L.blocks.push(b); L.sol.push({ x0: c * T, x1: c * T + T, y0: r * T, y1: r * T + T, b }); };
  const sarc = c => { for (let d = 8; d <= 64; d += 11) { const t = d / 64; bell(c * T + 8 + d, 14 + 360 * t - 360 * t * t + 10); } };
  const bells = (c, y, n, dx) => { for (let i = 0; i < n; i++) bell(c * T + 8 + i * (dx || T), y); };
  const arc = (c, y, h, n, dx) => { for (let i = 0; i < n; i++) bell(c * T + 8 + i * (dx || T), y + Math.sin(i / (n - 1) * Math.PI) * h); };
  const cp = c => L.cps.push({ x: c * T + 8, on: false });
  const lift = (ax, ay, bx, by, per, ph) => L.lifts.push({ x: ax, y: ay, py: ay, dx: 0, ax, ay, bx, by, per, ph: ph || 0 });

  const tunnel = (c, n, h) => L.sol.push({ x0: c * T, x1: (c + n) * T, y0: 16, y1: h * T, k: 'tunnel', n, h });
  // 1: the entrance. A short quiet start, then the first snowball, a bouncy present and the first gift blocks
  const intro = o => {
    gap(o + 6, 2); snow(o + 12, o + 9, o + 15); gap(o + 15, 2);
    spring(o + 19); sarc(o + 19);
    blk(o + 23, 3, 'gift'); blk(o + 24, 3, 'brick'); blk(o + 25, 3, 'pow'); blk(o + 26, 3, 'brick'); blk(o + 27, 3, 'gift'); blk(o + 25, 7, 'gift');
    snow(o + 31, o + 28, o + 33); gap(o + 33, 2);
    barrel(o + 37, 2); bells(o + 37, 46, 2, 16);
    return o + 41;
  };
  // 2: the first cellar hatches, and a big jump with a bouncy present
  const hatches = o => {
    gap(o + 4, 2); arc(o + 3, 26, 18, 5, 12);
    snow(o + 10, o + 8, o + 13);
    spring(o + 15); gap(o + 16, 3); sarc(o + 15);
    snow(o + 25, o + 23, o + 28); fly(o + 29, 44);
    cp(o + 31);
    return o + 33;
  };
  // 3: the awning road and the first low roof to duck under
  const awnings = o => {
    awn(o + 3, 4, 3); bells(o + 3, 62, 3, 16);
    awn(o + 8, 5, 4); bells(o + 9, 78, 4, 16);
    fly(o + 14, 40); snow(o + 16, o + 14, o + 18);
    bells(o + 21, 8, 3, 16); // easy (Nov 10): the low duck-tunnel is gone, its bells stay at ground level
    snow(o + 26, o + 25, o + 28); gap(o + 29, 2);
    blk(o + 31, 3, 'brick'); blk(o + 32, 3, 'gift', 4); blk(o + 33, 3, 'brick');
    cp(o + 36);
    return o + 38;
  };
  // 4: stairs up, a hop, stairs down
  const stairGap = o => {
    stairs(o + 3, 4, 1); gap(o + 7, 3); stairs(o + 10, 4, -1); arc(o + 7, 80, 22, 4, 12);
    gap(o + 16, 2); snow(o + 19, o + 18, o + 22); fly(o + 20, 46);
    blk(o + 23, 3, 'brick'); blk(o + 24, 3, 'gift'); blk(o + 25, 3, 'pow');
    cp(o + 28);
    return o + 30;
  };
  // 5: the barrel alley
  const alley = o => {
    barrel(o + 3, 2); barrel(o + 9, 3); snow(o + 6, o + 5, o + 9); bells(o + 3, 46, 2, 16); bells(o + 9, 62, 2, 16);
    barrel(o + 14, 2); barrel(o + 18, 3); fly(o + 16, 76); bells(o + 14, 46, 2, 16); bells(o + 18, 62, 2, 16);
    awn(o + 20, 5, 3); bells(o + 21, 62, 3, 16); blk(o + 23, 5, 'pow');
    snow(o + 23, o + 20, o + 26);
    cp(o + 28);
    return o + 30;
  };
  // 6: stepping stones over a long cellar
  const stones = o => {
    gap(o + 3, 22);
    [2, 3, 2, 3].forEach((r, i) => { awn(o + 4 + i * 5, 3, r); bells(o + 4 + i * 5, r * T + 16, 3, 16); });
    fly(o + 11, 78); fly(o + 21, 80);
    cp(o + 27);
    return o + 29;
  };
  // 7: the gauntlet, with a second low roof
  const gauntlet = o => {
    spring(o + 2); sarc(o + 2);
    fly(o + 8, 44); blk(o + 5, 3, 'brick'); blk(o + 6, 3, 'gift', 5); blk(o + 7, 3, 'brick');
    snow(o + 12, o + 10, o + 15); blk(o + 14, 4, 'pow');
    barrel(o + 17, 2); snow(o + 21, o + 19, o + 23);
    tunnel(o + 25, 3, 5); bells(o + 25, 8, 3, 16);
    snow(o + 30, o + 29, o + 33); fly(o + 32, 46);
    cp(o + 34);
    return o + 36;
  };
  // 8: the sleigh over the long cellar
  const sleigh = o => {
    gap(o + 3, 12); lift((o + 2) * T + 8, 0, (o + 15) * T - 24, 0, 7.4); arc(o + 5, 34, 18, 7, 14);
    snow(o + 19, o + 17, o + 22); gap(o + 23, 2); fly(o + 24, 50);
    blk(o + 25, 3, 'brick'); blk(o + 26, 3, 'gift');
    cp(o + 28);
    return o + 30;
  };
  // 9: the lift up to the roof terrace
  const tower = o => {
    lift((o + 4) * T, 0, (o + 4) * T, 80, 3.6);
    rise(o + 6, 12, 5);
    snow(o + 11, o + 8, o + 15, 80); bells(o + 8, 94, 4, 16); bells(o + 13, 94, 3, 16);
    stairs(o + 18, 5, -1);
    fly(o + 22, 46); snow(o + 26, o + 24, o + 29);
    cp(o + 30);
    return o + 32;
  };
  // 10: two quick hatches, then a last bunch of enemies
  const finalHatches = o => {
    gap(o + 3, 3); gap(o + 9, 3); arc(o + 2, 30, 22, 5, 14); arc(o + 8, 30, 22, 5, 14);
    snow(o + 15, o + 13, o + 19);
    blk(o + 20, 3, 'brick'); blk(o + 21, 3, 'gift'); blk(o + 22, 3, 'pow');
    fly(o + 24, 44); snow(o + 27, o + 25, o + 30);
    cp(o + 32);
    return o + 34;
  };
  // 11: the big stair, the candy-cane flag, and the trumpet on its stage
  /* the beginner run (Nov 10). A short tap jump lifts ~24 px (presents, a 2-tile gap), a full held jump ~62 px.
     LOW ROAD (the ground): only short taps over bright presents, no enemies, few bells.
     The snowmen walk on the awnings only. HIGH ROAD: awnings at 48 px (one full jump) and 80 px
     (from the 48 px ones), with rows of bells: jumping more is harder and pays more. Two gaps, each right after a lantern,
     so a fall only costs a few steps. No duck tunnel, no moving platforms, slow angry snowmen. */
  const easyRun = o => {
    const hop = c => { crate(c, 1); L.sol[L.sol.length - 1].gift = true; }; // a low present to hop over (bright enough to see)
    /* Dec 10: no gold bells any more. Ten silver bells, each off the easy way (the eleventh is in front of the flag, in finish):
       0 behind the start (walk left first), 1 high above the first awning (a full jump from it), 2 over the first cellar
       (jump high over it), 3 in the air past the right end of the high awning (jump off its end), 4 on top of the block row
       (drop onto it from the high awning), 5 hidden in the gift block (bump it from below), 6 over the second cellar (a full
       jump), 7 high above the middle high awning (a full jump from it), 8 between two presents (a full jump on the flat),
       9 in the air past the last awning (jump off its end, holding the jump) */
    sbell(2 * T + 8, 10);
    hop(o + 9);
    awn(o + 12, 4, 3); snow(o + 14, o + 12, o + 16, 48); sbell((o + 14) * T, 104);
    hop(o + 20);
    cp(o + 24);
    gap(o + 28, 2); sbell((o + 29) * T, 46); // a short run-up from the lantern, then the gap
    hop(o + 33);
    awn(o + 36, 4, 3); awn(o + 41, 4, 5); snow(o + 43, o + 41, o + 45, 80); sbell((o + 46) * T + 8, 106);
    blk(o + 48, 3, 'brick'); blk(o + 49, 3, 'brick'); sbell((o + 49) * T + 8, 74); sblk(o + 50, 3);
    hop(o + 54);
    cp(o + 58);
    gap(o + 62, 2); sbell((o + 63) * T, 58);
    hop(o + 67);
    awn(o + 70, 3, 3); awn(o + 74, 4, 5); awn(o + 79, 3, 3); snow(o + 76, o + 74, o + 78, 80); sbell((o + 76) * T, 132);
    hop(o + 84); sbell((o + 87) * T, 62);
    hop(o + 89);
    awn(o + 92, 4, 3); snow(o + 94, o + 92, o + 96, 48); sbell((o + 97) * T + 8, 102);
    return o + 100;
  };
  const finish = o => {
    stairs(o + 3, 6, 1);
    L.pole = (o + 14) * T + 8; L.fin = (o + 22) * T;
    sbell(L.pole - 28, 128); // the last silver bell: high in front of the flag, a full running jump from the top step of the stairs
    return o + 48; // flat roofs after the podium, so the camera can centre the player for the trumpet game
  };
  let c = 6;
  // half length (Nov 10): one of each kind of moment. Unused sections (stairGap, alley, stones, gauntlet, finalHatches) stay defined for easy restoring.
  // easy (Nov 10): intro + awnings only (no moving platforms: sleigh and lift gone; no spring jump), half the length again
  for (const sec of [easyRun, finish]) c = sec(c); // the beginner run (a bit longer than intro + awnings), then the finish
  L.cells = c;
  for (let i = 0; i < c; i++) if (L.top[i] === undefined) L.top[i] = 0;
  // the ground, merged into runs of the same height
  for (let i = 0; i < c;) { const h = L.top[i]; if (h === null) { i++; continue; } let j = i; while (j < c && L.top[j] === h) j++; L.sol.push({ x0: i * T, x1: j * T, y0: -300, y1: h, k: 'ground' }); i = j; }
  L.w = c * T;
  L.seg = [];
  for (let c0 = 0, k = 0; c0 < c; k++) {
    const w = 3 + Math.floor(mgHash(k * 3.1) * 3), sg = { st: Math.floor(mgHash(k * 5.7 + 1) * MG_ROOFS.length), w, tp: Math.floor(mgHash(k * 7.3 + 2) * 7), ph: 12 + Math.floor(mgHash(k * 2.9 + 3) * 20), c0, ok: true };
    for (let i = 0; i < w; i++) { if (L.top[c0 + i] !== 0) sg.ok = false; L.seg[c0 + i] = sg; }
    c0 += w;
  }
  for (let x = 120; x < L.w; x += 250) L.lamps.push(x);
  for (let x = 2400; x < L.w - 400; x += 1900) L.trees.push(x);
  // (Dec 15) more trees in the background: Nico's big snowy pine and his two hammock trees (sprites/trees.js), now and then mirrored,
  // not too close to the big decorated trees (k: 0 the pine, 1 and 2 the hammock trees)
  // A tree only stands where roofs cover the ground under all of it (no gap: its trunk would hang in the air); else it moves right.
  const covered = x => { for (let c = Math.floor((x - 28) / T); c <= Math.floor((x + 28) / T); c++) if (L.top[c] === null || L.top[c] === undefined) return false; return true; };
  for (let x = 230, i = 0; x < L.w - 150; x += 330 + (i * 71) % 120, i++) {
    let px = x; while (!covered(px) && px < x + 160) px += T;
    if (covered(px) && !L.trees.some(t => Math.abs(t - px) < 110)) L.pines.push({ x: px, k: (i * 2) % 3, flip: (i % 4) >= 2 });
  }
  for (let x = 380, i = 0; x < L.w; x += 150 + (i * 53) % 90, i++) L.decor.push({ x, k: ['ginger', 'wine', 'wood', 'nuts'][i % 4] });
  setMGL(L.w); setMG_POLE(L.pole); setMG_FIN(L.fin);
  return L;
}

export { mgBuild };
