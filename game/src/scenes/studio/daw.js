/* The studio and its little DAW: building the jingle from the four recorded sounds. */
import { $ } from '../../engine/canvas.js';
import { setPrev } from '../../engine/clock.js';
import { pixIcon } from '../../sprites/icons.js';
import { tr } from '../../engine/i18n.js';
import { maps, setQSig, story } from '../../game/state.js';
import { bell, snd } from '../../engine/audio/synth.js';
import { ovOpen } from '../../game/player.js';
import { changeMap } from '../../game/world.js';
import { beep, chirp, clack, thump, tick, trumpetNote } from '../../engine/audio/sounds.js';
import { focusSoon, onOverlayEscape, setOv } from '../../game/ui/overlays.js';
import { gameAudio } from '../../engine/audio/audio.js';
import { prepareMelody, stepNotes } from '../../game/melodies.js';
import { DAW } from '../../AudioSettings.js';
import { outroOn, startOutro } from '../cutscenes/intro.js';

/* the studio and its little DAW */
const TRACKS = [
  { ic: 'bell', n: { en: 'Bells', de: 'Glocken' }, col: '#f3d98a' }, { ic: 'trumpet', n: { en: 'Trumpet', de: 'Trompete' }, col: '#f0a86a' },
  { ic: 'gear', n: { en: 'Machines', de: 'Maschinen' }, col: '#7fb8d8' }, { ic: 'bird', n: { en: 'Bird', de: 'Vogel' }, col: '#8fc79a' }
];
const BELL_N = [932.33, 830.61, 783.99, 698.46, 622.25, 698.46, 783.99, 622.25];
const TRUMP_N = [311.13, 293.66, 261.63, 233.08, 207.65, 196.0, 174.61, 155.56];
const MACH = ['k', 'h', 's', 'h', 'k', 'h', 's', 'h'];
/* (Dec 10) the synth's notes, until ke_midi_studio.midi is loaded: the same songs in Eb major as the file (bells Deck the
   Halls, trumpet Joy to the World, bird We Wish You a Merry Christmas) */
const BIRD_N = [[2900, 3480], [4645, 3871], [3871, 4645], [5214, 4345], [3871, 4645], [4385, 3654], [3255, 3906], [3906, 3255]];
/* the delivered samplers play the tracks (assets/audio/sampler), with the synth's note values until the MIDI file is
   loaded; without the audio engine (or until a sampler is loaded) the synth plays. Which sampler, velocity and
   transposition: DAW in src/AudioSettings.js.
     bells     bell sampler            machines  percmetal (kick, hat) and percsaw (snare)
     trumpet   trumpet sampler         bird      bird sampler (its recordings take turns) */
const midi = f => Math.round(69 + 12 * Math.log2(f / 440));
const BIRD_LOW = Math.min(...BIRD_N.map(b => b[0]));
const SAMPLED = [
  { ...DAW.bells, notes: BELL_N.map(midi) },
  { ...DAW.trumpet, notes: TRUMP_N.map(midi) },
  null,                                                 // the machines: DAW.machines, one sampler per kind of hit
  // the synth bird sweeps around 3.3-4.8 kHz; the bird sampler plays its recordings at C4 with the same contour
  // (semitones above the lowest chirp), and its 4 recordings take turns
  { ...DAW.bird, notes: BIRD_N.map(b => 60 + Math.round(12 * Math.log2(b[0] / BIRD_LOW))) },
].map(s => s && { ...s, inst: s.instrument, vel: s.velocity });
const MACH_KEY = { k: 'kick', s: 'snare', h: 'hat' };
/* audio/midi/ke_midi_studio.midi sets the note of every step (channels 1 bells, 2 trumpet, 4 bird; 10 machines:
   36 kick, 38 snare, 42 hat), one eighth note per step; until it is loaded the values above play */
