/* Race: the engine sound and the music while driving. */
import { acx, synthOut } from '../../engine/audio/context.js';
import { snd, tone } from '../../engine/audio/synth.js';
import { noiseHit, sweep } from '../../engine/audio/sounds.js';

function rcAudioStart(m) {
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
function rcAudioSet(m, sp) {
  const A = m.au; if (!A) return;
  try { const t = A.a.currentTime; A.o1.frequency.setTargetAtTime(52 + sp * 200, t, 0.08); A.o2.frequency.setTargetAtTime(150 + sp * 640, t, 0.08); A.lp.frequency.setTargetAtTime(480 + sp * 1900, t, 0.1); A.g.gain.setTargetAtTime(snd ? 0.02 + sp * 0.014 : 0, t, 0.1); } catch (e) {}
}
function rcAudioStop(m) {
  const A = m && m.au; if (!A) return; m.au = null;
  try { const t = A.a.currentTime; A.g.gain.setTargetAtTime(0, t, 0.05); A.o1.stop(t + 0.3); A.o2.stop(t + 0.3); } catch (e) {}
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
