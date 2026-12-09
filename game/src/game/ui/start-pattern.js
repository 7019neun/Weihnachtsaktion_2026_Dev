/* The start screen's background, in the style of the printed Christmas card (Dec 9): black fir trees and snowflakes on
   white, small in a skewed opening around the title and growing outwards, as the pattern generator made them for the
   card ("Druck 2026" preset). On the card the opening holds the Klangerfinder logo, here it holds the title and Start.
   It snows: the whole pattern drifts slowly down (along the pattern's slant, as if in a light wind), each icon sways a
   little, the snowflakes turn; an icon's size follows where it is now, so it shrinks as it passes the title.
   Drawn on a canvas behind the start screen's text (#bpat), every frame while the start screen is open
   (still, with reduced motion). */
import { $ } from '../../engine/canvas.js';

// the two icons of the card (path data from the pattern generator)
const ICON_T = 'M100 8 Q114 58 150 82 Q140 74 127 76 Q138 116 172 142 Q160 132 146 134 Q158 182 194 206 Q152 200 112 200 L112 234 L88 234 L88 200 Q48 200 6 206 Q42 182 54 134 Q40 132 28 142 Q62 116 73 76 Q60 74 50 82 Q86 58 100 8 Z';
const ICON_S = 'M46.94 22.09 L54.21 34.70 L43.70 33.78 L42.48 47.72 L62.76 49.50 L76.38 73.08 L48.04 70.00 L64.88 93.00 L37.64 93.00 L25.97 76.33 L14.50 84.36 L20.55 93.00 L6.00 93.00 L6.00 107.00 L20.55 107.00 L14.50 115.64 L25.97 123.67 L37.64 107.00 L64.88 107.00 L48.04 130.00 L76.38 126.92 L62.76 150.50 L42.48 152.28 L43.70 166.22 L54.21 165.30 L46.94 177.91 L59.06 184.91 L66.34 172.30 L70.80 181.87 L83.49 175.95 L74.88 157.50 L88.50 133.92 L100.00 160.00 L111.50 133.92 L125.12 157.50 L116.51 175.95 L129.20 181.87 L133.66 172.30 L140.94 184.91 L153.06 177.91 L145.79 165.30 L156.30 166.22 L157.52 152.28 L137.24 150.50 L123.62 126.92 L151.96 130.00 L135.12 107.00 L162.36 107.00 L174.03 123.67 L185.50 115.64 L179.45 107.00 L194.00 107.00 L194.00 93.00 L179.45 93.00 L185.50 84.36 L174.03 76.33 L162.36 93.00 L135.12 93.00 L151.96 70.00 L123.62 73.08 L137.24 49.50 L157.52 47.72 L156.30 33.78 L145.79 34.70 L153.06 22.09 L140.94 15.09 L133.66 27.70 L129.20 18.13 L116.51 24.05 L125.12 42.50 L111.50 66.08 L100.00 40.00 L88.50 66.08 L74.88 42.50 L83.49 24.05 L70.80 18.13 L66.34 27.70 L59.06 15.09Z';
const INK = '#000000';

/* the card's settings ("Druck 2026"), in millimetres of the 85 x 55 mm card; here 1 mm = K screen pixels */
const P = { pitch: 5.45, size: 1.2, rows: 0.6, angle: 12.5, slant: -1.2, rot: 3.5, gap: -1, fade: 24.7, start: 0.13,
  inset: 3.4, ofade: 3, ostart: 0.54, clear: 1.4, pad: 2 };
const CARD_H = 55; // the screen's shorter side stands for the card's height

