/* Things you can use after the story, and the per-frame logic around them. */
import { $, T } from '../engine/canvas.js';
import { actors, cur } from '../engine/tilemap.js';
import { NOTES, ROOST_TOP, SLOT_X } from '../scenes/garden/sprites.js';
import { Ln, lang, tr } from '../engine/i18n.js';
import { UI } from '../data/texts.js';
import { story } from './state.js';
import { thinkShow, tip } from './hud.js';
import { snd } from '../engine/audio/synth.js';
import { frozen, heart, p, parts } from './player.js';
import { allHens } from './hens.js';
import { say } from './dialog.js';
import { ALTAR_TXT, REC_IDS, SRC, STALLTXT } from './places.js';
import { registerUseHandler } from './interact.js';
import { daw, dawRefresh, openDaw, playJingle } from '../scenes/studio/daw.js';
import { showEnd } from './ui/ending.js';
import { finishRecord, ringPhone, startCall, startRecord } from './recording.js';
import { garageUse } from '../scenes/garage/garage.js';
import { travelMap } from './travel-map.js';

/* ---------- things you can use, and the per-frame logic of all of it ---------- */
function useExtra(it) {
  const id = it.id;
  if (REC_IDS[id]) { startRecord(id, it); return true; }
  if (id === 'leave') { if (cur.name === 'studio') say([Ln(null, 'Not yet. The jingle comes first.', 'Noch nicht. Erst kommt der Jingle.')]); else travelMap.open(); return true; }
  if (id === 'pc') { openDaw(); return true; }
  if (garageUse(it)) return true;
  if (id === 'altar') { say(ALTAR_TXT); return true; }
  if (STALLTXT[id]) { say(STALLTXT[id]); return true; }
  return false;
}
function updateNew(dt) {
  const R = story.recording;
  if (R) {
    R.t += dt; R.nt -= dt;
    if (R.nt <= 0) { R.nt = 0.3; parts.push({ x: R.q.x + (Math.random() - 0.5) * 14, y: R.q.y - 16, vx: (Math.random() - 0.5) * 12, vy: -14, life: 1.3, max: 1.3, spr: NOTES[(Math.random() * 7) | 0], g: 0 }); }
    $('recb').style.width = Math.min(100, R.t / R.dur * 100) + '%';
    if (R.t >= R.dur) finishRecord();
  }
  travelMap.tick(dt); // a pending travelMap.openIn() opens the map when it is due
  if (story.callT > 0) { story.callT -= dt; if (story.callT <= 0) ringPhone(); }
  if (story.callT2 > 0) { story.callT2 -= dt; if (story.callT2 <= 0) startCall(); }
  if (story.stage === 7 && !frozen) {
    if (cur.name === 'church' && p.y < 13.6 * T && p.y > 7 * T) tip('pew', { en: 'Hold SPACE to hop over the pews.', de: 'Halte LEERTASTE, um über die Bänke zu hüpfen.' }, 5);
    if (cur.name === 'station' && Math.hypot(p.x - 21 * T, p.y - 8 * T) < 90) tip('barrier', { en: 'The drill is fenced in. Hold SPACE to jump over the barrier.', de: 'Der Bohrer ist abgesperrt. Halte LEERTASTE, um über die Absperrung zu springen.' }, 6);
    if (cur.name === 'forest') { const b = actors.find(a => a.kind === 'bird'); if (b && Math.hypot(b.x - p.x, b.y - p.y) < 110) tip('sneak', { en: 'Birds are shy. Hold CMD / C to creep closer without scaring it.', de: 'Vögel sind scheu. Halte CMD / C, um dich leise anzuschleichen.' }, 6); }
  }
  const E = story.end;
  if (E) {
    E.t += dt; story.gloom = Math.max(0, story.gloom - dt / 3.2);
    if (E.t > 0.6) story.rainbow = Math.min(1, story.rainbow + dt / 2.2);
    if (E.t > 0.9 && !E.played) { E.played = true; playJingle(story.jingle); thinkShow({ en: 'The mist is gone. And there is a rainbow!', de: 'Der Nebel ist weg. Und da ist ein Regenbogen!' }, 5); }
    E.h -= dt; if (E.t > 1.2 && E.h <= 0) { E.h = 0.5; const i = (Math.random() * 7) | 0; heart(SLOT_X[i], ROOST_TOP - 6); const hh = allHens().find(h => h.slot === i); if (hh) hh.react = 1.4; }
    if (E.t > 8 && !E.card) { E.card = true; showEnd(); }
  }
}
function extraLang() {
  travelMap.refresh(); if (daw.built) dawRefresh();
  $('tlang').textContent = '🌐 ' + (lang === 'en' ? 'English' : 'Deutsch'); $('tsnd').textContent = '♪ ' + UI[lang].mSndT + ': ' + (snd ? UI[lang].mOn : UI[lang].mOff);
  if (story.recording) $('rect').textContent = 'REC · ' + tr(SRC[story.recording.id].lab);
  document.title = document.title;
}

registerUseHandler(useExtra);

export { extraLang, updateNew };
