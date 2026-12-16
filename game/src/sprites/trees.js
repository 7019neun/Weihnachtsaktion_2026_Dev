/* Nico's trees (Dec 14). The pixel data is in trees-data.js, generated from his PNGs.
   WINTER_SET: his two snowy pines, reduced to the size of his forest set (about 14 x 21), for the forest round the maps.
   FOREST_SET: his forest set, drawn exactly as he drew it.
   XMAS_HALF: his decorated tree at half size (the gardens and rooms); XMAS_FULL: at its full 72 x 113 (the market's big tree).
   Every tree also comes mirrored (flip), for variety. HAMMOCK_TREES: his two big leafy trees with snow, for the garden's hammock.
   The pines and the decorated tree are painted in the greyscale levels and recoloured (R.green / R.xmas) with the
   game's INK outline, like every sprite. (No wind for now: windFrames() and the Objects pass's e.frames (game/render/walk-passes.js) are ready for it.) */
import { K0, K1, K10, K2, K3, K4, K5, K6, K7, K8, K9, R, tint } from '../engine/palette.js';
import { mk, sprite } from '../engine/gfx.js';
import { BUSHES as BUSH_ART, PLANT_GRASS, PLANT_POT, PLANT_UNDER, FOREST, FOREST_AL, HAMMOCK_ART, WINTER_BIG, WINTER_PINES, XMAS_FULL as XF, XMAS_TINY as XT_ART, XMAS_TREE } from './trees-data.js';

const KS = [K0, K1, K2, K3, K4, K5, K6, K7, K8, K9, K10];

/* a greyscale sprite from rows of characters: '.' none, '0'..'9', 'a' = K0..K10, capitals: the legend's fixed colours */
function fromRows(d) {
  const h = d.rows.length, w = d.rows[0].length;
  return sprite(w, h, g => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const ch = d.rows[y][x]; if (ch === '.') continue;
      g.fillStyle = d.legend[ch] || KS[parseInt(ch, 11)]; g.fillRect(x, y, 1, 1);
    }
  });
}
/* a forest tree as drawn: a palette and two characters per pixel (its index, base FOREST_AL.length) */
function fromForest(d) {
  const n = FOREST_AL.length, h = d.rows.length, w = d.rows[0].length / 2;
  const [c, g] = mk(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = d.rows[y][2 * x], b = d.rows[y][2 * x + 1]; if (a === '.') continue;
    g.fillStyle = d.pal[FOREST_AL.indexOf(a) * n + FOREST_AL.indexOf(b)]; g.fillRect(x, y, 1, 1);
  }
  c.pad = 0; return c;
}

/* the wind (not in use for now): frames copies, each row shifted sideways by up to amp pixels, more towards the top */
const WIND_FRAMES = 6;
function windFrames(s, amp = 1) {
  const pad = s.pad || 0, ex = Math.ceil(amp), W = s.width, H = s.height, foot = Math.round(H * 0.8), out = [];
  for (let f = 0; f < WIND_FRAMES; f++) {
    const ph = f / WIND_FRAMES * Math.PI * 2, [c, g] = mk(W + 2 * ex, H);
    for (let y = 0; y < H; y++) {
      const w = Math.pow(Math.max(0, (foot - y) / foot), 1.4), dx = Math.round(amp * w * Math.sin(ph));
      g.drawImage(s, 0, y, W, 1, ex + dx, y, W, 1);
    }
    c.pad = pad + ex; out.push(c);
  }
  return out;
}

/* the same sprite mirrored left to right (for variety) */
function mirror(s) { const [c, g] = mk(s.width, s.height); g.translate(s.width, 0); g.scale(-1, 1); g.drawImage(s, 0, 0); c.pad = s.pad || 0; return c; }
/* a tree: { spr, flip (mirrored), w, h } (w, h: its size without the outline's padding) */
const entry = spr => ({ spr, flip: mirror(spr), w: spr.width - 2 * (spr.pad || 0), h: spr.height - 2 * (spr.pad || 0) });
const WINTER_SET = tint(R.green, () => WINTER_PINES.map(d => entry(fromRows(d))));
const FOREST_SET = FOREST.map(d => entry(fromForest(d)));
const XMAS_FULL = tint(R.xmas, () => entry(fromRows(XF)));
const XMAS_HALF = tint(R.xmas, () => entry(fromRows(XMAS_TREE)));
// (Dec 15) his decorated tree, small (13 x 19), for the market's stalls in the jump-and-run (scenes/market/jumprun.js)
const XMAS_TINY = tint(R.xmas, () => entry(fromRows(XT_ART)));