const STUDIO_CH = [0, 1, 9, 3];
const MACH_KIND = { kick: 'k', snare: 's', hat: 'h' };
let fromMidi = false;
function applyMidi() {
  if (fromMidi) return;
  const st = stepNotes('studio', 8); if (!st) return;
  fromMidi = true;
  SAMPLED.forEach((s, ti) => { const row = st[STUDIO_CH[ti]]; if (s && row) s.notes = s.notes.map((n, i) => (row[i] != null ? row[i] : n)); });
  const m = st[STUDIO_CH[2]]; if (m) m.forEach((k, i) => { if (MACH_KIND[k]) MACH[i] = MACH_KIND[k]; });
}
function loadSamplers() {
  for (const s of SAMPLED) if (s) gameAudio.loadInstrument(s.inst, { ...s.opts, warm: s.notes.map(n => n + (s.shift || 0)) });
  const perc = {};
  for (const h of Object.values(DAW.machines)) (perc[h.instrument] || (perc[h.instrument] = [])).push(h.note);
  for (const [inst, notes] of Object.entries(perc)) gameAudio.loadInstrument(inst, { warm: notes });
  prepareMelody('studio');
}
function sampled(ti, si) {
  applyMidi();
  if (ti === 2) { const h = DAW.machines[MACH_KEY[MACH[si]]]; return !!h && !!gameAudio.playNote(h.instrument, h.note, h.velocity); }
  const s = SAMPLED[ti]; return !!s && !!gameAudio.playNote(s.inst, s.notes[si] + (s.shift || 0), s.vel);
}
const daw = { grid: [0, 1, 2, 3].map(() => new Array(8).fill(false)), playing: false, step: -1, timer: null, busy: false, built: false };
function dawHit(ti, si) {
  if (snd && sampled(ti, si)) return;
  applyMidi();
  if (ti === 0) bell(BELL_N[si], 0.09);
  else if (ti === 1) trumpetNote(TRUMP_N[si], 0.26, 0, 0.07);
  else if (ti === 2) { const m = MACH[si]; if (m === 'k') thump(0, 0.14); else if (m === 's') { clack(0, 0.12); beep(0, 0.025); } else tick(0, 0.08); }
  else chirp(BIRD_N[si][0], BIRD_N[si][1], 0.09, 0, 0.06);
}
function buildDaw() {
  const el = $('dawgrid'); el.innerHTML = '';
  TRACKS.forEach((t, ti) => {
    const row = document.createElement('div'); row.className = 'daw-row';
    const lab = document.createElement('div'); lab.className = 'daw-lab'; const lb = document.createElement('button'); lb.type = 'button'; lb.dataset.t = ti;
    lb.appendChild(pixIcon(t.ic, t.col)); const sp = document.createElement('span'); lb.appendChild(sp); lb.addEventListener('click', () => dawHit(ti, 0)); lab.appendChild(lb); row.appendChild(lab);
    for (let si = 0; si < 8; si++) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'stp'; b.dataset.t = ti; b.dataset.s = si; b.style.setProperty('--c', t.col);
      b.addEventListener('click', () => { daw.grid[ti][si] = !daw.grid[ti][si]; if (daw.grid[ti][si]) dawHit(ti, si); dawRefresh(); }); row.appendChild(b);
    }
    el.appendChild(row);
  });
  daw.built = true;
}
function dawOk() { return daw.grid.every(r => r.some(Boolean)) && daw.grid.flat().filter(Boolean).length >= 6; }
function dawRefresh() {
  document.querySelectorAll('#dawgrid .stp').forEach(b => { const on = daw.grid[+b.dataset.t][+b.dataset.s]; b.classList.toggle('on', on); b.classList.toggle('play', daw.playing && +b.dataset.s === daw.step); b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.setAttribute('aria-label', tr(TRACKS[+b.dataset.t].n) + ' ' + (+b.dataset.s + 1)); });
  document.querySelectorAll('#dawgrid .daw-lab span').forEach((s, i) => { s.textContent = tr(TRACKS[i].n); });
  const n = daw.grid.flat().filter(Boolean).length;
  $('dawn').textContent = tr({ en: 'Clips', de: 'Clips' }) + ' ' + n;
  $('dplay').textContent = (daw.playing ? '■ ' : '▶ ') + tr(daw.playing ? { en: 'Stop', de: 'Stopp' } : { en: 'Play', de: 'Abspielen' });
  $('dexp').disabled = !dawOk() || daw.busy;
  $('dawh').textContent = daw.busy ? '' : tr({ en: 'Click the squares to place your sounds on the timeline, then press Play. Use each of the four sounds at least once (6 clips or more), then export your jingle.', de: 'Klicke auf die Felder, um deine Klänge auf der Zeitleiste zu platzieren, und drücke dann auf Abspielen. Nutze jeden der vier Klänge mindestens einmal (insgesamt 6 Clips oder mehr), dann exportiere deinen Jingle.' });
  if (!daw.snd0 && !snd) $('dawh').textContent += ' ' + tr({ en: '(Sound is off. Switch it on in the menu.)', de: '(Der Ton ist aus. Schalte ihn im Menü ein.)' });
}
function dawStep() { daw.step = (daw.step + 1) % 8; daw.grid.forEach((row, ti) => { if (row[daw.step]) dawHit(ti, daw.step); }); dawRefresh(); }
function dawPlay() { if (daw.playing) { dawStop(); return; } daw.playing = true; daw.step = -1; dawStep(); daw.timer = setInterval(dawStep, DAW.stepMs); dawRefresh(); }
function dawStop() { daw.playing = false; daw.step = -1; if (daw.timer) clearInterval(daw.timer); daw.timer = null; dawRefresh(); }
let jingleT = [];
function stopJingle() { jingleT.forEach(clearTimeout); jingleT = []; }
function playJingle(grid) { if (!grid) return; stopJingle(); loadSamplers(); for (let si = 0; si < 8; si++) jingleT.push(setTimeout(() => grid.forEach((row, ti) => { if (row[si]) dawHit(ti, si); }), si * DAW.stepMs)); }
function openDaw() {
  if (ovOpen) return; if (!daw.built) buildDaw();
  loadSamplers();      // (once; they stay loaded for the jingle at the end)
  $('dup').hidden = true; daw.busy = false; $('dawov').hidden = false; setOv('daw'); dawRefresh(); focusSoon(document.querySelector('#dawgrid .stp'));
}
function closeDaw() { dawStop(); $('dawov').hidden = true; setOv(null); setPrev(performance.now()); }
function startExport() {
  dawStop(); daw.busy = true; $('dup').hidden = false; $('dgo').hidden = true; dawRefresh();
  story.jingle = daw.grid.map(r => r.slice()); let t = 0; const total = 4;
  const msg = [{ en: 'Swobi is mixing down your jingle...', de: 'Swobi mischt deinen Jingle ab...' }, { en: 'Uploading to the Klangerfinder server...', de: 'Lade auf den Klangerfinder-Server hoch...' }, { en: 'Sending it to Santa...', de: 'Schicke ihn an Santa...' }];
  const iv = setInterval(() => {
    t += 0.06; $('dupb').style.width = Math.min(100, t / total * 100) + '%';
    if (t >= total) { clearInterval(iv); $('dupt').textContent = tr({ en: 'Done! Santa has his new jingle.', de: 'Fertig! Santa hat seinen neuen Jingle.' }); $('dgo').hidden = false; playJingle(story.jingle); focusSoon($('dgo')); }
    else $('dupt').textContent = tr(msg[Math.min(2, Math.floor(t / total * 3))]);
  }, 60);
}
function finishStudio() {
  dawStop(); stopJingle(); // Continue must silence a loop started with Play after the export
  daw.busy = false; $('dawov').hidden = true; setOv(null); setPrev(performance.now());
  if (story.stage >= 10) return; // (Dec 10) the studio again later, through the office door: a new jingle, the story stays where it is
  story.stage = 10; setQSig('#');
  if (outroOn()) startOutro(); else changeMap('office', maps.office.start); // the outro: Ari calls Santa, then the office (scenes/cutscenes/intro.js)
}

onOverlayEscape('daw', () => { if (!daw.busy) closeDaw(); });

export { SAMPLED, closeDaw, daw, dawPlay, dawRefresh, finishStudio, openDaw, playJingle, startExport };
