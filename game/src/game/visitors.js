/* Visitors (palettes and addWalker), who stroll around at the market and elsewhere. */
import { buildFrames, mkPal } from '../sprites/player.js';
import { actors } from '../engine/tilemap.js';
import { Visitor } from './objects/Visitor.js';

/* ---------- the places ---------- */
const mkVis = (shirt, hat, hair) => mkPal({ style: hat ? 'beanie' : 'hair', hat: hat || shirt, band: '#f6ecd9', hair: hair || '#6a4a3e', shirt, stripe: '#f6ecd9', arm: shirt, pants: '#4f5a7e', scarf: '#f6ecd9' });
const VISITORS = [mkVis('#d4636d', '#79b08e'), mkVis('#7f9cc8', null, '#3f2f2f'), mkVis('#f0b26a', '#d4636d', '#8a6150'), mkVis('#79b08e', null, '#e8cf8a'), mkVis('#c79bd0', '#7f9cc8'), mkVis('#6a7d9a', '#f6ecd9', '#6a4a3e')].map(buildFrames);
function addWalker(set, x, y, leash) { actors.push(new Visitor({ set, x, y, dir: 'd', walking: false, t: Math.random() * 5, wait: Math.random() * 3, tx: null, ty: null, leash, stuck: 0, keyAdd: 0 })); }

export { VISITORS, addWalker };
