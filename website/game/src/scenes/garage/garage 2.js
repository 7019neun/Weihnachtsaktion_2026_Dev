/* After the ending: the Garagekey, the small garage room, the key in the hammock, the car key. */
import { $, T, ctx } from '../../engine/canvas.js';
import { px, r, sprite } from '../../engine/gfx.js';
import { kfLogoSmall } from '../../sprites/logo.js';
import { I, MH, MW, addEnt, beginMap, endMap, fill, ground, hs, interact, solid } from '../../engine/tilemap.js';
import { NOTE_COL } from '../garden/sprites.js';
import { tr } from '../../engine/i18n.js';
import { PROMPT } from '../../data/texts.js';
import { BUILD, story } from '../../game/state.js';
import { thinkShow, toast } from '../../game/hud.js';
import { tone } from '../../engine/audio/synth.js';
import { p, parts } from '../../game/player.js';
import { changeMap } from '../../game/world.js';
import { SPAWN } from '../../game/places.js';
import { clack } from '../../engine/audio/sounds.js';
import { rcStart } from '../race/race.js';
import { openArcade } from './arcade.js';

/* ==========================================================================================
   AFTER THE ENDING: the Garagekey, the small garage and the old arcade machine inside it.
   - After the main game (stage 12) lying in the hammock turns up the Garagekey (story.garageKey).
   - The key opens the SMALL garage (GARAGE1, the right one of the two) on the sidewalk.
   - Inside stands an old arcade machine. Using it opens the arcade screen (#arcov).
     Games plug into ARCADE_GAMES (see the bottom of this file); until there are any it says "coming soon".
   ========================================================================================== */

const GAR_DOOR = { x: 4 * T + 76 + 10 + 20, y: 38 * T + 6 }; // in front of the small garage door, on the sidewalk
const GAR_OUT = { x: GAR_DOOR.x, y: 38 * T + 9, dir: 'd' };
const GAR_IN = { x: 7 * T, y: 8 * T + 6, dir: 'u' }; // a step inside, so the Leave prompt does not show straight away

