/* Race back to the office (OutRun style): start, crashes and the per-frame update. */
import { $, VH, VW } from '../../engine/canvas.js';
import { down, setUseEdge, useEdge } from '../../engine/input.js';
import { tr } from '../../engine/i18n.js';
import { setQSig, story } from '../../game/state.js';
import { toast } from '../../game/hud.js';
import { sfx, tone } from '../../engine/audio/synth.js';
import { advance, dlg, tickDialog } from '../../game/dialog.js';
import { noiseHit, sweep } from '../../engine/audio/sounds.js';
import { gameAudio } from '../../engine/audio/audio.js';
import { RACE_BUSHIN, RACE_KOMBI, fxLevel } from '../../AudioSettings.js';
import { startHomeCut } from '../cutscenes/home.js';
import { setNear } from '../../game/interact.js';
import { RC, rcH } from './common.js';
import { RCT, rcMakeCars } from './track.js';
import { rcInit } from './sprites.js';
import { rcAudioSet, rcAudioStart, rcAudioStop, rcMusic } from './audio.js';
import { rcScoreShow } from './scoreboard.js';

/* ---------- start, engine, music ---------- */
function startRace() {
  if (story.fadeDir !== 0) return;
  sfx('missionStart');
  story.fadeDir = 1; story.fadeCb = () => { story.mg = null; rcStart(); };
}
function rcStart() {
  rcInit();
  story.place = 'race'; setQSig('#'); setNear(null); story.think = 0; try { $('think').hidden = true; } catch (e) {}
  story.recording = null; try { $('rec').hidden = true; } catch (e) {}
  const fl = []; for (let i = 0; i < 70; i++) fl.push({ a: rcH(i * 3 + 1) * 6.2832, r: rcH(i * 5 + 2) * 240, v: 0.7 + rcH(i * 7 + 3) * 0.8 });
  story.mg = { rc: true, phase: 'count', cd: 3.7, t: 0, dist: 0, speed: 0, px: -0.5, steer: 0, cars: rcMakeCars(RCT), fl, parts: [], shake: 0, crash: 0, cr: 0, bgx: 0, boostK: 0, finT: 0, lastNm: -1, au: null, mt: 0, ms: 0, say3: 4, goT: 0, hintT: 0 };
  rcAudioStart(story.mg);
}
/* ---------- update ---------- */
function rcCrash(m, nudge, car) {
  m.speed = Math.min(m.speed, 3000); m.crash = 1.5; m.shake = 0.45; m.cr++;
  if (nudge) m.px += nudge;
  noiseHit(0.32, 0.1, 520, 0.7, 0, 'lowpass'); tone(90, 0.25, 'sawtooth', 0.07); sweep(220, 60, 0.3, 'square', 0.04, 0);
  // the car you hit honks: one of three recordings (fx/ke_fx_race_honk_0..2), never the same twice in a row
  m.honk = ((m.honk == null ? -1 : m.honk) + 1 + Math.floor(Math.random() * 2)) % 3;
  gameAudio.fx('honk_' + m.honk, { randomPitch: 50, pan: Math.max(-0.6, Math.min(0.6, (nudge || 0) * 3)) }); 
  // (Dec 10) sometimes the hit car's driver has more to say: ke_fx_race_bushin.wav, following that car (rcKombi tracks it)
  if (car && Math.random() < RACE_BUSHIN.chance) { const v = gameAudio.fx('bushin', { pan: kombiPan(m, car) }); if (v) (m.kombi || (m.kombi = [])).push({ v, c: car, name: 'bushin' }); }
  for (let i = 0; i < 16; i++) m.parts.push({ x: VW / 2 + (Math.random() - 0.5) * 36, y: VH - 18 + Math.random() * 8, vx: (Math.random() - 0.5) * 110, vy: -30 - Math.random() * 70, life: 0.5 + Math.random() * 0.5, c: i % 3 ? '#ffd25a' : '#ff8a3a' });
  if (m.cr === 1) toast(tr({ en: 'Careful! Watch the traffic.', de: 'Vorsicht! Achte auf den Verkehr.' }), 2.4);
}
/* (Dec 10) a car we overtake (it goes from ahead to behind; oncoming cars pass several times a second, so not those): with RACE_KOMBI.chance the
   Kombi sound (fx/ke_fx_race_kombi.wav). It follows that car: panned by where it is beside us (the road is drawn
   mirrored, so world +x is screen left), quieter the further behind it falls. */
