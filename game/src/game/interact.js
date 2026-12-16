/* Using things: finding what is near, gates, resting, hens, the meeting; other modules add their own things (registerUseHandler). */
import { T } from '../engine/canvas.js';
import { interact } from '../engine/tilemap.js';
import { GARDEN_DOOR, GATE_C, GATE_O, PERCH_Y, SLOT_X } from '../scenes/garden/sprites.js';
import { Ln, tr } from '../engine/i18n.js';
import { NPC_TALK, SCENES, TEAM_TALK } from '../data/dialogue.js';
import { maps, story } from './state.js';
import { TOASTS, thinkShow, tip, toast } from './hud.js';
import { tone } from '../engine/audio/synth.js';
import { box, cam, heart, p, puff } from './player.js';
import { MAX_CARRY, allHens, carriedList, carrying, placedN } from './hens.js';
import { say } from './dialog.js';
import { gate, penClosedEnt, penOpenEnt } from '../scenes/garden/map.js';
import { changeMap, gateTiles } from './world.js';
import { fleeFrom } from './actors.js';
import { REC_IDS } from './places.js';
import { travelMap } from './travel-map.js';

/* ---------- using things ---------- */
const USE_HANDLERS = []; // fn(it) -> true when it handled the thing
function registerUseHandler(fn) { USE_HANDLERS.push(fn); }
/* ---------- using things ---------- */
const ipos = it => it.ref ? { x: it.ref.x, y: it.ref.y } : { x: it.x, y: it.y };
function enabled(it) {
  if (it.ref && it.ref.gone) return false; // someone who is not there now (Dome after the meeting)
  if (it.id === 'gate') return story.gateOpen ? !playerOnTiles(gateTiles) : true;
  if (it.id === 'pengate') return story.penOpen ? !carrying() && !playerOnTiles(penTiles) : true; // opening works with hens in your arms too (Dec 9: closing it before all hens were in was a dead end); closing as before
  if (it.id === 'hen') { const h = it.ref; if (h.st === 'hop' || h.st === 'carried') return false; return !(h.freeze > 0); }
  if (it.id === 'cat') return !(it.ref.freeze > 0);
  if (it.id === 'roost') return !!carrying();
  if (it.id === 'bench' || it.id === 'hammock') return !carrying();
  if (it.id === 'door') return !carrying(); // never take a hen into the office
  if (it.id === 'garage') return story.stage >= 12;
  if (it.id === 'enyaq') return story.stage >= 12 && !carrying(); /* (Dec 16) no car key needed any more */
  if (it.id === 'team') return story.stage >= 7 && story.stage < 10;
  if (it.id === 'bird') return it.ref.st === 'perch' && !story.recording;
  if (REC_IDS[it.id]) return !story.recording;
  return true;
}
let near = null;
function findNear() {
  near = null; let best = 1e9;
  for (const it of interact) {
    if (!enabled(it)) continue;
    const q = ipos(it), d = Math.hypot(p.x - q.x, (p.y - 4) - q.y);
    const sc = d * ((it.id === 'hen' || it.id === 'cat') ? 0.6 : 1);
    if (d < it.r && sc < best) { best = sc; near = it; }
  }
}
const penTiles = [[9, 28], [9, 29]];
story.gateOpen = false; story.penOpen = true; story.cc = 0;
const gI = (x, y) => y * maps.garden.MW + x;
function playerOnTiles(tiles) { const [x0, x1, y0, y1] = box(p.x, p.y); return tiles.some(([tx, ty]) => tx >= x0 && tx <= x1 && ty >= y0 && ty <= y1); }
function setGate(open) {
  story.gateOpen = open; gate.spr = open ? GATE_O : GATE_C; gate.w = gate.spr.width;
  gateTiles.forEach(([x, y]) => { maps.garden.hs[gI(x, y)] = open ? 0 : Infinity; });
  if (open) { tone(392, 0.12, 'triangle', 0.06); tone(523.25, 0.16, 'triangle', 0.06, 0.08); } else { tone(330, 0.12, 'triangle', 0.06); tone(247, 0.18, 'triangle', 0.06, 0.08); }
}
function setPen(open) {
  story.penOpen = open; penOpenEnt.hidden = !open; penClosedEnt.hidden = open;
  penTiles.forEach(([x, y]) => { maps.garden.hs[gI(x, y)] = open ? 0 : Infinity; });
  if (open) { tone(392, 0.12, 'triangle', 0.06); tone(523.25, 0.16, 'triangle', 0.06, 0.08); } else { tone(330, 0.12, 'triangle', 0.06); tone(247, 0.18, 'triangle', 0.06, 0.08); }
}
function restDown(it) {
  p.rest = { kind: it.id, t: 0, z: 0, it }; p.x = it.rest.sx; p.y = it.rest.sy; p.dir = 'd'; p.z = 0; p.vz = 0; p.duck = false; p.moving = false; p.buf = 0;
  puff(3, 8); tone(it.id === 'hammock' ? 392 : 330, 0.14, 'sine', 0.04);
  if (it.id === 'hammock' && !story.hamSaid) { story.hamSaid = true; thinkShow({ en: 'Just five more minutes...', de: 'Nur noch fünf Minuten...' }, 3); }
}
function restUp() {
  const r = p.rest; if (!r) return;
  p.rest = null; p.x = r.it.rest.ex; p.y = r.it.rest.ey; p.dir = 'd'; p.z = 0; p.vz = 0; p.buf = 0; puff(2, 6); cam.ok = cam.ok;
}
const CAT_LINES = [
  Ln('cat', 'Meow!', 'Miau!'), Ln('cat', 'Prrrrr... meow.', 'Prrrrr... miau.'), Ln('cat', 'Mrrrau? Meow meow!', 'Mrrrau? Miau miau!'),
  Ln('cat', 'Meeeow. Purrrr.', 'Miiiau. Schnurrrr.'),
];
function useThing() {
  if (!near) return;
  const it = near, id = it.id;
  for (const h of USE_HANDLERS) if (h(it)) return; // records, the map, the studio PC, the garage, … (registerUseHandler)
  if (id === 'gate') { if (story.gateOpen) setGate(false); else { setGate(true); if (story.stage === 0) story.stage = 2; } }
  else if (id === 'pengate') setPen(!story.penOpen);
  else if (id === 'bench' || id === 'hammock') restDown(it);
  else if (id === 'door') {
    changeMap('office', maps.office.start); // open from the start (Nov 10); the hens stay as they are until the meeting
  }
  else if (id === 'roost') placeHen();
  else if (id === 'hen') {
    const h = it.ref;
    // the sneaky hen ('creep') runs off while you walk up to her without ducking (updateActors); once you reach her you can always grab her
    if (h.st === 'loose' && story.stage === 4 && h.mode === 'chase' && !((p.lastSprint ?? 9) < 0.6)) { if (fleeFrom(h)) h.fcd = 0.25; return; }
    if (h.st === 'loose' && story.stage === 4) { if (carriedList().length >= MAX_CARRY) thinkShow({ en: 'My arms are full! Roost first.', de: 'Meine Arme sind voll! Erst auf die Stange.' }, 2.4); else pickUp(h); return; }
    if (!h.petted) { h.petted = true; story.petted++; }
    tip('pet', TOASTS.pet, 4);
    h.freeze = 1.8; h.react = 1.4; h.dir = p.x < h.x ? 'l' : 'r';
    p.dir = Math.abs(p.x - h.x) > Math.abs(p.y - h.y) ? (h.x > p.x ? 'r' : 'l') : (h.y > p.y ? 'd' : 'u');
    if (story.think > 0) story.think = 0.01;
  }
  else if (id === 'cat') {
    const h = it.ref; h.petted = true; h.freeze = 2.4; h.react = 1.6; h.dir = p.x < h.x ? 'l' : 'r'; h.tx = null; h.state = 'sit';
    p.dir = Math.abs(p.x - h.x) > Math.abs(p.y - h.y) ? (h.x > p.x ? 'r' : 'l') : (h.y > p.y ? 'd' : 'u');
    for (let i = 0; i < 4; i++) heart(h.x + (i - 1.5) * 4, h.y - 12 - (i % 2) * 5);
    // the cat answers: a short line in the speech bubble, meowed by the cat sampler while it types (game/voice.js)
    h.line = ((h.line == null ? -1 : h.line) + 1) % CAT_LINES.length;
    say([CAT_LINES[h.line]]);
  }
  else if (id === 'snowman') say(SCENES.snowman);
  else if (id === 'exit') changeMap('garden', { x: GARDEN_DOOR.x, y: GARDEN_DOOR.y + 4, dir: 'd' });
  else if (id === 'board') say(SCENES.board);
  else if (id === 'shelf') say(SCENES.shelf);
  else if (id === 'team') say([TEAM_TALK[it.ref.team]]);
  else if (id === 'npc') say([NPC_TALK[it.ref.team]]); // a colleague at a desk (Dec 8)
}
// after the meeting the map stage starts: hens that are not home yet go into the coop by themselves (their 'petted' stays)
function hensHome() {
  const hs = allHens(), used = new Set(hs.filter(h => h.st === 'perched').map(h => h.slot)); let k = 0;
  for (const h of hs) if (h.st !== 'perched') { while (used.has(k)) k++; Object.assign(h, { st: 'perched', slot: k, x: SLOT_X[k], y: PERCH_Y, dir: k % 2 ? 'r' : 'l', lift: 0, tx: null, ty: null, hop: null, react: 0, flee: 0, freeze: 0, fcd: 0 }); used.add(k); }
  setGate(true);
}
function startMeeting() {
  story.meet = true;
  say(SCENES.meeting, () => { story.meet = false; story.stage = 7; hensHome(); toast(tr({ en: 'You got a map. Open it any time from the menu.', de: 'Du hast eine Karte. Öffne sie jederzeit im Menü.' }), 5); setTimeout(() => travelMap.open(), 350); });
}
function pickUp(h) {
  h.st = 'carried'; h.cord = ++story.cc; h.slot = -1; h.tx = null; h.react = 0; h.freeze = 0; h.petted = true; h.flee = 0;
  h.caught = true; // the garden soundtrack adds a layer per caught hen (game/audio.js)
  tone(330, 0.08, 'square', 0.05); tone(440, 0.1, 'square', 0.05, 0.07);
}
function placeHen() {
  const h = carrying(); if (!h) return;
  const slot = placedN();
  h.slot = slot; h.st = 'hop'; h.dir = slot % 2 ? 'r' : 'l'; h.react = 0;
  h.hop = { t: 0, x0: h.x, y0: h.y, l0: h.lift, x1: SLOT_X[slot], y1: PERCH_Y };
  p.dir = 'd';
}
function setNear(v) { near = v; return v; }

export { enabled, findNear, ipos, near, registerUseHandler, restUp, setGate, setNear, startMeeting, useThing };
