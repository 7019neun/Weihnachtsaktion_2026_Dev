/* Santa's bell (Dec 8): a little silver jingle bell, like the real one every player gets from us. 13 x 16 game pixels:
   the loop on top, a round body lit from the top left, the seam round the middle and the keyhole slot (a round hole,
   a slit down to the bottom, the golden clapper just visible). Drawn pixel by pixel (no palette remapping). */
let BELL = null;
function bellSprite() {
  if (BELL) return BELL;
  const W = 13, H = 16, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const P = ['#4b4f5e', '#6f7587', '#979dae', '#bcc2cd', '#dde1e8', '#f3f5f8', '#ffffff'];   // silver, dark .. white
  const OUT = '#2a2633', HOLE = '#1b1722', GOLD = '#e0b85a';
  const ROWS = { 4: [4, 8], 5: [2, 10], 6: [1, 11], 7: [1, 11], 8: [0, 12], 9: [0, 12], 10: [0, 12], 11: [0, 12], 12: [1, 11], 13: [1, 11], 14: [2, 10], 15: [4, 8] };
  const inside = (x, y) => !!ROWS[y] && x >= ROWS[y][0] && x <= ROWS[y][1];
  const lv = [];   // the shade of each body pixel (index into P)
  const set = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
  const cx = 6.5, cy = 10, R = 6.6, L = [-0.5, -0.62, 0.6], LN = Math.hypot(...L);
  for (let y = 4; y < H; y++) for (let x = 0; x < W; x++) {
    if (!inside(x, y)) continue;
    if (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)) { set(x, y, OUT); continue; }
    const nx = (x + 0.5 - cx) / R, ny = (y + 0.5 - cy) / R, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    const d = Math.max(0, (nx * L[0] + ny * L[1] + nz * L[2]) / LN), k = Math.max(1, Math.min(5, Math.round(Math.pow(d, 0.75) * 5.4)));
    lv[y * W + x] = k; set(x, y, P[k]);
  }
  // the seam round the middle: one shade darker than the metal around it (never the darkest)
  for (let x = 1; x <= 11; x++) { const k = lv[10 * W + x]; if (k > 2) set(x, 10, P[k - 1]); }
  // the keyhole: a round hole, then a slit to the bottom; the golden clapper inside
  for (const [x, y] of [[6, 8], [5, 9], [6, 9], [7, 9], [5, 10], [7, 10], [6, 11], [6, 12], [6, 13], [6, 14]]) set(x, y, HOLE);
  set(6, 10, GOLD); set(7, 8, P[2]); set(8, 9, P[2]);
  // the shine, top left
  set(3, 6, P[6]); set(4, 6, P[6]); set(3, 7, P[6]); set(2, 8, P[5]); set(5, 5, P[5]);
  // the loop on top: a little ring with a hole
  for (const [x, y] of [[5, 0], [6, 0], [7, 0], [4, 1], [8, 1], [4, 2], [8, 2], [4, 3], [8, 3]]) set(x, y, OUT);
  set(5, 1, P[5]); set(6, 1, P[4]); set(7, 1, P[3]); set(5, 2, P[4]); set(7, 2, P[2]); set(5, 3, P[3]); set(6, 3, P[3]); set(7, 3, P[2]);
  BELL = c; return c;
}

/* the same bell, small (Dec 10): 9 x 12 game pixels, for the 30 little silver bells to collect (game/silver-bells.js).
   The loop, the round body lit from the top left, the seam, the keyhole with the golden clapper. */
let SMALL = null;
function smallBellSprite() {
  if (SMALL) return SMALL;
  const W = 9, H = 12, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const P = ['#4b4f5e', '#6f7587', '#979dae', '#bcc2cd', '#dde1e8', '#f3f5f8', '#ffffff'];
  const OUT = '#2a2633', HOLE = '#1b1722', GOLD = '#e0b85a';
  const ROWS = { 3: [3, 5], 4: [1, 7], 5: [1, 7], 6: [0, 8], 7: [0, 8], 8: [0, 8], 9: [0, 8], 10: [1, 7], 11: [2, 6] };
  const inside = (x, y) => !!ROWS[y] && x >= ROWS[y][0] && x <= ROWS[y][1];
  const set = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
  const cx = 4.5, cy = 7.5, R = 4.7, L = [-0.5, -0.62, 0.6], LN = Math.hypot(...L), lv = [];
  for (let y = 3; y < H; y++) for (let x = 0; x < W; x++) {
    if (!inside(x, y)) continue;
    if (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)) { set(x, y, OUT); continue; }
    const nx = (x + 0.5 - cx) / R, ny = (y + 0.5 - cy) / R, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    const d = Math.max(0, (nx * L[0] + ny * L[1] + nz * L[2]) / LN), k = Math.max(1, Math.min(5, Math.round(Math.pow(d, 0.75) * 5.4)));
    lv[y * W + x] = k; set(x, y, P[k]);
  }
  for (let x = 1; x <= 7; x++) { const k = lv[8 * W + x]; if (k > 2) set(x, 8, P[k - 1]); } // the seam
  set(4, 7, HOLE); set(4, 8, GOLD); set(4, 9, HOLE); set(4, 10, HOLE);                      // the keyhole and the clapper
  set(2, 5, P[6]); set(3, 5, P[6]); set(2, 6, P[5]);                                          // the shine
  for (const [x, y] of [[3, 0], [4, 0], [5, 0], [2, 1], [6, 1], [2, 2], [6, 2]]) set(x, y, OUT); // the loop
  set(3, 1, P[5]); set(5, 1, P[3]); set(3, 2, P[4]); set(4, 2, P[3]); set(5, 2, P[2]);
  SMALL = c; return c;
}

export { bellSprite, smallBellSprite };
