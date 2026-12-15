/* Cutscene after the race: the car arrives home and the player walks up to the office. */
import { T } from '../../engine/canvas.js';
import { MW } from '../../engine/tilemap.js';
import { RM } from '../../engine/i18n.js';
import { setQSig, story } from '../../game/state.js';
import { thinkShow } from '../../game/hud.js';
import { tone } from '../../engine/audio/synth.js';
import { camFocus, heart, p, puff, setCamFocus } from '../../game/player.js';
import { allHens } from '../../game/hens.js';
import { enyaq, train } from '../garden/map.js';
import { GARDEN_DOOR } from '../garden/sprites.js';
import { enterMap } from '../../game/world.js';
import { SPAWN } from '../../game/places.js';
import { clack, sweep } from '../../engine/audio/sounds.js';

/* ---------- after the race: the car arrives home, you get out and set off towards the office, then a cut to the studio ----------
   Stage 8.8, input frozen (story.cut). ENTER or a tap skips straight to the studio. */
const HOME_STOP = { x: 13 * T + 4, y: 29.3 * T };
function startHomeCut(replay) { // replay (after the ending): only the car arriving and the player getting out
  if (!replay) { story.stage = 8.8; setQSig('#'); }
  story.arr.phase = 8; if (train) train.hidden = true;
  enterMap('garden', { x: 17.5 * T, y: 39 * T + 2, dir: 'u' });
  p.hide = true; p.moving = false;
  const x1 = 12 * T + 3, x0 = MW * T + 16; enyaq.x = x0; // enters from the RIGHT, nose first (the sprite faces left)
  story.cut = { replay: !!replay, ph: 'drive', t: 0, x0, x1, i: 0, an: 0, wait: 0,
    wp: [{ x: 17.5 * T, y: 37.2 * T }, { x: 17.5 * T, y: HOME_STOP.y }, { x: HOME_STOP.x, y: HOME_STOP.y, hens: true, wait: 2.4, dir: 'l' },
         { x: 17.5 * T, y: HOME_STOP.y }, { x: 17.5 * T, y: GARDEN_DOOR.y + 4 }, { x: GARDEN_DOOR.x, y: GARDEN_DOOR.y + 4, dir: 'u', wait: 0.5 }] };
  setCamFocus({ x: Math.max(0, enyaq.x + 37), y: 38 * T });
  sweep(70, 150, 2.2, 'sine', 0.05, 0); sweep(140, 300, 2.2, 'triangle', 0.012, 0); // a quiet electric hum
}
function homeCheer() {
  allHens().forEach((h, i) => { h.react = 1.6; h.freeze = 2; h.dir = p.x < h.x ? 'l' : 'r'; if (i % 2 === 0) heart(h.x, h.y - 12); });
  [0, 0.18, 0.45, 0.62, 0.9].forEach((d, i) => { tone(640 + (i % 3) * 70, 0.05, 'square', 0.022, d); tone(520 + (i % 2) * 60, 0.07, 'square', 0.02, d + 0.06); });
  thinkShow({ en: 'Hi girls! We\u2019ve got all four sounds.', de: 'Hallo Mädels! Wir haben alle vier Klänge.' }, 2.6);
}
function endHomeCut() {
  const C = story.cut; if (!C || C.fading) return; story.cut = null; setCamFocus(null);
  if (C.replay) { enyaq.x = C.x1; if (p.hide) { p.x = 17.5 * T; p.y = 38 * T + 14; p.dir = 'd'; } p.hide = false; p.moving = false; p.anim = 0; setQSig('#'); return; } // back to free play right here
  enyaq.x = C.x1; p.hide = false; p.moving = false; p.anim = 0;
  story.fadeDir = 1; story.fadeCb = () => { story.stage = 9; setQSig('#'); enterMap('studio', SPAWN.studio); };
}
function updateHomeCut(dt) {
  const C = story.cut; if (!C || (story.fadeDir > 0 && !C.fading)) return;
  C.t += dt;
  if (C.ph === 'drive') {
    const k = Math.min(1, C.t / 2.3), e = 1 - Math.pow(1 - k, 3);
    enyaq.x = Math.round(C.x0 + (C.x1 - C.x0) * e); camFocus.x = Math.max(0, enyaq.x + 37);
    if (!RM && Math.random() < dt * 10 * (1 - k)) puff(1, 4, enyaq.x + 64, 38 * T + 12);
    if (k >= 1) { C.ph = 'park'; C.t = 0; tone(1200, 0.06, 'sine', 0.012); }
    return;
  }
  if (C.ph === 'park') {
    if (C.t > 0.5 && p.hide) { p.hide = false; p.x = C.replay ? 17.5 * T : C.x1 + 80; /* replay: clear of the car's collision, the player walks from here */ p.y = 38 * T + 14; p.dir = 'd'; clack(0, 0.08); puff(4, 8); }
    if (C.t > 1.0) { clack(0, 0.06); if (C.replay) { endHomeCut(); return; } C.ph = 'walk'; C.t = 0; setCamFocus(null); } // a replay goes back to free play; the story: the player sets off towards the office
    return;
  }
  // the story (Dec 9): after a short bit of the walk towards the office, it fades out (the player keeps walking into the fade), then the studio
  if (!C.fading && C.t > 1.6) {
    C.fading = true; story.fadeDir = 1;
    story.fadeCb = () => { story.cut = null; p.moving = false; p.anim = 0; story.stage = 9; setQSig('#'); enterMap('studio', SPAWN.studio); };
    return;
  }
  // walk the path
  if (C.wait > 0) { C.wait -= dt; p.moving = false; p.anim = 0; if (C.wait <= 0) { C.i++; if (C.i >= C.wp.length) endHomeCut(); } return; }
  const w = C.wp[C.i]; if (!w) { endHomeCut(); return; }
  const dx = w.x - p.x, dy = w.y - p.y, d = Math.hypot(dx, dy), sp = 68 * dt;
  if (d <= sp) {
    p.x = w.x; p.y = w.y; if (w.dir) p.dir = w.dir;
    if (w.hens) homeCheer();
    if (w.wait) C.wait = w.wait; else { C.i++; if (C.i >= C.wp.length) endHomeCut(); }
    p.moving = false; p.anim = 0; return;
  }
  p.x += dx / d * sp; p.y += dy / d * sp; p.vx = dx / d * 68; p.vy = dy / d * 68;
  p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'd' : 'u');
  p.moving = true; C.an += dt * 9; p.anim = C.an;
}

export { endHomeCut, startHomeCut, updateHomeCut };
