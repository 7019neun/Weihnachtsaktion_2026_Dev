/* Controller support (Dec 16): a gamepad connected to the computer (USB or Bluetooth: Xbox, PlayStation, Switch Pro and
   most others the browser maps to the "standard" layout) plays the game like the keyboard does.

   It works by pressing the keyboard's keys for you: every button becomes a key event, sent where a real key would go
   (the focused element, or inside the arcade's game frame). So everything that already works with the keyboard works
   with the controller too, with no change anywhere else: walking, jumping, talking, the mini-games, Stapel 21 and
   Klangi Birds in the arcade.

     left stick, D-pad          the arrow keys (walk, steer, aim; in menus: move between the buttons)
     A  (Xbox)  / Cross  (PS)   SPACE  (jump; also moves dialogue on and closes tips)
     B  (Xbox)  / Circle (PS)   ENTER  (use, talk, open; in menus: press the selected button)
     X, Y       / Square, Tri.  SHIFT  (run, held)
     Start / Menu / Options     ESC    (opens and closes the menu, closes overlays)
     Back / View / Share        M      (the travel map, where the menu offers it)

   Menus are buttons on the page, not the game: there the D-pad and stick move the focus to the nearest button in that
   direction (inside the open window), and A or B press it. Held directions repeat like a held key.

   Controllers without the "standard" layout (Dec 16): Firefox (above all on the Mac) often hands a PlayStation pad
   (DualSense, DualShock 4) over raw: other button numbers (Square 0, Cross 1, Circle 2, Triangle 3, Options 9) and the
   D-pad as one "hat" axis instead of four buttons. Those are translated to the standard numbers below (rawButtons, hat).
   When a controller connects, a short message says so (and the console lists its name, layout, buttons and axes), so a
   player can see that the browser has found it. */
import { toast } from '../game/hud.js';
import { lang } from './i18n.js';

const PAD = {
  0: { code: 'Space', key: ' ' },          // A / Cross
  1: { code: 'Enter', key: 'Enter' },      // B / Circle
  2: { code: 'ShiftLeft', key: 'Shift' },  // X / Square
  3: { code: 'ShiftLeft', key: 'Shift' },  // Y / Triangle
  8: { code: 'KeyM', key: 'm' },           // Back / View / Share
  9: { code: 'Escape', key: 'Escape' },    // Start / Menu / Options
  12: { code: 'ArrowUp', key: 'ArrowUp' }, 13: { code: 'ArrowDown', key: 'ArrowDown' },
  14: { code: 'ArrowLeft', key: 'ArrowLeft' }, 15: { code: 'ArrowRight', key: 'ArrowRight' }
};
const DIRS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
const DEAD = 0.5;                  // how far the stick must go before it counts as a direction
const REP_DELAY = 0.4, REP_EVERY = 0.09; // a held direction repeats like a held key
const held = {};                   // code -> { t: seconds held, next: when it repeats }
let last = 0;

/* a PlayStation pad handed over raw (Firefox): its buttons as the standard numbers */
const SONY_RAW = { 0: 2, 1: 0, 2: 1, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 8: 8, 9: 9, 10: 10, 11: 11 }; // raw -> standard
const isSony = gp => /(^|[^0-9a-f])0*54c-|sony|dualsense|dualshock|wireless controller/i.test(gp.id);
function rawButtons(gp) {
  if (gp.mapping === 'standard') return gp.buttons.map(b => b.pressed || b.value > 0.5);
  const out = [], map = isSony(gp) ? SONY_RAW : null;
  gp.buttons.forEach((b, i) => { const j = map ? map[i] : i; if (j != null && (b.pressed || b.value > 0.5)) out[j] = true; });
  return out;
}
/* the D-pad as a hat axis: -1 up, then clockwise in steps of 2/7 (up-right, right, ... up-left); about 1.29 when let go */
function hat(gp, out) {
  if (gp.mapping === 'standard') return;
  const v = gp.axes.length > 9 ? gp.axes[9] : null; if (v == null || v > 1.05 || v < -1.05) return;
  const i = Math.round((v + 1) * 3.5) % 8;           // 0 up, 1 up-right, 2 right, 3 down-right, 4 down, 5 down-left, 6 left, 7 up-left
  if (i === 7 || i <= 1) out[12] = true; if (i >= 1 && i <= 3) out[15] = true; if (i >= 3 && i <= 5) out[13] = true; if (i >= 5 && i <= 7) out[14] = true;
}
window.addEventListener('gamepadconnected', e => {
  const gp = e.gamepad;
  try { console.info('[gamepad] connected:', gp.id, '| layout:', gp.mapping || '(raw)', '| buttons:', gp.buttons.length, '| axes:', gp.axes.length); } catch (x) {}
  try { toast(lang === 'de' ? 'Controller verbunden' : 'Controller connected', 2.5); } catch (x) {}
});

