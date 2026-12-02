/* The finale: all seven hens are home and the roost plays its scale. */
import { ctx } from '../../engine/canvas.js';
import { INK } from '../../engine/palette.js';
import { NOTE_COL, ROOST_TOP, SLOT_X } from './sprites.js';
import { RM, tr } from '../../engine/i18n.js';
import { SCENES } from '../../data/dialogue.js';
import { story } from '../../game/state.js';
import { TOASTS, toast } from '../../game/hud.js';
import { SCALE, tone } from '../../engine/audio/synth.js';
import { heart } from '../../game/player.js';
import { slotLit } from '../../game/hens.js';
import { dlg, say } from '../../game/dialog.js';

/* ---------- the finale: all seven hens are home and the roost plays its scale ---------- */
function updateFinale(dt) {
  const F = story.fin; if (!F || dlg.open) return;
  F.t += dt;
  if (F.phase === 0) {
    if (F.t > 0.5 && !F.played) { F.played = true; for (let i = 0; i < 7; i++) { tone(SCALE[i], 0.5, 'sine', 0.07, i * 0.16); } for (let i = 0; i < 7; i++) heart(SLOT_X[i], ROOST_TOP - 6 - (i % 2) * 4); }
    if (F.t > 2.2) { F.phase = 1; F.t = 0; say(SCENES.done, () => { story.fin = null; story.stage = 6; toast(tr(TOASTS.hens), 4); }); }
  }
}
function drawRoostExtras(cx, cy) {
  const y = Math.round(ROOST_TOP + 7 - cy);
  for (let i = 0; i < 7; i++) {
    const x = Math.round(SLOT_X[i] - cx), gold = false;
    ctx.fillStyle = INK; ctx.fillRect(x - 2, y - 2, 5, 5);
    ctx.fillStyle = gold ? '#f7d56a' : slotLit(i) ? NOTE_COL[i] : '#d8cfdd'; ctx.fillRect(x - 1, y - 1, 3, 3);
    if (gold && !RM && Math.floor(story.t * 3) % 2) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, y - 1, 1, 1); }
  }
}

export { drawRoostExtras, updateFinale };
