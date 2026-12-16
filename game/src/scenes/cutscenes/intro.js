/* The two phone cutscenes: a close-up of a rotary phone on a desk, a tear-off calendar on the wall shows 23 December.
   Intro (before the game): the phone rings, the receiver is picked up and floats upright next to the phone, Ari takes
   Santa's call (SCENES.intro), the receiver is put back down and the scene fades into the garden (the train arrives).
   Outro (after the jingle is exported in the studio): no ringing, the receiver is picked up, the dial turns (Ari calls
   Santa), the call (SCENES.outro), the receiver goes down and the scene fades into the office, where the team cheers.
   Visual only: no sounds of its own (the speech bubbles keep their usual voice letters).
   Runs as a full-screen scene on story.mg ({ intro: true, kind: 'intro' | 'outro' }) so the walking scene behind it waits.
   Starts with Play (onGameStart), once per page; skipped in automated tests unless the URL has #intro, and with #nointro.
   A real cutscene: it plays by itself, ENTER and taps do nothing (no skipping, the speech bubbles move on by themselves).
   How long each bubble stays: lineDur() (placeholder times until the voice recordings of Ari and Santa are in). */
import { $, VH, VW, ctx } from '../../engine/canvas.js';
import { INK, K1, K10, K2, K3, K4, K5, K6, K7, K8, K9, R, tint } from '../../engine/palette.js';
import { px, r, sprite, tgR } from '../../engine/gfx.js';
import { setUseEdge } from '../../engine/input.js';
import { RM, lang } from '../../engine/i18n.js';
import { arcText, arcTextW } from '../../engine/font3x5.js';
import { SCENES } from '../../data/dialogue.js';
import { maps, setQSig, story } from '../../game/state.js';
import { enterMap } from '../../game/world.js';
import { registerMinigame } from '../../game/minigames.js';
import { view } from '../../game/draw.js';
import { advance, dlg, say, tickDialog } from '../../game/dialog.js';
import { setNear } from '../../game/interact.js';
import { onGameStart } from '../../game/ui/overlays.js';
import { prepareDialog, recordedLength } from '../../game/dialog-audio.js';
import { gameAudio } from '../../engine/audio/audio.js';
import { DIALOG } from '../../AudioSettings.js';
import { DESK_LAMP, PhoneLight } from './phone-light.js';

/* ---------- the stage: a close-up of 104 x 60 pixels, scaled up to fill the view (3x on the usual 320 x 180) ---------- */
const SW = 104, SH = 60;
const WAIN_Y = 29;                 // top of the panelling
const DESK_Y = 40;                 // top of the desk
const BASE = { x: 30, y: 18 };     // the phone's base (sprite 40 x 22, its feet stand on the desk)
const CAL = { x: 80, y: 0 };       // the tear-off calendar (sprite 22 x 30), high on the wall, clear of the floating receiver
const WIN = { x: 1, y: 2, w: 20, h: 22 }; // high enough that the mug stands below its sill
const MUG = { x: 6, y: 27 };      // the mug: left, in front of the window sill (sprite 13 x 13)
const FLOAT = { x: 74, y: 17 };   // the receiver, picked up: upright in the air between the phone and the calendar (its centre)
const LAMP = { x: 89, y: 24 };    // (Dec 16) the desk lamp (sprite 14 x 16), on the desk under the calendar, clear of the floating receiver
/* (Dec 16) the window's view and the room's light: scenes/cutscenes/phone-light.js (the garland's bulbs: drawWindow) */
const PL = new PhoneLight({ win: WIN, lamp: LAMP, garland: [0, 1, 2, 3, 4].map(i => [WIN.x + i * 5, WIN.y - 1, i]) });
let lastT = 0;

