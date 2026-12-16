/* Market mission: a Mario-style jump and run (start, collision, update, drawing). */
import { $, T, VH, VW, ctx } from '../../engine/canvas.js';
import { INK } from '../../engine/palette.js';
import { mk } from '../../engine/gfx.js';
import { FR } from '../../sprites/player.js';
import { KB, down, setUseEdge, useEdge } from '../../engine/input.js';
import { touchMode } from '../../engine/touch.js';
import { LAMP, NOTES } from '../garden/sprites.js';
import { BIGTREE, FACADES, PODIUM, STALLS, TRUMPET } from './sprites.js';
import { BIG_PINE, HAMMOCK_TREES, XMAS_TINY } from '../../sprites/trees.js';
import { VISITORS } from '../../game/visitors.js';
import { RM, tr } from '../../engine/i18n.js';
import { setQSig, story } from '../../game/state.js';
import { registerMinigame, registerMission } from '../../game/minigames.js';
import { toast } from '../../game/hud.js';
import { sfx, tone } from '../../engine/audio/synth.js';
import { gameAudio } from '../../engine/audio/audio.js';
import { p } from '../../game/player.js';
import { view } from '../../game/draw.js';
import { advance, dlg, tickDialog } from '../../game/dialog.js';
import { preparePickup, trumpetNote } from '../../engine/audio/sounds.js';
import { melodyNotes, noteOf, playMelodyNote } from '../../game/melodies.js';
import { drawSnow, lanternGlow } from '../../game/effects.js';
import { bloom } from '../../game/bloom.js';
import { setNear } from '../../game/interact.js';
import { MGL, MGS, MG_FIN, MG_FLAGH, MG_GRAV, MG_POLE, MG_ROOFS, MG_RUN, MG_SONG, MG_WALK, mgHash, mgLevel, setMgLevel } from './jumprun-common.js';
import { mgDim, mgSprites } from './jumprun-sprites.js';
import { mgBuild } from './jumprun-level.js';
import { MG_SLOW, RH_MISSES, rhMissed, rhStrip } from '../../minigames/rhythm.js';
import { finishRecord, ringPhone, startCall, startRecord } from '../../game/recording.js';
import { travelMap } from '../../game/travel-map.js';
import { sbCollect, sbDraw, sbGot, sbPoof } from '../../game/silver-bells.js';

/* ---------- collision: one routine for the player, the enemies and the items ---------- */
function mgBox(o, dt, hw, ph, nudge) {
  const L = mgLevel, S = L.sol, res = { side: 0, land: false, head: null, lift: null, spring: null };
  let nx = o.x + o.vx * dt;
  if (o.vx !== 0) for (const s of S) {
    if (s.y1 <= o.y + 0.05 || s.y0 >= o.y + ph - 0.05) continue;
    if (o.vx > 0) { if (o.x + hw <= s.x0 + 0.05 && nx + hw > s.x0) { nx = s.x0 - hw; res.side = 1; } }
    else if (o.x - hw >= s.x1 - 0.05 && nx - hw < s.x1) { nx = s.x1 + hw; res.side = -1; }
  }
  o.x = nx; if (res.side) o.vx = 0;
  let ny = o.y + o.vy * dt;
  if (o.vy <= 0) {
    let best = null, bl = null, bs = null;
    const test = (x0, x1, y1, prev, f, sp) => { if (o.x + hw > x0 && o.x - hw < x1 && o.y >= Math.min(prev, y1) - 0.05 && ny <= y1 + 0.001 && (best === null || y1 > best)) { best = y1; bl = f || null; bs = sp || null; } };
    for (const s of S) test(s.x0, s.x1, s.y1, s.y1, null, s.k === 'spring' ? s : null);
    for (const p of L.plats) test(p.x0, p.x1, p.y, p.y);
    for (const f of L.lifts) test(f.x, f.x + 32, f.y, f.py, f);
    if (best !== null) { ny = best; o.vy = 0; res.land = true; res.lift = bl; res.spring = bs; }
  } else {
    const top = o.y + ph, nt = ny + ph; let hit = null, hov = 0, cnt = 0;
    for (const s of S) if (o.x + hw > s.x0 && o.x - hw < s.x1 && top <= s.y0 + 0.05 && nt > s.y0) { cnt++; const ov = Math.min(o.x + hw, s.x1) - Math.max(o.x - hw, s.x0); if (!hit || s.y0 < hit.y0 || (s.y0 === hit.y0 && ov > hov)) { hit = s; hov = ov; } }
    if (hit) { if (nudge && cnt === 1 && hov <= 4) o.x += (o.x < (hit.x0 + hit.x1) / 2 ? -1 : 1) * (hov + 0.05); else { ny = hit.y0 - ph; o.vy = 0; res.head = hit; } }
  }
  o.y = ny;
  return res;
}

