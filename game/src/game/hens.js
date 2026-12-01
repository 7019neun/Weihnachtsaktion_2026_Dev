/* The seven hens: which are carried, which are placed, and what happens when one lands on the roost. */
import { NOTES } from '../scenes/garden/sprites.js';
import { maps, story } from './state.js';
import { SCALE, bell } from '../engine/audio/synth.js';
import { heart, parts, puff } from './player.js';

/* ---------- hens ---------- */
const allHens = () => maps.garden.actors.filter(a => a.kind === 'hen');
const MAX_CARRY = 3;
const carriedList = () => allHens().filter(h => h.st === 'carried').sort((a, b) => a.cord - b.cord);
const carrying = () => { const l = carriedList(); return l.length ? l[l.length - 1] : null; };
const placedN = () => allHens().filter(h => h.st === 'perched' || h.st === 'hop').length;
const slotLit = i => allHens().some(h => h.slot === i && h.st === 'perched');

function onPlaced(h) {
  bell(SCALE[h.slot], 0.16); h.react = 1.4;
  puff(4, 10, h.x, h.y);
  for (let i = 0; i < 4; i++) heart(h.x + (i - 1.5) * 4, h.y - 14 - (i % 2) * 5);
  parts.push({ x: h.x + 2, y: h.y - 22, vx: 0, vy: -13, life: 1.5, max: 1.5, spr: NOTES[h.slot], g: 0 });
  if (placedN() >= 7) { story.stage = 5; story.fin = { t: 0, phase: 0 }; }
}

export { MAX_CARRY, allHens, carriedList, carrying, onPlaced, placedN, slotLit };
