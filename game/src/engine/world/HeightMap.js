/* (Dec 16) How high the thing seen at a pixel is (in px above the ground), for a scene's 3D effects: fog and smoke only count in
   front of it, snow and leaves are hidden behind it, torch shadows may use it. Coordinates are the map's drawing space (where a
   sprite pixel is drawn, camera not subtracted).

   HeightMap is the contract (at(x, y)); kinds:
     FlatHeightMap   everything at 0: scenes without one
     GridHeightMap   a stored map, one byte per pixel, made from the scene's sprites (fromEntities) or any other source; the GPU fog
                     takes it as a texture. It reaches yOff px above the map's top edge (the garden's forest).
     FnHeightMap     from a function: shapes given by maths, side views (the tree climb), anything computed
   Any kind can be turned into a grid (toGrid) when something needs one. */
import { abstract } from '../core/abstract.js';

class HeightMap {
  /** @param {number} x  @param {number} y  @returns {number} px */
  at(x, y) { abstract(this, 'at'); return 0; }
  /** a stored copy of w x h px (from yOff px above 0) */
  toGrid(w, h, yOff = 0) {
    const d = new Uint8Array(w * (h + yOff));
    for (let y = 0; y < h + yOff; y++) for (let x = 0; x < w; x++) d[y * w + x] = Math.max(0, Math.min(255, Math.round(this.at(x, y - yOff))));
    return new GridHeightMap(w, h + yOff, yOff, d);
  }
}

class FlatHeightMap extends HeightMap { at() { return 0; } }

class FnHeightMap extends HeightMap {
  /** @param {(x: number, y: number) => number} fn */
  constructor(fn) { super(); this.fn = fn; }
  at(x, y) { return this.fn(x, y); }
}

class GridHeightMap extends HeightMap {
  /** @param {number} W  @param {number} H rows (including yOff)  @param {number} yOff rows above y = 0  @param {Uint8Array} data */
  constructor(W, H, yOff, data) { super(); this.W = W; this.H = H; this.yOff = yOff; this.data = data; }
  at(x, y) { const X = x | 0, Y = (y | 0) + this.yOff; return X < 0 || X >= this.W || Y < 0 || Y >= this.H ? 0 : this.data[Y * this.W + X]; }
  toGrid() { return this; }
  /* from a map's entities (engine/tilemap.js ents, in drawing order: later ones are in front): each opaque sprite pixel is as high
     as it is above where the entity stands (e.hBase if set: where its front really is, when that is not its sort line) */
  static fromEntities(mapW, mapH, ents, yOff = 128) {
    const W = mapW, H = mapH + yOff, hm = new Uint8Array(W * H), cache = new Map();
    for (const e of ents) {
      if (e.kind === 'train' || e.kind === 'decal') continue;
      const spr = e.spr; let px = cache.get(spr);
      if (!px) { px = spr.getContext('2d').getImageData(0, 0, spr.width, spr.height).data; cache.set(spr, px); }
      const x0 = Math.round(e.x) - (spr.pad || 0), y0 = Math.round(e.top) - (spr.pad || 0) + yOff, base = e.hBase ?? e.base;
      for (let j = 0; j < spr.height; j++) { const Y = y0 + j; if (Y < 0 || Y >= H) continue; const hgt = Math.max(0, Math.min(255, Math.round(base - (Y - yOff))));
        for (let i = 0; i < spr.width; i++) { const X = x0 + i; if (X < 0 || X >= W || px[(j * spr.width + i) * 4 + 3] < 128) continue; hm[Y * W + X] = hgt; } }
    }
    return new GridHeightMap(W, H, yOff, hm);
  }
}

const FLAT = new FlatHeightMap();

export { FLAT, FlatHeightMap, FnHeightMap, GridHeightMap, HeightMap };