/* ---------- sprites ---------- */
const KEY_SPR = sprite(10, 5, g => { // a little brass key, bow on the left
  r(g, 0, 0, 4, 5, '#e6b44a'); r(g, 1, 1, 2, 3, '#7d5545'); r(g, 0, 0, 4, 1, '#f7dd8c');
  r(g, 4, 2, 6, 1, '#e6b44a'); r(g, 4, 1, 6, 1, '#f7dd8c'); r(g, 7, 3, 1, 2, '#e6b44a'); r(g, 9, 3, 1, 2, '#e6b44a');
});
const ARCADE_SPR = sprite(30, 50, g => { // the cabinet, seen from the front
  r(g, 0, 8, 30, 42, '#2b2a4a'); r(g, 2, 8, 26, 42, '#3a3966'); r(g, 0, 8, 2, 42, '#1f1e38'); r(g, 28, 8, 2, 42, '#1f1e38');
  r(g, 1, 0, 28, 11, '#c4565f'); r(g, 1, 0, 28, 1, '#e8707c'); r(g, 1, 10, 28, 1, '#8f3a44');                  // marquee
  kfLogoSmall(g, 7, 1, '#fff6e6'); // 16 px wide, centred on the 28-px marquee                                                                                 // the Klangerfinder mark
  g.translate(0, 4); // the rest as before, 4 px lower
  r(g, 4, 9, 22, 16, '#11101c'); r(g, 5, 10, 20, 14, '#1b3a4a');                                                // screen (lit in .after)
  r(g, 2, 26, 26, 6, '#4b4a7a'); r(g, 2, 26, 26, 1, '#6a6a9e');                                                  // control panel
  r(g, 7, 27, 2, 3, '#1b1a2a'); r(g, 6, 26, 4, 2, '#e8707c');                                                    // joystick
  r(g, 15, 28, 3, 2, '#f0d98a'); r(g, 20, 28, 3, 2, '#7ec8ff');                                                  // buttons
  r(g, 9, 35, 12, 7, '#1f1e38'); r(g, 13, 37, 4, 1, '#f0d98a'); r(g, 13, 39, 4, 1, '#f0d98a');                  // coin door
  r(g, 0, 44, 30, 2, '#1b1a2a');
  g.translate(0, -4);
});
const WORKBENCH = sprite(44, 26, g => {
  r(g, 0, 8, 44, 4, '#a8795f'); r(g, 0, 8, 44, 1, '#c19478'); r(g, 0, 11, 44, 1, '#7d5545');
  r(g, 2, 12, 3, 14, '#7d5545'); r(g, 39, 12, 3, 14, '#7d5545'); r(g, 2, 20, 40, 2, '#7d5545');
  r(g, 4, 1, 10, 7, '#c4565f'); r(g, 4, 1, 10, 1, '#e8707c'); r(g, 7, 0, 4, 1, '#3b2a30');                    // red toolbox
  r(g, 30, 3, 8, 5, '#6a6a7e'); r(g, 32, 1, 4, 2, '#8a8aa0'); r(g, 36, 5, 4, 1, '#4b4857');                    // vise
  r(g, 18, 6, 9, 2, '#f0d98a'); r(g, 25, 5, 2, 1, '#8a6150');                                                    // a pencil and a plank
  r(g, 8, 22, 12, 4, '#4f6a8a'); r(g, 8, 22, 12, 1, '#6a8ab0');                                                  // box under the bench
});
const PEGBOARD = sprite(44, 22, g => {
  r(g, 0, 0, 44, 22, '#c19478'); for (let y = 2; y < 22; y += 4) for (let x = 2; x < 44; x += 4) px(g, x, y, '#a8795f');
  r(g, 4, 3, 2, 12, '#6a6a7e'); r(g, 3, 3, 4, 3, '#8a8aa0');                                                     // hammer
  r(g, 11, 4, 1, 12, '#6a6a7e'); r(g, 10, 13, 3, 4, '#e6b44a');                                                  // screwdriver
  r(g, 17, 6, 8, 8, '#4b4857'); r(g, 18, 7, 6, 6, '#c19478');                                                    // coil of cable
  r(g, 29, 4, 2, 10, '#8a8aa0'); r(g, 28, 4, 4, 2, '#6a6a7e');                                                   // wrench
  r(g, 35, 3, 6, 14, '#5f9c80'); r(g, 35, 3, 6, 1, '#79b08e'); r(g, 37, 6, 2, 1, '#2b2a4a');                    // a green saw handle
});
const GSHELF = sprite(28, 34, g => {
  r(g, 0, 0, 2, 34, '#7d5545'); r(g, 26, 0, 2, 34, '#7d5545');
  [8, 20, 32].forEach(y => { r(g, 0, y, 28, 2, '#a8795f'); });
  [[3, '#e8707c'], [10, '#7ec8ff'], [17, '#f0d98a']].forEach(([x, c]) => { r(g, x, 2, 6, 6, c); r(g, x, 2, 6, 1, '#fff6e6'); r(g, x + 1, 4, 4, 2, '#3a2a3c'); }); // paint tins
  r(g, 3, 13, 20, 7, '#c9a27a'); r(g, 3, 13, 20, 1, '#e0bf96'); r(g, 11, 15, 5, 2, '#7d5545');                  // cardboard box
  r(g, 4, 25, 6, 7, '#5f9c80'); r(g, 13, 26, 10, 6, '#d4333f'); r(g, 13, 26, 10, 1, '#fff6e6');                // boxes of Christmas baubles
});
const TYRES = sprite(20, 22, g => { for (let i = 0; i < 4; i++) { const y = 16 - i * 5; r(g, 2, y, 16, 6, '#3a394a'); r(g, 0, y + 1, 20, 4, '#3a394a'); r(g, 2, y, 16, 1, '#6a6980'); r(g, 0, y + 1, 2, 1, '#5a5970'); r(g, 18, y + 1, 2, 1, '#5a5970'); r(g, 5, y + 2, 10, 2, '#1b1a2a'); r(g, 7, y + 2, 6, 1, '#8a8aa0'); } }); // a stack of winter tyres
const SLED = sprite(30, 12, g => { r(g, 2, 2, 26, 4, '#c4565f'); r(g, 2, 2, 26, 1, '#e8707c'); r(g, 4, 6, 2, 4, '#7d5545'); r(g, 24, 6, 2, 4, '#7d5545'); r(g, 0, 10, 30, 2, '#8a8aa0'); r(g, 28, 7, 2, 3, '#8a8aa0'); });
const LIGHTS = sprite(MW_GAR(), 6, g => { const W = MW_GAR(); for (let x = 0; x < W; x++) px(g, x, 1 + Math.round(Math.sin(x / 8) * 1.5) + 1, '#3b2a30'); for (let x = 4; x < W; x += 9) r(g, x, 3 + Math.round(Math.sin(x / 8) * 1.5), 2, 2, NOTE_COL[(x / 9 | 0) % 7]); });
function MW_GAR() { return 14 * T; }
const GWIN = sprite(26, 18, g => { r(g, 0, 0, 26, 18, '#7d5545'); r(g, 2, 2, 22, 14, '#263a5c'); r(g, 12, 2, 2, 14, '#7d5545'); r(g, 2, 8, 22, 2, '#7d5545'); px(g, 5, 4, '#ffffff'); px(g, 18, 12, '#ffffff'); px(g, 8, 13, '#e4ebf5'); r(g, 2, 14, 22, 2, '#e4ebf5'); });