/* ---------- sprites (greyscale, recoloured with the game's ramps, ink outline) ---------- */
const PHONE = tint(R.house, () => sprite(40, 22, g => {
  // the cradle: two forks and the hook switch between them
  r(g, 7, 3, 4, 5, K3); r(g, 29, 3, 4, 5, K3); r(g, 7, 3, 4, 1, K5); r(g, 29, 3, 4, 1, K5);
  r(g, 17, 6, 6, 2, K8); r(g, 17, 6, 6, 1, K9);
  // the body: a trapezoid, darker towards the bottom, a highlight on the top left
  for (let y = 7; y < 19; y++) { const hw = Math.round(12 + (y - 7) * 0.62); r(g, 20 - hw, y, hw * 2, 1, y < 9 ? K5 : K4); r(g, 20 - hw, y, 1, 1, K3); r(g, 20 + hw - 1, y, 1, 1, K3); }
  r(g, 10, 9, 5, 1, K6); r(g, 9, 10, 2, 1, K6);
  // the plinth
  r(g, 1, 19, 38, 3, K3); r(g, 1, 19, 38, 1, K5);
  // the dial: a cream disc, ten finger holes, the centre, the finger stop
  const cx = 20, cy = 13;
  for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) { const d = Math.hypot(x, y); if (d <= 5.6) px(g, cx + x, cy + y, d > 4.7 ? K8 : K9); }
  for (let i = 0; i < 10; i++) { const a = (-120 + i * 27) * Math.PI / 180; px(g, Math.round(cx + Math.cos(a) * 3.6), Math.round(cy + Math.sin(a) * 3.6), K2); }
  r(g, cx - 1, cy - 1, 3, 3, K6); px(g, cx, cy, K10);
  px(g, cx + 5, cy + 3, K1); px(g, cx + 4, cy + 4, K1);
}));
const RL = 34; // the receiver's length
const RECEIVER = tint(R.house, () => sprite(RL, 9, g => {
  r(g, 4, 0, RL - 8, 3, K4); r(g, 6, 0, RL - 12, 1, K6); r(g, 10, 3, RL - 20, 1, K3);
  r(g, 0, 2, 10, 6, K4); r(g, 1, 8, 8, 1, K3); r(g, 1, 3, 1, 3, K6); r(g, 2, 7, 6, 1, K3); // the ear piece
  r(g, RL - 10, 2, 10, 6, K4); r(g, RL - 9, 8, 8, 1, K3); r(g, RL - 2, 3, 1, 3, K5); r(g, RL - 8, 7, 6, 1, K3); // the mouth piece
}));
/* the same receiver upright (ear piece on top), turned a quarter clockwise */
const RECEIVER_UP = (() => {
  const c = document.createElement('canvas'); c.width = RECEIVER.height; c.height = RECEIVER.width;
  const g = c.getContext('2d'); g.translate(c.width, 0); g.rotate(Math.PI / 2); g.drawImage(RECEIVER, 0, 0); c.pad = RECEIVER.pad; return c;
})();
/* the calendar: a red header with the month, today's sheet with the day and the weekday, the sheets below it */
function calendarSpr(month) {
  const W = 22;
  return tint(R.house, () => sprite(W, 30, g => {
    r(g, W / 2 - 1, 0, 2, 1, K1);                                             // the nail
    r(g, 0, 2, W, 8, K3); r(g, 0, 2, W, 1, K4); r(g, 0, 9, W, 1, K2);         // the header
    r(g, 4, 1, 2, 3, K8); r(g, W - 6, 1, 2, 3, K8);                           // the binder rings
    arcText(g, month, Math.round((W - arcTextW(month)) / 2), 4, K10);
    r(g, 0, 10, W, 16, K10);                                                  // today's sheet
    for (let x = 0; x < W; x += 2) px(g, x, 10, K9);                          // the torn edge of yesterday's sheet
    arcText(g, '23', Math.round((W - arcTextW('23', 2)) / 2), 13, K1, 2);
    r(g, 1, 26, W - 2, 1, K9); r(g, 1, 27, W - 2, 1, K8); r(g, 2, 28, W - 4, 1, K7); // the sheets still to come
  }));
}
const CAL_SPR = { de: calendarSpr('DEZ'), en: calendarSpr('DEC') };
const MUG_SPR = tint(R.xmas, () => sprite(13, 13, g => {
  r(g, 0, 0, 10, 13, K8); r(g, 0, 0, 10, 1, K9); r(g, 1, 1, 1, 10, K9); r(g, 2, 1, 1, 1, K9); // red with a light rim and a shine
  r(g, 10, 3, 3, 1, K8); r(g, 12, 3, 1, 6, K8); r(g, 10, 8, 3, 1, K8);                        // the handle
  r(g, 4, 4, 3, 5, K10); r(g, 3, 5, 5, 3, K10); r(g, 5, 3, 1, 7, K10); r(g, 2, 6, 7, 1, K10); px(g, 5, 6, K9); // a star
}));

