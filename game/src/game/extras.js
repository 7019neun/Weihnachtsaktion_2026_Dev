/* Things you can use after the story, and the per-frame logic around them. */
import { $ } from '../engine/canvas.js';
import { actors, cur } from '../engine/tilemap.js';
import { NOTES, ROOST_TOP, SLOT_X } from '../scenes/garden/sprites.js';
import { Ln, lang, tr } from '../engine/i18n.js';
import { story } from './state.js';
import { thinkShow } from './hud.js';
import { frozen, heart, p, parts } from './player.js';
import { allHens } from './hens.js';
import { say } from './dialog.js';
import { ALTAR_TXT, REC_IDS, SPAWN, SRC, STALLTXT } from './places.js';
import { changeMap } from './world.js';
import { STUDIO_DOOR_AT } from '../scenes/office/map.js';
import { registerUseHandler } from './interact.js';
import { daw, dawRefresh, openDaw, playJingle } from '../scenes/studio/daw.js';
import { showEnd } from './ui/ending.js';
import { finishRecord, ringPhone, startCall, startRecord } from './recording.js';
import { garageUse } from '../scenes/garage/garage.js';
import { travelMap } from './travel-map.js';
import { giftDone, giftStart, giftTick } from './gift.js';

/* ---------- things you can use, and the per-frame logic of all of it ---------- */
function useExtra(it) {
  const id = it.id;
  if (REC_IDS[id]) { startRecord(id, it); return true; }
  if (id === 'leave') { // the studio's door: shut until the jingle is done, then it leads back into the office (Dec 10)
    if (cur.name !== 'studio') travelMap.open();
    else if (story.stage >= 10) changeMap('office', { x: STUDIO_DOOR_AT.x, y: STUDIO_DOOR_AT.y + 8, dir: 'd' });
    else say([Ln(null, 'Not yet. The jingle comes first.', 'Noch nicht. Erst kommt der Jingle.')]);
    return true; }
  if (id === 'studiodoor') { // the office's door to the studio (Dec 10): open once the jingle is done
    if (story.stage >= 10) changeMap('studio', SPAWN.studio);
    else say([Ln(null, 'The studio. First we need the sounds for the jingle.', 'Das Studio. Erst brauchen wir die Klänge für den Jingle.')]);
    return true; }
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
  }
  const E = story.end;
  if (E) {
    E.t += dt; story.gloom = Math.max(0, story.gloom - dt / 3.2);
    if (E.t > 0.6) story.rainbow = Math.min(1, story.rainbow + dt / 2.2); // (Dec 15) the rainbow again (taken out on Dec 9), game/effects.js draws it
    if (E.t > 0.9 && !E.played) { E.played = true; playJingle(story.jingle); thinkShow({ en: 'The mist is gone. And there is a rainbow!', de: 'Der Nebel ist weg. Und da ist ein Regenbogen!' }, 5); }
    E.h -= dt; if (E.t > 1.2 && E.h <= 0) { E.h = 0.5; const i = (Math.random() * 7) | 0; heart(SLOT_X[i], ROOST_TOP - 6); const hh = allHens().find(h => h.slot === i); if (hh) hh.react = 1.4; }
    if (E.t > 4.5 && !E.gift) { E.gift = true; giftStart(); } // Santa's ornament comes down from the top of the rainbow (game/gift.js), after the thought
    giftTick(dt);
    if (E.t > 8 && giftDone() && !E.card) { E.card = true; showEnd(); } // the end card waits for the bell
  }
}
function extraLang() {
  travelMap.refresh(); if (daw.built) dawRefresh();
  $('tlang').textContent = '🌐 ' + (lang === 'en' ? 'English' : 'Deutsch');
  if (story.recording) $('rect').textContent = 'REC · ' + tr(SRC[story.recording.id].lab);
  document.title = document.title;
}

registerUseHandler(useExtra);

export { extraLang, updateNew };
