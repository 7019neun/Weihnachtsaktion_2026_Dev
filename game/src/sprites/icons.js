/* Small pixel icons (map pins, studio lanes). */
import { mk, px, r } from '../engine/gfx.js';

/* ---------- small pixel icons (map pins, studio lanes) ---------- */
function pixIcon(key, col) {
  const [c, g] = mk(16, 16), B = '#3a2a3c';
  const rr = (x, y, w, h, k) => r(g, x, y, w, h, k);
  if (key === 'church') { rr(7, 0, 2, 4, B); rr(6, 1, 4, 1, B); rr(5, 4, 6, 2, '#a8795f'); rr(4, 6, 8, 3, '#c19478'); rr(1, 9, 14, 6, '#e8dfce'); rr(1, 9, 14, 1, B); rr(1, 15, 14, 1, B); rr(6, 10, 4, 5, '#6a4a40'); rr(2, 11, 2, 2, '#8fb8e8'); rr(12, 11, 2, 2, '#8fb8e8'); rr(5, 4, 6, 1, B); rr(4, 6, 8, 1, B); }
  else if (key === 'market') { for (let i = 0; i < 6; i++) rr(1 + i * 2 + (i > 2 ? 0 : 0), 2, 2, 5, i % 2 ? '#f6ecd9' : '#c4565f'); rr(1, 1, 12, 1, B); rr(1, 7, 12, 1, B); rr(2, 8, 2, 6, '#8a6150'); rr(10, 8, 2, 6, '#8a6150'); rr(1, 11, 12, 3, '#c19478'); rr(1, 11, 12, 1, B); rr(1, 14, 12, 1, B); rr(5, 9, 4, 2, '#e6c36a'); }
  else if (key === 'station') { rr(2, 1, 12, 12, '#f2b90f'); rr(2, 1, 12, 1, B); rr(2, 13, 12, 1, B); rr(2, 1, 1, 12, B); rr(13, 1, 1, 12, B); rr(4, 3, 8, 5, '#171d28'); rr(4, 3, 8, 1, '#37465c'); rr(4, 10, 2, 2, '#fff3c4'); rr(10, 10, 2, 2, '#fff3c4'); rr(3, 14, 3, 2, B); rr(10, 14, 3, 2, B); rr(7, 3, 2, 5, '#f2b90f'); }
  else if (key === 'forest') { rr(7, 11, 2, 4, '#8a6150'); [[7, 0, 1], [5, 3, 5], [3, 6, 9], [1, 9, 13]].forEach(([x, y, w], i) => { const h = 3 + (i ? 1 : 0); rr(8 - Math.ceil(w / 2) - (w === 1 ? 0 : 0), y, w, h, i % 2 ? '#3b6354' : '#4d7a65'); }); rr(6, 0, 4, 3, '#4d7a65'); rr(5, 3, 6, 3, '#3b6354'); rr(3, 6, 10, 3, '#4d7a65'); rr(2, 9, 12, 3, '#3b6354'); rr(7, 12, 2, 3, '#8a6150'); rr(6, 0, 4, 1, '#a6c8ac'); }
  else if (key === 'bell') { rr(7, 0, 2, 2, col || B); rr(5, 2, 6, 2, col || '#e6c36a'); rr(4, 4, 8, 5, col || '#e6c36a'); rr(3, 9, 10, 3, col || '#e6c36a'); rr(2, 12, 12, 1, B); rr(7, 13, 2, 2, B); rr(5, 3, 2, 5, '#fff0b0'); }
  else if (key === 'trumpet') { rr(0, 7, 8, 2, col || '#f2c744'); rr(8, 4, 3, 8, col || '#f2c744'); rr(11, 2, 3, 12, col || '#f2c744'); rr(1, 5, 4, 2, '#d9a52c'); rr(3, 9, 4, 2, '#d9a52c'); rr(11, 2, 1, 12, '#fff0a0'); rr(2, 4, 1, 3, B); rr(4, 4, 1, 3, B); }
  else if (key === 'gear') { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; rr(Math.round(7 + Math.cos(a) * 6), Math.round(7 + Math.sin(a) * 6), 2, 2, col || '#8f8aa3'); } rr(3, 3, 10, 10, col || '#8f8aa3'); rr(6, 6, 4, 4, B); rr(4, 4, 3, 1, '#e6e3ee'); }
  else if (key === 'bird') { rr(4, 5, 8, 5, col || '#6fa0d8'); rr(2, 3, 5, 5, '#fff6e6'); rr(2, 2, 5, 2, col || '#6fa0d8'); px(g, 3, 5, B); rr(0, 5, 2, 1, '#f0a030'); rr(5, 8, 6, 3, '#f2d45c'); rr(11, 7, 4, 1, '#4d7ab8'); rr(5, 11, 1, 3, '#8a6150'); rr(8, 11, 1, 3, '#8a6150'); }
  return c;
}

export { pixIcon };
