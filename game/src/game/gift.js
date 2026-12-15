/* Santa's thank-you (Dec 8; Dec 9: the wooden snowflake with the little bell, sprites/ornament.js): at the ending, once
   the rainbow stands, the ornament comes down from the top of the rainbow into the player's hands. It is the real
   ornament every player gets from Klangerfinder, so it gets a moment of its own: a star twinkles at the top of the rainbow, the bell floats down in a gentle sway with a trail of
   sparkles, hovers over the player's head in a halo with turning rays of light (its sound plays), then sinks into
   their hands. The end card waits for it (game/extras.js). Afterwards the bell is in the inventory (top right).
   Its sound: the FX 'bell' of the scene playing then (garden_bright): audio/fx/ke_fx_garden_bright_bell.wav. Until
   that file is delivered, a short synth chime stands in. */
import { $, T, ctx } from '../engine/canvas.js';
import { MW, cur } from '../engine/tilemap.js';
import { RM, tr } from '../engine/i18n.js';
import { ROOST_TOP } from '../scenes/garden/sprites.js';
import { story } from './state.js';
import { thinkShow } from './hud.js';
import { p } from './player.js';
import { tone } from '../engine/audio/synth.js';
import { gameAudio } from '../engine/audio/audio.js';
import { ornamentSprite } from '../sprites/ornament.js';
import { UI } from '../data/texts.js';
UI.en.iBell = 'Snowflake'; UI.de.iBell = 'Schneeflocke'; // the inventory chip's label