function startMarketRun() {
  if ((story.mg && !story.mg.tg && !story.mg.rw && !story.mg.hj && !story.mg.rc) || story.fadeDir !== 0) return;
  sfx('missionStart');
  story.fadeDir = 1; story.fadeCb = mgStart;
}
const mgTouch = () => touchMode;
let mgTimers = [];
function mgStart() {
  preparePickup(); // the silver bells' sleighbell (game/silver-bells.js), loaded while the level starts
  mgSprites(); setMgLevel(mgBuild()); story.place = 'market'; setQSig('#'); setNear(null); story.think = 0; try { $('think').hidden = true; } catch (e) {}
  story.mg = { x: 120, y: 0, vx: 0, vy: 0, dir: 'r', air: false, on: null, coy: 0, buf: 0, jp: false, anim: 0, inv: 0, stun: 0, hp: 1, dead: false, cp: 120, cam: 0, cy: 0, cvx: 0, lf: null, duck: false, st: -1.2, kp: {}, song: null, hit: 0, flash: 0, fgot: false, phase: 'play', t: 0, coins: 0, bells: 0, safe: { x: 120, y: 0 }, fails: 0, notes: [], noteT: 0, fin: 0, ft: 0, flagY: MG_FLAGH - 8, heartTip: false };
  mgTimers.forEach(clearTimeout); mgTimers = [];
}
function mgRespawn(msg, pit) {
  const m = story.mg; if (!m || story.fadeDir !== 0) return;
  m.fails++; tone(220, 0.18, 'sawtooth', 0.05); tone(165, 0.22, 'sawtooth', 0.05, 0.12);
  const keep = false; // beginner-friendly (Nov 10): a fall into a gap goes back to the lantern just before it (each gap sits right after one), and costs no life
  story.fadeDir = 1; story.fadeCb = () => { m.x = keep ? m.safe.x : m.cp; m.y = keep ? m.safe.y : 0; m.vx = 0; m.vy = 0; m.inv = 1.6; m.stun = 0; m.air = false; m.on = null; m.lf = null; m.cvx = 0; m.duck = false; m.dead = false; m.gs = m.y; m.cam = Math.max(0, Math.min(MGL - VW, m.x - VW * 0.45)); if (!keep) { m.hp = 1; m.safe = { x: m.cp, y: 0 }; } };
  if (msg) toast(tr(msg), 2.4);
}
function mgHurt(srcx) {
  const m = story.mg; if (m.inv > 0 || m.dead || m.phase !== 'play') return;
  if (m.hp > 1) { m.hp--; m.inv = 1.8; m.stun = 0.25; m.vx = (m.x < srcx ? -1 : 1) * 90; m.vy = 150; m.air = true; m.on = null; m.cvx = 0; m.duck = false; sfx('hurt'); }
  else if (story.fadeDir === 0) { m.dead = true; m.vy = 240; m.vx = 0; mgRespawn(); }
}
function mgPuff(x, y, n, col) { for (let i = 0; i < n; i++) mgLevel.parts.push({ k: 'bit', x, y, vx: (Math.random() - 0.5) * 70, vy: 60 + Math.random() * 80, life: 0.8, col }); }
function mgBump(b) {
  const m = story.mg, L = mgLevel; if (b.bump > 0) return;
  const bx = b.c * T + 8, by = (b.r + 1) * T;
  const kill = () => { for (const e of L.en) if (!e.dead && Math.abs(e.x - bx) < 12 && Math.abs(e.y - by) < 3) { e.dead = true; e.sq = 0.5; e.flip = true; } };
  if (b.t === 'brick') {
    if (m.hp > 1) { L.blocks = L.blocks.filter(q => q !== b); L.sol = L.sol.filter(s => s.b !== b); for (let i = 0; i < 4; i++) L.parts.push({ k: 'bit', x: bx + (i % 2 ? 4 : -4), y: by - 4 + (i < 2 ? 4 : 0), vx: (i % 2 ? 1 : -1) * (30 + Math.random() * 30), vy: 170 + Math.random() * 60, life: 1.2, col: '#b0703c' }); tone(110, 0.1, 'sawtooth', 0.05); tone(80, 0.12, 'square', 0.03, 0.05); kill(); return; }
    b.bump = 0.16; tone(150, 0.07, 'square', 0.04); kill();
  } else if (b.t === 'gift') { // (sections no longer used) a gift block that gave gold bells: now it just bumps
    b.bump = 0.16; b.t = 'used'; tone(150, 0.07, 'square', 0.04); kill();
  } else if (b.t === 'sgift') { // the gift block with a silver bell in it: the bell jumps out and is yours
    b.bump = 0.16; b.t = 'used'; if (sbCollect(b.id)) L.parts.push({ k: 'sbell', x: bx, y: by + 2, vy: 230, life: 0.6 }); kill();
  } else if (b.t === 'pow') {
    b.bump = 0.16; b.t = 'used'; L.items.push({ x: bx, y: by, vx: 0, vy: 130, dir: 1, k: 'heart', born: 0.35 }); tone(523, 0.07, 'triangle', 0.04); tone(784, 0.1, 'triangle', 0.04, 0.06); kill();
  } else { b.bump = 0.1; tone(120, 0.05, 'square', 0.03); }
}
/* (Dec 10) the gold bells (10 = an extra life) are gone: the run has silver bells instead (game/silver-bells.js), which
   count over the whole game; picking one up plays the sleighbell (engine/audio/sounds.js pickupSound) */
function mgJumpSound() { sfx('jump'); }   // the character's jump, the same in every scene (AudioSettings.js SFX.jump)

