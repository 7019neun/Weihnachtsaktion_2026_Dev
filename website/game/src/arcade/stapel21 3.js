/* Arcade game "Stapel 21": falling blocks. */
import { mk } from '../engine/gfx.js';
import { touchMode } from '../engine/touch.js';
import { NOTE_COL } from '../scenes/garden/sprites.js';
import { arcText, arcTextW } from '../engine/font3x5.js';
import { ARCADE_GAMES } from '../scenes/garage/arcade.js';

const ST_W = 10, ST_H = 20, ST_C = 6, ST_X = 66, ST_Y = 12;
const ST_P = { // the 7 pieces, spawn orientation, in a 4x4 box
  I: [[0, 1], [1, 1], [2, 1], [3, 1]], O: [[1, 0], [2, 0], [1, 1], [2, 1]], T: [[1, 0], [0, 1], [1, 1], [2, 1]],
  S: [[1, 0], [2, 0], [0, 1], [1, 1]], Z: [[0, 0], [1, 0], [1, 1], [2, 1]], J: [[0, 0], [0, 1], [1, 1], [2, 1]], L: [[2, 0], [0, 1], [1, 1], [2, 1]]
};
const ST_KEYS = 'IOTSZJL', ST_COL = { I: NOTE_COL[5], O: NOTE_COL[2], T: NOTE_COL[6], S: NOTE_COL[3], Z: NOTE_COL[0], J: NOTE_COL[4], L: NOTE_COL[1] };
const ST_FRAMES = [48, 43, 38, 33, 28, 23, 18, 13, 8, 6, 5, 5, 5, 4, 4, 4, 3, 3, 3, 2]; // frames per row at 60 fps, by level (the classic curve)
const ST_LINE = [0, 40, 100, 300, 1200];
/* the Stuttgart 21 look: night sky, the city, the Bonatz tower of the Hbf with its turning Mercedes star (right),
   a construction crane with a blinking light (left), a site fence, and hazard stripes around the board (the construction pit) */