/* ---------- timing ---------- */
const T_IN = 1.0, T_RING = 2.8, T_PICK = 0.9, T_HANG = 0.7, T_HOLD = 0.8;
/* how long a speech bubble of the call stays (seconds from when it appears). Placeholders for now: when the recordings of
   Ari's lines and of Santa's mumbling are in, a line lasts as long as its recording (plus a short pause) instead. */
const LINE_DUR = { intro: [2.2, 2.4, 2.8, 3.0, 5.0], outro: [3.4, 2.4, 3.8] };
const LINE_GAP = 0.25; // a breath between two bubbles
const lineDur = (kind, i) => LINE_DUR[kind][i] != null ? LINE_DUR[kind][i] : 3;
const T_DIAL_WAIT = 0.7; // the outro: after dialling, a moment until Santa answers
/* the outro's dialling: three digits, each turned to the finger stop and let go (seconds) */
const DIGITS = [3, 1, 6], T_TURN = 0.32, T_BACK = 0.38, T_GAP = 0.12, T_DIGIT = T_TURN + T_BACK + T_GAP;
function dialTurn(m) { // the dial's turn now (radians), while dialling
  if (m.ph !== 'dial' || RM) return 0;
  const d = Math.floor(m.t / T_DIGIT), t = m.t - d * T_DIGIT; if (d >= DIGITS.length) return 0;
  const full = (DIGITS[d] + 2) * 27 * Math.PI / 180;
  return t < T_TURN ? full * easeIO(t / T_TURN) : t < T_TURN + T_BACK ? full * (1 - (t - T_TURN) / T_BACK) : 0;
}
const RING_ON = 0.95, RING_CYCLE = 1.35;    // the bell rings in bursts
const ease = k => 1 - Math.pow(1 - k, 3), easeIO = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

/* where the receiver is now: its centre (stage pixels) and its turn (0 lying on the cradle, 1 upright in the air) */
const REST = { x: BASE.x + 3 + RL / 2, y: BASE.y + 4.5 }; // lying on the cradle
function receiverPos(m) {
  const bob = RM ? 0 : Math.sin(m.all * 2.4) * 1.2; // floating: a slow bob
  const fl = { x: FLOAT.x, y: FLOAT.y + bob, a: 1 };
  const mix = (k, up) => ({ x: REST.x + (fl.x - REST.x) * k, y: REST.y + (fl.y - REST.y) * k - Math.sin(Math.PI * k) * 5, a: Math.min(1, Math.max(0, (k - 0.15) / 0.7)) });
  if (m.ph === 'pick') return mix(easeIO(Math.min(1, m.t / T_PICK)));
  if (m.ph === 'talk' || m.ph === 'dial' || m.ph === 'wait') return fl;
  if (m.ph === 'hang') return mix(1 - easeIO(Math.min(1, m.t / T_HANG)));
  if (m.ph === 'hold' && m.t < 0.16 && !RM) return { x: REST.x, y: REST.y - (m.t < 0.08 ? 1 : 0), a: 0 }; // a little bounce as it lands
  return { x: REST.x, y: REST.y, a: 0 };
}
const ringing = m => m.ph === 'ring' && (m.t % RING_CYCLE) < RING_ON;

/* the stage's place on the screen: zoomed so the picture (window to calendar, garland to desk edge) fills the view.
   The scale need not be whole (an upright phone: about 1.9): the stage is drawn 1:1 into an offscreen canvas and that is
   scaled up without smoothing. Close to a whole number it snaps to it, so the pixels stay even. */
const CW = 106, CH = 50, CY = -3; // the part of the stage that has to be seen: x -1 … 105, y -3 … 47
function stageGeo() {
  let S = Math.min(VW / CW, VH / CH);
  const f = S % 1; if (S >= 1.5 && f > 0.85) S = Math.ceil(S); else if (S >= 1.5 && f < 0.15) S = Math.floor(S);
  // a tall view (an upright phone): the picture a bit lower, so the speech bubbles fit above it
  let top = (VH - CH * S) / 2; if (VH > CH * S + 60) top = Math.min(VH - CH * S - 4, Math.max(top, 96));
  return { S, ox: (VW - SW * S) / 2, oy: top - CY * S };
}
const OFF = document.createElement('canvas'), G = OFF.getContext('2d');

