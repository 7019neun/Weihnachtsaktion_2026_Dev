/* Race: cars, traffic and roadside sprites. */
import { mk } from '../../engine/gfx.js';
import { rcFill, rcH, rcShade } from './common.js';
import { RC_KINDS, rcBuildTrack, setRCT } from './track.js';

/* ---------- sprites (pixel art, built once) ---------- */
let RCS = null;
function rcCarSpr(kind, body, front) {
  const K = RC_KINDS[kind], W = K.w, H = K.h, [c, g] = mk(W, H);
  const dk = rcShade(body, -0.4), lt = rcShade(body, 0.32), glass = '#1d2740', sheen = '#44628a';
  const boxy = kind === 'van' || kind === 'bus';
  rcFill(g, 2, H - 6, 7, 6, '#101119'); rcFill(g, W - 9, H - 6, 7, 6, '#101119');
  let ty;
  if (boxy) {
    const bh = H - 8; rcFill(g, 0, 0, W, bh, body); rcFill(g, 0, 0, W, 1, lt); rcFill(g, 0, bh - 3, W, 3, dk);
    const gy = kind === 'bus' ? 6 : 4, gh = kind === 'bus' ? 14 : 9;
    rcFill(g, 4, gy, W - 8, gh, glass); rcFill(g, 6, gy + 1, 8, 2, sheen); rcFill(g, W - 16, gy + 3, 6, 1, sheen);
    if (kind === 'bus') { rcFill(g, 12, 1, W - 24, 3, '#ffcf6a'); rcFill(g, 0, 22, W, 2, '#c6402e'); } else rcFill(g, (W >> 1), 0, 1, bh - 3, dk);
    ty = kind === 'bus' ? 29 : H - 17;
  } else {
    const co = kind === 'taxi' ? 3 : 0, cab = kind === 'suv' ? 13 : 11;
    rcFill(g, 0, co + cab + 1, W, H - co - cab - 6, body); rcFill(g, 0, co + cab + 1, W, 1, lt); rcFill(g, 0, H - 9, W, 3, dk);
    rcFill(g, 4, co, W - 8, cab + 2, body); rcFill(g, 5, co, W - 10, 1, lt);
    rcFill(g, 6, co + 2, W - 12, cab - 3, glass); rcFill(g, 8, co + 3, 7, 2, sheen);
    if (kind === 'taxi') { rcFill(g, (W >> 1) - 5, 0, 10, 3, '#ffd34a'); rcFill(g, (W >> 1) - 4, 1, 8, 1, '#fff3b0'); }
    ty = co + cab + 3;
  }
  rcFill(g, 0, H - 8, W, 2, '#1a1c26');
  if (!front) {
    rcFill(g, 1, ty, 8, 3, '#ff3b4a'); rcFill(g, W - 9, ty, 8, 3, '#ff3b4a'); rcFill(g, 2, ty, 3, 1, '#ffb0b8'); rcFill(g, W - 5, ty, 3, 1, '#ffb0b8');
    rcFill(g, 9, ty + 1, W - 18, 1, '#7a1f2c');
    rcFill(g, (W >> 1) - 5, ty + 3, 10, 4, '#e9edf5'); rcFill(g, (W >> 1) - 3, ty + 4, 6, 1, '#6b7080');
  } else {
    rcFill(g, 1, ty, 8, 3, '#fff3c4'); rcFill(g, W - 9, ty, 8, 3, '#fff3c4'); rcFill(g, 3, ty + 1, 2, 1, '#ffffff'); rcFill(g, W - 6, ty + 1, 2, 1, '#ffffff');
    rcFill(g, 11, ty, W - 22, 4, '#12131a'); rcFill(g, 13, ty + 1, W - 26, 1, '#3a3d4c');
    rcFill(g, (W >> 1) - 5, ty + 5, 10, 3, '#e9edf5');
  }
  return c;
}
function rcEnyaqSpr() {
  const W = 56, H = 40, [c, g] = mk(W, H);
  const body = '#f3f6fb', sh = '#d1d8e6', lt = '#ffffff', glass = '#161d30', sheen = '#4a6794', clad = '#2a2f43';
  // wheels, black cladding, tall tailgate, slim cabin with roof rails: a compact SUV seen from behind
  rcFill(g, 3, H - 11, 10, 11, '#0d0e14'); rcFill(g, W - 13, H - 11, 10, 11, '#0d0e14');
  rcFill(g, 0, 17, W, 15, body); rcFill(g, 0, 17, W, 1, lt); rcFill(g, 0, 28, W, 3, sh);
  rcFill(g, 1, 31, W - 2, 6, clad); rcFill(g, 4, 37, W - 8, 1, '#10121a'); rcFill(g, 0, 20, 1, 11, sh); rcFill(g, W - 1, 20, 1, 11, sh);
  for (let r = 0; r < 17; r++) {
    const ins = Math.round(8 - (r / 16) * 5);
    rcFill(g, ins, r, W - ins * 2, 1, r === 0 ? lt : body);
    if (r >= 3 && r <= 14) { const gi = ins + 3; rcFill(g, gi, r, W - gi * 2, 1, glass); }
  }
  rcFill(g, 11, 0, 2, 1, '#9aa3b8'); rcFill(g, W - 13, 0, 2, 1, '#9aa3b8');
  rcFill(g, 14, 4, 10, 2, sheen); rcFill(g, 30, 7, 4, 1, sheen); rcFill(g, 12, 2, W - 24, 1, sh); rcFill(g, W / 2 - 1, 3, 2, 12, '#0e1220');
  rcFill(g, 4, 19, W - 8, 3, '#2b1b24'); rcFill(g, 7, 20, W - 14, 1, '#ff2d46');
  rcFill(g, 1, 18, 9, 7, '#c9243a'); rcFill(g, 2, 19, 7, 3, '#ff5a6c'); rcFill(g, 2, 19, 3, 1, '#ffd2d8');
  rcFill(g, W - 10, 18, 9, 7, '#c9243a'); rcFill(g, W - 9, 19, 7, 3, '#ff5a6c'); rcFill(g, W - 5, 19, 3, 1, '#ffd2d8');
  rcFill(g, (W >> 1) - 7, 25, 14, 5, '#f7f8fc'); rcFill(g, (W >> 1) - 7, 25, 14, 1, '#9aa1b4'); rcFill(g, (W >> 1) - 5, 27, 3, 2, '#3a4056'); rcFill(g, (W >> 1) - 1, 27, 2, 2, '#3a4056'); rcFill(g, (W >> 1) + 2, 27, 3, 2, '#3a4056');
  rcFill(g, 2, 33, 7, 2, '#a52335'); rcFill(g, W - 9, 33, 7, 2, '#a52335');
  return c;
}
function rcLampSpr(side) {
  const [c, g] = mk(18, 52);
  rcFill(g, 8, 6, 2, 46, '#4b5068'); rcFill(g, 7, 48, 4, 4, '#3a3f54'); rcFill(g, 8, 6, 1, 46, '#6a7090');
  if (side === 'L') { rcFill(g, 9, 4, 8, 2, '#4b5068'); rcFill(g, 14, 6, 4, 2, '#f4f1e2'); rcFill(g, 15, 8, 2, 1, '#ffe9a8'); }
  else if (side === 'R') { rcFill(g, 0, 4, 9, 2, '#4b5068'); rcFill(g, 0, 6, 4, 2, '#f4f1e2'); rcFill(g, 1, 8, 2, 1, '#ffe9a8'); }
  else { rcFill(g, 0, 4, 18, 2, '#4b5068'); rcFill(g, 0, 6, 4, 2, '#f4f1e2'); rcFill(g, 14, 6, 4, 2, '#f4f1e2'); rcFill(g, 1, 8, 2, 1, '#ffe9a8'); rcFill(g, 15, 8, 2, 1, '#ffe9a8'); }
  return c;
}
function rcPillarSpr() { const [c, g] = mk(8, 40); rcFill(g, 0, 0, 8, 40, '#3c4259'); rcFill(g, 0, 0, 2, 40, '#555d78'); rcFill(g, 6, 0, 2, 40, '#2a2f42'); rcFill(g, 0, 0, 8, 2, '#6b7390'); for (let y = 6; y < 40; y += 8) rcFill(g, 0, y, 8, 1, '#2a2f42'); rcFill(g, 2, 30, 4, 6, '#d6a93a'); return c; }
function rcTreeSpr() {
  const [c, g] = mk(26, 44);
  rcFill(g, 12, 38, 3, 6, '#4a3322');
  const tiers = [[3, 11, 18], [10, 7, 24], [19, 3, 22]];
  tiers.forEach(([y, hw, _], i) => { for (let r = 0; r < 14; r++) { const w = Math.round(hw * 0 + 2 + (r / 13) * (hw + 2 + i * 2)); rcFill(g, 13 - w, y + r + 6, w * 2, 1, r % 3 === 0 ? '#2f7a4a' : '#1f5a3a'); } });
  rcFill(g, 12, 3, 3, 3, '#ffe27a'); rcFill(g, 11, 4, 5, 1, '#fff2b0'); rcFill(g, 13, 1, 1, 6, '#ffe27a');
  const cols = ['#ffd25a', '#ff5a6a', '#ffffff', '#7ad0ff'];
  for (let i = 0; i < 26; i++) { const y = 12 + Math.floor(rcH(i * 3 + 1) * 24), w = Math.max(1, Math.round((y - 6) / 36 * 24)), x = 13 + Math.round((rcH(i * 5 + 2) - 0.5) * w * 1.6); rcFill(g, x, y, 1, 1, cols[i % 4]); }
  rcFill(g, 8, 22, 5, 1, '#e8eefa'); rcFill(g, 15, 30, 6, 1, '#e8eefa');
  return c;
}
function rcFlipSpr(src) { const [c, g] = mk(src.width, src.height); g.translate(src.width, 0); g.scale(-1, 1); g.drawImage(src, 0, 0); return c; } // pre-flipped so it reads right in the mirrored view
function rcSignSpr() {
  const [c, g] = mk(34, 38);
  rcFill(g, 16, 14, 2, 24, '#4b5068'); rcFill(g, 2, 2, 30, 14, '#ffffff'); rcFill(g, 3, 3, 28, 12, '#1b50a8');
  rcFill(g, 6, 6, 16, 2, '#ffffff'); rcFill(g, 6, 10, 11, 2, '#ffffff'); rcFill(g, 22, 8, 6, 2, '#ffffff'); rcFill(g, 26, 6, 2, 6, '#ffffff'); rcFill(g, 24, 7, 2, 4, '#ffffff');
  rcFill(g, 2, 17, 30, 8, '#ffffff'); rcFill(g, 3, 18, 28, 6, '#2a2d3a'); rcFill(g, 6, 20, 5, 2, '#ffcf6a'); rcFill(g, 14, 20, 10, 2, '#ffffff');
  return c;
}
function rcBldSpr(v, vr) {
  const W = 84, H = v === 4 ? 150 : 104 + vr * 14 + (v === 1 ? 10 : 0), [c, g] = mk(W, H);
  const PAL = [['#7b8197', '#5e6479', '#c8cfe2'], ['#b8a07c', '#98805f', '#4a3c46'], ['#d4c1a2', '#b9a587', '#9c5848'], ['#4d6a8e', '#38506f', '#8fb0d2'], ['#c4a982', '#a38a66', '#57485a']][v];
  const wc = i => rcH(i * 13 + v * 7 + vr * 3) < 0.55 ? '#ffd27a' : '#232a48';
  const shopY = H - 13;
  if (v === 4) {
    rcFill(g, 0, 88, W, H - 88, PAL[0]); rcFill(g, 26, 22, 32, H - 22, PAL[0]); rcFill(g, 26, 22, 3, H - 22, PAL[1]); rcFill(g, 55, 22, 3, H - 22, PAL[1]);
    for (let r = 0; r < 24; r++) { const w = Math.round(1 + r * 0.6); rcFill(g, 42 - w, r, w * 2, 1, r < 3 ? '#e8eefa' : '#4f6f8a'); }
    rcFill(g, 40, 0, 4, 6, '#d6bb5a'); rcFill(g, 41, 24, 2, 0, PAL[1]);
    g.fillStyle = '#f2ead2'; g.beginPath(); g.arc(42, 40, 6, 0, 6.3); g.fill(); rcFill(g, 41, 36, 2, 5, '#3a3430'); rcFill(g, 41, 40, 5, 2, '#3a3430');
    for (let y = 54; y < 88; y += 12) { rcFill(g, 36, y, 4, 8, '#232a48'); rcFill(g, 44, y, 4, 8, '#232a48'); rcFill(g, 37, y + 1, 2, 5, '#ffd27a'); rcFill(g, 45, y + 1, 2, 5, '#ffd27a'); }
    for (let x = 4; x < 24; x += 8) { rcFill(g, x, 98, 4, 14, '#232a48'); rcFill(g, x + 1, 99, 2, 11, '#ffd27a'); rcFill(g, x + 1, 97, 2, 1, PAL[1]); }
    for (let x = 62; x < 82; x += 8) { rcFill(g, x, 98, 4, 14, '#232a48'); rcFill(g, x + 1, 99, 2, 11, '#ffd27a'); }
    rcFill(g, 0, 88, 26, 2, '#e8eefa'); rcFill(g, 58, 88, 26, 2, '#e8eefa'); rcFill(g, 26, 22, 32, 1, '#e8eefa');
    rcFill(g, 34, H - 26, 16, 26, '#3a2f2a'); rcFill(g, 36, H - 24, 12, 24, '#ffcf7a');
  } else {
    rcFill(g, 0, 8, W, H - 8, PAL[0]); rcFill(g, 0, 8, 2, H - 8, PAL[1]); rcFill(g, W - 2, 8, 2, H - 8, PAL[1]);
    if (v === 1) { for (let r = 0; r < 9; r++) rcFill(g, r * 1, 8 - r, W - r * 2, 1, PAL[2]); rcFill(g, 0, 0, W, 0, PAL[2]); rcFill(g, 8, 0, W - 16, 1, '#e8eefa'); for (const dx of [14, 56]) { rcFill(g, dx, 2, 12, 8, PAL[1]); rcFill(g, dx + 1, 3, 10, 6, '#232a48'); rcFill(g, dx + 3, 4, 3, 4, '#ffd27a'); } }
    else if (v === 0) { rcFill(g, 0, 4, W, 4, PAL[1]); rcFill(g, 0, 3, W, 1, '#e8eefa'); }
    else if (v === 2) { rcFill(g, 0, 5, W, 3, PAL[2]); rcFill(g, 0, 4, W, 1, '#e8eefa'); }
    else { rcFill(g, 0, 7, W, 1, '#e8eefa'); }
    for (let y = 14, i = 0; y < shopY - 7; y += 12, i++) {
      if (v === 0) { for (let x = 4; x < W - 4; x += 15) { rcFill(g, x, y, 13, 6, '#232a48'); rcFill(g, x + 1, y + 1, 5, 4, wc(i * 9 + x)); rcFill(g, x + 7, y + 1, 5, 4, wc(i * 9 + x + 1)); } }
      else if (v === 3) { for (let x = 4; x < W - 4; x += 8) { rcFill(g, x, y, 7, 9, rcH(i * 11 + x) < 0.4 ? '#ffd27a' : '#2a3d5c'); rcFill(g, x, y, 7, 1, PAL[2]); } }
      else { for (let x = 6; x < W - 6; x += 13) { rcFill(g, x - 1, y - 1, 8, 9, PAL[1]); rcFill(g, x, y, 6, 7, wc(i * 7 + x)); rcFill(g, x + 3, y, 1, 7, PAL[1]); if (v === 2 && i % 2 === 0) { rcFill(g, x - 2, y + 8, 10, 1, '#6c5a4a'); } } }
    }
    rcFill(g, 0, shopY, W, 13, '#2a2f45');
    for (let x = 3, i = 0; x < W - 8; x += 14, i++) { rcFill(g, x, shopY + 2, 11, 9, ['#ffcf7a', '#ffb0a0', '#bfe3ff', '#ffe9a8'][(i + v) & 3]); rcFill(g, x - 1, shopY, 13, 3, i & 1 ? '#c6402e' : '#eceff6'); }
    for (let x = 1; x < W; x += 4) rcFill(g, x, shopY - 1, 1, 1, ['#ffd25a', '#ff5a6a', '#7ad0ff', '#7ad07a'][(x >> 2) & 3]);
  }
  rcFill(g, 0, 8 - (v === 4 ? 8 : 0), 0, 0, '#fff');
  return c;
}
function rcBgLayers() {
  const W = 640, [fc, fg] = mk(W, 96), [nc, ng] = mk(W, 48);
  for (let x = 0; x < W; x++) { const a = x / W * 6.2832, h = 22 + Math.sin(a * 2) * 9 + Math.sin(a * 5 + 1) * 5 + Math.sin(a * 11) * 2; fg.fillStyle = '#3a3566'; fg.fillRect(x, 96 - Math.round(h), 1, Math.round(h)); }
  for (let i = 0; i < 150; i++) { const x = Math.floor(rcH(i * 3 + 1) * W), a = x / W * 6.2832, h = 22 + Math.sin(a * 2) * 9 + Math.sin(a * 5 + 1) * 5, y = 96 - Math.round(h) + 2 + Math.floor(rcH(i * 7 + 2) * (h - 3)); fg.fillStyle = rcH(i) < 0.7 ? '#ffd27a' : '#ffa86a'; fg.fillRect(x, y, 1, 1); }
  // Fernsehturm
  { const tx = 430, a = tx / W * 6.2832, hb = 22 + Math.sin(a * 2) * 9 + Math.sin(a * 5 + 1) * 5, by = 96 - Math.round(hb) + 2; rcFill(fg, tx, by - 60, 2, 62, '#2b2750'); rcFill(fg, tx - 4, by - 36, 10, 6, '#302b58'); rcFill(fg, tx - 3, by - 35, 8, 1, '#ffd27a'); rcFill(fg, tx - 2, by - 38, 6, 2, '#2b2750'); rcFill(fg, tx, by - 70, 1, 12, '#2b2750'); rcFill(fg, tx, by - 71, 1, 1, '#ff4a4a'); }
  // the city skyline, with the station tower and its star
  let x = 0, i = 0;
  while (x < W) { const w = 8 + Math.floor(rcH(i * 5 + 3) * 12), h = 12 + Math.floor(rcH(i * 3 + 4) * 22); ng.fillStyle = '#242b55'; ng.fillRect(x, 48 - h, w - 1, h); for (let wy = 48 - h + 3; wy < 46; wy += 4) for (let wx = x + 2; wx < x + w - 3; wx += 3) if (rcH(wx * 7 + wy) < 0.3) rcFill(ng, wx, wy, 1, 2, '#ffd27a'); x += w; i++; }
  { const sx = 150; rcFill(ng, sx, 8, 8, 40, '#2a3160'); rcFill(ng, sx + 1, 12, 6, 1, '#ffd27a'); ng.strokeStyle = '#e8eefa'; ng.lineWidth = 1; ng.beginPath(); ng.arc(sx + 4, 4, 4, 0, 6.3); ng.stroke(); rcFill(ng, sx + 4, 0, 1, 8, '#e8eefa'); rcFill(ng, sx + 1, 6, 3, 1, '#e8eefa'); rcFill(ng, sx + 5, 6, 3, 1, '#e8eefa'); rcFill(ng, sx + 3, 4, 2, 2, '#e8eefa'); }
  return { fc, nc, W };
}
function rcInit() {
  if (RCS) return;
  RCS = { car: {}, bld: [], lampL: rcLampSpr('L'), lampR: rcLampSpr('R'), lampM: rcLampSpr('M'), pil: rcPillarSpr(), tree: rcTreeSpr(), sign: rcFlipSpr(rcSignSpr()), me: rcEnyaqSpr(), bg: rcBgLayers() };
  for (let v = 0; v < 5; v++) { RCS.bld[v] = []; for (let r = 0; r < 3; r++) RCS.bld[v][r] = rcBldSpr(v, r); }
  setRCT(rcBuildTrack());
}
const rcCarImg = (k, col, front) => { const key = k + col + (front ? 'f' : 'b'); return RCS.car[key] || (RCS.car[key] = rcCarSpr(k, col, front)); };

export { RCS, rcCarImg, rcInit };