const rcDz = (c, z0, TL) => { let dz = c.z - z0; if (dz > TL / 2) dz -= TL; else if (dz < -TL / 2) dz += TL; return dz; };
const kombiPan = (m, c) => Math.max(-1, Math.min(1, -(c.x - m.px) * RACE_KOMBI.panWidth));
const kombiDist = dz => Math.max(RACE_KOMBI.minVolume, 1 - Math.abs(dz) / RACE_KOMBI.falloff);   // 1 alongside .. minVolume far away (behind, or ahead after a crash)
function rcKombi(m, z0, TL) {
  const K = RACE_KOMBI;
  for (const c of m.cars) {
    const dz = rcDz(c, z0, TL);
    if (m.phase === 'race' && c.dir > 0 && c.pdz != null && c.pdz > 0 && dz <= 0 && c.pdz - dz < TL / 4 && Math.random() < K.chance
      && !(m.kombi && m.kombi.length >= K.max)) {
      const v = gameAudio.fx('kombi', { pan: kombiPan(m, c), volume: kombiDist(dz) });   // (fx applies FX.race.kombi itself)
      if (v) (m.kombi || (m.kombi = [])).push({ v, c, name: 'kombi' });
    }
    c.pdz = dz;
  }
  if (m.kombi) m.kombi = m.kombi.filter(k => {
    if (k.v.done) return false;
    k.v.setPan(kombiPan(m, k.c), 0.05); k.v.setVolume(fxLevel('race', k.name) * kombiDist(rcDz(k.c, z0, TL)), 0.05);
    return true;
  });
}
function rcScrape(m) {
  m.scraped = true; // for the 'Careful Driver' achievement
  if (m.scrapeT > 0) return; m.scrapes = (m.scrapes || 0) + 1; m.scrapeT = 0.18;
  m.speed = Math.min(m.speed, RC.CRUISE * 0.82); m.shake = Math.max(m.shake, 0.12);
  noiseHit(0.1, 0.05, 2400, 1, 0, 'bandpass');
  for (let i = 0; i < 6; i++) m.parts.push({ x: VW / 2 + (m.px < 0 ? 26 : -26), y: VH - 12, vx: (Math.random() - 0.5) * 60, vy: -20 - Math.random() * 40, life: 0.4, c: '#ffd25a' });
}
function rcUpdate(dt) {
  const m = story.mg; if (!m) return;
  dt = Math.min(dt, 0.033); story.t += dt; m.t += dt;
  if (story.fadeDir > 0) { story.fade = Math.min(1, story.fade + dt * 4.5); if (story.fade >= 1) { const cb = story.fadeCb; story.fadeCb = null; story.fadeDir = -1; if (cb) cb(); } }
  else if (story.fadeDir < 0) { story.fade = Math.max(0, story.fade - dt * 4.5); if (story.fade <= 0) story.fadeDir = 0; }
  if (!story.mg || story.mg !== m) return;
  if (story.toast > 0) { story.toast -= dt; if (story.toast <= 0) { const t = $('toast'); t.classList.add('off'); setTimeout(() => { if (story.toast <= 0) t.hidden = true; }, 650); } }
  tickDialog(dt);
  if (useEdge) { setUseEdge(false); if (dlg.open) advance(); }
  const T = RCT, N = T.n, SEG = RC.SEG, TL = N * SEG;
  const zP = rcZP();
  if (m.phase === 'count') {
    m.cd -= dt;
    const n = Math.ceil(m.cd - 0.7); if (n < m.say3 && n >= 1) { m.say3 = n; tone(440, 0.16, 'square', 0.04); }
    if (m.cd <= 0.7 && m.phase === 'count') { m.phase = 'race'; m.goT = 1.1; m.mt = m.t; tone(880, 0.5, 'square', 0.05); tone(1320, 0.5, 'square', 0.03, 0.02); }
    rcAudioSet(m, 0.04 + 0.1 * Math.max(0, 1 - m.cd / 3.7));
  } else {
    if (m.goT > 0) m.goT -= dt;
    if (m.scrapeT > 0) m.scrapeT -= dt;
    const sp = m.speed / RC.TOP;
    const L = down('left'), Rt = down('right');
    const boost = down('up') || down('jump') || down('sprint'), brake = down('down') || down('duck');
    let target = RC.CRUISE;
    if (m.phase === 'finish') target = m.speed; /* no braking at the finish: keep driving into the fade */ else { if (boost) target = RC.BOOST; if (brake) target = RC.BRAKE; }
    if (m.crash > 0) m.crash -= dt;
    if (m.speed < target) m.speed = Math.min(target, m.speed + (m.speed < 4500 ? 7000 : 4400) * dt); else m.speed = Math.max(target, m.speed - (m.phase === 'finish' ? 5200 : 9000) * dt);
    m.boostK += ((boost && m.phase === 'race' && m.speed > RC.CRUISE * 0.95 ? 1 : 0) - m.boostK) * Math.min(1, dt * 5);
    const st = m.phase === 'finish' ? 0 : (L ? 1 : 0) - (Rt ? 1 : 0); // mirrored view: screen right = world -x
    m.steer += (st - m.steer) * Math.min(1, dt * 12);
    const pz = m.dist + zP, pi = Math.floor(pz / SEG) % N, cur = T.c[pi];
    m.px += m.steer * dt * 2.1 * Math.max(0.3, sp);
    m.px -= dt * 2 * sp * sp * cur * 0.17;
    if (m.phase === 'finish') m.px += (0 - m.px) * Math.min(1, dt * 1.5);
    if (m.px < -1.08) { m.px = -1.08; if (m.phase === 'race') rcScrape(m); }
    if (m.px > 0.93) { m.px = 0.93; if (m.phase === 'race') rcScrape(m); }
    m.dist += m.speed * dt;
    m.bgx += cur * sp * dt * 26;
    // traffic
    for (const c of m.cars) { c.z += c.v * dt; if (c.z >= TL) c.z -= TL; else if (c.z < 0) c.z += TL; }
    if (m.phase === 'race' && m.crash <= 0) {
      for (const c of m.cars) {
        if (c.dir < 0) continue;
        let dz = c.z - (pz % TL); if (dz > TL / 2) dz -= TL; else if (dz < -TL / 2) dz += TL;
        if (dz > -40 && dz < 290 && Math.abs(c.x - m.px) < (c.w + 0.4) / 2 * 0.92) { rcCrash(m, m.px < c.x ? -0.2 : 0.2, c); break; }
      }
    }
    rcKombi(m, pz % TL, TL);
    if (m.phase === 'race' && (m.dist >= RC.DIST || m.t > 90)) {
      // over the finish line: a short chime and straight into the arrival cutscene (no slow-down, no text)
      m.phase = 'finish'; m.finT = 0; tone(659.25, 0.2, 'triangle', 0.06); tone(880, 0.25, 'triangle', 0.06, 0.12); tone(1046.5, 0.5, 'triangle', 0.06, 0.26);
      if (story.stage >= 12) rcScoreShow(m); // a drive after the ending: the scoreboard first, closing it plays the short arrival
      else { story.fadeDir = 1;
      story.fadeCb = () => { rcAudioStop(story.mg); story.mg = null; startHomeCut(story.stage >= 12); }; } // the car arrives home and the player gets out; story race: then a cut to the studio
    }
    if (m.phase === 'finish') m.finT += dt;
    if (m.phase === 'race') m.rt = (m.rt || 0) + dt; // the run time (from GO to the finish line)
    rcAudioSet(m, sp);
    rcMusic(m);
  }
  // snow / speed streaks, sparks
  const spd = m.speed / RC.TOP;
  for (const f of m.fl) { f.r += (f.r * 1.3 + 12) * (0.15 + spd * 1.6) * f.v * dt * (1 + m.boostK * 0.8); if (f.r > 300) { f.r = 4 + Math.random() * 20; f.a = Math.random() * 6.2832; } }
  for (const q of m.parts) { q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 180 * dt; } m.parts = m.parts.filter(q => q.life > 0);
  if (m.shake > 0) m.shake -= dt;
}
const rcZP = () => RC.F * RC.CAMH / Math.max(40, VH - 8 - Math.round(VH * 0.42));

export { rcStart, rcUpdate, rcZP };
