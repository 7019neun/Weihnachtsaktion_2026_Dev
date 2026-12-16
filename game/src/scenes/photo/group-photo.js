/* (Dec 16) group_photo: the team in one picture (only the characters with names: no trumpeter, no visitors, not the player), standing close together in the snow in front of Nico's house and looking
   into the camera, the hens, the cats and the forest's bird with them. Only in the developer menu for now (debug/dev-menu.js).
   A cutscene (game/core/MinigameScene.js, key 'group_photo'): the camera's flash, then the photo with its caption, like a print
   with a white border. ENTER (or a tap) ends it: back to the garden (onDone).
   The stage is 320 x 180 game pixels, centred in the view; the people are the game's own characters (game/objects/NPC.js) with
   their sprite sets (sprites/team.js: the drawn ones, Valentin from his palette), all facing the
   camera, Alec with his trumpet. */
import { VH, VW, ctx } from '../../engine/canvas.js';
import { INK } from '../../engine/palette.js';
import { RM, lang } from '../../engine/i18n.js';
import { arcText, arcTextW } from '../../engine/font3x5.js';
import { setUseEdge, useEdge } from '../../engine/input.js';
import { setQSig, story } from '../../game/state.js';
import { registerMinigame } from '../../game/minigames.js';
import { view } from '../../game/draw.js';
import { NPC } from '../../game/objects/NPC.js';
import { mkPal } from '../../sprites/player.js';
import { teamFrames, teamHolds } from '../../sprites/team.js';
import { XMAS_HALF } from '../../sprites/trees.js';
import { HEN } from '../../sprites/story.js';
import { CAT_DARK, CAT_LIGHT, GIFT1, GIFT2, GIFT3, HOUSE_BASE_Y, OFFICE, SNOWMAN } from '../garden/sprites.js';
import { BIRD } from '../forest/sprites.js';
import { TEAM } from '../office/map.js';
import { clack, tick } from '../../engine/audio/sounds.js';

const SW = 320, SH = 180;                                   // the stage
const FRAME = { x: 18, y: 3, w: 284, h: 174 };             // the print: its white border
const PIC = { x: 25, y: 10, w: 270, h: 136 };              // the picture inside it (the caption below)
const GROUND = 92;                                          // where the house stands on the snow (picture y)
const FLASH_AT = 0.45;                                      // when the camera goes off (s)

/* ---------- the cast: who stands where (picture x of the feet; back row first) ---------- */
const PLAIN = mkPal({});                                    // for the drawn ones: their palette only fills views nobody drew
const pal = name => { const t = TEAM.find(o => o.name === name); return t ? t.pal : PLAIN; };
const ROWS = [
  { y: 106, gap: 14, who: ['florian', 'valentin', 'dome', 'swobi', 'joel', 'jonathan'] },
  { y: 118, gap: 15, who: ['alec', 'marion', 'ari', 'nico', 'fabio'] }
];
const MID = PIC.w / 2;
let CAST = null;
function cast() {
  if (CAST) return CAST;
  CAST = [];
  for (const R of ROWS) R.who.forEach((who, i) => {
    const x = Math.round(MID + (i - (R.who.length - 1) / 2) * R.gap), y = R.y;
    CAST.push(new NPC({ team: who, x, y, dir: 'd', sit: false, set: teamFrames(who, pal(who)), holds: teamHolds(who) }));
  });
  return CAST;
}
/* the animals and the things round the group: [sprite, picture x, y of its foot] (the hens peck now and then) */
const HENS = [{ x: 76, y: 126, d: 'r', ph: 0 }, { x: 88, y: 131, d: 'r', ph: 1.7 }, { x: 182, y: 129, d: 'l', ph: 0.6 }, { x: 194, y: 125, d: 'l', ph: 2.4 }];

/* ---------- start, update, end ---------- */
let onDone = null;
function startGroupPhoto(done) {
  onDone = done || null;
  story.mg = { group_photo: true, t: 0, flashed: false, flakes: null, out: false };
  story.fade = 1; story.fadeDir = -1; setQSig('#');
}
function photoUpdate(dt) {
  const m = story.mg; if (!m || !m.group_photo) return;
  m.t += dt;
  // the fade (the walking scenes' update does this, game/update.js; a cutscene keeps its own)
  if (story.fadeDir > 0) { story.fade = Math.min(1, story.fade + dt * 4.5); if (story.fade >= 1) { const cb = story.fadeCb; story.fadeCb = null; story.fadeDir = -1; if (cb) cb(); } }
  else if (story.fadeDir < 0) { story.fade = Math.max(0, story.fade - dt * 4.5); if (story.fade <= 0) story.fadeDir = 0; }
  if (!m.flashed && m.t >= FLASH_AT) { m.flashed = true; clack(0, 0.09); tick(0.07, 0.05); } // the shutter
  for (const n of cast()) n.update(dt);
  if (useEdge) { setUseEdge(false); if (m.t > FLASH_AT + 0.4 && !m.out) endGroupPhoto(); }
}
function endGroupPhoto() {
  const m = story.mg; if (m) m.out = true;
  story.fadeDir = 1; story.fadeCb = () => { story.mg = null; setQSig('#'); if (onDone) onDone(); story.fade = 1; story.fadeDir = -1; };
}