/* the hammock's two trees in the garden: his tree collection 2, snow edition (50 x 79 and 53 x 80), as drawn; fx: the trunk's foot */
const HAMMOCK_TREES = HAMMOCK_ART.map(d => ({ ...entry(fromForest(d)), fx: d.foot }));
/* a big snowy pine (40 x 63, from his full drawing): the one at the top of the garden path, right of the pond */
const BIG_PINE = tint(R.green, () => entry(fromRows(WINTER_BIG)));

/* (Dec 14) Nico's bushes (sprite_bushes_set.png) at half size (25-32 px wide), in his own colours, snow baked in, no
   shadow. placeBush(): a bush standing on tile (tx, ty), its bottom on the tile's lower edge; which of the three and whether
   mirrored varies from tile to tile. No collision: you walk through bushes. */
const BUSHES = BUSH_ART.map(d => entry(fromForest(d)));
function placeBush(addEnt, tx, ty) {
  const i = (tx * 7 + ty * 3) % BUSHES.length, b = BUSHES[i], flip = (tx + ty * 5) % 2 === 1, base = (ty + 1) * 16;
  return addEnt(flip ? b.flip : b.spr, tx * 16 + 8 - Math.round(b.w / 2), base - b.h, base, 'soft');
}

/* (Dec 14) Nico's plants (plants_collection_3.png), reduced in their own colours with the game's INK outline, by use:
   GRASS small tufts (on the lawn), UNDER the big lush ones (the
   forest's undergrowth), POTTED the slender ones in a terracotta pot (on the walls). */
const GRASS = PLANT_GRASS.map(d => entry(fromForest(d)));
const UNDER = PLANT_UNDER.map(d => entry(fromForest(d)));
/* the pot: terracotta, a lighter rim with a little snow on it, shaded on the right, 12 x 8 (+ the INK outline) */
const POT = sprite(12, 8, g => {
  const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  r(0, 0, 12, 2, '#c97b5b'); r(0, 0, 12, 1, '#dd9a78'); r(2, 0, 2, 1, '#fff6e6'); r(8, 0, 1, 1, '#fff6e6');   // the rim
  r(1, 2, 10, 1, '#7d4433');                                                                              // its shadow
  r(1, 3, 10, 2, '#b0654a'); r(2, 5, 8, 2, '#b0654a'); r(3, 7, 6, 1, '#8a4a3a');                           // the body
  r(2, 3, 1, 3, '#c97b5b'); r(9, 3, 1, 2, '#8a4a3a'); r(8, 5, 2, 2, '#8a4a3a');                           // light, shade
});
/* a plant in the pot: the plant's lowest rows behind the rim, as if it grew out of the soil */
function potted(t) {
  const pp = POT.pad || 0, pw = POT.width, ph = POT.height, sink = 4;
  const W = Math.max(pw, t.w), H = t.h + ph - pp - sink, [c, g] = mk(W, H);
  g.drawImage(t.spr, Math.round((W - t.w) / 2), 0);
  g.drawImage(POT, Math.round((W - pw) / 2), H - ph);
  c.pad = 0; return { spr: c, w: W, h: H };
}
const POTTED = PLANT_POT.map(d => potted(entry(fromForest(d))));
/* a plant (or potted plant) standing on tile (tx, ty), its bottom on the tile's lower edge (dx: a few pixels sideways);
   no collision: you walk through plants */
function placePlant(addEnt, t, tx, ty, flip = false, dx = 0, kind = 'soft') {
  const base = (ty + 1) * 16;
  return addEnt(flip && t.flip ? t.flip : t.spr, tx * 16 + 8 + dx - Math.round(t.w / 2), base - t.h, base, kind);
}

/* the decorated tree with its trunk's foot at (x, base) (the middle of a tile's lower edge) on the map being built;
   flip: mirrored */
function placeXmas(addEnt, t, x, base, flip) { return addEnt(flip ? t.flip : t.spr, x - Math.round(t.w / 2), base - t.h, base, 'soft', x); }

export { BIG_PINE, BUSHES, FOREST_SET, GRASS, POTTED, UNDER, HAMMOCK_TREES, WINTER_SET, WIND_FRAMES, XMAS_TINY, XMAS_FULL, XMAS_HALF, placeBush, placePlant, placeXmas, windFrames };
