// Generates src/sprites/team-data.js from the team's drawn sprites in assets/characters/ (Dec 16).
//   node tools/gen-team.mjs        (again after every new or changed PNG)
//
// File names: <who>-<view>-<pose>.png, e.g. dome-front-stand.png, fabio-left-sit.png
//   who    the character's team id (office/map.js TEAM, studio, garden: 'dome', 'swobi', …)
//   view   front | back | left | right   (the direction he faces: d | u | l | r)
//   pose   sit | stand                   (sprites/player.js POSES)
// Each PNG is one frame of 18 x 26 px, outline included: the canvas buildFrames() makes (16 x 24 plus a 1 px outline), drawn
// with its feet at (x, y) as NPC.pose() does (x - 9, y - 25). Pixels are kept as drawn; alpha below 128 is dropped, the rest
// is opaque (the game's pixels are all or nothing: torch shadows and masks test alpha > 0).
// No dependencies: the PNG is decoded here (8-bit greyscale/RGB/palette/RGBA, not interlaced).
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'assets/characters'), OUT = path.join(ROOT, 'src/sprites/team-data.js');
const W = 18, H = 26, VIEWS = { front: 'd', back: 'u', left: 'l', right: 'r' }, POSES = ['sit', 'stand'];
const AL = "#$%&'()*+,-/0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]^_abcdefghijklmnopqrstuvwxyz{|}~"; // as house-data.js

/* ---------- a small PNG decoder ---------- */
function decodePNG(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG');
  let o = 8, w, h, depth, type, inter, pal = null, trns = null; const idat = [];
  while (o < buf.length) {
    const len = buf.readUInt32BE(o), t = buf.toString('ascii', o + 4, o + 8), d = buf.subarray(o + 8, o + 8 + len); o += 12 + len;
    if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); depth = d[8]; type = d[9]; inter = d[12]; }
    else if (t === 'PLTE') pal = d; else if (t === 'tRNS') trns = d; else if (t === 'IDAT') idat.push(d); else if (t === 'IEND') break;
  }
  if (depth !== 8 || inter) throw new Error(`unsupported PNG (bit depth ${depth}, interlace ${inter}): save it as 8-bit, not interlaced`);
  const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type]; if (!ch) throw new Error(`unsupported PNG colour type ${type}`);
  const raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * ch, px = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], s = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), row = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? px[row + x - ch] : 0, b = y ? px[row - stride + x] : 0, c = x >= ch && y ? px[row - stride + x - ch] : 0;
      let v = s[x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[row + x] = v & 255;
    }
  }
  const rgba = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    let r, g, b, al = 255; const q = i * ch;
    if (type === 0) { r = g = b = px[q]; } else if (type === 4) { r = g = b = px[q]; al = px[q + 1]; }
    else if (type === 2) { r = px[q]; g = px[q + 1]; b = px[q + 2]; } else if (type === 6) { r = px[q]; g = px[q + 1]; b = px[q + 2]; al = px[q + 3]; }
    else { const k = px[q]; r = pal[k * 3]; g = pal[k * 3 + 1]; b = pal[k * 3 + 2]; if (trns && k < trns.length) al = trns[k]; }
    rgba.set([r, g, b, al], i * 4);
  }
  return { w, h, rgba };
}

/* ---------- the frames ---------- */
const hex = (r, g, b) => '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
const pal = [], palIx = new Map(), art = {}, lines = [];
const files = fs.readdirSync(SRC).filter(f => f.toLowerCase().endsWith('.png')).sort();
for (const f of files) {
  const m = /^([a-z0-9]+)-(front|back|left|right)-(sit|stand)\.png$/i.exec(f);
  if (!m) { console.warn(`skipped ${f}: name it <who>-<front|back|left|right>-<sit|stand>.png`); continue; }
  const [, who, view, pose] = m.map(s => s.toLowerCase()), { w, h, rgba } = decodePNG(fs.readFileSync(path.join(SRC, f)));
  if (w !== W || h !== H) throw new Error(`${f}: ${w} x ${h}, every frame must be ${W} x ${H} (16 x 24 and the outline)`);
  const rows = [];
  for (let y = 0; y < H; y++) {
    let s = '';
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (rgba[i + 3] < 128) { s += '..'; continue; }
      const c = hex(rgba[i], rgba[i + 1], rgba[i + 2]);
      if (!palIx.has(c)) { palIx.set(c, pal.length); pal.push(c); }
      const k = palIx.get(c); s += AL[Math.floor(k / AL.length)] + AL[k % AL.length];
    }
    rows.push(s);
  }
  ((art[who] ||= {})[VIEWS[view]] ||= {})[pose] = rows;
  lines.push(`${who} ${VIEWS[view]}.${pose}`);
}
if (pal.length > AL.length * AL.length) throw new Error('too many colours');
const out = `/* GENERATED by tools/gen-team.mjs from the team's drawn sprites in assets/characters/ (${lines.length} frames, ${pal.length} colours):
   one 18 x 26 frame (outline included) per who / direction / pose; a palette and two characters per pixel (its index, base
   TEAM_AL.length), '..' = empty. Do not edit: change the PNGs and run node tools/gen-team.mjs. Used by sprites/team.js. */
const TEAM_AL = ${JSON.stringify(AL)};
const TEAM_PAL = ${JSON.stringify(pal)};
const TEAM_ART = ${JSON.stringify(art)};
export { TEAM_AL, TEAM_ART, TEAM_PAL };
`;
fs.writeFileSync(OUT, out);
console.log(`${path.relative(ROOT, OUT)}: ${lines.join(', ')}`);