let stBG = null;
function stBackground(W, H) {
  if (stBG) return stBG;
  const [c, g] = mk(W, H);
  const bands = ['#0d0c18', '#111027', '#161433', '#1b1840', '#211c48'];
  bands.forEach((col, i) => { g.fillStyle = col; g.fillRect(0, Math.round(i * H / bands.length), W, Math.ceil(H / bands.length)); });
  for (let i = 0; i < 46; i++) { g.fillStyle = i % 4 ? '#3a3966' : '#8a88c0'; g.fillRect((i * 67) % W, (i * 29) % 90, 1, 1); }
  // the city skyline, two layers
  for (let x = 0, i = 0; x < W; i++) { const w = 6 + (i * 7) % 9, h = 18 + (i * 13) % 22; g.fillStyle = '#1e1b3a'; g.fillRect(x, H - 10 - h, w, h); x += w + 1; }
  for (let x = 3, i = 0; x < W; i++) { const w = 8 + (i * 5) % 7, h = 10 + (i * 11) % 14; g.fillStyle = '#262246'; g.fillRect(x, H - 10 - h, w, h);
    for (let y = H - 8 - h; y < H - 12; y += 4) for (let xx = x + 1; xx < x + w - 1; xx += 3) if ((xx * 7 + y * 3 + i) % 5 === 0) { g.fillStyle = '#e6b44a'; g.fillRect(xx, y, 1, 1); }
    x += w + 2; }
  // the Bonatz tower (right)
  const tx = 150, ty = 76, tw = 22;
  g.fillStyle = '#8f846f'; g.fillRect(tx, ty, tw, H - 10 - ty);
  g.fillStyle = '#b3a68b'; g.fillRect(tx + 1, ty, tw - 4, H - 10 - ty);
  for (let y = ty + 3; y < H - 10; y += 4) { g.fillStyle = '#9c917a'; g.fillRect(tx + 1, y, tw - 4, 1); }
  g.fillStyle = '#26365c'; g.fillRect(tx + 8, ty + 8, 6, 18); g.fillStyle = '#b3a68b'; g.fillRect(tx + 10, ty + 8, 2, 18);
  g.fillStyle = '#7d735f'; g.fillRect(tx - 1, ty - 3, tw + 2, 3);
  g.fillStyle = '#c7c3d3'; g.fillRect(tx + tw / 2 - 1, ty - 9, 2, 6); // the mast of the star
  // the crane (left): mast, jib, counter-weight, cabin, hook
  const cx = 30, cy = 100;
  g.fillStyle = '#e6b44a';
  for (let y = cy; y < H - 10; y++) { g.fillRect(cx, y, 1, 1); g.fillRect(cx + 3, y, 1, 1); if ((y - cy) % 4 === 0) g.fillRect(cx, y, 4, 1); if ((y - cy) % 4 === 2) g.fillRect(cx + 1, y, 2, 1); }
  g.fillRect(4, cy, 56, 1); g.fillRect(4, cy + 2, 56, 1); for (let x = 4; x < 60; x += 3) g.fillRect(x, cy + 1, 1, 1);
  g.fillStyle = '#6a6a7e'; g.fillRect(6, cy + 3, 6, 4);
  g.fillStyle = '#c4565f'; g.fillRect(cx + 4, cy + 3, 4, 4);
  g.fillStyle = '#8a8aa0'; g.fillRect(50, cy + 3, 1, 14); g.fillStyle = '#e6b44a'; g.fillRect(49, cy + 17, 3, 2);
  // the site fence along the bottom
  g.fillStyle = '#2a2638'; g.fillRect(0, H - 10, W, 10);
  for (let x = 0; x < W; x += 12) { g.fillStyle = '#d9d4e3'; g.fillRect(x, H - 9, 11, 6); g.fillStyle = '#c4565f'; g.fillRect(x, H - 9, 11, 2); }
  return (stBG = c);
}
function stDecor(g, t) {
  // the turning Mercedes star on the tower
  const sx = 161, sy = 62, R = 6;
  g.fillStyle = '#d9dceb';
  for (let a = 0; a < 40; a++) { const q = a / 40 * Math.PI * 2; g.fillRect(Math.round(sx + Math.cos(q) * R), Math.round(sy + Math.sin(q) * R), 1, 1); }
  const sp = Math.cos(t * 0.8); // seen turning: the spokes squeeze sideways
  for (let k = 0; k < 3; k++) { const q = -Math.PI / 2 + k * Math.PI * 2 / 3; for (let r = 0; r < R; r++) g.fillRect(Math.round(sx + Math.cos(q) * r * sp), Math.round(sy + Math.sin(q) * r), 1, 1); }
  // the blinking light on the crane
  if (Math.floor(t * 1.5) % 2 === 0) { g.fillStyle = '#ff4d5a'; g.fillRect(31, 97, 2, 2); g.fillStyle = 'rgba(255,77,90,.25)'; g.fillRect(29, 95, 6, 6); }
}
let stHi = 0; // best score this session (a reload resets it, like the rest of the game)

