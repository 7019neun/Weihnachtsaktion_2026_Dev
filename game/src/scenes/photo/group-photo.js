/* (Dec 16) group_photo: the team in one picture (only the characters with names: no trumpeter, no visitors, not the player), standing close together in the snow in front of Nico's house and looking
   into the camera, the hens, the cats and the forest's bird with them. (Dec 16) The credits open on it (game/ui/credits.js, below); also in the developer menu (debug/dev-menu.js).
   A cutscene (game/core/MinigameScene.js, key 'group_photo'): the camera's flash, then the photo with its caption, like a print
   with a white border. ENTER (or a tap) ends it: back to the garden (onDone).
   The stage is 320 x 180 game pixels, centred in the view; the people are the game's own characters (game/objects/NPC.js) with
   their sprite sets (sprites/team.js: all drawn; Dec 16: Valentin too), all facing the
   camera, Alec with his trumpet.
   (Dec 16) At dusk, lit like the garden: a blue-hour sky, the house's windows glowing (the garden's HOUSE_GLOWS: their glow and
   their panes), and the garden's air: with WebGL2 the volumetric fog of the GPU (engine/fx/volume-fog.js) in a fog scene of the
   photo's own (its height map from the house, the sky, the trees and the people; the windows and the joint's tip as its lights),
   and Dome a little apart smoking his joint (game/objects/components/Smoking.js, as in front of the house: its 3D smoke in the same
   air); without WebGL2 their pixel versions (a GroundFog, engine/fx/GroundFog.js, and the joint's pixel smoke). A light
   map (as in the office, game/render/indoor-light.js) is multiplied over the picture: the dim evening, warm pools from the windows
   on the snow, the trees' little lights, a soft warm light on the group's faces, the tip of Dome's joint; then the windows, the
   trees' lights and the tip glow.
   (Dec 17) Two versions: the print (the white border and its caption, the developer menu's "Group photo" and the credits) and the
   full view (startGroupPhoto(done, { full: true }), "Group photo (full view)"): no border, the picture as wide as the screen. Its
   middle part (PIC: the house, the people, the trees) stays as it is and in the middle; the sky, the snow, the fog, the evening's
   light and the falling snow reach the view's edges (V). The pixels stay whole: the picture is never stretched.
   (Dec 18) On upright phones the full view has the framing of every other scene (game/ui/layout.js: about 200 game pixels wide, as
   tall as the screen's upper part): no zoom of its own, the people in the middle, the trees at the sides cut off. */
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
import { CAT_DARK, CAT_LIGHT, GIFT1, GIFT2, GIFT3, HOUSE_BASE_Y, HOUSE_GLOWS, OFFICE, SNOWMAN } from '../garden/sprites.js';
import { mk } from '../../engine/gfx.js';
import { Emitter } from '../../engine/fx/Emitter.js';
import { GroundFog } from '../../engine/fx/GroundFog.js';
import { Smoking } from '../../game/objects/components/Smoking.js';
import { fogBuild, fogDraw, fogScene, fogState, fogUse } from '../../engine/fx/volume-fog.js';
import { GridHeightMap } from '../../engine/world/HeightMap.js';
import { Light, LightSet } from '../../engine/gfx/LightSet.js';
import { BIRD } from '../forest/sprites.js';
import { TEAM } from '../office/map.js';
import { clack, tick } from '../../engine/audio/sounds.js';
import { setCreditsBackdrop } from '../../game/ui/credits.js';

const SW = 320, SH = 180;                                   // the stage
const FRAME = { x: 18, y: 3, w: 284, h: 174 };             // the print: its white border
const PIC = { x: 25, y: 10, w: 270, h: 136 };              // the picture inside it (the caption below)
const GROUND = 92;                                          // where the house stands on the snow (picture y)
const FLASH_AT = 0.45;                                      // when the camera goes off (s)
const PEOPLE_Y = 101;                                       // (Dec 18) the people's middle (picture y): centred in a view lower than the picture

/* ---------- the cast: who stands where (picture x of the feet; back row first) ---------- */
const PLAIN = mkPal({});                                    // for the drawn ones: their palette only fills views nobody drew
const pal = name => { const t = TEAM.find(o => o.name === name); return t ? t.pal : PLAIN; };
/* (Dec 16) two rows, zigzag: left to right every STEP px the next person, back and front in turn, so everyone is equally far from
   their neighbours and each face shows between the two in front; Florian in the middle of the front row, Dome at the right end of
   the back row, smoking his joint (its tip and smoke: game/objects/components/Smoking.js) */
