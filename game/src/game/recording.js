/* Recording a sound at a place (what each place sounds like, the REC indicator), and the phone call after the fourth sound. */
import { $ } from '../engine/canvas.js';
import { tr } from '../engine/i18n.js';
import { SCENES } from '../data/dialogue.js';
import { setQSig, story } from './state.js';
import { toast } from './hud.js';
import { sfx, tone } from '../engine/audio/synth.js';
import { heart, p } from './player.js';
import { say } from './dialog.js';
import { SRC, recCount, recDone } from './places.js';
import { JB, beep, bigBell, birdCall, clack, noiseHit, thump, trumpetNote } from '../engine/audio/sounds.js';
import { playMelody } from './melodies.js';
import { ipos } from './interact.js';
import { rcStart } from '../scenes/race/race.js';
import { RH_SONGS, rhStart } from '../minigames/rhythm.js';
import { travelMap } from './travel-map.js';
import { showFinisher } from './ui/finisher.js';

function playSrc(id) {
  // a melody on a sampler ducks the soundtrack while the recording plays (game/audio.js, SAMPLER_DUCK)
  const ducked = () => { if (story.recording) story.recording.sampler = true; };
  if (id === 'rope') { if (playMelody('church')) ducked(); else [[0, 311.13], [0.8, 293.66], [1.4, 261.63], [1.6, 233.08]].forEach(([t, f]) => bigBell(f, 0.15, t)); } // the MIDI melody on the bell sampler, else the synth
  else if (id === 'trumpet') { if (playMelody('market')) ducked(); else { let t = 0; JB.forEach(([f, d]) => { trumpetNote(f, d * 0.92, t, 0.085); t += d + 0.03; }); } }
  else if (id === 'ticket') { beep(0, 0.05); beep(0.32, 0.05); noiseHit(0.12, 0.05, 900, 1, 1.0); }
  else if (id === 'flap') { let t = 0; for (let i = 0; i < 28; i++) { clack(t, 0.07); t += 0.11 - i * 0.0028; } }
  else if (id === 'drill') for (let i = 0; i < 16; i++) { thump(i * 0.17, 0.12); noiseHit(0.06, 0.05, 1800, 1, i * 0.17); }
  else if (id === 'hbf' && playMelody('station')) ducked();   // the studio's machines pattern on percmetal / percsaw (Dec 16)
  else if (id === 'hbf') { playSrc('ticket'); setTimeout(() => { if (story.recording && story.recording.id === 'hbf') playSrc('flap'); }, 1000); setTimeout(() => { if (story.recording && story.recording.id === 'hbf') playSrc('drill'); }, 2500); }
  else if (id === 'bird') { // the bird sampler in the forest, else the synth
    let sampled = playMelody('forest');                       // the MIDI song (ke_midi_forest.midi) on the bird sampler
    if (!sampled) { sampled = birdCall(0.1, 0.05); birdCall(1.9, 0.045); } // else two calls (sampler or synth)
    if (sampled && story.recording) story.recording.sampler = true; // game/audio.js ducks the soundtrack while it plays
  }
}
function startRecord(id, it) {
  if (story.recording || !SRC[id]) return;
  const s = SRC[id], q = it ? ipos(it) : { x: p.x, y: p.y };
  const replay = s.sub ? story.rec.station[s.sub] : story.rec[s.place];
  p.dir = Math.abs(p.x - q.x) > Math.abs(p.y - q.y) ? (q.x > p.x ? 'r' : 'l') : (q.y > p.y ? 'd' : 'u');
  story.recording = { id, t: 0, dur: s.dur, nt: 0, q, replay: !!replay };
  $('rec').hidden = !!replay; $('recb').style.width = '0%'; $('rect').textContent = 'REC · ' + tr(s.lab);
  sfx('recStart');
  if (story.mg && RH_SONGS[id] && rhStart(id)) { story.recording.dur = 1e9; return; } // church bells, the bird, the station: played as an arrow rhythm game (part_n.js)
  if (!(story.mg && id === 'trumpet')) playSrc(id);
}
function finishRecord() {
  const R = story.recording; story.recording = null; $('rec').hidden = true;
  sfx('recStop');
  if (R.replay) return;
  const s = SRC[R.id];
  if (s.sub) story.rec.station[s.sub] = true; else story.rec[s.place] = true;
  const ok = recDone(s.place), n = recCount();
  for (let i = 0; i < 5; i++) heart(p.x + (i - 2) * 5, p.y - 30 - (i % 2) * 4);
  if (s.sub && !ok) { const k = Object.values(story.rec.station).filter(Boolean).length; toast(tr(s.got) + ' (' + k + '/3)', 3); setQuestDirty(); return; }
  setQuestDirty();
  // (Dec 10) the place is done: the quest finisher (game/ui/finisher.js) shows its item and plays the success stinger;
  // "Accept trophy" hands it to the recorder, then the story goes on: the map, or Ari's call after the fourth sound
  showFinisher(s.place, s.place === 'station' ? SRC.hbf.got : s.got, () => { if (n >= 4) { story.busy = true; story.callT = 1.2; } else travelMap.openIn(0.05); });
}
function setQuestDirty() { setQSig('#'); }
function ringPhone() {
  toast(tr({ en: 'Ari is calling...', de: 'Ari ruft an...' }), 3);
  for (let k = 0; k < 3; k++) { tone(1046, 0.12, 'square', 0.05, k * 0.55); tone(880, 0.12, 'square', 0.05, k * 0.55 + 0.15); }
  story.callT2 = 1.9;
}
function startCall() {
  say(SCENES.phone, () => { // then an instruction (a text, not a speech bubble), and off to the car
    story.busy = true; story.stage = 8.5; setQSig('#'); toast(tr({ en: 'You jump into the car and put your foot down.', de: 'Du springst ins Auto und gibst Gas.' }), 2.4);
    setTimeout(() => { story.busy = false; story.fadeDir = 1; story.fadeCb = () => { story.mg = null; rcStart(); }; }, 1600);
  });
}

export { finishRecord, ringPhone, setQuestDirty, startCall, startRecord };
