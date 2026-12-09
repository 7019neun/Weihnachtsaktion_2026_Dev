/* Race: the engine sound and the music while driving. */
import { acx, synthOut } from '../../engine/audio/context.js';
import { snd, tone } from '../../engine/audio/synth.js';
import { noiseHit, sweep } from '../../engine/audio/sounds.js';
import { gameAudio } from '../../engine/audio/audio.js';
import { RACE_ENGINE, RACE_SYNTH_ENGINE } from '../../AudioSettings.js';

/* The engine: a recorded held note (loop/ke_loop_race_engine.wav) whose pitch follows the car's speed, with a little
   extra while speeding up (strain: a bit higher, brighter, louder) and a little less while braking or rolling.
   At a steady speed it gets quieter after a moment, and comes back as soon as the speed changes.
   Until the race scene's audio has loaded (or without the audio engine) the old synth engine plays instead.
   All values: RACE_ENGINE and RACE_SYNTH_ENGINE in src/AudioSettings.js; the level: LOOPS.race.engine there. */
const ENGINE = RACE_ENGINE, SYN = RACE_SYNTH_ENGINE;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function rcAudioStart(m) {
  m.eng = null; m.engSp = null; m.engLoad = 0; m.engT = null; m.engSteady = 0; m.engDim = 0;
  m.engPh = [0, 1, 2, 3].map(() => Math.random() * 2 * Math.PI);   // the wobble's random start
  try {
    const a = acx(); if (!a) return;
    const g = a.createGain(); g.gain.value = 0;
    const o1 = a.createOscillator(), o2 = a.createOscillator(), lp = a.createBiquadFilter();
    o1.type = 'sawtooth'; o2.type = 'sine'; lp.type = 'lowpass'; lp.frequency.value = 700;
    o1.frequency.value = 55; o2.frequency.value = 160;
    o1.connect(lp); lp.connect(g); o2.connect(g); g.connect(synthOut(a)); o1.start(); o2.start();
    m.au = { a, g, o1, o2, lp };
  } catch (e) { m.au = null; }
}
/* slow drift of pitch and volume (RACE_ENGINE.wobble): two slow sines each, -> factors around 1 */
function wobble(m) {
  const W = ENGINE.wobble; if (!W) return { rate: 1, volume: 1 };
  const ph = m.engPh || [0, 0, 0, 0], t = m.t, tau = 2 * Math.PI;
  const two = (hz, p0, p1) => (Math.sin(tau * hz[0] * t + p0) + Math.sin(tau * hz[1] * t + p1)) / 2;   // -1..1
  return {
    rate: 2 ** ((W.pitchCents * two(W.pitchHz, ph[0], ph[1])) / 1200),
    volume: 1 + W.volume * two(W.volumeHz, ph[2], ph[3]),
  };
}
/* the engine as it should sound now: sp = speed / RC.TOP (0..1) */
function engineParams(m, sp) {
  const now = m.t, dt = m.engT == null ? 0 : now - m.engT;
  let accel = 0;
  if (dt > 0 && m.engSp != null) accel = (sp - m.engSp) / dt;
  m.engSp = sp; m.engT = now;
  const want = clamp(accel / ENGINE.loadSpeed, -1, 1);
  if (dt > 0) m.engLoad += (want - m.engLoad) * Math.min(1, dt * ENGINE.loadSmooth);
  // a steady speed: after steadyAfter s the volume ramps down to steadyVolume over steadyFade s; a change brings it back
  if (dt > 0) {
    if (Math.abs(accel) <= ENGINE.steadyThreshold) m.engSteady += dt; else m.engSteady = 0;
    if (m.engSteady >= ENGINE.steadyAfter) m.engDim = Math.min(1, m.engDim + dt / Math.max(0.01, ENGINE.steadyFade));
    else m.engDim = Math.max(0, m.engDim - dt / Math.max(0.01, ENGINE.steadyBack));
  }
  const dim = 1 - (1 - ENGINE.steadyVolume) * m.engDim;
  const wob = wobble(m);
  const load = m.engLoad, s = clamp(sp, 0, 1.2);
  const semis = load >= 0 ? load * ENGINE.accelSemis : -load * ENGINE.brakeSemis;
  return {
    rate: (ENGINE.rateIdle + (ENGINE.rateTop - ENGINE.rateIdle) * s) * 2 ** (semis / 12) * wob.rate,
    volume: clamp(ENGINE.volIdle + (ENGINE.volTop - ENGINE.volIdle) * s + Math.max(0, load) * ENGINE.volLoad, 0, 1) * dim * wob.volume,
    tone: ENGINE.toneIdle + (ENGINE.toneTop - ENGINE.toneIdle) * s + load * ENGINE.toneLoad,
  };
}
function rcAudioSet(m, sp) {
  const p = engineParams(m, sp);
  if (!m.eng || !m.eng.playing) {
    // the recorded engine as soon as the race scene's audio is ready (null until then: the synth keeps going)
    m.eng = gameAudio.loop('engine', { ...p, fadeIn: ENGINE.fadeIn });
    if (m.eng && m.au) synthStop(m.au, ENGINE.fadeIn);
    if (m.eng) m.au = null;
  } else m.eng.set(p, ENGINE.glide);
  if (m.eng) return;
  const A = m.au; if (!A) return;
  const w = wobble(m), f = w.rate;
  try { const t = A.a.currentTime; const k = SYN.glide; A.o1.frequency.setTargetAtTime((SYN.sawBase + sp * SYN.sawSpan) * f, t, k); A.o2.frequency.setTargetAtTime((SYN.sineBase + sp * SYN.sineSpan) * f, t, k); A.lp.frequency.setTargetAtTime(SYN.lpBase + sp * SYN.lpSpan, t, k); A.g.gain.setTargetAtTime(snd ? (SYN.gainBase + sp * SYN.gainSpan) * (1 - (1 - ENGINE.steadyVolume) * (m.engDim || 0)) * w.volume : 0, t, k); } catch (e) {}
}
function synthStop(A, fade = 0.05) {
  try { const t = A.a.currentTime; A.g.gain.setTargetAtTime(0, t, fade); A.o1.stop(t + fade * 6); A.o2.stop(t + fade * 6); } catch (e) {}
}
function rcAudioStop(m) {
  if (!m) return;
  if (m.eng) { m.eng.stop({ fade: ENGINE.fadeOut }); m.eng = null; }
  const A = m.au; if (!A) return; m.au = null;
  synthStop(A, 0.05);
}
const RC_ROOTS = [110, 87.31, 130.81, 98], RC_ARP = [[440, 523.25, 659.25, 880], [349.23, 440, 523.25, 698.46], [392, 523.25, 659.25, 783.99], [392, 493.88, 587.33, 783.99]];
function rcMusic(m) {
  if (m.phase !== 'race' || !snd) return;
  const STEP = 60 / 132 / 4;
  if (m.mt < m.t - 0.3) m.mt = m.t;
  let guard = 0;
  while (m.mt < m.t + 0.12 && guard++ < 6) {
    const d = Math.max(0, m.mt - m.t), s = m.ms % 64, bar = s >> 4, st = s & 15;
    if (st % 4 === 0) sweep(150, 45, 0.13, 'sine', 0.075, d);
    if (st === 4 || st === 12) noiseHit(0.09, 0.035, 1800, 0.8, d, 'bandpass');
    if (st % 4 === 2) noiseHit(0.03, 0.018, 7500, 1, d, 'highpass');
    if (st % 2 === 0) tone(st % 8 === 6 ? RC_ROOTS[bar] * 2 : RC_ROOTS[bar], 0.12, 'triangle', 0.05, d);
    tone(RC_ARP[bar][[0, 1, 2, 3, 2, 1, 2, 3][st & 7]], 0.09, 'square', 0.011, d);
    if (bar >= 2 && st % 4 === 0) tone(RC_ARP[bar][3] * 2, 0.2, 'triangle', 0.012, d);
    m.mt += STEP; m.ms++;
  }
}

export { rcAudioSet, rcAudioStart, rcAudioStop, rcMusic };