/* ---------- start, update, end ---------- */
const CUTS = {
  intro: { lines: () => SCENES.intro, ring: true, end: () => {
    story.introDone = true; story.mg = null; setQSig('#');
    story.fade = 1; story.fadeDir = -1; // the garden fades in, the train pulls in (cutscenes/arrival.js)
  } },
  outro: { lines: () => SCENES.outro, dial: true, end: () => {
    story.outroDone = true; story.mg = null; setQSig('#');
    enterMap('office', maps.office.start); story.fade = 1; story.fadeDir = -1; // the office fades in, the team cheers (ui/ending.js startAfter)
  } }
};
function begin(kind) {
  setNear(null); story.think = 0; $('think').hidden = true;
  story.mg = { intro: true, kind, ph: 'in', t: 0, all: 0 };
  prepareDialog(kind); // Ari's recorded lines (assets/audio/dialog), loaded while the phone rings
  gameAudio.loadFx('phone'); // the phone's ring, pickup, dial and hangup
  story.fade = 1; story.fadeDir = -1; setQSig('#');
}
function startIntro() { begin('intro'); }
/* the outro: the picture goes black first, then the phone fades in */
function startOutro() { story.fadeDir = 1; story.fadeCb = () => begin('outro'); }
/* the phone's sounds (fx/ke_fx_phone_*.wav, levels: FX.phone in AudioSettings.js), one per phase as it starts:
   ring (intro), pickup, dial (outro), hangup. A sound still playing when its phase ends (the ring, a dial cut short
   with reduced motion) stops with it. */
const PHONE_FX = { ring: 'ring', pick: 'pickup', dial: 'dial', hang: 'hangup' };
let phoneVoice = null;
function phoneFx(ph) {
  if (phoneVoice && (ph === 'pick' || ph === 'wait')) { try { phoneVoice.stop(0.06); } catch (e) {} }
  phoneVoice = null;
  if (PHONE_FX[ph]) phoneVoice = gameAudio.fxFrom('phone', PHONE_FX[ph]);
}
function next(m, ph) { m.ph = ph; m.t = 0; phoneFx(ph); }
function introUpdate(dt) {
  const m = story.mg; if (!m || !m.intro) return;
  const C = CUTS[m.kind];
  m.t += dt; m.all += dt;
  if (story.fadeDir > 0) { story.fade = Math.min(1, story.fade + dt * 2.2); if (story.fade >= 1) { const cb = story.fadeCb; story.fadeCb = null; story.fadeDir = 0; if (cb) cb(); } }
  else if (story.fadeDir < 0) { story.fade = Math.max(0, story.fade - dt * 1.6); if (story.fade <= 0) story.fadeDir = 0; }
  if (story.mg !== m) return;
  tickDialog(dt);
  setUseEdge(false); // ENTER does nothing here
  const talk = () => { next(m, 'talk'); m.li = 0; m.lt = 0; say(C.lines(), () => next(m, 'hang'), { auto: true }); };
  if (m.ph === 'in') { if (m.t >= T_IN) next(m, C.ring ? 'ring' : 'pick'); }
  else if (m.ph === 'ring') { if (m.t >= T_RING) next(m, 'pick'); }
  else if (m.ph === 'pick') { if (m.t >= T_PICK) { if (C.dial) next(m, 'dial'); else talk(); } }
  else if (m.ph === 'dial') { if (m.t >= (RM ? 0.8 : DIGITS.length * T_DIGIT)) next(m, 'wait'); }
  else if (m.ph === 'wait') { if (m.t >= T_DIAL_WAIT) talk(); }
  else if (m.ph === 'talk' && dlg.open) { // the bubbles move on by themselves
    if (dlg.i !== m.li) { m.li = dlg.i; m.lt = 0; }
    m.lt += dt;
    // a recorded line lasts as long as its recording (plus DIALOG.pause); the others (Santa's mumble) as before
    const rec = recordedLength(dlg.lines, m.li);
    if (m.lt >= (rec != null ? rec + DIALOG.pause : lineDur(m.kind, m.li) + LINE_GAP) && dlg.shown >= dlg.full.length) advance(true);
  }
  else if (m.ph === 'hang') { if (m.t >= T_HANG) next(m, 'hold'); }
  else if (m.ph === 'hold') { if (m.t >= T_HOLD && story.fadeDir === 0) { next(m, 'out'); story.fadeDir = 1; story.fadeCb = C.end; } }
}