/* where a real key would go: the focused element, or the focused element inside the arcade's game frame */
function target() {
  let el = document.activeElement;
  if (el && el.tagName === 'IFRAME') { try { const d = el.contentDocument; el = (d && (d.activeElement || d.body)) || el; } catch (e) {} }
  return el && el !== document.documentElement ? el : document.body;
}
const isPress = el => el && el.matches && el.matches('button, [role="button"], a[href], summary, input[type="checkbox"], input[type="radio"]');
const visible = el => { if (!el || el.disabled || el.closest('[hidden]')) return false; const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false; const s = getComputedStyle(el); return s.visibility !== 'hidden' && s.display !== 'none' && s.pointerEvents !== 'none'; };
const FOCUSABLE = 'button, [role="button"], a[href], input, select, [tabindex]:not([tabindex="-1"])';
/* the open window (a menu, the end card, the map...): the dialog round the focus, or the last one shown */
function scope() {
  const a = document.activeElement, own = a && a.closest && a.closest('[role="dialog"]');
  if (own && visible(own)) return own;
  const open = [...document.querySelectorAll('[role="dialog"]')].filter(visible);
  return open[open.length - 1] || null;
}
/* move the focus to the nearest button in that direction (a little spatial navigation for the page's menus) */
function moveFocus(code) {
  const box = scope(); if (!box) return;
  const all = [...box.querySelectorAll(FOCUSABLE)].filter(visible); if (!all.length) return;
  const cur = document.activeElement;
  if (!all.includes(cur)) { all[0].focus({ focusVisible: true }); return; }
  const c = cur.getBoundingClientRect(), cx = c.left + c.width / 2, cy = c.top + c.height / 2;
  const dx = code === 'ArrowLeft' ? -1 : code === 'ArrowRight' ? 1 : 0, dy = code === 'ArrowUp' ? -1 : code === 'ArrowDown' ? 1 : 0;
  let best = null, bestD = Infinity;
  for (const el of all) {
    if (el === cur) continue;
    const r = el.getBoundingClientRect(), x = r.left + r.width / 2 - cx, y = r.top + r.height / 2 - cy;
    const along = x * dx + y * dy, across = Math.abs(dx ? y : x);
    if (along <= 2) continue;                       // not in that direction
    const d = along + across * 2.5;                 // prefer straight ahead over off to the side
    if (d < bestD) { bestD = d; best = el; }
  }
  if (!best && dy) { const i = all.indexOf(cur); best = all[(i + dy + all.length) % all.length]; } // up/down at the end: wrap round
  if (best) { best.focus({ focusVisible: true }); try { best.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
}
function send(type, k, repeat) {
  const el = type === 'keydown' && k.code === 'Escape' ? document.body : target(); // ESC is always the game's (menu), never the arcade game's
  const ev = new (el.ownerDocument.defaultView || window).KeyboardEvent(type, { code: k.code, key: k.key, repeat: !!repeat, bubbles: true, cancelable: true, composed: true });
  const fresh = el.dispatchEvent(ev);              // false: something in the game used the key
  if (type !== 'keydown' || !fresh) return;
  // what the browser does itself for a real key, which a made-up key event does not trigger:
  if ((k.code === 'Enter' || k.code === 'Space') && !repeat && isPress(el)) el.click();   // press the selected button
  else if (DIRS.includes(k.code) && el.ownerDocument === document) moveFocus(k.code);    // move between the buttons
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const on = {};
  for (const gp of pads) {
    if (!gp || !gp.connected) continue;
    const bt = rawButtons(gp); hat(gp, bt);
    bt.forEach((v, i) => { if (v && PAD[i]) on[PAD[i].code] = PAD[i]; });
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;  // the left stick
    if (ax < -DEAD) on.ArrowLeft = PAD[14]; if (ax > DEAD) on.ArrowRight = PAD[15];
    if (ay < -DEAD) on.ArrowUp = PAD[12]; if (ay > DEAD) on.ArrowDown = PAD[13];
  }
  if (document.hidden) { for (const c in on) delete on[c]; }
  for (const c in on) {
    const h = held[c];
    if (!h) { held[c] = { t: 0, next: REP_DELAY, k: on[c] }; send('keydown', on[c], false); }
    else { h.t += dt; if (DIRS.includes(c) && h.t >= h.next) { h.next += REP_EVERY; send('keydown', on[c], true); } }
  }
  for (const c in held) if (!on[c]) { send('keyup', held[c].k); delete held[c]; }
}
if (typeof navigator !== 'undefined' && navigator.getGamepads) requestAnimationFrame(frame);

export {};