const STEP = 11, BACK_Y = 106, FRONT_Y = 118;
const ORDER = ['fabio', 'alec', 'valentin', 'marion', 'swobi', 'florian', 'joel', 'ari', 'jonathan', 'nico', 'dome']; // back, front, back, …
const MID = PIC.w / 2;
let CAST = null;
function cast() {
  if (CAST) return CAST;
  CAST = ORDER.map((who, k) => new NPC({
    team: who, x: Math.round(MID + (k - (ORDER.length - 1) / 2) * STEP), y: k % 2 ? FRONT_Y : BACK_Y, dir: 'd', sit: false,
    set: teamFrames(who, pal(who)), holds: teamHolds(who), ...(who === 'dome' ? { t: 1.3, hasCigarette: true } : {})
  }));
  return CAST;
}
/* the animals and the things round the group: [sprite, picture x, y of its foot] (the hens peck now and then) */
const HENS = [{ x: 62, y: 126, d: 'r', ph: 0 }, { x: 73, y: 131, d: 'r', ph: 1.7 }, { x: 197, y: 129, d: 'l', ph: 0.6 }, { x: 208, y: 125, d: 'l', ph: 2.4 }];

/* ---------- start, update, end ---------- */
let onDone = null;
function startGroupPhoto(done, o = {}) {
  onDone = done || null;
  story.mg = { group_photo: true, full: !!o.full, t: 0, flashed: false, flakes: null, out: false };
  story.fade = 1; story.fadeDir = -1; setQSig('#');
}
function photoUpdate(dt) {
  const m = story.mg; if (!m || !m.group_photo) return;
  photoTick(m, dt);
  if (useEdge) { setUseEdge(false); if (m.t > FLASH_AT + 0.4 && !m.out && !m.backdrop) endGroupPhoto(); }
}
/* one step of the photo: its clock, the fade, the shutter, the people (Dome's joint) */
function photoTick(m, dt) {
  m.t += dt;
  // the fade (the walking scenes' update does this, game/update.js; a cutscene keeps its own)
  if (story.fadeDir > 0) { story.fade = Math.min(1, story.fade + dt * 4.5); if (story.fade >= 1) { const cb = story.fadeCb; story.fadeCb = null; story.fadeDir = -1; if (cb) cb(); } }
  else if (story.fadeDir < 0) { story.fade = Math.max(0, story.fade - dt * 4.5); if (story.fade <= 0) story.fadeDir = 0; }
  if (!m.flashed && m.t >= FLASH_AT) { m.flashed = true; clack(0, 0.09); tick(0.07, 0.05); } // the shutter
  for (const n of cast()) { n.t += dt; n.update(dt); }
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
  // where the picture's middle part goes (px0, py0: its top left on the screen) and how far the picture reaches (V)
  let px0, py0, V, ox = 0, oy = 0;
  if (m.full) {                                                                    // (Dec 17) the whole view, the middle part centred
    px0 = Math.round((VW - PIC.w) / 2); V = { x: 0, y: 0, w: VW, h: VH };          // (narrower than the picture: the people in the middle)
    py0 = VH < PIC.h ? Math.round(VH / 2 - PEOPLE_Y) : Math.max(0, Math.round((VH - PIC.h) / 2)); // (Dec 18) lower: the people centred
  } else {
    ox = Math.round((VW - SW) / 2); oy = Math.round((VH - SH) / 2); px0 = ox + PIC.x; py0 = oy + PIC.y; V = { x: px0, y: py0, w: PIC.w, h: PIC.h };
    box(0, 0, VW, VH, '#2b2438');                                                  // the table the print lies on
    for (let y = (oy % 8) - 8; y < VH; y += 8) box(0, y, VW, 1, '#2f2840');
    box(ox + FRAME.x + 2, oy + FRAME.y + 2, FRAME.w, FRAME.h, 'rgba(0,0,0,.35)');  // the print's shadow
    box(ox + FRAME.x, oy + FRAME.y, FRAME.w, FRAME.h, '#f7f3ea');                  // the white border
    box(ox + FRAME.x, oy + FRAME.y + FRAME.h - 1, FRAME.w, 1, '#ddd6c6');
  }

  ctx.save(); ctx.beginPath(); ctx.rect(V.x, V.y, V.w, V.h); ctx.clip();
  const dt = DUSK.tick();
  // the sky at dusk with its first stars, the house, the snow
  const sky = ctx.createLinearGradient(0, py0, 0, py0 + GROUND); sky.addColorStop(0, '#1e2350'); sky.addColorStop(0.6, '#45427a'); sky.addColorStop(1, '#9a7c9c');
  ctx.fillStyle = sky; ctx.fillRect(V.x, V.y, V.w, py0 + GROUND - V.y);           // (above the picture's top: its darkest blue)
  { const n = Math.round(22 * V.w / PIC.w), sh = Math.max(1, py0 - V.y + 40);
    for (let i = 0; i < n; i++) { if (!RM && Math.floor(m.t * 1.3 + i) % 7 === 0) continue; box(V.x + (i * 89) % V.w, V.y + (i * 37) % sh, 1, 1, i % 4 ? '#c9cff0' : '#fff6dc'); } }
  const hx = px0 + Math.round(MID - 132), hy = py0 + GROUND - HOUSE_BASE_Y;       // the door (x 132 in the house) behind the middle
  ctx.drawImage(OFFICE, hx - (OFFICE.pad || 0), hy - (OFFICE.pad || 0));
  { const gy = py0 + GROUND, n = Math.round(7 * V.w / PIC.w);
    box(V.x, gy, V.w, V.y + V.h - gy, '#eef3f9');
    for (let i = 0; i < n; i++) box(V.x + ((i * 53) % V.w) - 10, gy + 6 + ((i * 17) % 34), 34 + (i % 3) * 10, 1, '#dbe5f1'); // drifts
    box(V.x, gy, V.w, 1, '#d2dcea'); }
  // (Dec 16) the garden's air: with WebGL2 the GPU's (engine/fx/volume-fog.js) in two fog scenes of the photo's own: the fog, in the
  // background only (drawn before everyone who stands in the picture, so nobody is fogged), then Dome's smoke (its 3D puffs go into the
  // second scene while he is drawn, which is drawn right after him); without WebGL2 the pixel fog behind the group (and the joint's
  // pixel smoke)
  // (the picture's own coordinates: its middle part's top left is 0, 0; the air's map reaches as far as V)
  const air = photoAir(V.x - px0, V.y - py0, V.w, V.h), garden = fogScene(), wasActive = fogState.active;
  if (air) { fogUse(air.bg); fogState.active = () => true; } else fog(dt, V, py0);
  try {
    if (air) { fogDraw(-px0, -py0, NOBODY, RM, { fog: true, amb: AIR_AMB }); fogUse(air.fx); } // the fog; then the smoke's scene (Dome's smoke goes into it)
    front(m, ctx, px0, py0);                                                       // everyone and everything in front of the house
    if (air) fogDraw(-px0, -py0, NOBODY, RM, { fog: true, amb: AIR_AMB });         // Dome's smoke, in front of him, lit by the windows and its tip as in the garden
  } finally { if (air) { fogUse(garden); fogState.active = wasActive; } }
  dusk(m, V, px0, py0, hx, hy);                                                    // (Dec 16) the evening's light
  snow(m, V);
  ctx.restore();

  // the caption on the border (the print only)
  if (!m.full) caption(ox, oy);
  // the flash: white, fading out
  if (m.t >= FLASH_AT && !RM) { const k = 1 - (m.t - FLASH_AT) / 0.6; if (k > 0) { ctx.globalAlpha = Math.min(1, k * 1.2); box(0, 0, VW, VH, '#ffffff'); ctx.globalAlpha = 1; } }
  if (story.fade > 0) { ctx.globalAlpha = Math.min(1, story.fade); box(0, 0, VW, VH, INK); ctx.globalAlpha = 1; }
}
function caption(ox, oy) {
  const cap = lang === 'de' ? 'FROHE WEIHNACHTEN 2026' : 'MERRY CHRISTMAS 2026', sub = 'KLANGERFINDER';
  const cy = oy + PIC.y + PIC.h + 8;
  arcText(ctx, cap, ox + SW / 2 - Math.round(arcTextW(cap) / 2), cy, '#4a3f55');
  arcText(ctx, sub, ox + SW / 2 - Math.round(arcTextW(sub) / 2), cy + 9, '#a39a8c');
}
/* (Dec 16) what stands in front of the house, back to front, into g at (ox, oy): the trees, the snowman with the bird on his head, the
   people looking into the camera (Dome with his joint: its tip and smoke, Smoking), the cats, the hens, the presents. mask: their
   silhouettes only (in black, for the windows' light to leave them out: nobody turns see-through in front of a lit window) */
