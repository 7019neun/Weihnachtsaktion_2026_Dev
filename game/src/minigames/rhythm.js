/* Rhythm recording: the arrow strip and its songs (church and market). */
import { $, VW, ctx } from '../engine/canvas.js';
import { down } from '../engine/input.js';
import { tr } from '../engine/i18n.js';
import { story } from '../game/state.js';
import { toast } from '../game/hud.js';
import { tone } from '../engine/audio/synth.js';
import { gameAudio } from '../engine/audio/audio.js';
import { beep, bigBell, clack, noiseHit, sweep, thump, tick } from '../engine/audio/sounds.js';
import { arcText, arcTextW } from '../engine/font3x5.js';
import { melodyLoaded, melodyNotes, noteOf, playMelodyDrum, playMelodyNote } from '../game/melodies.js';
import { SAMPLER_DUCK } from '../AudioSettings.js';

const MG_SLOW = 1.7, MG_SPD = 100, MG_ZX = 96, MG_COL = { left: '#7ec8ff', up: '#9be37d', down: '#ffb05c', right: '#ff7e9a' };
function mgArrow(dir, cx, cy, col) {
  const R0 = [[-4, -1, 5, 3], [1, -4, 1, 9], [2, -3, 1, 7], [3, -2, 1, 5], [4, -1, 1, 3]];
  const tf = ([x, y, w, h]) => dir === 'right' ? [x, y, w, h] : dir === 'left' ? [-x - w, y, w, h] : dir === 'up' ? [y, -x - w, h, w] : [-y - h, x, h, w];
  ctx.fillStyle = '#17121f'; for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) for (const q of R0) { const [x, y, w, h] = tf(q); ctx.fillRect(cx + x + ox, cy + y + oy, w, h); }
  ctx.fillStyle = col; for (const q of R0) { const [x, y, w, h] = tf(q); ctx.fillRect(cx + x, cy + y, w, h); }
}
const RH_D = ['left', 'up', 'down', 'right'];
const RH_SONGS = {
  // the church: the bell ringers ring Joy to the World, its descending scale (Dec 10: every scene melody is a Christmas
  // song in Eb major, written by tools/make-christmas-midi.mjs; the notes here are the synth's fallback, the same song)
  rope: { notes: [[622.25, 0.77, 'left'], [587.33, 0.57, 'up'], [523.25, 0.17, 'down'], [466.16, 1.17, 'right'], [415.3, 0.37, 'left'], [392.0, 0.77, 'up'], [349.23, 0.77, 'down'], [311.13, 1.37, 'right']],
    // the melody comes from audio/midi/ke_midi_church.midi when it is loaded (notes an octave below f, as the synth
    // plays them), the bell sampler plays it; the notes above and bigBell are the fallback
    melody: { scene: 'church', shift: -12 },
    play: (f, d) => bigBell(f / 2, 0.12, 0), miss: () => bigBell(98, 0.05, 0) },
  // the bird: Deck the Halls in chirps
  bird: { notes: [[2793.83, 0.645, 'up'], [2489.02, 0.195, 'left'], [2349.32, 0.42, 'down'], [2093.0, 0.42, 'down'], [1864.66, 0.42, 'down'], [2093.0, 0.42, 'up'], [2349.32, 0.42, 'up'], [1864.66, 0.67, 'right']],
    // the melody: audio/midi/ke_midi_forest.midi on the bird sampler (its G6 is the recordings' own pitch, C4 in the
    // file: 31 semitones below f). Older fallback: the forest scene's own sampler with the same mapping.
    melody: { scene: 'forest', shift: -31 },
    sampler: { ref: 1568, root: 60, velocity: 110 },
    play: (f, d) => { sweep(f, f * 1.25, Math.min(0.16, d * 0.7), 'sine', 0.05, 0); sweep(f * 1.25, f, 0.06, 'sine', 0.03, Math.min(0.16, d * 0.7)); }, miss: () => sweep(900, 600, 0.12, 'triangle', 0.03, 0) },
  // the station roof (Dec 16): the KE Studio's machines pattern (ke_midi_studio.midi, channel 10) on the percussion samplers,
  // kick and hat on percmetal, snare on percsaw (MELODIES.station in AudioSettings.js); no bells. The notes here are the
  // synth's fallback, the same pattern (the studio's synth machine sounds).
  hbf: { melody: { scene: 'station', shift: 0 }, notes: [[0, .27, 'down', 'kick'], [0, .27, 'left', 'hat'], [0, .27, 'up', 'snare'], [0, .27, 'right', 'hat'], [0, .27, 'down', 'kick'], [0, .27, 'left', 'hat'], [0, .27, 'up', 'snare'], [0, .27, 'right', 'hat']],
    play: (f, d, kind) => { if (kind === 'kick') thump(0, 0.14); else if (kind === 'snare') { clack(0, 0.12); beep(0, 0.025); } else if (kind === 'hat') tick(0, 0.08); else if (kind === 'flap') { for (let i = 0; i < 5; i++) clack(i * 0.04, 0.07); } else if (kind === 'drill') { for (let i = 0; i < 3; i++) { thump(i * 0.07, 0.12); noiseHit(0.05, 0.05, 1800, 1, i * 0.07); } } },
    miss: () => tone(196, 0.12, 'sawtooth', 0.03) }
};
let RH = null; // { id, song, st, kp, flash, tries, retry, done }
/* misses allowed per take (Dec 3): a missed or wrong arrow is forgiven twice, the third one starts the song again */
const RH_MISSES = 2;
const rhMissed = song => song.reduce((k, n) => k + (n.res === 2 ? 1 : 0), 0);
function rhStart(id) {
  const S = RH_SONGS[id]; if (!S) return false;
  // smp: the scene's own sampler plays the notes (older fallback); duck: a sampler plays the melody (the MIDI melody on
  // its instrument, or the scene sampler), so the soundtrack ducks (SAMPLER_DUCK in src/AudioSettings.js) until the
  // song ends. Dec 9: the church bells did not duck: only songs with a scene sampler did.
  const smp = !!(S.sampler && gameAudio.hasSampler());
  const duck = smp || !!(S.melody && melodyLoaded(S.melody.scene));
  RH = { id, S, tries: 0, kp: {}, smp, duck };
  if (duck) gameAudio.duckMusic(SAMPLER_DUCK.level, SAMPLER_DUCK.fadeDown);
  rhReset(); return true;
}
function rhStop() { if (RH && RH.duck) gameAudio.duckMusic(1, SAMPLER_DUCK.fadeUp); RH = null; }
/* a hit: the scene's sampler when the song has one and it is loaded, else the song's synth sound */
function rhPlay(n) {
  const mel = RH.S.melody;
  if (mel && n.f > 0 && playMelodyNote(mel.scene, n.note != null ? n.note : noteOf(n.f) + mel.shift, n.velocity, n.d, n.channel)) return;
  if (mel && n.kind && playMelodyDrum(mel.scene, n.kind)) return;   // a drum hit on the melody's kit (the station: percmetal / percsaw)
  const sm = RH.S.sampler;
  if (RH.smp && n.f > 0 && gameAudio.noteOn(sm.root + Math.round(12 * Math.log2(n.f / sm.ref)), sm.velocity)) return;
  RH.S.play(n.f, n.d, n.kind);
}
function rhReset() {
  const sc = Math.min(3.2, MG_SLOW * Math.pow(1.35, Math.floor((RH.tries || 0) / 3)));
  const mel = RH.S.melody && melodyNotes(RH.S.melody.scene, RH.S.notes.map(n => n[2]), RH.S.melody.shift);
  let t = 0;
  RH.song = mel ? mel.map(n => ({ ...n, t: n.t * sc, d: n.d * sc, res: 0, q: 0 }))
    : RH.S.notes.map(([f, d, dir, kind]) => { const n = { t: t * sc, d: d * sc, f, dir, kind, res: 0, q: 0 }; t += d + 0.03; return n; });
  RH.st = -1.5; RH.flash = 0; RH.retry = 0; for (const k of RH_D) RH.kp[k] = down(k);
}
function rhPress(k) {
  let best = null; for (const n of RH.song) if (!n.res && Math.abs(RH.st - n.t) <= 0.3 && (!best || n.t < best.t)) best = n;
  if (!best) return;
  if (best.dir === k) { best.res = 1; best.q = Math.abs(RH.st - best.t) <= 0.09 ? 2 : 1; RH.flash = 0.25; rhPlay(best); }
  else { best.res = 2; RH.S.miss(); }
}
function rhUpdate(dt) {
  const R = story.recording; if (!RH) return;
  if (!R || !story.mg) { rhStop(); return; }
  const prev = RH.st; RH.st += dt; RH.flash = Math.max(0, RH.flash - dt);
  for (const c of [-1.2, -0.8, -0.4]) if (prev < c && RH.st >= c) tone(880, 0.05, 'square', 0.03);
  for (const k of RH_D) { const dn = down(k); if (dn && !RH.kp[k]) rhPress(k); RH.kp[k] = dn; }
  if (RH.retry > 0) { RH.retry -= dt; if (RH.retry <= 0) rhReset(); return; }
  for (const n of RH.song) if (!n.res && RH.st > n.t + 0.3) { n.res = 2; RH.S.miss(); }
  if (rhMissed(RH.song) > RH_MISSES) { RH.tries++; RH.retry = 1.1; toast(tr({ en: 'Once more!', de: 'Noch einmal!' }), 1.1); return; }
  const last = RH.song[RH.song.length - 1], end = last.t + last.d + 0.7;
  R.t = 0; $('recb').style.width = Math.max(0, Math.min(100, (RH.st + 1.5) / (end + 1.5) * 100)) + '%';
  if (RH.st > end) { rhStop(); R.dur = 0; } // done: the mission's recording tick finishes the recording now
}
// the strip, centred at the top (shared by the trumpet game in the market)
/* the strip's top in game pixels: below the REC box when that covers the top of the screen (upright phones, Dec 3) */
function rhTop() {
  try { const rec = $('rec'), c = $('frame').querySelector('canvas'); if (!rec || rec.hidden || !c) return 26;
    const rr = rec.getBoundingClientRect(), cr = c.getBoundingClientRect(), s = cr.width / VW;
    if (!s || rr.bottom <= cr.top || rr.top >= cr.bottom) return 26;
    return Math.max(26, Math.ceil((rr.bottom - cr.top) / s) + 6); } catch (e) { return 26; }
}
function rhStrip(song, st, flash) {
  const w = 160, h = 22, x0 = Math.round((VW - w) / 2), y0 = rhTop(), cy = y0 + 11, zx = x0 + 16;
  ctx.globalAlpha = 0.85; ctx.fillStyle = '#17122e'; ctx.fillRect(x0, y0, w, h); ctx.globalAlpha = 1;
  ctx.fillStyle = '#f6ecd9'; ctx.fillRect(x0, y0 - 1, w, 1); ctx.fillRect(x0, y0 + h, w, 1); ctx.fillRect(x0 - 1, y0, 1, h); ctx.fillRect(x0 + w, y0, 1, h);
  ctx.fillStyle = flash > 0 ? '#fff6c0' : '#ffd45e'; ctx.fillRect(zx - 7, cy - 7, 14, 1); ctx.fillRect(zx - 7, cy + 6, 14, 1); ctx.fillRect(zx - 7, cy - 7, 1, 14); ctx.fillRect(zx + 6, cy - 7, 1, 14);
  for (const n of song) { if (n.res === 1) continue; const x = Math.round(zx + (n.t - st) * MG_SPD); if (x < x0 + 6 || x > x0 + w - 6) continue; mgArrow(n.dir, x, cy, n.res === 2 ? '#7a5a6a' : MG_COL[n.dir]); }
  const dw = song.length * 6 - 2, dx = Math.round(VW / 2 - dw / 2);
  song.forEach((n, i) => { ctx.fillStyle = n.res === 1 ? (n.q === 2 ? '#ffd45e' : '#9be37d') : n.res === 2 ? '#e8404a' : '#4a4468'; ctx.fillRect(dx + i * 6, y0 + h + 4, 4, 4); });
  const miss = rhMissed(song);
  if (miss && miss <= RH_MISSES && st >= 0) { // how many misses are used up (the third one restarts)
    const s = tr({ en: 'Misses ' + miss + ' of ' + RH_MISSES, de: 'Fehler ' + miss + ' von ' + RH_MISSES }), tw = arcTextW(s, 1), tx = Math.round((VW - tw) / 2), ty = y0 + h + 13;
    ctx.fillStyle = 'rgba(13,12,24,.8)'; ctx.fillRect(tx - 4, ty - 3, tw + 8, 11); arcText(ctx, s, tx, ty, miss >= RH_MISSES ? '#ff7e9a' : '#ffd45e', 1);
  }

}
function rhRender() { if (RH && RH.song) rhStrip(RH.song, RH.st, RH.flash); }

export { MG_SLOW, RH, RH_MISSES, RH_SONGS, rhMissed, rhRender, rhStart, rhStrip, rhUpdate };