/* ---------- the garage room ---------- */
function buildGarage() {
  beginMap(14, 11);
  fill(0, 0, 14, 11, 28); fill(0, 0, 14, 4, 29); fill(0, 10, 14, 1, 29); fill(0, 4, 1, 6, 29); fill(13, 4, 1, 6, 29);
  fill(6, 10, 2, 1, 28); // the doorway at the bottom
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) if (ground[I(tx, ty)] === 29) hs[I(tx, ty)] = Infinity;
  addEnt(LIGHTS, 0, 4, 10, 'wall');
  addEnt(GWIN, 2 * T + 2, 20, 38, 'wall');
  addEnt(PEGBOARD, 4 * T + 6, 22, 44, 'wall');
  // the arcade machine against the back wall: its screen flickers through a little attract loop
  const cab = addEnt(ARCADE_SPR, 8 * T + 4, 4 * T - 34, 5 * T + 4, 'soft', 8 * T + 19); solid(8, 4, 2, 1, Infinity);
  cab.after = (cx, cy) => {
    const sx = Math.round(cab.x - cx) + 1 + 5, sy = Math.round(cab.top - cy) + 1 + 14, t = story.t;
    ctx.fillStyle = '#123040'; ctx.fillRect(sx, sy, 20, 14);
    for (let i = 0; i < 7; i++) { const h = 2 + Math.round((Math.sin(t * 3 + i * 0.9) * 0.5 + 0.5) * 7); ctx.fillStyle = NOTE_COL[i]; ctx.fillRect(sx + 2 + i * 2 + (i > 3 ? 1 : 0), sy + 12 - h, 1, h); }
    if (Math.floor(t * 2) % 2) { ctx.fillStyle = '#fff6e6'; ctx.fillRect(sx + 4, sy + 2, 12, 1); }
    ctx.fillStyle = 'rgba(126,200,255,0.10)'; ctx.fillRect(sx - 3, sy + 14, 26, 6); // glow on the control panel
  };
  addEnt(WORKBENCH, 2 * T, 6 * T - 26, 6 * T, 'soft'); solid(2, 5, 3, 1, Infinity);
  addEnt(GSHELF, 11 * T, 5 * T - 34 + 6, 5 * T + 6, 'soft'); solid(11, 4, 2, 1, Infinity);
  addEnt(TYRES, 11 * T + 4, 8 * T - 22, 8 * T, 'soft'); hs[I(11, 7)] = Infinity; hs[I(12, 7)] = Infinity;
  addEnt(SLED, 2 * T, 9 * T - 12, 9 * T, 'soft'); solid(2, 8, 2, 1, Infinity);
  interact.push({ id: 'arcade', x: 8 * T + 19, y: 5 * T + 10, r: 22 });
  interact.push({ id: 'garexit', x: 7 * T, y: 10 * T + 2, r: 24 });
  return endMap('garage', GAR_IN);
}
BUILD.garage = buildGarage;
SPAWN.garage = GAR_IN;
Object.assign(PROMPT, {
  garage: { en: 'Open garage', de: 'Garage öffnen' }, garageL: { en: 'Try the door', de: 'Tür probieren' },
  arcade: { en: 'Play', de: 'Spielen' }, enyaq: { en: 'Drive', de: 'Losfahren' }, garexit: { en: 'Leave', de: 'Verlassen' }
});