/* ---------- the picture ---------- */
const box = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
function photoRender() {
  const m = story.mg; if (!m || !m.group_photo) return;
  view.cx = 0; view.cy = 0;
  const ox = Math.round((VW - SW) / 2), oy = Math.round((VH - SH) / 2), px0 = ox + PIC.x, py0 = oy + PIC.y;
  box(0, 0, VW, VH, '#2b2438');                                                    // the table the print lies on
  for (let y = (oy % 8) - 8; y < VH; y += 8) box(0, y, VW, 1, '#2f2840');
  box(ox + FRAME.x + 2, oy + FRAME.y + 2, FRAME.w, FRAME.h, 'rgba(0,0,0,.35)');    // the print's shadow
  box(ox + FRAME.x, oy + FRAME.y, FRAME.w, FRAME.h, '#f7f3ea');                    // the white border
  box(ox + FRAME.x, oy + FRAME.y + FRAME.h - 1, FRAME.w, 1, '#ddd6c6');

  ctx.save(); ctx.beginPath(); ctx.rect(px0, py0, PIC.w, PIC.h); ctx.clip();
  // the sky, the house, the snow
  const sky = ctx.createLinearGradient(0, py0, 0, py0 + GROUND); sky.addColorStop(0, '#9fbfe0'); sky.addColorStop(1, '#dce8f4');
  ctx.fillStyle = sky; ctx.fillRect(px0, py0, PIC.w, GROUND);
  const hx = px0 + Math.round(MID - 132), hy = py0 + GROUND - HOUSE_BASE_Y;       // the door (x 132 in the house) behind the middle
  ctx.drawImage(OFFICE, hx - (OFFICE.pad || 0), hy - (OFFICE.pad || 0));
  box(px0, py0 + GROUND, PIC.w, PIC.h - GROUND, '#eef3f9');
  for (let i = 0; i < 7; i++) box(px0 + ((i * 53) % PIC.w) - 10, py0 + GROUND + 6 + ((i * 17) % 34), 34 + (i % 3) * 10, 1, '#dbe5f1'); // drifts
  box(px0, py0 + GROUND, PIC.w, 1, '#d2dcea');
  // two decorated trees, the snowman with the bird on his head, presents in the snow
  const tree = (x, base, flip) => { const t = XMAS_HALF, s = flip ? t.flip : t.spr; ctx.drawImage(s, px0 + x - Math.round(t.w / 2), py0 + base - t.h); };
  tree(26, 112, false); tree(PIC.w - 26, 112, true);
  const at = (s, x, base) => ctx.drawImage(s, px0 + x - Math.round(s.width / 2), py0 + base - s.height + (s.pad || 0));
  at(SNOWMAN, PIC.w - 60, 114);
  { const b = BIRD.l[Math.floor(m.t * 1.3) % 5 === 0 ? 'sing' : 'stand']; at(b, PIC.w - 59, 114 - SNOWMAN.height + 3); }
  // the people, back to front, all looking into the camera
  const people = cast().slice().sort((a, b) => a.y - b.y);
  for (const n of people) n.draw(-px0, -py0);
  // in front of them: the cats, the hens, the presents
  at(CAT_LIGHT.r.sit[Math.floor(m.t * 0.7) % 2], 60, 131); at(CAT_DARK.l.sit[Math.floor(m.t * 0.6 + 1) % 2], PIC.w - 62, 131);
  for (const h of HENS) at(HEN[h.d][!RM && (m.t + h.ph) % 3.2 > 2.8 ? 1 : 0], h.x, h.y);
  at(GIFT2, MID - 30, 130); at(GIFT1, MID - 19, 132); at(GIFT3, MID + 31, 131);
  snow(m, px0, py0);
  ctx.restore();

  // the caption on the border
  const cap = lang === 'de' ? 'FROHE WEIHNACHTEN 2026' : 'MERRY CHRISTMAS 2026', sub = 'KLANGERFINDER';
  const cy = oy + PIC.y + PIC.h + 8;
  arcText(ctx, cap, ox + SW / 2 - Math.round(arcTextW(cap) / 2), cy, '#4a3f55');
  arcText(ctx, sub, ox + SW / 2 - Math.round(arcTextW(sub) / 2), cy + 9, '#a39a8c');

  // the flash: white, fading out
  if (m.t >= FLASH_AT && !RM) { const k = 1 - (m.t - FLASH_AT) / 0.6; if (k > 0) { ctx.globalAlpha = Math.min(1, k * 1.2); box(0, 0, VW, VH, '#ffffff'); ctx.globalAlpha = 1; } }
  if (story.fade > 0) { ctx.globalAlpha = Math.min(1, story.fade); box(0, 0, VW, VH, INK); ctx.globalAlpha = 1; }
}
/* snow falling over the picture, slowly (not with reduced motion: then it lies still) */
function snow(m, x0, y0) {
  if (!m.flakes) m.flakes = Array.from({ length: 46 }, (_, i) => ({ x: (i * 97) % PIC.w, y: (i * 61) % PIC.h, v: 6 + (i % 5) * 2, s: i % 7 === 0 ? 2 : 1, w: (i % 3) * 0.7 }));
  for (const f of m.flakes) {
    const y = RM ? f.y : (f.y + m.t * f.v) % PIC.h, x = RM ? f.x : (f.x + Math.sin(m.t * 0.8 + f.w * 3) * 2 + PIC.w) % PIC.w;
    box(x0 + Math.round(x), y0 + Math.round(y), f.s, f.s, '#ffffff');
  }
}

// minVW: the whole print on an upright phone (the screen zooms out while it shows, game/ui/layout.js)
registerMinigame({ key: 'group_photo', update: photoUpdate, render: photoRender, pad: () => 'none', cutscene: true, audio: 'garden_bright', minVW: SW });

export { endGroupPhoto, startGroupPhoto };