/* ---------- the update ---------- */
function mgUpdate(dt) {
  const m = story.mg, L = mgLevel; if (!m) return;
  dt = Math.min(dt, 0.025);
  story.t += dt; m.t += dt;
  if (story.fadeDir > 0) { story.fade = Math.min(1, story.fade + dt * 4.5); if (story.fade >= 1) { const cb = story.fadeCb; story.fadeCb = null; story.fadeDir = -1; if (cb) cb(); } }
  else if (story.fadeDir < 0) { story.fade = Math.max(0, story.fade - dt * 4.5); if (story.fade <= 0) story.fadeDir = 0; }
  if (!story.mg) return; // the fade callback may have ended the run (leaving for another place)
  if (story.toast > 0) { story.toast -= dt; if (story.toast <= 0) { const t = $('toast'); t.classList.add('off'); setTimeout(() => { if (story.toast <= 0) t.hidden = true; }, 650); } }
  tickDialog(dt);
  if (useEdge) { setUseEdge(false); if (dlg.open) advance(); }
  // recording at the finish, then back to the map
  const R = story.recording;
  if (R) { R.t += dt; $('recb').style.width = Math.min(100, R.t / R.dur * 100) + '%'; if (R.t >= R.dur) { const rep = R.replay; finishRecord(); if (rep) travelMap.openIn(1.2); } }
  for (const q of m.notes) { q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; } m.notes = m.notes.filter(q => q.life > 0);
  travelMap.tick(dt); // a pending travelMap.openIn() opens the map when it is due
  if (story.callT > 0) { story.callT -= dt; if (story.callT <= 0) ringPhone(); }
  if (story.callT2 > 0) { story.callT2 -= dt; if (story.callT2 <= 0) startCall(); }
  // particles, bumping blocks, moving platforms
  for (const q of L.parts) { q.life -= dt; if (q.k === 'bit') { q.vy -= MG_GRAV * 0.9 * dt; q.x += q.vx * dt; q.y += q.vy * dt; } else { q.y += q.vy * dt; q.vy -= 700 * dt; } }
  L.parts = L.parts.filter(q => q.life > 0);
  for (const sp of L.springs) if (sp.p > 0) sp.p = Math.max(0, sp.p - dt);
  for (const b of L.blocks) if (b.bump > 0) b.bump = Math.max(0, b.bump - dt);
  for (const f of L.lifts) { f.py = f.y; const u = ((m.t / f.per + f.ph / 6.2832) % 1 + 1) % 1, s = u < 0.5 ? 2 * u : 2 - 2 * u; const nx = f.ax + (f.bx - f.ax) * s; f.dx = nx - f.x; f.x = nx; f.y = f.ay + (f.by - f.ay) * s; f.vx = f.dx / dt; f.vy = (f.y - f.py) / dt; }
  // enemies and the heart that pops out of a block
  for (const e of L.en) {
    if (e.dead) { e.sq -= dt; continue; }
    if (Math.abs(e.x - m.x) > 420) continue;
    if (e.k === 'fly') { e.t += dt; e.ph += dt * 1.8; e.x = e.x0 + Math.sin(e.ph * 0.6) * 28; e.y = e.y0 + Math.sin(e.ph * 1.7) * 16; continue; }
    e.t += dt; e.vx = e.dir * e.sp; e.vy = Math.max(-400, e.vy - MG_GRAV * dt);
    const rs = mgBox(e, dt, e.hw, e.h);
    if (rs.side) e.dir = -e.dir;
    if (e.x <= e.x0) { e.x = e.x0; e.dir = 1; }
    if (e.x >= e.x1) { e.x = e.x1; e.dir = -1; }
    if (e.y < -60) { e.dead = true; e.sq = 0; }
  }
  for (const it of L.items) {
    it.born = Math.max(0, (it.born || 0) - dt); it.vx = it.born > 0 ? 0 : it.dir * 26; it.vy = Math.max(-400, it.vy - MG_GRAV * dt);
    const rs = mgBox(it, dt, 4, 8); if (rs.side) it.dir = -it.dir; if (it.y < -60) it.gone = true;
    if (!it.gone && Math.abs(m.x - it.x) < 9 && m.y < it.y + 8 && m.y + 20 > it.y) { it.gone = true; if (m.hp < 5) m.hp++; tone(659, 0.08, 'triangle', 0.045); tone(880, 0.08, 'triangle', 0.045, 0.07); tone(1175, 0.14, 'triangle', 0.045, 0.14); }
  }
  L.items = L.items.filter(i => !i.gone);
  // the end: sliding down the flag and walking up to the trumpet
  if (m.phase === 'rec') { m.vx *= 0.9; mgCam(m); mgSong(dt); return; }
  if (m.phase === 'flag') {
    mgCam(m); m.ft += dt; m.flagY = Math.max(10, m.flagY - 95 * dt);
    if (m.y > 0) { m.y = Math.max(0, m.y - 90 * dt); } else if (m.ft > 0.9) { m.phase = 'walk'; m.dir = 'r'; m.x = MG_POLE + 8; m.air = false; }
    return;
  }
  if (m.phase === 'find') {
    m.ft += dt; m.vx = 0; m.vy = Math.max(-300, m.vy - MG_GRAV * dt); mgBox(m, dt, 5, 20); mgCam(m);
    if (m.ft > 0.55 && !m.fgot) { m.fgot = true; tone(784, 0.1, 'triangle', 0.05); tone(1047, 0.1, 'triangle', 0.05, 0.1); tone(1319, 0.25, 'triangle', 0.05, 0.2); }
    if (m.ft > 1.4) { m.phase = 'rec'; story.busy = false; startRecord('trumpet'); if (story.recording) { story.recording.dur = 1e9; mgSongStart(); } } // phones hide the quest card while REC shows, so say it once here
    return;
  }
  if (m.phase === 'walk') {
    m.vx = 80; m.vy = Math.max(-300, m.vy - MG_GRAV * dt); const rs = mgBox(m, dt, 5, 20); m.air = !rs.land; m.anim += dt * 9; mgCam(m);
    if (m.x >= MG_FIN + 28) { m.phase = 'find'; m.dir = 'r'; m.vx = 0; m.vy = 0; m.ft = 0; m.fgot = false; tone(523, 0.08, 'triangle', 0.045); tone(784, 0.12, 'triangle', 0.045, 0.08); }
    return;
  }
  // falling out of the game after being hit
  if (m.dead) { m.vy -= MG_GRAV * dt; m.y += m.vy * dt; return; }
  const live = !dlg.open && story.fadeDir === 0 && !story.busy;
  // input
  const jd = live && (down('jump') || !!KB.up), jEdge = jd && !m.jp; m.jp = jd; // jump: the JUMP button, SPACE, or the UP key; pushing the joystick up does not jump (Dec 8)
  if (jEdge) m.buf = 0.12; m.buf = Math.max(0, m.buf - dt);
  const ax = live && m.stun <= 0 ? (down('right') ? 1 : 0) - (down('left') ? 1 : 0) : 0;
  const low = () => L.sol.some(q => q.y0 > m.y + 11 && q.y0 < m.y + 20.5 && m.x + 5 > q.x0 && m.x - 5 < q.x1);
  if (m.duck && !low()) m.duck = false; // no ducking any more (Dec 8): DOWN does nothing here
  const PH = m.duck ? 12 : 20;
  const top = m.duck ? 32 : down('sprint') ? MG_RUN : MG_WALK, tv = ax * top, acc = m.air ? 300 : 560;
  if (m.stun <= 0) { if (m.vx < tv) m.vx = Math.min(tv, m.vx + acc * dt); else if (m.vx > tv) m.vx = Math.max(tv, m.vx - (ax === 0 ? (m.air ? 90 : 700) : acc) * dt); }
  else { m.stun -= dt; }
  if (ax) m.dir = ax > 0 ? 'r' : 'l';
  m.inv = Math.max(0, m.inv - dt); m.coy = m.air ? Math.max(0, m.coy - dt) : 0.09;
  if (m.on) { const f = m.on; if (m.x + 5 > f.x && m.x - 5 < f.x + 32 && Math.abs(m.y - f.py) < 3) { m.x += f.dx; m.y = f.y; } else { m.cvx = f.vx || 0; m.on = null; } }
  if (m.buf > 0 && m.coy > 0 && m.stun <= 0 && !m.duck) { const lf = m.on || m.lf; m.vy = 300 + (lf ? lf.vy || 0 : 0); m.cvx = lf ? lf.vx || 0 : 0; m.buf = 0; m.coy = 0; m.air = true; m.on = null; m.lf = null; if (!RM) mgJumpSound(); }
  if (m.vy <= 0) m.spring = false;
  if (m.vy > 0 && !jd && !m.spring && m.stun <= 0) m.vy -= MG_GRAV * 1.6 * dt; // let go early: a shorter hop
  m.vy = Math.max(-420, m.vy - MG_GRAV * dt);
  const vy0 = m.vy, cv = m.air ? m.cvx : 0; m.vx += cv;
  const rs = mgBox(m, dt, 5, PH, true);
  m.vx = rs.side ? 0 : m.vx - cv;
  if (rs.land || (!m.air && m.on)) m.gs = m.y;
  if (rs.land) { m.air = false; m.on = rs.lift; m.lf = rs.lift; m.cvx = 0; } else { if (m.on) m.cvx = m.on.vx || 0; m.air = true; m.on = null; }
  if (rs.land && rs.spring && vy0 < -40) { m.vy = 360; m.lf = null; m.air = true; m.on = null; m.spring = true; rs.spring.p = 0.25; tone(200, 0.12, 'triangle', 0.06); tone(520, 0.12, 'triangle', 0.05, 0.05); tone(880, 0.22, 'triangle', 0.045, 0.1); }
  if (rs.head && rs.head.b) mgBump(rs.head.b);
  if (m.x < 6) { m.x = 6; if (m.vx < 0) m.vx = 0; }
  if (m.x > MGL - 6) m.x = MGL - 6;
  if (m.y < -40) { mgRespawn(null, true); return; }
  // enemies: stomp them or get hurt
  for (const e of L.en) {
    if (e.dead || Math.abs(m.x - e.x) > e.hw + 5 || m.y >= e.y + e.h - 1 || m.y + PH <= e.y + 1) continue;
    if (m.vy < 0 && m.y > e.y + e.h * 0.25) { e.dead = true; e.sq = 0.5; m.vy = jd ? 300 : 200; m.spring = jd; m.air = true; m.on = null; m.y = e.y + e.h; tone(300, 0.05, 'square', 0.03); tone(450, 0.08, 'square', 0.03, 0.04); mgPuff(e.x, e.y + 6, 5, '#f3f6fb'); }
    else mgHurt(e.x);
  }
  // bells, lanterns and chatter
  for (const b of L.sb) if (!b.block && !sbGot(b.id) && Math.abs(m.x - b.x) < 9 && m.y < b.y + 6 && m.y + PH > b.y - 6 && sbCollect(b.id)) L.parts.push({ k: 'poof', x: b.x, y: b.y, life: 0.5 });
  for (const c of L.cps) if (!c.on && m.x >= c.x) { c.on = true; m.cp = c.x; tone(659, 0.12, 'triangle', 0.045); tone(988, 0.2, 'triangle', 0.045, 0.1); }
  m.anim += dt * (Math.abs(m.vx) > 4 && !m.air ? (Math.abs(m.vx) > 80 ? 13 : 9) : 0);
  if (!m.air && !m.on && m.stun <= 0) { const sp = x => L.sol.some(q => !q.b && x >= q.x0 && x <= q.x1 && Math.abs(q.y1 - m.y) < 1) || L.plats.some(q => x >= q.x0 && x <= q.x1 && Math.abs(q.y - m.y) < 1); if (sp(m.x - 10) && sp(m.x + 10)) m.safe = { x: m.x, y: m.y }; }
  mgCam(m);
  // the candy-cane flag
  if (m.x + 4 >= MG_POLE && m.y <= MG_FLAGH) {
    m.phase = 'flag'; m.vx = 0; m.vy = 0; m.air = false; m.on = null; m.x = MG_POLE - 5; m.dir = 'r'; m.ft = 0; m.flagY = Math.min(MG_FLAGH - 8, Math.max(m.flagY, m.y + 12));
    tone(784, 0.1, 'triangle', 0.05); tone(659, 0.1, 'triangle', 0.05, 0.1); tone(523, 0.1, 'triangle', 0.05, 0.2); tone(392, 0.3, 'triangle', 0.05, 0.3);
  }
}
function mgSongStart() {
  const m = story.mg; const sc = Math.min(3.2, MG_SLOW * Math.pow(1.35, Math.floor((m.tries || 0) / 3))); m.song = (melodyNotes('market', MG_SONG.map(n => n.dir)) || MG_SONG).map(n => ({ ...n, t: n.t * sc, d: n.d * sc, res: 0, q: 0 })); m.st = -1.5; m.hit = 0; m.flash = 0; m.retry = 0; // the song: audio/midi/ke_midi_market.midi, else the built-in one
  for (const k of ['left', 'up', 'down', 'right']) m.kp[k] = down(k);
}
function mgSongPress(k) {
  const m = story.mg; let best = null;
  for (const n of m.song) if (!n.res && Math.abs(m.st - n.t) <= 0.3 && (!best || n.t < best.t)) best = n;
  if (!best) return;
  if (best.dir === k) { best.res = 1; best.q = Math.abs(m.st - best.t) <= 0.09 ? 2 : 1; m.hit++; m.flash = 0.25; if (!playMelodyNote('market', best.note != null ? best.note : noteOf(best.f), best.velocity, best.d * 0.92)) trumpetNote(best.f, best.d * 0.92, 0, 0.085); m.notes.push({ x: m.x + 20, y: 16, vx: 8 + Math.random() * 10, vy: 16, life: 1.2, n: (Math.random() * 7) | 0 }); }
  else { best.res = 2; trumpetNote(best.f * 0.9, 0.12, 0, 0.04); }
}
function mgSong(dt) {
  const m = story.mg, R = story.recording; if (!R || !m.song) return;
  const prev = m.st; m.st += dt; m.flash = Math.max(0, m.flash - dt);
  for (const c of [-1.2, -0.8, -0.4]) if (prev < c && m.st >= c) tone(880, 0.05, 'square', 0.03);
  for (const k of ['left', 'up', 'down', 'right']) { const dn = down(k); if (dn && !m.kp[k]) mgSongPress(k); m.kp[k] = dn; }
  if (m.retry > 0) { m.retry -= dt; if (m.retry <= 0) mgSongStart(); return; }
  for (const n of m.song) if (!n.res && m.st > n.t + 0.3) { n.res = 2; tone(196, 0.12, 'sawtooth', 0.03); }
  if (rhMissed(m.song) > RH_MISSES) { m.tries = (m.tries || 0) + 1; m.retry = 1.1; toast(tr({ en: 'Once more!', de: 'Noch einmal!' }), 1.1); return; }
  const last = m.song[m.song.length - 1], end = last.t + last.d + 0.7;
  $('recb').style.width = Math.max(0, Math.min(100, (m.st + 1.5) / (end + 1.5) * 100)) + '%';
  if (m.st > end) {
    const rep = R.replay; finishRecord(); if (rep) travelMap.openIn(1.2);
  }
}
function mgTrumpetAt(m) {
  const px = MG_FIN + 50, py = 15;
  if (m.phase === 'rec') return { x: m.x + 9, y: 17, held: true };
  if (m.phase === 'find') {
    const t = m.ft;
    if (t < 0.55) { const k = t / 0.55; return { x: px + (m.x + 2 - px) * k, y: py + (38 - py) * Math.sin(k * Math.PI / 2), held: false }; }
    const k = Math.min(1, (t - 0.55) / 0.45); return { x: m.x + 2 + 7 * k, y: 38 - 21 * k, held: k > 0.5 };
  }
  return { x: px, y: py + (RM ? 0 : Math.sin(story.t * 3) * 1.5), held: false, rest: true };
}
function mgCam(m) {
  if (m.phase === 'find' || m.phase === 'rec') { // glide so the player stands centred under the rhythm strip
    const tx = Math.max(0, Math.min(MGL - VW, m.x - VW / 2)), ty = Math.min(0, Math.round(73 - VH / 2));
    m.cam += (tx - m.cam) * 0.06; if (Math.abs(tx - m.cam) < 0.3) m.cam = tx;
    m.cy += (ty - m.cy) * 0.06; if (Math.abs(ty - m.cy) < 0.3) m.cy = ty;
    return;
  }
  const sxp = m.x - m.cam; if (sxp < VW * 0.38) m.cam = m.x - VW * 0.38; else if (sxp > VW * 0.5) m.cam = m.x - VW * 0.5;
  m.cam = Math.max(0, Math.min(MGL - VW, m.cam));
  const want = Math.max(0, Math.min(70, (m.gs || 0) - 44)); m.cy += (want - m.cy) * 0.12; if (Math.abs(want - m.cy) < 0.3) m.cy = want;
}
const MG_DARK = new Map();
function mgDark(spr) { let d = MG_DARK.get(spr); if (!d) { const [c, g] = mk(spr.width, spr.height); g.drawImage(spr, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#1d1830'; g.fillRect(0, 0, spr.width, spr.height); d = c; MG_DARK.set(spr, d); } return d; }
const mgFlatY = VHh => VHh - 46;

/* ---------- drawing ---------- */
const MG_SKY = ['#2a2a62', '#33336f', '#3e3b7c', '#4d4687', '#625294', '#7b62a0', '#9a75ab'];
const MG_DIG = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111'];
function mgNum(n, x, y, col) { String(n).split('').forEach((ch, i) => { const d = MG_DIG[+ch]; for (let k = 0; k < 15; k++) if (d[k] === '1') { ctx.fillStyle = col; ctx.fillRect(x + i * 4 + (k % 3), y + ((k / 3) | 0), 1, 1); } }); }
function mgRender() {
  const m = story.mg, L = mgLevel, S = MGS; if (!m || !L || !S) return;
  const gy = mgFlatY(VH) + Math.round(m.cy || 0), cx = Math.round(m.cam);
  const sx = x => Math.round(x - cx), sy = y => Math.round(gy - y);
  // sky and stars (Dec 10: no moon)
  const bh = Math.ceil(gy / MG_SKY.length);
  MG_SKY.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, i * bh, VW, bh + 1); });
  for (let i = 0; i < 46; i++) { const x = Math.round((mgHash(i) * (VW + 200) - cx * 0.03 + 4000) % (VW + 200)) - 100, y = Math.round(mgHash(i + 99) * gy * 0.5); if (x >= 0 && x < VW && (RM || Math.floor(story.t * 1.2 + i) % 5)) { ctx.fillStyle = i % 3 ? '#9d95c9' : '#f6ecd9'; ctx.fillRect(x, y, 1, 1); } }
  { const tx = cx * 0.15; ctx.fillStyle = '#26245a'; for (let i = Math.floor(tx / 40) - 1; i < Math.ceil((tx + VW) / 40) + 1; i++) { const h = 28 + Math.floor(mgHash(i + 7) * 36), x = Math.round(i * 40 - tx); ctx.fillRect(x, gy - 60 - h, 34, h + 62); if (i % 9 === 4) { ctx.fillRect(x + 12, gy - 60 - h - 30, 10, 30); ctx.beginPath(); ctx.moveTo(x + 10, gy - 60 - h - 30); ctx.lineTo(x + 17, gy - 60 - h - 52); ctx.lineTo(x + 24, gy - 60 - h - 30); ctx.fill(); } ctx.fillStyle = '#8c78b8'; for (let k = 0; k < 4; k++) if (mgHash(i * 5 + k) > 0.45) ctx.fillRect(x + 4 + (k % 2) * 16, gy - 60 - h + 6 + Math.floor(k / 2) * 12, 3, 4); ctx.fillStyle = '#26245a'; } }
  const fx = cx * 0.35;
  for (let i = Math.floor(fx / 64) - 1; i < Math.ceil((fx + VW) / 64) + 1; i++) { const f = FACADES[((i % 6) + 6) % 6], fxp = Math.round(i * 64 - fx) - 1, fy = gy + 46 - f.height; ctx.drawImage(f, 0, 0, f.width, 26, fxp, fy - 26, f.width, 26); ctx.drawImage(f, 0, 26, f.width, 26, fxp, fy, f.width, 26); ctx.drawImage(f, 0, 26, f.width, f.height - 26, fxp, fy + 26, f.width, f.height - 26); }
  ctx.fillStyle = 'rgba(62, 52, 122, 0.55)'; ctx.fillRect(0, gy - 90, VW, 140);
  // street lamps, garlands, stalls and trees behind the playfield
  // (Dec 15) first, furthest back: Nico's big snowy pine and his hammock trees (jumprun-level.js L.pines), a little dimmer than the rest
  for (const t of L.pines) {
    const e = t.k === 0 ? BIG_PINE : HAMMOCK_TREES[t.k - 1], spr = t.flip ? e.flip : e.spr, x = t.x - cx;
    if (x > -spr.width && x < VW + spr.width) ctx.drawImage(mgDim(spr, 0.45), Math.round(x - spr.width / 2), gy - spr.height + 4);
  }
  for (let i = 0; i < L.lamps.length; i++) {
    const x = L.lamps[i] - cx; if (x < -40 || x > VW + 40) continue;
    const nx = (L.lamps[i + 1] || L.lamps[i] + 250) - cx;
    for (let k = 0; k <= 22; k++) { const t = k / 22, qx = Math.round(x + 3 + (nx - x) * t), qy = Math.round(gy - 24 + Math.sin(t * Math.PI) * 7); ctx.fillStyle = k % 4 === 0 ? (k % 8 === 0 ? '#ffd45e' : '#e8707c') : '#3a2a3c'; ctx.fillRect(qx, qy, k % 4 === 0 ? 2 : 1, k % 4 === 0 ? 2 : 1); }
  }
  for (const tx of L.trees) { const x = tx - cx; if (x > -60 && x < VW + 60) ctx.drawImage(mgDim(BIGTREE, 0.4), Math.round(x - BIGTREE.width / 2), gy - BIGTREE.height + 4); }
  for (const x0 of L.lamps) { const x = x0 - cx; if (x > -10 && x < VW + 10) ctx.drawImage(mgDim(LAMP, 0.25), x - 1, gy - 27); }
  // the lanterns that mark the checkpoints
  for (const c of L.cps) { const x = c.x - cx; if (x < -10 || x > VW + 10) continue; ctx.fillStyle = '#4a3f55'; ctx.fillRect(x - 1, gy - 26, 2, 26); ctx.fillStyle = c.on ? '#ffd45e' : '#6b6580'; ctx.fillRect(x - 4, gy - 34, 8, 9); ctx.fillStyle = c.on ? '#fff6d0' : '#8f8aa3'; ctx.fillRect(x - 2, gy - 32, 4, 5); if (c.on && !RM && Math.floor(story.t * 3) % 2) { ctx.globalAlpha = 0.25; ctx.fillStyle = '#ffd45e'; ctx.fillRect(x - 9, gy - 38, 18, 17); ctx.globalAlpha = 1; } }
  // (Dec 15) light bloom: the market is at night, so its lights glow (game/bloom.js), sized to this level's small scale: the street
  // lamps (round their glass), the garland's lit bulbs and the lanterns once you have reached them
  for (let i = 0; i < L.lamps.length; i++) {
    const x = L.lamps[i] - cx; if (x < -60 || x > VW + 60) continue;
    lanternGlow([{ x: x + 2.5, y: gy - 21.5 }], 0, 0, 2.8); // (Dec 16; a bit stronger: the market is lighter than the dark garden) lit like the garden's lanterns: the warm glow round the glass and the glass shining (game/effects.js)
    const nx = (L.lamps[i + 1] || L.lamps[i] + 250) - cx;
    for (let k = 0; k <= 22; k += 4) { const t = k / 22, qx = x + 3 + (nx - x) * t, qy = gy - 24 + Math.sin(t * Math.PI) * 7; if (qx > -8 && qx < VW + 8) bloom(qx + 1, qy + 1, 7, 0.6, k % 8 === 0 ? '255,212,94' : '255,120,128'); }
  }
  for (const c of L.cps) { const x = c.x - cx; if (c.on && x > -30 && x < VW + 30) bloom(x, gy - 30, 28, 0.6); }
  const c0 = Math.max(0, Math.floor(cx / T)), c1 = Math.min(L.cells - 1, c0 + Math.ceil(VW / T) + 1);
  // the market street below the roofs: stalls, the crowd and the cobbles
  const sb = gy + 46;
  ctx.globalAlpha = 0.4; ctx.fillStyle = '#120d22'; ctx.fillRect(0, gy + 2, VW, sb - gy); ctx.globalAlpha = 0.3; ctx.fillRect(0, gy + 14, VW, 12); ctx.globalAlpha = 1;
  for (const d of L.decor) { const x = d.x - cx; if (x < -52 || x > VW + 4) continue; let free = true; for (let q = Math.floor(d.x / T); q <= Math.floor((d.x + 48) / T); q++) if (L.top[q] === null) free = false; if (free) ctx.drawImage(mgDim(STALLS[d.k], 0.3), Math.round(x), sb - 44); }
  ctx.fillStyle = '#3d3354'; ctx.fillRect(0, sb - 4, VW, Math.max(4, VH - sb + 4)); ctx.fillStyle = '#4c4066'; ctx.fillRect(0, sb - 4, VW, 1);
  { const i0 = Math.floor(cx / 19) - 1; for (let i = i0; i < i0 + Math.ceil(VW / 19) + 3; i++) { if (mgHash(i + 77) < 0.12) continue; const v = VISITORS[Math.floor(mgHash(i + 40) * 6)][mgHash(i + 8) > 0.5 ? 'l' : 'r'].stand, x = Math.round(i * 19 + mgHash(i + 3) * 8 - cx), bob = RM ? 0 : (Math.floor(story.t * 3 + i * 1.7) % 2); ctx.drawImage(v, x - 9, sb - v.height - 1 - Math.floor(mgHash(i + 61) * 3) - bob); } }
  // the stalls behind the roofs: gables, chimneys, little trees and stars in different heights
  for (let c = c0; c <= c1; c++) {
    const sg = L.seg[c]; if (!sg || !sg.ok || sg.tp === 0 || c !== Math.max(c0, sg.c0)) continue;
    const x0 = sg.c0 * T - cx, wpx = sg.w * T, mx = x0 + wpx / 2, [ca, cb] = MG_ROOFS[sg.st], base = gy + 2;
    if (sg.tp === 1 || sg.tp === 2 || sg.tp === 6) {
      const H = sg.ph;
      for (let j = 0; j < H; j++) { const half = Math.round((wpx / 2 - 2) * (1 - j / H)), y = base - j; ctx.fillStyle = Math.floor(j / 3) % 2 ? cb : ca; ctx.fillRect(Math.round(mx - half), y, half * 2, 1); ctx.fillStyle = '#2a1a22'; ctx.fillRect(Math.round(mx - half) - 1, y, 1, 1); ctx.fillRect(Math.round(mx + half), y, 1, 1); if (j > H - 3 || j > 1 && j % 3 === 0) { ctx.fillStyle = '#f3f6fb'; ctx.fillRect(Math.round(mx - half), y, Math.min(3, half), 1); ctx.fillRect(Math.round(mx + half) - Math.min(3, half), y, Math.min(3, half), 1); } }
      ctx.fillStyle = '#2a1a22'; ctx.fillRect(Math.round(mx) - 1, base - H - 1, 2, 1); ctx.fillStyle = '#ffd45e'; ctx.fillRect(Math.round(mx) - 1, base - H - 4, 2, 3);
    } else if (sg.tp === 3) {
      const cxp = Math.round(x0 + wpx * 0.7); ctx.fillStyle = '#2a1a22'; ctx.fillRect(cxp - 1, base - 15, 9, 15); ctx.fillStyle = '#9a5a44'; ctx.fillRect(cxp, base - 14, 7, 14); ctx.fillStyle = '#c07a5c'; ctx.fillRect(cxp, base - 14, 7, 1); ctx.fillRect(cxp + 3, base - 9, 4, 1); ctx.fillStyle = '#f3f6fb'; ctx.fillRect(cxp - 1, base - 17, 9, 3);
      if (!RM) { ctx.fillStyle = '#cfdcef'; for (let i = 0; i < 3; i++) { const t = (story.t * 0.8 + i / 3) % 1; ctx.globalAlpha = 1 - t; ctx.fillRect(cxp + 3 + Math.round(Math.sin(t * 5 + i) * 2), base - 19 - Math.round(t * 18), 2, 2); } ctx.globalAlpha = 1; }
    } else if (sg.tp === 4) {
      // (Dec 15) two of Nico's decorated trees, small (sprites/trees.js XMAS_TINY), the second one mirrored, behind the stall
      [0.25, 0.7].forEach((f, k) => { const spr = k ? XMAS_TINY.flip : XMAS_TINY.spr, tx = Math.round(x0 + wpx * f);
        ctx.drawImage(mgDim(spr, 0.15), tx - (spr.width >> 1), base - spr.height + 2); });
    } else if (sg.tp === 5) {
      const tx = Math.round(mx); ctx.fillStyle = '#2a1a22'; ctx.fillRect(tx - 1, base - 20, 2, 20); const tw = RM || Math.floor(story.t * 2 + sg.c0) % 2; ctx.fillStyle = '#ffd45e'; ctx.fillRect(tx - 3, base - 24, 6, 2); ctx.fillRect(tx - 1, base - 27, 2, 8); ctx.fillRect(tx - 2, base - 25, 4, 4); if (tw) { ctx.fillStyle = '#fff6d0'; ctx.fillRect(tx - 1, base - 25, 2, 2); }
    }
  }
  // the roofs of the stalls are the ground the player runs on
  for (let c = c0; c <= c1; c++) {
    const h = L.top[c], x = c * T - cx;
    if (h === null) continue;
    ctx.drawImage(S.roofs[L.seg[c].st][c % 2], x, gy - h);
    if (h > 0) for (let y = gy - h + T; y < VH; y += T) ctx.drawImage(S.gfill, x, y); else { ctx.globalAlpha = 0.3; ctx.fillStyle = '#0d0a18'; ctx.fillRect(x, gy + 15, T, 5); ctx.globalAlpha = 1; }
    ctx.fillStyle = '#17121f';
    if (L.top[c - 1] === null || (L.top[c - 1] !== undefined && L.top[c - 1] < h)) ctx.fillRect(x, gy - h + 3, 1, h + 40);
    if (L.top[c + 1] === null || (L.top[c + 1] !== undefined && L.top[c + 1] < h)) ctx.fillRect(x + T - 1, gy - h + 3, 1, h + 40);
  }
  // blocks, crates, barrels, awnings and sleighs
  for (const s of L.sol) {
    if (s.x1 < cx - 40 || s.x0 > cx + VW + 40 || s.k === 'ground') continue;
    if (s.b) { const b = s.b, off = b.bump > 0 ? Math.round(Math.sin(b.bump / 0.16 * Math.PI) * 4) : 0, spr = b.t === 'gift' || b.t === 'sgift' || b.t === 'pow' ? S.gift[RM ? 0 : Math.floor(story.t * 2.5) % 2] : S[b.t]; ctx.drawImage(spr, sx(s.x0), sy(s.y1) - off); }
    else if (s.k === 'crate') { for (let i = 0; i < s.h; i++) ctx.drawImage(s.gift ? S.present : (i === s.h - 1 ? S.crateTop : S.crate), sx(s.x0), sy((i + 1) * T)); } // the low-road obstacles are presents
    else if (s.k === 'tunnel') { ctx.globalAlpha = 0.45; ctx.fillStyle = '#0d0a18'; ctx.fillRect(sx(s.x0), sy(16), s.n * T, 16); ctx.globalAlpha = 1; for (let j = 0; j < s.n; j++) for (let i = 1; i < s.h; i++) ctx.drawImage(i === s.h - 1 ? S.crateTop : S.crate, sx(s.x0) + j * T, sy((i + 1) * T)); }
    else if (s.k === 'barrel') ctx.drawImage(S.getBarrel(s.h), sx(s.x0), sy(s.h * T));
    else if (s.k === 'spring') ctx.drawImage(S.spring[s.p > 0 ? 1 : 0], sx(s.x0), sy(14));
  }
  for (const p of L.plats) if (p.x1 > cx - 8 && p.x0 < cx + VW + 8) ctx.drawImage(S.getAwn(p.n), sx(p.x0), sy(p.y));
  for (const f of L.lifts) if (f.x > cx - 40 && f.x < cx + VW + 40) ctx.drawImage(S.lift, sx(f.x), sy(f.y));
  // the pole with the flag, the stage with the trumpet
  { const x = MG_POLE - cx; if (x > -20 && x < VW + 20) { for (let y = 0; y < MG_FLAGH; y += 4) { ctx.fillStyle = (y / 4) % 2 ? '#f6ecd9' : '#c8404c'; ctx.fillRect(x - 1, sy(y + 4), 3, 4); } ctx.fillStyle = '#2a1a22'; ctx.fillRect(x - 2, sy(MG_FLAGH) - 1, 5, 1); ctx.fillStyle = '#ffd45e'; ctx.fillRect(x - 2, sy(MG_FLAGH + 5), 5, 5); ctx.fillStyle = '#fff6c0'; ctx.fillRect(x - 1, sy(MG_FLAGH + 4), 2, 2); const fy = sy(m.flagY) - 3; ctx.fillStyle = '#c8404c'; for (let k = 0; k < 7; k++) { const w = 14 - Math.abs(k - 3) * 4; ctx.fillRect(x - 2 - w, fy + k, w, 1); } ctx.fillStyle = '#f6ecd9'; ctx.fillRect(x - 9, fy + 2, 2, 2); } }
  { const x = MG_FIN + 50 - cx; if (x > -40 && x < VW + 40) { ctx.drawImage(PODIUM, x - 14, gy - 11); ctx.fillStyle = '#ffd45e'; for (let i = 0; i < 9; i++) ctx.fillRect(x - 40 + i * 10, gy - 52 - Math.round(Math.sin(i * 1.3) * 2), 2, 2); } }
  // bells, the heart, enemies
  for (const b of L.sb) if (!b.block && !sbGot(b.id)) { const x = b.x - cx; if (x < -10 || x > VW + 10) continue; sbDraw(ctx, x, sy(b.y) + 6, story.t, b.x); }
  for (const it of L.items) ctx.drawImage(S.heartItem, sx(it.x) - 5, sy(it.y) - 9 + (it.born > 0 ? 6 : 0));
  for (const e of L.en) {
    if (e.dead && e.sq <= 0) continue; const x = e.x - cx; if (x < -14 || x > VW + 14) continue;
    if (e.dead) { if (e.flip) continue; ctx.drawImage(S.snowSq, Math.round(x) - 7, sy(e.y) - 6); continue; }
    const f = Math.floor(e.t * (e.k === 'snow' ? 6 : 8)) % 2;
    if (e.k === 'snow') ctx.drawImage(S.snow[f], Math.round(x) - 7, sy(e.y) - 11); else ctx.drawImage(S.flake[Math.floor(e.t * 4) % 2], Math.round(x) - 6, sy(e.y) - 10);
  }
  for (const q of L.parts) { if (q.k === 'bit') { ctx.fillStyle = q.col; ctx.fillRect(sx(q.x), sy(q.y), 3, 3); } else if (q.k === 'poof') sbPoof(ctx, sx(q.x), sy(q.y), 0.5 - q.life); else if (q.k === 'sbell') { ctx.globalAlpha = Math.min(1, q.life * 2.5); sbDraw(ctx, sx(q.x), sy(q.y) + 6, 0, 0); ctx.globalAlpha = 1; } else { ctx.globalAlpha = Math.max(0, q.life * 2); ctx.drawImage(S.bell, sx(q.x) - 5, sy(q.y) - 6); ctx.globalAlpha = 1; } }
  // the player
  const pose = m.duck ? (Math.abs(m.vx) > 4 && FR[m.dir].duckW1 ? (Math.floor(m.anim) % 2 ? 'duckW1' : 'duckW3') : 'duck') : m.phase === 'rec' || m.phase === 'find' ? (m.flash > 0.12 ? 'walk1' : 'stand') : m.phase === 'flag' ? 'jump' : m.air ? 'jump' : Math.abs(m.vx) > 4 ? (Math.floor(m.anim) % 2 ? 'walk1' : 'walk3') : 'stand';
  const px0 = sx(m.x), py0 = sy(m.y);
  ctx.globalAlpha = 0.28; ctx.fillStyle = '#17121f'; if (!m.air && m.y >= 0) ctx.fillRect(px0 - 4, py0, 8, 1); ctx.globalAlpha = 1;
  if (!(m.inv > 0 && !RM && Math.floor(m.t * 14) % 2)) ctx.drawImage(FR[m.dir][pose], px0 - 9, py0 - 25);
  if (m.hp > 1 && !RM) { ctx.fillStyle = '#ffe27a'; const a = story.t * 5; ctx.fillRect(px0 + Math.round(Math.cos(a) * 9), py0 - 12 + Math.round(Math.sin(a) * 10), 1, 1); ctx.fillRect(px0 + Math.round(Math.cos(a + 3.1) * 9), py0 - 12 + Math.round(Math.sin(a + 3.1) * 10), 1, 1); }
  { const t = mgTrumpetAt(m), tx = sx(t.x), ty = sy(t.y);
    if (t.rest && !RM) { ctx.fillStyle = '#ffe27a'; const a = story.t * 2.2; for (let i = 0; i < 3; i++) ctx.fillRect(tx + Math.round(Math.cos(a + i * 2.1) * 11), ty + Math.round(Math.sin(a * 1.3 + i * 2.1) * 7) - 1, 1, 1); ctx.globalAlpha = 0.18 + 0.1 * Math.sin(story.t * 3); ctx.fillRect(tx - 9, ty - 6, 18, 12); ctx.globalAlpha = 1; }
    if (tx > -20 && tx < VW + 20) ctx.drawImage(t.held ? mgTrumpetR() : TRUMPET, tx - 7, ty - 4); }
  for (const q of m.notes) { ctx.globalAlpha = Math.min(1, q.life * 1.5); ctx.drawImage(NOTES[q.n], Math.round(q.x - cx) - 3, sy(q.y)); } ctx.globalAlpha = 1;
  if (story.gloom > 0.01) { ctx.globalAlpha = 0.22 * story.gloom; ctx.fillStyle = '#2c2468'; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1; }
  if (m.phase === 'rec' && m.song) rhStrip(m.song, m.st, m.flash); // centred on any screen width (Nov 10; was fixed at x 80)
  // hearts and bells
  { const hx = Math.round(VW / 2) - 8; ctx.drawImage(S.heartOn, hx, 4); mgNum(m.hp, hx + 13, 6, '#f6ecd9'); } // lives (Dec 10: the silver bells have no counter on screen)
  p.x = px0; p.y = py0; p.z = 0; p.vx = m.vx; p.vy = 0; p.moving = Math.abs(m.vx) > 3 && m.phase === 'play'; p.dir = m.dir; view.cx = 0; view.cy = 0;
  drawSnow(cx, -Math.round(m.cy || 0)); // (Dec 16) the snow stays in the world when the camera moves
  if (story.fade > 0) { ctx.globalAlpha = Math.min(1, story.fade); ctx.fillStyle = INK; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1; }
}
let mgTrumpetFlip = null;
function mgTrumpetR() { if (!mgTrumpetFlip) { const [c, g] = mk(TRUMPET.width, TRUMPET.height); g.translate(TRUMPET.width, 0); g.scale(-1, 1); g.drawImage(TRUMPET, 0, 0); mgTrumpetFlip = c; } return mgTrumpetFlip; }

registerMinigame({ key: null, update: mgUpdate, render: mgRender, pad: m => m.phase === 'rec' ? 'rhythm' : 'market', audio: 'market_run' });
registerMission('market', startMarketRun);

export { MG_DIG };