/* ---------- drawing ---------- */
function introRender() {
  const m = story.mg; if (!m || !m.intro) return;
  view.cx = 0; view.cy = 0; // the speech bubbles point at screen positions (introAnchor)
  const { S, ox, oy } = stageGeo();
  // the offscreen canvas covers the whole view at 1:1; the stage's origin sits at whole pixels (OX, OY) in it
  const OX = Math.ceil(ox / S) + 1, OY = Math.ceil(oy / S) + 1, OW = Math.ceil(VW / S) + 3, OH = Math.ceil(VH / S) + 3;
  if (OFF.width !== OW || OFF.height !== OH) { OFF.width = OW; OFF.height = OH; }
  G.imageSmoothingEnabled = false; G.globalAlpha = 1; G.setTransform(1, 0, 0, 1, 0, 0);
  const F = (x, y, w, h, c) => { G.fillStyle = c; G.fillRect(x, y, w, h); };
  const X = x => OX + x, Y = y => OY + y;
  const R_ = (x, y, w, h, c) => F(X(x), Y(y), w, h, c);
  const spr = (s, x, y) => G.drawImage(s, X(x) - s.pad, Y(y) - s.pad);

  // the wall (dark: it is night outside), its stripes, the panelling, the desk: these reach the view's edges
  F(0, 0, OW, OH, '#3a3350');
  for (let x = (OX % 6) - 6; x < OW; x += 6) F(x, 0, 1, Y(WAIN_Y), '#41395a');
  F(0, Y(WAIN_Y), OW, 2, '#2c2640'); F(0, Y(WAIN_Y + 2), OW, DESK_Y - WAIN_Y - 2, '#322b46');
  for (let x = (OX % 16) - 16; x < OW; x += 16) { F(x + 2, Y(WAIN_Y + 3), 12, 6, '#2c2640'); F(x + 2, Y(WAIN_Y + 3), 12, 1, '#3d3556'); }
  F(0, Y(DESK_Y) - 1, OW, 1, INK);
  F(0, Y(DESK_Y), OW, 4, '#c19478'); F(0, Y(DESK_Y), OW, 1, '#d3ac90');
  F(0, Y(DESK_Y + 4), OW, OH - Y(DESK_Y + 4), '#8a6150'); F(0, Y(DESK_Y + 4), OW, 1, '#6a4a40');
  for (let x = (OX % 52) - 52; x < OW; x += 52) { F(x + 4, Y(DESK_Y + 9), 44, 12, '#7a5446'); F(x + 4, Y(DESK_Y + 9), 44, 1, '#6a4a40'); F(x + 24, Y(DESK_Y + 14), 4, 2, '#d3ac90'); }

  const now = performance.now() / 1000, dt = lastT ? Math.min(0.05, now - lastT) : 0; lastT = now;
  drawWindow(m, R_, OX, OY, dt);
  spr(lang === 'de' ? CAL_SPR.de : CAL_SPR.en, CAL.x, CAL.y);
  spr(DESK_LAMP, LAMP.x, LAMP.y);

  // the mug and its steam
  spr(MUG_SPR, MUG.x, MUG.y);
  if (!RM) for (let i = 0; i < 2; i++) { const k = (m.all * 0.6 + i * 0.5) % 1, sx = MUG.x + 3 + i * 4 + Math.round(Math.sin((m.all + i) * 3) * 1); G.globalAlpha = 0.5 * (1 - k); R_(sx, MUG.y - 2 - Math.round(k * 7), 1, 2, '#e3ebf6'); G.globalAlpha = 1; }

  // the phone: it shakes while it rings
  const ring = ringing(m), jig = ring && !RM ? (Math.floor(m.all * 32) % 2 ? 1 : -1) : 0;
  const hp = receiverPos(m), hop = ring && !RM && Math.floor(m.all * 22) % 2 ? -1 : 0;
  if (hp.a > 0) { const lift = Math.min(1, Math.max(0, (REST.y - hp.y) / 6)); G.globalAlpha = 0.25 * lift; R_(Math.round(hp.x) - 4, DESK_Y + 1, 9, 1, INK); R_(Math.round(hp.x) - 2, DESK_Y + 2, 5, 1, INK); G.globalAlpha = 1; } // its shadow on the desk
  spr(PHONE, BASE.x + jig, BASE.y);
  drawCord(m, R_, BASE.x + jig, hp, hop);
  if (m.ph === 'dial') drawDial(R_, dialTurn(m));
  drawReceiver(hp, jig, hop, X, Y, spr);
  if (ring && Math.floor(m.all / 0.16) % 2 === 0) drawRingMarks(R_);
  PL.drawLight(G, OX, OY, OW, OH, m.all, dt); // (Dec 16) the night room's light: the moon through the window, the desk lamp, the garland

  // onto the screen, scaled up (whole pixels of the stage land on the stage's place)
  const sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
  ctx.drawImage(OFF, ox - OX * S, oy - OY * S, OW * S, OH * S);
  ctx.imageSmoothingEnabled = sm;
  if (story.fade > 0) { ctx.globalAlpha = Math.min(1, story.fade); tgR(0, 0, VW, VH, INK); ctx.globalAlpha = 1; }
}