function front(m, g, ox, oy, mask = false) {
  const at = (s, x, base) => g.drawImage(s, ox + x - Math.round(s.width / 2), oy + base - s.height + (s.pad || 0));
  const tree = (x, base, flip) => { const t = XMAS_HALF, s = flip ? t.flip : t.spr; g.drawImage(s, ox + x - Math.round(t.w / 2), oy + base - t.h); };
  tree(26, 112, false); tree(PIC.w - 26, 112, true);
  at(SNOWMAN, PIC.w - 54, 114);
  { const b = BIRD.l[Math.floor(m.t * 1.3) % 5 === 0 ? 'sing' : 'stand']; at(b, PIC.w - 53, 114 - SNOWMAN.height + 3); }
  for (const n of cast().slice().sort((a, b) => a.y - b.y)) {
    if (mask) { const P = n.pose(); g.drawImage(P.spr, ox + P.x, oy + P.y); const sm = n.get(Smoking); if (sm) sm.mask(g, n, Math.round(ox + n.x), Math.round(oy + n.y)); continue; }
    n.draw(-ox, -oy); if (n.hasCigarette) n.drawComponents(Math.round(n.x + ox), Math.round(n.y + oy));
  }
  at(CAT_LIGHT.r.sit[Math.floor(m.t * 0.7) % 2], 48, 131); at(CAT_DARK.l.sit[Math.floor(m.t * 0.6 + 1) % 2], PIC.w - 47, 131);
  for (const h of HENS) at(HEN[h.d][!RM && (m.t + h.ph) % 3.2 > 2.8 ? 1 : 0], h.x, h.y);
  at(GIFT2, MID - 30, 130); at(GIFT1, MID - 19, 132); at(GIFT3, MID + 31, 131);
}

