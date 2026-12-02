/* The player character: poses, palettes and the animation frames. */
import { INK } from '../engine/palette.js';
import { mk, px, r, sprite } from '../engine/gfx.js';

/* ---------- player frames ---------- */
const POSES = {
  stand:  { torso: 6, leg: 4 },
  walk1:  { torso: 6, leg: 4, ly: 1, aL: 1, aR: -1, lx: -2, rx: 2, as: -2 },
  walk3:  { torso: 6, leg: 4, ry: 1, aL: -1, aR: 1, lx: 2, rx: -2, as: 2 },
  jump:   { torso: 6, leg: 3, ly: 1, ry: 1, up: true, lx: -1, rx: 1 },
  duck:   { torso: 4, leg: 2 },
  duckW1: { torso: 4, leg: 2, ly: 1, aL: 1, aR: -1, lx: -1, rx: 1, as: -1 },
  duckW3: { torso: 4, leg: 2, ry: 1, aL: -1, aR: 1, lx: 1, rx: -1, as: 1 },
  sit:    { torso: 5, leg: 2 }
};
const PAL0 = { style: 'beanie', hat: '#79b08e', band: '#f6ecd9', pom: '#f6ecd9', hair: '#6a4a3e', skin: '#f4cfb0', beard: null, scarf: '#f6ecd9', scarfStripe: '#79b08e', shirt: '#d4636d', stripe: '#f6ecd9', pat: '#79b08e', arm: '#d4636d', cuff: '#f6ecd9', pants: '#4f5a7e', shoe: '#5a3d3a', dress: false };
const mkPal = o => Object.assign({}, PAL0, o);
function paintPlayer(g, dir, P, pal) {
  const torso = P.torso, leg = P.leg, ly = P.ly || 0, ry = P.ry || 0, aL = P.aL || 0, aR = P.aR || 0, lx = P.lx || 0, rx = P.rx || 0, as = P.as || 0;
  const total = 13 + torso + leg + 1, y0 = 24 - total, yT = y0 + 13, yL = yT + torso, st = pal.style, long = st === 'long';
  const skirt = pal.dress ? Math.max(1, leg - 1) : 0;
  if (dir === 'd' || dir === 'u') {
    if (st === 'bald') { r(g, 5, y0, 6, 1, pal.skin); r(g, 4, y0 + 1, 8, 4, pal.skin); if (dir === 'd') px(g, 6, y0 + 1, '#ffffff'); }
    else if (st === 'hair' || long) { r(g, 4, y0, 8, 3, pal.hair); r(g, 3, y0 + 3, 10, 2, pal.hair); }
    else if (pal.pom) { r(g, 6, y0, 4, 1, pal.pom); r(g, 4, y0 + 1, 8, 2, pal.hat); r(g, 3, y0 + 3, 10, 1, pal.hat); r(g, 3, y0 + 4, 10, 1, pal.band); for (let x = 4; x < 12; x += 2) px(g, x, y0 + 4, pal.hat); }
    else { r(g, 4, y0, 8, 3, pal.hat); r(g, 3, y0 + 3, 10, 1, pal.hat); r(g, 3, y0 + 4, 10, 1, pal.band); }
    if (dir === 'd') {
      if (!long) { r(g, 3, y0 + 5, 1, 3, pal.hair); r(g, 12, y0 + 5, 1, 3, pal.hair); }
      r(g, 4, y0 + 5, 8, 6, pal.skin); r(g, 5, y0 + 7, 1, 2, INK); r(g, 10, y0 + 7, 1, 2, INK);
      if (pal.beard) { r(g, 4, y0 + 9, 8, 2, pal.beard); px(g, 4, y0 + 8, pal.beard); px(g, 11, y0 + 8, pal.beard); }
    } else if (!long) {
      if (st === 'bald') { r(g, 4, y0 + 5, 8, 4, pal.skin); r(g, 4, y0 + 9, 8, 2, pal.hair); }
      else { r(g, 4, y0 + 5, 8, 6, pal.hair); if (st === 'hair') r(g, 5, y0 + 6, 2, 1, '#8a6e66'); else r(g, 5, y0 + 6, 2, 1, '#8a6e66'); }
    }
    r(g, 3, y0 + 11, 10, 2, pal.scarf);
    if (long && dir === 'd') { r(g, 3, y0 + 5, 1, 8, pal.hair); r(g, 12, y0 + 5, 1, 8, pal.hair); }
    if (long && dir === 'u') { r(g, 3, y0, 10, 13, pal.hair); r(g, 5, y0 + 4, 2, 4, '#8a6e66'); }
    r(g, 3, yT, 10, torso, pal.shirt); r(g, 3, yT + (torso >= 5 ? 2 : 1), 10, 1, pal.stripe);
    if (pal.pat && dir === 'd') { const yy = yT + (torso >= 5 ? 3 : 2); for (let x = 3; x < 13; x += 2) px(g, x + (yy % 2), yy, pal.pat); if (torso >= 6) { for (let x = 4; x < 12; x += 3) px(g, x, yT + 5, pal.stripe); } }
    if (pal.scarfStripe && dir === 'd') { r(g, 9, yT, 3, 4, pal.scarf); r(g, 9, yT + 2, 3, 1, pal.scarfStripe); }
    if (P.up) { [1, 13].forEach(x => { r(g, x, yT - 5, 2, 6, pal.arm); r(g, x, yT - 6, 2, 1, pal.skin); }); }
    else { r(g, 1, yT + aL, 2, torso - 1, pal.arm); r(g, 1, yT + aL + torso - 1, 2, 1, pal.skin); r(g, 13, yT + aR, 2, torso - 1, pal.arm); r(g, 13, yT + aR + torso - 1, 2, 1, pal.skin); }
    r(g, 4, yL, 3, leg - ly, pal.pants); r(g, 4, yL + leg - ly, 3, 1, pal.shoe);
    r(g, 9, yL, 3, leg - ry, pal.pants); r(g, 9, yL + leg - ry, 3, 1, pal.shoe);
    if (skirt) { r(g, 2, yL, 12, skirt, pal.shirt); r(g, 2, yL + skirt - 1, 12, 1, pal.stripe); }
  } else {
    if (st === 'bald') { r(g, 5, y0, 6, 1, pal.skin); r(g, 4, y0 + 1, 8, 4, pal.skin); px(g, 6, y0 + 1, '#ffffff'); r(g, 9, y0 + 5, 3, 4, pal.hair); }
    else if (st === 'hair' || long) { r(g, 4, y0, 8, 3, pal.hair); r(g, 3, y0 + 3, 9, 2, pal.hair); r(g, 9, y0 + 5, 3, 5, pal.hair); }
    else if (pal.pom) { r(g, 6, y0, 4, 1, pal.pom); r(g, 4, y0 + 1, 8, 2, pal.hat); r(g, 3, y0 + 3, 9, 1, pal.hat); r(g, 3, y0 + 4, 9, 1, pal.band); for (let x = 4; x < 11; x += 2) px(g, x, y0 + 4, pal.hat); r(g, 9, y0 + 5, 3, 5, pal.hair); }
    else { r(g, 4, y0, 8, 3, pal.hat); r(g, 3, y0 + 3, 9, 1, pal.hat); r(g, 3, y0 + 4, 9, 1, pal.band); r(g, 9, y0 + 5, 3, 5, pal.hair); }
    r(g, 3, y0 + 5, 7, 6, pal.skin); r(g, 2, y0 + 8, 1, 2, pal.skin); r(g, 4, y0 + 7, 1, 2, INK);
    if (pal.beard) r(g, 3, y0 + 9, 6, 2, pal.beard);
    r(g, 4, y0 + 11, 8, 2, pal.scarf);
    if (long) { r(g, 9, y0 + 3, 4, 10, pal.hair); r(g, 10, y0 + 5, 1, 3, '#8a6e66'); }
    r(g, 4, yT, 8, torso, pal.shirt); r(g, 4, yT + (torso >= 5 ? 2 : 1), 8, 1, pal.stripe);
    if (pal.pat) { const yy = yT + (torso >= 5 ? 3 : 2); for (let x = 4; x < 12; x += 2) px(g, x + (yy % 2), yy, pal.pat); }
    if (pal.scarfStripe) { r(g, 9, yT - 1, 3, 5, pal.scarf); r(g, 9, yT + 2, 3, 1, pal.scarfStripe); }
    r(g, 8 + rx, yL, 3, leg - ry, pal.pants); r(g, 8 + rx, yL + leg - ry, 3, 1, pal.shoe);
    r(g, 5 + lx, yL, 3, leg - ly, pal.pants); r(g, 4 + lx, yL + leg - ly, 4, 1, pal.shoe);
    if (skirt) { r(g, 3, yL, 10, skirt, pal.shirt); r(g, 3, yL + skirt - 1, 10, 1, pal.stripe); }
    if (P.up) { r(g, 5, yT - 5, 3, 6, pal.arm); r(g, 5, yT - 6, 3, 1, pal.skin); }
    else { r(g, 6 + as, yT, 3, torso - 1, pal.arm); r(g, 6 + as, yT + torso - 1, 3, 1, pal.skin); }
  }
}
function buildFrames(pal) {
  const F = { d: {}, u: {}, l: {}, r: {} };
  ['d', 'u', 'l'].forEach(dir => Object.keys(POSES).forEach(k => { F[dir][k] = sprite(16, 24, g => paintPlayer(g, dir, POSES[k], pal)); }));
  Object.keys(POSES).forEach(k => {
    const src = F.l[k], [c, g] = mk(src.width, src.height);
    g.translate(src.width, 0); g.scale(-1, 1); g.drawImage(src, 0, 0); c.pad = 1; F.r[k] = c;
  });
  return F;
}
const FR = buildFrames(PAL0);

export { FR, buildFrames, mkPal };
