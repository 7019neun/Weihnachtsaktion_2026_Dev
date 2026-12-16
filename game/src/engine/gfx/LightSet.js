/* (Dec 16) A scene's lights, in one place: every pass that needs them reads them here (the night cuts their pools out of the dark
   and draws their glow, the GPU fog is lit by them, bloom shines round them). A light is where it shines from: x, y on the ground,
   z its height (so it appears at x, y - z, sx/sy), R how far it reaches in the fog (px), col its colour there (0..1 rgb), and kind
   ('lantern', 'window', 'ember' (Dec 16: a cigarette's tip, game/objects/components/Smoking.js), …) so a pass can take the kinds
   it draws. Extra fields stay on it (a window's rect, an ember's strength a). A light that moves or flickers changes its fields
   each frame (x, y, sx, sy, R, col): the passes read them every frame.

     const L = new LightSet();
     L.add(new Light({ kind: 'lantern', x: 261.5, y: 620, z: 20.5, R: 44, col: [0.95, 0.68, 0.3] }));
     for (const l of L.kind('lantern')) …        L.near(cx, cy, w, h)  the ones whose light can be in view */

class Light {
  /** @param {{ kind: string, x: number, y: number, z?: number, R?: number, col?: number[] } & Record<string, any>} o */
  constructor(o) {
    Object.assign(this, { z: 0, R: 40, col: [1, 0.8, 0.45] }, o);
    /** where it appears in the map's drawing */ this.sx = this.x; this.sy = this.y - this.z;
  }
}

class LightSet {
  constructor() { /** @type {Light[]} */ this.all = []; /** @private */ this.byKind = new Map(); }
  /** @param {Light} l */
  add(l) { this.all.push(l); if (!this.byKind.has(l.kind)) this.byKind.set(l.kind, []); this.byKind.get(l.kind).push(l); return l; }
  /** takes a light out again (Dec 16: a cigarette's tip when its smoker is gone) */
  remove(l) {
    const i = this.all.indexOf(l); if (i < 0) return;
    this.all.splice(i, 1); const k = this.byKind.get(l.kind); k.splice(k.indexOf(l), 1);
  }
  clear() { this.all.length = 0; this.byKind.clear(); }
  /** the lights of one kind (the same array every time: do not change it) */
  kind(k) { return this.byKind.get(k) || NONE; }
  /** the ones whose reach overlaps the view (cx, cy, w x h) */
  near(cx, cy, w, h) { return this.all.filter(l => l.x + l.R > cx && l.x - l.R < cx + w && l.sy + l.R > cy && l.sy - l.R < cy + h); }
}
const NONE = Object.freeze([]);
const NO_LIGHTS = new LightSet();

export { Light, LightSet, NO_LIGHTS };