/* ---------- (Dec 16) the evening: the fog, the light ---------- */
const DUSK = new Emitter({ max: 1 });                                               // only its clock (tick)
// the fog: pixels drifting round the picture, thick in a band along the house's foot, in soft patches (GroundFog's patch)
const FOG = new GroundFog({ n: 900, wind: 2.5, push: 0, patch: (x, y) => { const p = FOGP; if (!p) return 0; const d = (y - p.y0 - (GROUND + 3)) / 11;
  return Math.exp(-d * d) * (0.55 + 0.45 * Math.sin(x * 0.045 + p.t * 0.2) * Math.sin(x * 0.017 - 1.3)); } });
let FOGP = null; const NOBODY = { x: -1e5, y: -1e5, vx: 0, vy: 0 };
function fog(dt, V, py0) {                                   // V: how far the picture reaches; py0: its middle part's top
  FOGP = { y0: py0, t: (FOGP ? FOGP.t : 0) + dt };
  FOG.step(dt, V.x, V.y, V.w, V.h, NOBODY, RM); ctx.globalAlpha = 0.85; FOG.drawAt(0, 0, ctx); ctx.globalAlpha = 1;
}
// (Dec 16) the GPU's air for the photo (engine/fx/volume-fog.js), made once: two fog scenes of its own (bg: a little fog in the background;
// fx: only Dome's smoke), their height maps from what stands behind the group (the sky as a backdrop where the snow ends, the house as
// high as it is above the snow; for the fog the foreground too, as high as can be: no fog there) and their lights (the house's windows as in the garden, scenes/garden/map.js; the tip of Dome's joint). false: no
// WebGL2 (the pixel versions draw instead). (Dec 17) Their maps reach as far as the picture does: x0, y0, w, h in the picture's own
// coordinates (the print: 0, 0, PIC.w, PIC.h; the full view: wider and taller, x0 and y0 below 0: fogBuild's org); made again when
// that changes (the textures of the ones before go: fogBuild deletes those of the scene it replaces)
let AIR = null, AIR_AT = '';
const AIR_AMB = [0.5, 0.5, 0.68];
function photoAir(x0, y0, w, h) {
  const at = [x0, y0, w, h].join();
  if (AIR === false || (AIR && AIR_AT === at)) return AIR;
  const hx = Math.round(MID - 132), hy = GROUND - HOUSE_BASE_Y, ents = [], sx = -x0, sy = -y0;          // sx, sy: the picture's 0, 0 on the maps
  { const [c, g] = mk(w, Math.max(1, GROUND + sy)); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); ents.push({ spr: c, x: 0, top: 0, base: GROUND + sy, kind: 'sky' }); } // the sky: a backdrop standing where the snow ends
  ents.push({ spr: OFFICE, x: hx + sx, top: hy + sy, base: GROUND + sy, kind: 'house' });
  { const f0 = GROUND + 12 + sy, [c, g] = mk(w, Math.max(1, h - f0)); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); ents.push({ spr: c, x: 0, top: f0, base: h + 400 }); } // no fog in the foreground
  const lights = AIR ? AIR.lights : new LightSet();
  if (!AIR) for (const W of HOUSE_GLOWS) lights.add(new Light({ kind: 'window', x: hx + W.x + W.w / 2, y: GROUND + 3, z: GROUND - (hy + W.y + W.h / 2), R: Math.max(W.w, W.h) * 0.6 + 26, col: [0.62, 0.45, 0.20], rect: W }));
  const garden = fogScene(), opt = { mapW: w, mapH: h, org: [x0, y0], wind: 3, dens: [0.15, 0.05] }; // the fog: a little, lighter than the garden's
  const build = (prev, list, o) => { fogUse(prev || null); return fogBuild(GridHeightMap.fromEntities(w, h, list), lights, null, o) ? fogScene() : null; }; // (fogBuild deletes the current scene's textures: none, or the one it replaces)
  const bg = build(AIR && AIR.bg, ents, opt), fx = bg && build(AIR && AIR.fx, ents.slice(0, 2), { ...opt, dens: [0, 0] }); // the smoke's scene: no fog, no foreground block; lit as at night
  AIR = bg && fx ? { bg, fx, lights } : false; AIR_AT = at;
  fogUse(garden);
  if (AIR) { const d = cast().find(n => n.hasCigarette), sm = d && d.get(Smoking); if (sm) sm.shine(lights); } // the tip lights the air round it
  return AIR;
}