/* ---------- the key in the hammock ---------- */
story.garageKey = false;
// the car key, stuck between the slats of the bench (after the ending; no hint points to it)
const CARKEY_SPR = sprite(10, 6, g => { r(g, 0, 0, 5, 6, '#2b2a3a'); r(g, 0, 0, 5, 1, '#4b4a5e'); r(g, 1, 2, 3, 2, '#e8707c'); r(g, 5, 2, 5, 2, '#c7c3d3'); r(g, 5, 2, 5, 1, '#ecebf2'); r(g, 8, 4, 1, 1, '#c7c3d3'); });
function benchKeyTick() {
  const R = p.rest; if (!R || R.kind !== 'bench' || R.keyDone || story.carKey || story.stage < 12 || R.t < 1.4) return;
  R.keyDone = true; story.carKey = true; invSync();
  thinkShow({ en: 'Hm? Something is stuck between the slats... A car key!', de: 'Hm? Da klemmt was zwischen den Latten... Ein Autoschlüssel!' }, 3.2);
  parts.push({ x: p.x + 2, y: p.y - 20, vx: 0, vy: -10, life: 2.2, max: 2.2, spr: CARKEY_SPR, g: 0 });
  [0, 0.1, 0.2, 0.34].forEach((d, i) => tone([587.33, 739.99, 880, 1174.66][i], 0.18, 'triangle', 0.05, d));
  setTimeout(() => toast(tr({ en: 'You found the car key!', de: 'Du hast den Autoschlüssel gefunden!' }), 3.5), 900);
}
function hamKeyTick() {
  benchKeyTick();
  const R = p.rest; if (!R || R.kind !== 'hammock' || R.keyDone || story.garageKey || story.stage < 12 || R.t < 1.4) return;
  R.keyDone = true; story.garageKey = true; invSync();
  thinkShow({ en: 'Hm? Something is poking me in the back... A key!', de: 'Hm? Irgendwas pikst mich in den Rücken... Ein Schlüssel!' }, 3.2);
  parts.push({ x: p.x + 2, y: p.y - 22, vx: 0, vy: -10, life: 2.2, max: 2.2, spr: KEY_SPR, g: 0 });
  [0, 0.1, 0.2, 0.34].forEach((d, i) => tone([659.25, 783.99, 987.77, 1318.5][i], 0.18, 'triangle', 0.05, d));
  setTimeout(() => toast(tr({ en: 'You found the Garagekey!', de: 'Du hast den Garagekey gefunden!' }), 3.5), 900);
}
function invSync() {
  const el = $('inv'); if (el) el.hidden = !story.garageKey;
  const c = $('invk'); if (c && !c.dataset.drawn) { const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(KEY_SPR, 0, 0); c.dataset.drawn = '1'; }
  const e2 = $('inv2'); if (e2) e2.hidden = !story.carKey;
  const c2 = $('invc'); if (c2 && !c2.dataset.drawn) { const g = c2.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(CARKEY_SPR, 0, 0); c2.dataset.drawn = '1'; }
}

/* ---------- using things ---------- */
function garageUse(it) {
  const id = it.id;
  if (id === 'garage') {
    if (!story.garageKey) { thinkShow({ en: 'Locked. The key must be around here somewhere...', de: 'Abgeschlossen. Der Schlüssel muss hier irgendwo sein...' }, 3); tone(196, 0.08, 'square', 0.03); tone(185, 0.1, 'square', 0.03, 0.09); return true; }
    if (!story.garageOpened) { story.garageOpened = true; tone(523.25, 0.08, 'triangle', 0.04); tone(784, 0.14, 'triangle', 0.04, 0.08); }
    clack(0, 0.08); changeMap('garage', GAR_IN); return true;
  }
  if (id === 'garexit') { changeMap('garden', GAR_OUT); return true; }
  if (id === 'arcade') { openArcade(); return true; }
  if (id === 'enyaq') { // replay the drive: unlock beep, door, then the race (stage stays 12, see startHomeCut)
    tone(1318.5, 0.07, 'square', 0.025); tone(1318.5, 0.07, 'square', 0.025, 0.14); clack(0.3, 0.08);
    story.fadeDir = 1; story.fadeCb = () => { story.mg = null; rcStart(); }; return true;
  }
  return false;
}
function garagePromptId(near) { return near.id === 'garage' ? (story.garageKey ? 'garage' : 'garageL') : near.id; }

export { garagePromptId, garageUse, hamKeyTick, invSync };
