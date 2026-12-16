/* The team's drawn sprites (Dec 16): Ari, Dome, Fabio, Joel, Jonathan, Nico and Swobi as the designer drew them
   (assets/characters/*.png, made into sprites/team-data.js by tools/gen-team.mjs). teamFrames(who, pal) is buildFrames(pal)
   (sprites/player.js) with every frame drawn for `who` put in its place: set[dir][pose], 18 x 26 with the outline, the feet at
   (9, 25) like every other frame. A direction drawn in one of the two poses people keep still in (sit, stand) uses that drawing for
   the other one too (Dec 16: the office team stands now, drawn on chairs), and a side view drawn for one side only is mirrored
   for the other. Whatever was not drawn (a direction the scene never shows, walking, a colleague without drawings) stays the
   generated frame from his palette. */
import { mk } from '../engine/gfx.js';
import { buildFrames } from './player.js';
import { TEAM_AL, TEAM_ART, TEAM_PAL } from './team-data.js';

/* one drawn frame as a sprite (pad 1: its outline is part of the drawing) */
function artFrame(rows) {
  const n = TEAM_AL.length, h = rows.length, w = rows[0].length / 2, [c, g] = mk(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = rows[y][2 * x], b = rows[y][2 * x + 1]; if (a === '.') continue;
    g.fillStyle = TEAM_PAL[TEAM_AL.indexOf(a) * n + TEAM_AL.indexOf(b)]; g.fillRect(x, y, 1, 1);
  }
  c.pad = 1; return c;
}
/* a frame seen from the other side */
function mirrored(src) {
  const [c, g] = mk(src.width, src.height); g.translate(src.width, 0); g.scale(-1, 1); g.drawImage(src, 0, 0); c.pad = src.pad; return c;
}
/** the sprite set of team member `who` (a team id: 'dome', 'swobi', …): his drawn frames, the rest generated from `pal` */
function teamFrames(who, pal) {
  const F = buildFrames(pal), A = TEAM_ART[who]; if (!A) return F;
  for (const dir of ['d', 'u', 'l', 'r']) {
    const D = A[dir]; if (!D) continue;
    for (const pose in D) F[dir][pose] = artFrame(D[pose]);
    if (!D.stand && D.sit) F[dir].stand = F[dir].sit; else if (!D.sit && D.stand) F[dir].sit = F[dir].stand;
  }
  for (const [a, b] of [['l', 'r'], ['r', 'l']]) if (A[a] && !A[b]) for (const pose of ['sit', 'stand']) F[b][pose] = mirrored(F[a][pose]);
  return F;
}

export { teamFrames };