function stRot(cells, k, n) { // rotate the piece cells k quarter turns clockwise inside an n x n box
  let c = cells;
  for (let i = 0; i < ((k % 4) + 4) % 4; i++) c = c.map(([x, y]) => [n - 1 - y, x]);
  return c;
}
const stGame = {
  id: 'stapel', name: { en: 'Stapel 21', de: 'Stapel 21' },
  desc: { en: 'Falling blocks on Germany’s most famous construction site. Clear lines before the opening is postponed again.', de: 'Fallende Blöcke auf Deutschlands berühmtester Baustelle. Räum Reihen, bevor die Eröffnung wieder verschoben wird.' },
  start(api) { this.api = api; this.s = { st: 'title', t: 0 }; },
  stop() { this.s = null; },
  reset() {
    const s = this.s; s.st = 'play'; s.g = Array.from({ length: ST_H }, () => Array(ST_W).fill(null));
    s.bag = []; s.next = this.draw(); s.score = 0; s.lines = 0; s.lvl = 0; s.clr = null; s.das = 0; s.dasK = ''; s.lock = 0; s.lockN = 0; s.fall = 0; s.soft = 0;
    this.spawn();
  },
  draw() { const s = this.s; if (!s.bag.length) { s.bag = ST_KEYS.split(''); for (let i = s.bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [s.bag[i], s.bag[j]] = [s.bag[j], s.bag[i]]; } } return s.bag.pop(); },
  cells(p) { return stRot(ST_P[p.k], p.r, p.k === 'I' ? 4 : p.k === 'O' ? 4 : 3).map(([x, y]) => [x + p.x, y + p.y]); },
  fits(p) { return this.cells(p).every(([x, y]) => x >= 0 && x < ST_W && y < ST_H && (y < 0 || !this.s.g[y][x])); },
  spawn() {
    const s = this.s; s.cur = { k: s.next, r: 0, x: s.next === 'O' ? 3 : 3, y: s.next === 'I' ? -1 : 0 }; s.next = this.draw(); s.lock = 0; s.lockN = 0; s.fall = 0;
    if (!this.fits(s.cur)) { s.st = 'over'; s.t = 0; if (s.score > stHi) { stHi = s.score; s.hi = true; } [523.25, 392, 311.13, 261.63].forEach((f, i) => this.api.tone(f, 0.22, 'square', 0.03, i * 0.16)); }
  },
  move(dx, dy, dr) {
    const s = this.s, p = s.cur, q = { ...p, x: p.x + dx, y: p.y + dy, r: p.r + (dr || 0) };
    const kicks = dr ? [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0]] : [[0, 0]];
    for (const [kx, ky] of kicks) { const t = { ...q, x: q.x + kx, y: q.y + ky }; if (this.fits(t)) { s.cur = t; if (s.lockN < 15 && (dx || dr)) { s.lock = 0; s.lockN++; } return true; } }
    return false;
  },
  land() {
    const s = this.s;
    for (const [x, y] of this.cells(s.cur)) if (y >= 0) s.g[y][x] = s.cur.k;
    if (this.cells(s.cur).some(([, y]) => y < 0)) { s.cur = null; s.st = 'over'; s.t = 0; if (s.score > stHi) { stHi = s.score; s.hi = true; } return; }
    const full = []; for (let y = 0; y < ST_H; y++) if (s.g[y].every(Boolean)) full.push(y);
    s.cur = null;
    if (full.length) {
      s.clr = { rows: full, t: 0 };
      if (full.length === 4) [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this.api.tone(f, 0.16, 'square', 0.035, i * 0.06));
      else [659.25, 880].slice(0, full.length === 1 ? 1 : 2).forEach((f, i) => this.api.tone(f, 0.12, 'square', 0.03, i * 0.07));
    } else { this.api.tone(180, 0.05, 'square', 0.025); this.spawn(); }
  },
  update(dt, k) {
    const s = this.s; if (!s) return; const P = this.api.pressed; s.t += dt;
    if (s.st === 'title' || s.st === 'over') { if (P('a') || (s.st === 'title' && P('up'))) this.reset(); return; }
    if (s.clr) { // the cleared rows flash, then drop away
      s.clr.t += dt; if (s.clr.t < 0.35) return;
      const n = s.clr.rows.length; s.g = s.g.filter((_, y) => !s.clr.rows.includes(y)); while (s.g.length < ST_H) s.g.unshift(Array(ST_W).fill(null));
      s.lines += n; s.score += ST_LINE[n] * (s.lvl + 1); s.lvl = Math.floor(s.lines / 10); s.clr = null; this.spawn(); return;
    }
    if (!s.cur) return;
    // turning
    if (P('up')) { if (this.move(0, 0, 1)) this.api.tone(880, 0.03, 'square', 0.015); }
    if (P('b')) { if (this.move(0, 0, -1)) this.api.tone(880, 0.03, 'square', 0.015); }
    // sideways, with auto-repeat while held
    const dir = k.left && !k.right ? -1 : k.right && !k.left ? 1 : 0, dk = dir < 0 ? 'l' : dir > 0 ? 'r' : '';
    if (dk !== s.dasK) { s.dasK = dk; s.das = 0; if (dir) this.move(dir, 0); }
    else if (dir) { s.das += dt; if (s.das > 0.17) { s.das -= 0.05; this.move(dir, 0); } }
    // hard drop
    if (P('a')) { let n = 0; while (this.move(0, 1)) n++; s.score += n * 2; this.api.tone(140, 0.07, 'square', 0.03); this.land(); return; }
    // gravity (soft drop: much faster, 1 point per row)
    const step = ST_FRAMES[Math.min(s.lvl, ST_FRAMES.length - 1)] / 60, soft = k.down;
    s.fall += dt;
    const every = soft ? Math.min(step, 0.035) : step;
    while (s.fall >= every) {
      s.fall -= every;
      if (this.move(0, 1)) { if (soft) s.score += 1; s.lock = 0; }
      else break;
    }
    // resting on something: a short lock delay, then it lands
    const p = s.cur, grounded = !this.fits({ ...p, y: p.y + 1 });
    if (grounded) { s.lock += dt; if (s.lock > 0.5 || (soft && s.lock > 0.12)) this.land(); }
  },
  render(g, W, H) {
    const s = this.s; if (!s) return;
    g.drawImage(stBackground(W, H), 0, 0); stDecor(g, s.t);
    // the board: a construction pit with hazard stripes around it
    { const x0 = ST_X - 3, y0 = ST_Y - 3, x1 = ST_X + ST_W * ST_C + 3, y1 = ST_Y + ST_H * ST_C + 3; // diagonal yellow-black stripes, 3 px wide
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { if (x >= ST_X && x < x1 - 3 && y >= ST_Y && y < y1 - 3) continue; g.fillStyle = ((x + y) >> 2) % 2 ? '#e6b44a' : '#1b1a2e'; g.fillRect(x, y, 1, 1); } }
    g.fillStyle = '#12111f'; g.fillRect(ST_X, ST_Y, ST_W * ST_C, ST_H * ST_C);
    g.fillStyle = '#191830'; for (let x = 1; x < ST_W; x++) g.fillRect(ST_X + x * ST_C, ST_Y, 1, ST_H * ST_C);
    const cell = (x, y, col, dim) => {
      if (y < 0) return; const px = ST_X + x * ST_C, py = ST_Y + y * ST_C;
      g.fillStyle = col; g.fillRect(px, py, ST_C, ST_C);
      g.fillStyle = 'rgba(255,255,255,.38)'; g.fillRect(px, py, ST_C, 1); g.fillRect(px, py, 1, ST_C);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(px, py + ST_C - 1, ST_C, 1); g.fillRect(px + ST_C - 1, py, 1, ST_C);
      if (dim) { g.fillStyle = 'rgba(13,12,24,.55)'; g.fillRect(px, py, ST_C, ST_C); }
    };
    if (s.g) for (let y = 0; y < ST_H; y++) for (let x = 0; x < ST_W; x++) if (s.g[y][x]) {
      const flash = s.clr && s.clr.rows.includes(y);
      if (flash) { g.fillStyle = Math.floor(s.clr.t * 16) % 2 ? '#fff6e6' : ST_COL[s.g[y][x]]; g.fillRect(ST_X + x * ST_C, ST_Y + y * ST_C, ST_C, ST_C); }
      else cell(x, y, ST_COL[s.g[y][x]], s.st === 'over');
    }
    if (s.cur && s.st === 'play') for (const [x, y] of this.cells(s.cur)) cell(x, y, ST_COL[s.cur.k]);
    // left: score, lines, level
    const de = this.api.lang() === 'de';
    const lab = (t, y) => arcText(g, t, 8, y, '#7a78b0', 1), val = (t, y) => arcText(g, String(t), 8, y, '#fff6e6', 1);
    lab(de ? 'Punkte' : 'Score', 14); val(s.score || 0, 22);
    lab(de ? 'Reihen' : 'Lines', 36); val(s.lines || 0, 44);
    lab(de ? 'Bauabschnitt' : 'Phase', 58); val(s.lvl || 0, 66);
    lab(de ? 'Rekord' : 'Best', 80); val(stHi, 88);
    // right: the next piece
    arcText(g, de ? 'Naechstes' : 'Next', 134, 14, '#7a78b0', 1);
    g.fillStyle = '#1b1a2e'; g.fillRect(134, 22, 30, 22);
    if (s.next && s.st === 'play') { const c = ST_P[s.next], minx = Math.min(...c.map(q => q[0])), maxx = Math.max(...c.map(q => q[0])), w = (maxx - minx + 1) * 5, ox = 134 + ((30 - w) >> 1) - minx * 5, oy = s.next === 'I' ? 26 : 28;
      for (const [x, y] of c) { g.fillStyle = ST_COL[s.next]; g.fillRect(ox + x * 5, oy + y * 5, 5, 5); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(ox + x * 5, oy + y * 5, 5, 1); } }
    // title and game over
    if (s.st === 'title' || s.st === 'over') {
      g.fillStyle = 'rgba(13,12,24,.82)'; g.fillRect(ST_X - 2, 44, ST_W * ST_C + 4, 52);
      const ctr = (t, y, col, sc) => arcText(g, t, Math.round(ST_X + (ST_W * ST_C - arcTextW(t, sc)) / 2), y, col, sc);
      if (s.st === 'title') { ctr('Stapel', 50, '#f0d98a', 2); ctr('21', 64, '#e8707c', 2); }
      else { ctr(de ? 'Eroeffnung' : 'Opening', 52, '#e8707c', 1); ctr(de ? 'verschoben!' : 'postponed!', 60, '#e8707c', 1); if (s.hi) ctr(de ? 'Rekord!' : 'New best!', 72, '#f0d98a', 1); } // Stuttgart 21: the opening is postponed, again
      if (Math.floor(s.t * 2) % 2 === 0) ctr(touchMode ? 'A: Start' : 'Enter: Start', 87, '#fff6e6', 1);
      const help = touchMode ? (de ? 'Tasten unter dem Bildschirm' : 'Buttons below the screen') : (de ? 'Pfeile bewegen, Leertaste: fallen' : 'Arrows move, Space drops');
      const hw = arcTextW(help, 1), hx = Math.round((W - hw) / 2); g.fillStyle = '#0d0c18'; g.fillRect(hx - 3, 135, hw + 6, 9); arcText(g, help, hx, 137, '#b8b6e0', 1);
    }
  }
};
ARCADE_GAMES.unshift(stGame); // first in the list

// the order of the games in the arcade menu
{ const ORDER = ['birds', 'stapel', 'pong', 'freekick', 'huzzle', 'land', 'klanghaus'];
  ARCADE_GAMES.sort((a, b) => (ORDER.indexOf(a.id) + 1 || 99) - (ORDER.indexOf(b.id) + 1 || 99)); }
/* ==========================================================================================
   STATION, PART 1: the Stuttgart 21 construction-site maze (from s21-maze.html), now a level of the main game.
   Map -> Stuttgart Hbf -> this maze -> (reach the HBF stairs) -> the roof scene (tgStart, part_f.js).
   Kept from the original: the map, the props and all pixel art, the tile movement with cornering help, the bolts,
   the security guard who walks your exact footsteps 2 s behind you, the camera following you up the site.
   Changed to fit the game: our input (arrow keys / WASD, the joystick on phones; via down()), our sounds (tone),
   the quest card instead of the title card, tips instead of the caught/win cards (caught: back to the start),
   texts drawn on the game canvas, the game's fade. Retexturing and styling come later.
   ========================================================================================== */