const ss = (a, b, v) => { if (b <= a) return v >= a ? 1 : 0; const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/* the block of text (title, Start, language) on the screen: the union of the start screen's visible parts */
function textRect(host) {
  const h = host.getBoundingClientRect(), box = host.querySelector('.box'); let r = null;
  for (const el of box.children) {
    if (el.hidden || el.offsetParent === null) continue;
    const b = el.getBoundingClientRect(); if (!b.width || !b.height) continue;
    r = r ? { l: Math.min(r.l, b.left), t: Math.min(r.t, b.top), r: Math.max(r.r, b.right), b: Math.max(r.b, b.bottom) } : { l: b.left, t: b.top, r: b.right, b: b.bottom };
  }
  if (!r) return null;
  return { l: r.l - h.left, t: r.t - h.top, r: r.r - h.left, b: r.b - h.top };
}

const TREE = new Path2D(ICON_T), FLAKE = new Path2D(ICON_S);
const RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const FALL = 3.2; // mm per second

function draw(g, W, H, T, t) {
  const K = Math.max(4, Math.min(W, H) / CARD_H);
  const cx = (T.l + T.r) / 2, cy = (T.t + T.b) / 2, bw = (T.r - T.l) / K, bh = (T.b - T.t) / K;
  // the skewed opening: as on the card, but less skewed for a tall block (an upright phone), so it stays on screen
  const slant = P.slant * Math.max(0.2, Math.min(1, (bw / bh) / (44 / 23.5)));
  const a = bw / 2 + Math.abs(slant) * bh / 2 + P.pad, b = bh / 2 + P.pad;
  const rr = P.rot * Math.PI / 180, rc = Math.cos(rr), rs = Math.sin(rr);
  const inner = (x, y) => { const u = x * rc - y * rs, v = x * rs + y * rc, uu = u - slant * v; return Math.max(Math.abs(v) - b, (Math.abs(uu) - a) / Math.hypot(1, slant)); };
  const p = P.pitch, py = p * P.rows, ga = P.angle * Math.PI / 180, c = Math.cos(ga), s = Math.sin(ga);
  const R = Math.hypot(W, H) / K + p * 2, ni = Math.ceil(R / p), nj = Math.ceil(R / py) + 2;
  const dv = RM ? 0 : (t * FALL) % (2 * py); // the fall: two rows, then it repeats seamlessly
  const cl = P.clear * K;
  g.fillStyle = INK;
  for (let j = -nj; j <= nj; j++) for (let i = -ni; i <= ni; i++) {
    const lu = (i + (j & 1 ? 0.5 : 0)) * p, lv = j * py + dv;
    const sway = RM ? 0 : Math.sin(t * 0.8 + i * 0.9 + lv * 0.31) * 0.45; // by where the icon is (lv), so the repeat is seamless
    const x = lu * c + lv * s + sway, y = -lu * s + lv * c;      // millimetres from the text block's centre
    const X = cx + x * K, Y = cy + y * K;                        // screen pixels
    if (X < -40 || X > W + 40 || Y < -40 || Y > H + 40) continue;
    const di = inner(x, y); if (di < P.gap) continue;
    let k = P.start + (1 - P.start) * ss(P.gap, P.gap + P.fade, di);
    const dO = Math.min(X, W - X, Y, H - Y) / K;
    k *= P.ostart + (1 - P.ostart) * ss(P.inset, P.inset + P.ofade, dO);
    const z = P.size * k * K; if (z < 0.8) continue;
    if (X + z / 2 > T.l - cl && X - z / 2 < T.r + cl && Y + z / 2 > T.t - cl && Y - z / 2 < T.b + cl) continue;
    g.save(); g.translate(X, Y);
    if ((i + j) & 1) { if (!RM) g.rotate(i * 1.3 + lv * 0.15); g.scale(z / 192, z / 192); g.translate(-100, -100); g.fill(FLAKE); }
    else { g.scale(z / 230, z / 230); g.translate(-100, -121); g.fill(TREE); }
    g.restore();
  }
}

let cv = null, raf = 0, t0 = 0, geo = null;
function frame(now) {
  raf = 0;
  const host = $('boot'); if (!host || host.hidden) return;          // the game has started: the snow stops
  if (!geo) measure();
  if (geo) {
    const { W, H, T, dpr } = geo, g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    draw(g, W, H, T, (now - t0) / 1000);
  }
  if (!RM) raf = requestAnimationFrame(frame);
}
function measure() {
  const host = $('boot'), el = $('bpat'); if (!host || !el) return;
  const W = host.clientWidth, H = host.clientHeight, T = textRect(host); if (!W || !H || !T) { geo = null; return; }
  if (!cv) { cv = document.createElement('canvas'); el.appendChild(cv); }
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px'; }
  geo = { W, H, T, dpr };
}
/* the screen or the text block changed size: measure again (and draw, if the snow is still) */
function drawStartPattern() {
  geo = null; measure();
  if (!raf) { if (!t0) t0 = performance.now(); raf = requestAnimationFrame(frame); }
}
const soon = () => drawStartPattern();
window.addEventListener('resize', soon);
try { $('tlang').addEventListener('click', () => setTimeout(soon, 0)); } catch (e) {} // the title changes length with the language
try { new ResizeObserver(soon).observe($('boot').querySelector('.box')); } catch (e) {}
if (document.fonts && document.fonts.ready) document.fonts.ready.then(soon);
soon();

export { drawStartPattern };