/* the window: (Dec 16) the night forest behind the house with its snow and mist (PL: scenes/cutscenes/phone-light.js), the frame,
   the window cross, the sill, a fir garland with little lights (they glow: PL's light) */
function drawWindow(m, R_, OX, OY, dt) {
  const { x, y, w, h } = WIN, iw = w - 4, ih = h - 4;
  R_(x - 1, y - 1, w + 2, h + 2, INK);
  R_(x, y, w, h, '#8a6150'); R_(x, y, w, 1, '#a8795f');
  PL.drawWindow(G, OX, OY, dt);
  // the window cross and the sill
  R_(x + w / 2 - 1, y + 2, 2, ih, '#8a6150'); R_(x + 2, y + h / 2 - 1, iw, 2, '#8a6150'); R_(x + w / 2 - 1, y + 2, 1, ih, '#a8795f');
  R_(x - 2, y + h, w + 4, 1, INK); R_(x - 2, y + h + 1, w + 4, 1, '#c19478'); R_(x - 2, y + h + 2, w + 4, 1, '#6a4a40');
  // the garland with little lights
  R_(x - 2, y - 2, w + 4, 2, '#2f4d45'); for (let i = 0; i < w + 4; i += 2) R_(x - 2 + i, y - 2 + (i % 4 ? 1 : 0), 1, 1, '#3e6e58');
  const LC = ['#e8707c', '#f7dd8c', '#8cc4ea'];
  for (let i = 0; i < 5; i++) { const on = RM || (Math.floor(m.all * 2) + i) % 3 !== 0; R_(x + i * 5, y - 1, 1, 1, on ? LC[i % 3] : '#2f4d45'); }
}