const TW = 0.9, FALL = 3.0, HOVER = 2.4, LOWER = 0.7, HOLD = 0.9;   // the stages, in seconds
// the thought when it is in your hands
const TEXT = { en: 'Santa sent us a thank-you. A wooden ornament with a little bell for the Christmas tree!', de: 'Santa hat uns ein Dankeschön geschickt. Ein Holzornament mit einem Glöckchen für den Weihnachtsbaum!' };
const INK_EDGE = ['#2b2233', '#9c6b45'];   // the wood seen edge-on while it turns
const READ = 6;   // seconds to read it before the end card comes
let G = null;
/* the top of the rainbow, in the world (game/effects.js draws it: its feet on the map edges, standing below the hen pen) */
const rainbowTop = () => ({ x: MW * T / 2, y: ROOST_TOP + 34 - MW * T / 2 + 21 });
function giftStart() {
  const a = rainbowTop();
  G = { t: 0, x: a.x, y: a.y, ax: a.x, ay: a.y, sx: 0, sy: 0, rang: 0, sp: [], st: 0, chimed: false, done: false };
  story.busy = true; p.dir = 'd'; p.vx = 0; p.vy = 0;   // the player stands still and looks up towards it
  story.think = 0; try { $('think').hidden = true; } catch (e) {} // the thought bubble would hide the bell: it goes, the thank-you comes once the bell is in the hands
  tone(2093, 0.12, 'sine', 0.03); tone(2637, 0.2, 'sine', 0.025, 0.08);
}
const giftDone = () => !G || G.done;
const ease = k => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
function sparkle(x, y, n, spread) { for (let i = 0; i < n; i++) G.sp.push({ x: x + (Math.random() - 0.5) * spread, y: y + (Math.random() - 0.5) * spread, vx: (Math.random() - 0.5) * 18, vy: -6 + Math.random() * 14, life: 0.6 + Math.random() * 0.7, max: 1.3, c: Math.random() < 0.6 ? '#fffbe0' : Math.random() < 0.5 ? '#ffe27a' : '#bfe8ff' }); }
function chime() {
  if (G.chimed) return; G.chimed = true;
  if (!gameAudio.fx('bell')) [[1568, 0], [2093, 0.09], [2637, 0.18], [3136, 0.3]].forEach(([f, d]) => { tone(f, 0.6, 'sine', 0.035, d); tone(f * 2, 0.25, 'sine', 0.008, d); }); // the stand-in until the bell sound arrives
}
function giftTick(dt) {
  if (!G) return;
  G.t += dt; const t = G.t, hx = p.x, hy = p.y - p.z - 44, kx = p.x, ky = p.y - p.z - 9; // over the head, in the hands (in front of the body, below the face)
  p.dir = 'd';
  if (t < TW) { G.x = G.ax; G.y = G.ay; if (Math.random() < dt * 20) sparkle(G.x, G.y, 1, 16); }
  else if (t < TW + FALL) {
    const k = (t - TW) / FALL, e = ease(k), sway = RM ? 0 : Math.sin(k * Math.PI * 2.5) * 16 * (1 - k);
    G.x = G.ax + (hx - G.ax) * e + sway; G.y = G.ay + (hy - G.ay) * e;
    G.st -= dt; if (G.st <= 0) { G.st = 0.04; sparkle(G.x, G.y + 4, 2, 6); }
  } else if (t < TW + FALL + HOVER) {
    if (!G.arrived) { G.arrived = true; sparkle(hx, hy, 18, 14); chime(); }
    G.x = hx; G.y = hy + (RM ? 0 : Math.sin((t - TW - FALL) * 3.2) * 1.5);
    if (Math.random() < dt * 10) sparkle(G.x, G.y, 1, 20);
  } else if (t < TW + FALL + HOVER + LOWER) {
    const k = ease((t - TW - FALL - HOVER) / LOWER); G.x = hx; G.y = hy + (ky - hy) * k;
  } else {
    G.x = kx; G.y = ky;
    if (!G.said) { G.said = true; thinkShow(TEXT, READ + 1); } // now the bubble over the head hides nothing
    if (t > TW + FALL + HOVER + LOWER + READ && !G.done) { G.done = true; story.busy = false; } // time to read it before the end card
  }
  G.rang += dt * 0.9;
  for (const s of G.sp) { s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 10 * dt; }
  G.sp = G.sp.filter(s => s.life > 0);
}
/* a 4-point twinkle star */
function star(x, y, r, col, a) {
  ctx.globalAlpha = a; ctx.fillStyle = col; x = Math.round(x); y = Math.round(y);
  ctx.fillRect(x - r, y, 2 * r + 1, 1); ctx.fillRect(x, y - r, 1, 2 * r + 1); if (r > 2) { ctx.fillRect(x - 1, y - 1, 3, 3); }
  ctx.globalAlpha = 1;
}
function drawGift(cx, cy) {
  invSync();
  if (!G || cur.name !== 'garden') return;
  if (story.stage >= 12) { G = null; return; }               // after the end card: it is in the inventory now
  const t = G.t, bx = Math.round(G.x - cx), by = Math.round(G.y - cy), hov = t >= TW + FALL && t < TW + FALL + HOVER + LOWER;
  const glowK = t < TW ? t / TW : hov ? 1 : t < TW + FALL ? 0.7 : Math.max(0.25, 1 - (t - TW - FALL - HOVER - LOWER) / 1.5);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  // the halo
  const pulse = RM ? 1 : 0.85 + 0.15 * Math.sin(story.t * 5);
  for (const [r, a] of [[22, 0.07], [15, 0.1], [10, 0.14]]) { ctx.globalAlpha = a * glowK * pulse; ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill(); }
  // the rays while it hovers over the head
  if (hov) {
    const k = Math.min(1, (t - TW - FALL) / 0.5); ctx.globalAlpha = 0.16 * k; ctx.fillStyle = '#fff4c8';
    for (let i = 0; i < 8; i++) { const a = G.rang + i * Math.PI / 4, a1 = a - 0.09, a2 = a + 0.09, L = 34 + (i % 2) * 10;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a1) * L, by + Math.sin(a1) * L); ctx.lineTo(bx + Math.cos(a2) * L, by + Math.sin(a2) * L); ctx.closePath(); ctx.fill(); }
  }
  ctx.restore();
  // the twinkle at the top of the rainbow, before it comes down
  if (t < TW + 0.4) { const k = Math.min(1, t / TW), fade = t < TW ? 1 : 1 - (t - TW) / 0.4; star(Math.round(G.ax - cx), Math.round(G.ay - cy), Math.round(2 + 5 * k), '#fffbe0', fade); }
  // the sparkles
  for (const s of G.sp) { const a = Math.min(1, s.life / s.max * 1.6); star(s.x - cx, s.y - cy, s.life > 0.8 ? 1 : 0, s.c, a); }
  // the ornament (it appears out of the twinkle)
  if (t > TW * 0.6) {
    const held = t >= TW + FALL + HOVER + LOWER * 0.6;   // big while it comes down, hand-sized once it is in the hands (else it would hide the player)
    const o = held ? ornamentSprite(13, 0) : ornamentSprite(28, 8), sw = hov || t < TW + FALL ? (RM ? 0 : Math.sin(story.t * 2.6) * 0.12) : 0; // it swings a little on its twine
    ctx.globalAlpha = Math.min(1, (t - TW * 0.6) / 0.4);
    ctx.save(); ctx.translate(bx, by - o.cy + 1); ctx.rotate(sw);
    if (!held && !RM && t < TW + FALL) {
      /* Dec 15: on the way down it turns round its twine like a coin, twice: the snowflake in front, the little tree on
         the back (mirrored, as it would be). The bell and twine hang in front and do not turn. It ends snowflake up. */
      const k = Math.max(0, (t - TW) / FALL), a = ease(k) * Math.PI * 4, c = Math.cos(a), W = o.width * Math.abs(c);
      const wd = ornamentSprite(28, 8, c >= 0 ? 'flake' : 'tree', 'wood'), x0 = -Math.round(o.cx);
      if (W >= 3) { ctx.save(); ctx.scale(c >= 0 ? Math.max(c, 0.1) : Math.min(c, -0.1), 1); ctx.drawImage(wd, x0, 0); ctx.restore(); }
      else { ctx.fillStyle = INK_EDGE[0]; ctx.fillRect(-1, o.cy - 13, 2, 26); ctx.fillStyle = INK_EDGE[1]; ctx.fillRect(0, o.cy - 12, 1, 24); } // edge-on: the cut edge of the wood
      ctx.drawImage(ornamentSprite(28, 8, 'flake', 'top'), x0, 0);
    } else ctx.drawImage(o, -Math.round(o.cx), 0);
    ctx.restore(); ctx.globalAlpha = 1;
    if (!RM && Math.floor(story.t * 3) % 3 === 0) star(bx + o.bx - o.cx - 1, by - o.cy + o.by - 1, 1, '#ffffff', 0.9);   // a glint on the bell
  }
}
/* the inventory chip (top right): the bell, once the end card is closed */
let invShown = null;
function invSync() {
  const has = story.stage >= 12; if (has === invShown) return; invShown = has;
  const el = $('inv3'); if (el) el.hidden = !has;
  const c = $('invb'); if (c && !c.dataset.drawn) { const g = c.getContext('2d'); g.imageSmoothingEnabled = false; const o = ornamentSprite(14, 0); g.drawImage(o, Math.round((c.width - o.width) / 2), Math.round((c.height - o.height) / 2)); c.dataset.drawn = '1'; }
}

export { drawGift, giftDone, giftStart, giftTick };
