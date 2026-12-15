/* Santa's thank-you (Dec 9): the wooden snowflake with the little silver bell, like the real ornament every player gets
   from Klangerfinder (it replaces the bell alone, sprites/bell.js). The snowflake is the Klangerfinder snowflake icon
   (the same path as on the card and the start screen), turned so that an arm points up, rasterised at a small size and
   coloured like laser-cut wood: light wood with a faint vertical grain, darker cut edges, an ink outline like every
   sprite in the game. The bell sits at the top under the twine loop.
   ornamentSprite(S, twine): S = the snowflake's size in pixels, twine = the loop's height above the bell (0: none).
   The sprite carries .cx/.cy: where the snowflake's centre is in it, and .bx/.by: the bell's centre. */
const ICON_S = 'M46.94 22.09 L54.21 34.70 L43.70 33.78 L42.48 47.72 L62.76 49.50 L76.38 73.08 L48.04 70.00 L64.88 93.00 L37.64 93.00 L25.97 76.33 L14.50 84.36 L20.55 93.00 L6.00 93.00 L6.00 107.00 L20.55 107.00 L14.50 115.64 L25.97 123.67 L37.64 107.00 L64.88 107.00 L48.04 130.00 L76.38 126.92 L62.76 150.50 L42.48 152.28 L43.70 166.22 L54.21 165.30 L46.94 177.91 L59.06 184.91 L66.34 172.30 L70.80 181.87 L83.49 175.95 L74.88 157.50 L88.50 133.92 L100.00 160.00 L111.50 133.92 L125.12 157.50 L116.51 175.95 L129.20 181.87 L133.66 172.30 L140.94 184.91 L153.06 177.91 L145.79 165.30 L156.30 166.22 L157.52 152.28 L137.24 150.50 L123.62 126.92 L151.96 130.00 L135.12 107.00 L162.36 107.00 L174.03 123.67 L185.50 115.64 L179.45 107.00 L194.00 107.00 L194.00 93.00 L179.45 93.00 L185.50 84.36 L174.03 76.33 L162.36 93.00 L135.12 93.00 L151.96 70.00 L123.62 73.08 L137.24 49.50 L157.52 47.72 L156.30 33.78 L145.79 34.70 L153.06 22.09 L140.94 15.09 L133.66 27.70 L129.20 18.13 L116.51 24.05 L125.12 42.50 L111.50 66.08 L100.00 40.00 L88.50 66.08 L74.88 42.50 L83.49 24.05 L70.80 18.13 L66.34 27.70 L59.06 15.09Z';
const INK = '#2b2233', EDGE = '#9c6b45', WOOD = ['#a97a52', '#c3946a', '#d2a67c', '#e0bb93'], GRAIN = '#b4845a';
const TWINE = ['#a88e66', '#d6bd92'], SILVER = ['#4b4f5e', '#8a90a2', '#bcc2cd', '#e6e9ee', '#ffffff'];
/* the back of the ornament (Dec 15): a little laser-cut fir tree, like the wooden tree ornament in the photo: three tiers
   with slightly curled-up tips and a short trunk, in a 100 x 100 box (the right half, mirrored for the left) */
const TREE_R = [[50, 0], [62, 17], [70, 26], [80, 31], [62, 32], [72, 44], [80, 51], [90, 56], [68, 57], [78, 69], [88, 77], [99, 83], [82, 85], [59, 85], [59, 99]];
const TREE = TREE_R.concat(TREE_R.slice(1, -1).reverse().map(([x, y]) => [100 - x, y]), [[41, 99]]);
const cache = {};
/* side: 'flake' (the front) or 'tree' (the back); part: 'all', 'wood' (only the cut wood) or 'top' (only the bell and twine).
   All of them have the same size and anchors, so the spinning fall (game/gift.js) can turn the wood and keep the bell. */
function ornamentSprite(S = 28, twine = 8, side = 'flake', part = 'all') {
  const key = S + '/' + twine + '/' + side + '/' + part; if (cache[key]) return cache[key];
  // the shape: the icon turned a quarter (an arm up), or the tree, filled at S x S, read back as a mask
  const m = document.createElement('canvas'); m.width = S; m.height = S; const mg = m.getContext('2d');
  if (side === 'tree') { mg.beginPath(); TREE.forEach(([x, y], i) => mg[i ? 'lineTo' : 'moveTo'](x * S / 100, y * S / 100)); mg.closePath(); mg.fill(); }
  else { mg.translate(S / 2, S / 2); mg.rotate(Math.PI / 2); mg.scale(S / 190, S / 190); mg.translate(-100, -100); mg.fill(new Path2D(ICON_S)); }
  const md = mg.getImageData(0, 0, S, S).data, inS = (x, y) => x >= 0 && y >= 0 && x < S && y < S && md[(y * S + x) * 4 + 3] >= 70;
  const top = twine > 0 ? twine + 2 : 2, W = S + 2, H = S + top + 1, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), set = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
  const ox = 1, oy = top, wood = part !== 'top', bell = part !== 'wood';
  if (wood) {
  // the ink outline round the wood
  for (let y = -1; y <= S; y++) for (let x = -1; x <= S; x++) if (!inS(x, y) && (inS(x - 1, y) || inS(x + 1, y) || inS(x, y - 1) || inS(x, y + 1))) set(ox + x, oy + y, INK);
  // the wood: lit from the top left, a faint vertical grain, darker cut edges
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    if (!inS(x, y)) continue;
    const edge = !inS(x - 1, y) || !inS(x + 1, y) || !inS(x, y - 1) || !inS(x, y + 1);
    if (edge && (!inS(x + 1, y) || !inS(x, y + 1))) { set(ox + x, oy + y, EDGE); continue; } // the cut edges facing down and right
    const l = 1 - (x + y) / (2 * S), k = Math.max(0, Math.min(3, Math.round(1 + l * 2.2 + (edge ? 0.6 : 0))));
    const grain = S >= 26 && ((x * 7 + Math.floor(y / 6) * 3) % 6 === 0) && !edge;
    set(ox + x, oy + y, grain ? GRAIN : WOOD[k]);
  }
  }
  // the little silver bell at the top, below the tip of the upper arm; the twine loop above it
  const bx = ox + Math.floor(S / 2), br = S >= 24 ? 3 : 2, by = oy + Math.round(S * 0.2) + br;
  if (bell) {
  for (let y = -br - 1; y <= br + 1; y++) for (let x = -br - 1; x <= br + 1; x++) {
    const d = Math.hypot(x, y);
    if (d <= br + 0.4) set(bx + x, by + y, SILVER[Math.max(1, Math.min(4, Math.round(2.6 - (x + y) * 0.55)))]); // the ball, lit from the top left
    else if (d <= br + 1.25) set(bx + x, by + y, INK);                                                         // its outline
  }
  set(bx, by + br, '#1b1722'); set(bx, by + br - 1, '#1b1722'); set(bx - 1, by - 1, SILVER[4]); // the slot at the bottom, the shine
  if (twine > 0) {
    for (let y = 0; y < by - br; y++) { const spread = Math.round((y / (by - br)) * 1.5); set(bx - spread, y + 1, TWINE[1]); set(bx + spread + 1, y + 1, TWINE[0]); }
    set(bx, 0, TWINE[0]); set(bx + 1, 0, TWINE[1]);
  }
  }
  c.cx = ox + S / 2; c.cy = oy + S / 2; c.bx = bx; c.by = by;
  return (cache[key] = c);
}

export { ornamentSprite };