/* the outro's dial, turning: its face drawn again over the phone with the finger holes moved round */
function drawDial(R_, turn) {
  const cx = BASE.x + 20, cy = BASE.y + 13;
  for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) if (Math.hypot(x, y) <= 4.7) R_(cx + x, cy + y, 1, 1, '#f8ead6');
  for (let i = 0; i < 10; i++) { const a = (-120 + i * 27) * Math.PI / 180 + turn; R_(Math.round(cx + Math.cos(a) * 3.6), Math.round(cy + Math.sin(a) * 3.6), 1, 1, '#6a3a40'); }
  R_(cx - 1, cy - 1, 3, 3, '#e3ad9c'); R_(cx, cy, 1, 1, '#ffffff');
}
/* the receiver: lying, upright or turning in between */
function drawReceiver(hp, jig, hop, X, Y, spr) {
  if (hp.a <= 0) { spr(RECEIVER, Math.round(hp.x - RL / 2) + jig, Math.round(hp.y - 4.5) + hop); return; }
  if (hp.a >= 1) { spr(RECEIVER_UP, Math.round(hp.x - 4.5), Math.round(hp.y - RL / 2)); return; }
  G.save(); G.translate(Math.round(X(hp.x)), Math.round(Y(hp.y))); G.rotate(hp.a * Math.PI / 2);
  G.drawImage(RECEIVER, -(RL / 2 + RECEIVER.pad), -(4.5 + RECEIVER.pad));
  G.restore();
}
/* the curly cord: from the right of the base to the mouth piece, sagging towards the desk */
function drawCord(m, R_, bx, hp, hop) {
  const a = { x: bx + 37, y: BASE.y + 17 };
  const t = hp.a * Math.PI / 2, lx = RL / 2 - 2, ly = 2; // the mouth piece, from the receiver's centre, turned with it
  const b = { x: hp.x + lx * Math.cos(t) - ly * Math.sin(t), y: hp.y + (hp.a <= 0 ? hop : 0) + lx * Math.sin(t) + ly * Math.cos(t) };
  const sway = hp.a > 0 && !RM ? Math.sin(m.all * 2.2) * 1.5 : 0;
  const c = { x: Math.max(a.x, b.x) + 4 + sway, y: Math.min(DESK_Y + 1, Math.max(a.y, b.y) + 7) };
  const at = q => { const r1 = 1 - q; return { x: r1 * r1 * a.x + 2 * r1 * q * c.x + q * q * b.x, y: r1 * r1 * a.y + 2 * r1 * q * c.y + q * q * b.y }; };
  const N = Math.ceil((Math.hypot(c.x - a.x, c.y - a.y) + Math.hypot(b.x - c.x, b.y - c.y)) * 1.6);
  let last = '';
  for (let i = 0; i <= N; i++) {
    const P = at(i / N), x = Math.round(P.x), y = Math.round(P.y), k = x + ',' + y; if (k === last) continue; last = k;
    const coil = (x + y) % 3 === 0; // the curls of the cord: a lighter pixel now and then, the next one set off by one
    R_(x, y, 1, 1, '#6a3a40'); if (coil) R_(x + 1, y, 1, 1, '#b0545c');
  }
}

/* the bell's "sound waves": two little arcs on each side of the phone */
function drawRingMarks(R_) {
  const y = BASE.y + 1, c = '#f7dd8c';
  const arc = (x, d, n) => { R_(x, y - n, 1, 1, c); R_(x + d, y - n + 1, 1, 2 * n - 1, c); R_(x, y + n, 1, 1, c); };
  arc(BASE.x - 2, -1, 2); arc(BASE.x - 6, -1, 4);
  arc(BASE.x + 41, 1, 2); arc(BASE.x + 44, 1, 4);
}

/* the speech bubbles of the call: over the phone, their dots pointing at the floating receiver's ear piece; on a tall view
   (an upright phone) the bubble sits right above the picture, on a wide one at the top of the view */
function introAnchor() {
  const { S, ox, oy } = stageGeo();
  return { x: ox + (FLOAT.x - 6) * S, y: oy + (FLOAT.y - RL / 2 - 2) * S + 30, bx: ox + 50 * S };
}

SCENES.intro.concat(SCENES.outro).forEach(l => { l.at = introAnchor; }); // the bubbles of the calls point up at the receiver

registerMinigame({ key: 'intro', update: introUpdate, render: introRender, pad: () => 'none', cutscene: true, audio: 'intro' });

/* Play starts the intro (the first time on this page) */
const SKIP = /(^|[#&])nointro\b/.test(location.hash) || (navigator.webdriver && !/(^|[#&])intro\b/.test(location.hash));
onGameStart(() => { if (!SKIP && !story.introDone && story.stage === 0) startIntro(); });
/* the outro: played after the studio (scenes/studio/daw.js), except in automated tests (unless #outro) and with #nooutro */
const outroOn = () => !(/(^|[#&])nooutro\b/.test(location.hash) || (navigator.webdriver && !/(^|[#&])outro\b/.test(location.hash)));

export { introAnchor, outroOn, startIntro, startOutro };