// the light map (white by default: the picture as it is), multiplied over the picture; then the glows. (Dec 17) As large as the
// picture reaches (V); dx, dy: the picture's own 0, 0 on it
let LM = null;
function dusk(m, V, px0, py0, hx, hy) {
  if (!LM || LM[0][0].width !== V.w || LM[0][0].height !== V.h) LM = [mk(V.w, V.h), mk(V.w, V.h), mk(V.w, V.h), mk(V.w, V.h)];
  const dx = px0 - V.x, dy = py0 - V.y, W_ = V.w, H_ = V.h;
  const [[L, g], [FG, fg], [WW, wg], [WT, tg]] = LM, X = x => x - V.x, Y = y => y - V.y, tw = k => (RM ? 1 : 0.55 + 0.45 * Math.max(0, Math.sin(m.t * 2.3 + k)));
  const pool = (x, y, R, c, a, sy = 1) => { g.save(); g.translate(x, y); g.scale(1, sy); const q = g.createRadialGradient(0, 0, 0, 0, 0, R); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(0.45, `rgba(${c},${a * 0.5})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(-R, -R, 2 * R, 2 * R); g.restore(); };
  // the windows' light on their own layers (white: for the light map; warm with the panes: their glow), with everyone in front of the
  // house cut out of it, as the garden leaves Dome out of its windows' glow (game/effects.js windowLight)
  fg.globalCompositeOperation = 'source-over'; fg.clearRect(0, 0, W_, H_); front(m, fg, dx, dy, true);
  wg.globalCompositeOperation = 'source-over'; wg.clearRect(0, 0, W_, H_); tg.globalCompositeOperation = 'source-over'; tg.clearRect(0, 0, W_, H_);
  for (const W of HOUSE_GLOWS) {
    const gx = X(hx + W.x - W.R), gy = Y(hy + W.y - W.R), qx = X(hx + W.x), qy = Y(hy + W.y);
    wg.globalAlpha = 0.7; wg.drawImage(W.glow, gx, gy); wg.globalAlpha = 1; wg.drawImage(W.panes, qx, qy); // (the panes: white in the light map, as bright as they are)
    tg.globalAlpha = 0.42; tg.drawImage(tinted(W.glow), gx, gy); tg.globalAlpha = 0.6; tg.drawImage(W.panes, qx, qy); tg.globalAlpha = 1;
  }
  for (const c of [wg, tg]) { c.globalCompositeOperation = 'destination-out'; c.drawImage(FG, 0, 0); c.globalCompositeOperation = 'source-over'; }
  // the light map: the dim evening, plus the windows (not on who stands in front of them), a pool below each, the faces, the trees, the tip
  g.globalCompositeOperation = 'source-over'; g.fillStyle = '#857eae'; g.fillRect(0, 0, W_, H_);
  g.globalCompositeOperation = 'lighter';
  g.drawImage(WW, 0, 0);
  for (const W of HOUSE_GLOWS) pool(X(hx + W.x + W.w / 2), dy + GROUND + 8, W.w * 0.9 + 14, '255,190,110', 0.45, 0.35);
  pool(dx + MID, dy + PIC.h + 20, 150, '255,214,160', 0.3, 0.6);                    // a soft warm light on the group's faces
  for (const tx of [26, PIC.w - 26]) for (let i = 0; i < 5; i++) pool(dx + tx - 8 + (i * 7) % 17, dy + 70 + i * 8, 7, ['255,120,120', '255,220,120', '140,200,255'][i % 3], 0.4 * tw(i + tx)); // the trees' lights
  const dome = cast().find(n => n.hasCigarette); if (dome) pool(dx + dome.x + 10.5, dy + dome.y - 13, 9, '255,110,40', 0.35);  // the joint's tip
  g.globalCompositeOperation = 'source-over';
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(L, V.x, V.y); ctx.restore();
  // the glows: the windows warm and their panes shining (as the garden's at night, game/effects.js), not over who stands in front
  ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.drawImage(WT, V.x, V.y); ctx.restore();
  for (const tx of [26, PIC.w - 26]) for (let i = 0; i < 5; i++) { const k = tw(i + tx); ctx.globalAlpha = 0.5 * k; ctx.fillStyle = ['#ff9a9a', '#ffe8a0', '#bfe2ff'][i % 3]; ctx.fillRect(px0 + tx - 8 + (i * 7) % 17, py0 + 70 + i * 8, 1, 1); }
  ctx.globalAlpha = 1;
}
const TINT = new WeakMap();
function tinted(glow) { let c = TINT.get(glow); if (c) return c; const [cv, g] = mk(glow.width, glow.height); g.drawImage(glow, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = 'rgb(255,192,74)'; g.fillRect(0, 0, cv.width, cv.height); TINT.set(glow, cv); return cv; }

/* snow falling over the picture, slowly (not with reduced motion: then it lies still); V: as far as the picture reaches (the flakes
   are spread again, as many for its size, when that changes) */
function snow(m, V) {
  if (!m.flakes || m.flakesFor !== V.w + 'x' + V.h) {
    m.flakesFor = V.w + 'x' + V.h;
    m.flakes = Array.from({ length: Math.round(46 * V.w * V.h / (PIC.w * PIC.h)) }, (_, i) => ({ x: (i * 97) % V.w, y: (i * 61) % V.h, v: 6 + (i % 5) * 2, s: i % 7 === 0 ? 2 : 1, w: (i % 3) * 0.7 }));
  }
  for (const f of m.flakes) {
    const y = RM ? f.y : (f.y + m.t * f.v) % V.h, x = RM ? f.x : (f.x + Math.sin(m.t * 0.8 + f.w * 3) * 2 + V.w) % V.w;
    box(V.x + Math.round(x), V.y + Math.round(y), f.s, f.s, '#ffffff');
  }
}

/* (Dec 16) the credits open on this photo (game/ui/credits.js): it starts with them (whatever ran before is kept and comes back when
   they close), goes on behind them (the game is paused under the credits, so they move it on: tick) and ends with them */
let before = null;
setCreditsBackdrop({
  start() { before = { mg: story.mg, fade: story.fade, fadeDir: story.fadeDir, fadeCb: story.fadeCb }; startGroupPhoto(null); story.mg.backdrop = true; },
  tick(dt) { const m = story.mg; if (m && m.group_photo && m.backdrop) photoTick(m, dt); },
  stop() { const m = story.mg; if (m && m.group_photo && m.backdrop && before) { story.mg = before.mg; story.fade = before.fade; story.fadeDir = before.fadeDir; story.fadeCb = before.fadeCb; setQSig('#'); } before = null; },
});

// upright (game/ui/layout.js): the print: the screen zooms out until it fits (minVW); (Dec 18) the full view: the usual framing
const full = () => !!(story.mg && story.mg.group_photo && story.mg.full);
registerMinigame({ key: 'group_photo', update: photoUpdate, render: photoRender, pad: () => 'none', cutscene: true, audio: 'garden_bright',
  get minVW() { return full() ? 0 : SW; } });

export { endGroupPhoto, startGroupPhoto };
