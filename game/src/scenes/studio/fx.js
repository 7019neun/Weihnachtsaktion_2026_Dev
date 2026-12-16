/* (Dec 15) the studio comes alive: the mixing desk is lit up so players are drawn to it, its screens and LEDs run, and the speakers'
   cones push with the beat of the soundtrack.

   The beat: what the music sounds like right now (gameAudio.musicBands: an analyser on the music bus). A kick is when the bass
   rises sharply out of its low of the last moment; the cones push out on it and settle back. Without the audio engine (no analyser)
   the studio track's tempo (100 bpm) stands in, so the speakers still pulse.

   Everything is drawn on top of the sprites (scenes/studio/sprites.js DESKPC, SPK), from the entities' `after` and the map's
   `onGround` (the GroundFx pass, game/render/walk-passes.js), in the sprites' own pixel grid. With reduced motion the desk is still highlighted, but nothing moves. */
import { ctx } from '../../engine/canvas.js';
import { mk } from '../../engine/gfx.js';
import { RM } from '../../engine/i18n.js';
import { gameAudio } from '../../engine/audio/audio.js';
import { story } from '../../game/state.js';
import { bloom } from '../../game/bloom.js';

const BPM = 100, BANDS = 8;
const B = { t: 0, last: 0, avg: 0.2, prev: 0, kick: 0, push: 0, beats: 0, lastKick: -1, hist: [], bands: new Array(BANDS).fill(0), live: false };

/* once per frame (from the desk's draw): the music now, the kick, the beat count */
function beatTick() {
  const now = performance.now() / 1000, dt = Math.min(0.1, B.last ? now - B.last : 0.016); B.last = now; B.t += dt;
  const bands = gameAudio.enabled ? gameAudio.musicBands(BANDS) : null;
  B.live = !!(bands && bands.some(v => v > 0.02));
  if (B.live) {
    for (let i = 0; i < BANDS; i++) B.bands[i] += (bands[i] - B.bands[i]) * Math.min(1, dt * 18);
    const lv = bands[0];
    // the kick: the bass rising sharply out of its low of the last 150 ms (a held bass line under it doesn't count)
    B.hist.push([B.t, lv]); while (B.hist.length && B.hist[0][0] < B.t - 0.15) B.hist.shift();
    let mn = lv; for (const h of B.hist) mn = Math.min(mn, h[1]);
    if (lv - mn > 0.1 && lv >= B.prev && B.t - B.lastKick > 0.25) { B.kick = 1; B.lastKick = B.t; B.beats++; }
    B.avg += (lv - B.avg) * Math.min(1, dt * 1.5);
    B.prev = lv;
    B.push = Math.max(B.kick, Math.min(0.5, Math.max(0, lv - B.avg) * 3));
  } else {
    // no analyser: the track's tempo, a kick on every beat
    const ph = (B.t * BPM / 60) % 1, beat = Math.floor(B.t * BPM / 60);
    if (beat !== B.beats) { B.beats = beat; B.kick = 1; }
    B.push = B.kick;
    for (let i = 0; i < BANDS; i++) B.bands[i] = 0.25 + 0.2 * Math.sin(B.t * (2 + i * 0.7) + i) + (i < 2 ? 0.3 * (1 - ph) : 0);
  }
  B.kick = Math.max(0, B.kick - dt * 6);
}

const hot = () => story.stage < 10;   // the desk is the goal until the song is made (stage 10: after the DAW)
const pulse = () => (RM ? 0.6 : 0.5 + 0.5 * Math.sin(performance.now() / 1000 * 2.6));

/* the light on the floor in front of the desk: a soft cool pool, brighter and breathing while the desk is the goal */
let POOL = null;
function poolSpr() {
  if (POOL) return POOL;
  const W = 120, H = 40, [c, g] = mk(W, H);
  g.save(); g.translate(W / 2, H / 2); g.scale(1, H / W);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, W / 2);
  gr.addColorStop(0, 'rgba(170,210,255,1)'); gr.addColorStop(0.45, 'rgba(150,190,255,0.45)'); gr.addColorStop(1, 'rgba(150,190,255,0)');
  g.fillStyle = gr; g.fillRect(-W / 2, -W / 2, W, W); g.restore();
  return (POOL = c);
}
function drawDeskFloor(desk, cx, cy) {
  const s = poolSpr(), x = Math.round(desk.x + 40 - cx - s.width / 2), y = Math.round(desk.base + 12 - cy - s.height / 2);
  ctx.globalAlpha = hot() ? 0.22 + 0.16 * pulse() : 0.14; ctx.drawImage(s, x, y); ctx.globalAlpha = 1;
}

/* the desk: running screens, LEDs and faders; its glow; little sparkles over it while it is the goal */
const LED_COLS = ['#e8707c', '#f3d98a', '#8fc79a', '#7fb8d8', '#d69ac8'];
function drawDesk(desk, cx, cy) {
  beatTick();
  const ox = Math.round(desk.x - cx), oy = Math.round(desk.top - cy), t = RM ? 0 : B.t;   // the sprite's (0, 0) on screen
  const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(ox + x, oy + y, w, h); };
  // the left screen: the song's arrangement, four lanes of clips, the playhead running along (two bars per pass)
  { const x0 = 5, y0 = 2, W = 30, H = 17;
    R(x0, y0, W, H, '#1d2f55');
    const lanes = ['#e8707c', '#8fe3a8', '#7fb8d8', '#f3d98a'];
    for (let l = 0; l < 4; l++) for (let k = 0; k < 6; k++) { const on = ((k * 7 + l * 3) % 5) !== 0; if (on) R(x0 + 1 + k * 5, y0 + 1 + l * 4, 4, 3, lanes[l]); }
    const ph = ((t * BPM / 60) / 8) % 1, px = x0 + Math.floor(ph * W);
    R(px, y0, 1, H, '#ffffff'); ctx.globalAlpha = 0.35; R(px - 1, y0, 1, H, '#ffffff'); ctx.globalAlpha = 1;
    R(x0, y0 + H - 1, W, 1, '#3a5a9a'); }
  // the right screen: the spectrum, the music as it sounds now
  { const x0 = 44, y0 = 2, W = 30, H = 17;
    R(x0, y0, W, H, '#1d2f55');
    // (Dec 15) the bars fit inside the screen: 2 px wide, 3 px apart, centred; at most up to 2 px under the screen's top
    const step = 3, left = x0 + Math.floor((W - (BANDS * step - 1)) / 2);
    for (let i = 0; i < BANDS; i++) {
      const v = RM ? 0.4 : Math.max(0, Math.min(1, B.bands[i] * (1.2 + i * 0.15))), h = Math.max(1, Math.round(v * (H - 3))), bx = left + i * step;
      for (let k = 0; k < h; k++) R(bx, y0 + H - 2 - k, 2, 1, k > H - 7 ? '#e8707c' : k > H - 11 ? '#f3d98a' : '#8fe3a8');
    }
    R(x0, y0 + H - 1, W, 1, '#3a5a9a'); }
  // the faders' LEDs: one over each fader, lit by its band
  for (let i = 0; i < 8; i++) { const v = RM ? 0.5 : B.bands[i]; R(8 + i * 3, 28, 2, 1, v > 0.62 ? '#e8707c' : v > 0.38 ? '#f3d98a' : v > 0.15 ? '#8fe3a8' : '#3a384a'); }
  // the five buttons: a light running along them, one step per beat, the lit one bright
  { const on = RM ? -1 : B.beats % 5;
    [44, 50, 56, 62, 68].forEach((x, i) => { if (i === on) { R(x, 28, 3, 3, '#ffffff'); ctx.globalAlpha = 0.6; R(x, 28, 3, 3, LED_COLS[i]); ctx.globalAlpha = 1; bloom(ox + x + 1.5, oy + 29.5, 7, 0.5, '255,240,200'); } }); }
  // the screens' glow, a little brighter on the beat; the desk's, breathing, while it is the goal
  const k = hot() ? 1 : 0.6;
  bloom(ox + 20, oy + 10, 30, (0.22 + 0.12 * B.push) * k, '140,190,255'); bloom(ox + 59, oy + 10, 30, (0.22 + 0.12 * B.push) * k, '140,190,255');
  if (hot()) {
    bloom(ox + 40, oy + 22, 52, 0.1 + 0.08 * pulse(), '255,230,160');
    if (!RM) for (let i = 0; i < 4; i++) {      // sparkles twinkling over the desk
      const ph = (performance.now() / 1000 * 0.8 + i * 0.27) % 1, a = Math.sin(ph * Math.PI);
      const sx = ox + 6 + ((i * 23 + Math.floor(performance.now() / 1000 * 0.8 + i * 0.27) * 17) % 68), sy = oy - 4 - Math.round(ph * 6);
      ctx.globalAlpha = a; ctx.fillStyle = '#fff6c8'; ctx.fillRect(sx, sy - 1, 1, 3); ctx.fillRect(sx - 1, sy, 3, 1); ctx.globalAlpha = 1;
    }
  }
}

/* a speaker: the woofer's cone pushes out on the kick (a lighter, larger cone and dust cap, its rim catching the light) and the
   tweeter flickers with the highs */
function drawSpeaker(s, cx, cy) {
  const ox = Math.round(s.x - cx), oy = Math.round(s.top - cy), k = RM ? 0 : B.push;
  const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(ox + x, oy + y, w, h); };
  if (k > 0.25) {
    R(2, 9, 10, 11, '#5a566b');                       // the surround catches the light
    R(3, 10, 8, 9, k > 0.6 ? '#5a5870' : '#4a4860');  // the cone, pushed out
    R(4, 11, 6, 7, '#1d1b24'); R(5, 12, 4, 5, '#2a2833'); // the dust cap, larger
    R(5, 12, 2, 1, '#8f8aa3'); R(5, 13, 1, 1, '#6a6680');
    if (k > 0.6) { R(1, 9, 1, 11, '#3a384a'); R(12, 9, 1, 11, '#3a384a'); }   // and a little wider
  }
  const hi = RM ? 0 : B.bands[BANDS - 2] + B.bands[BANDS - 1];
  if (hi > 0.35) R(4, 4, 6, 1, '#c7c3d3');
}

/* hook the studio's desk and speakers up (scenes/studio/map.js) */
function studioFx(m, desk, speakers) {
  desk.after = (cx, cy) => drawDesk(desk, cx, cy);
  speakers.forEach(s => { s.after = (cx, cy) => drawSpeaker(s, cx, cy); });
  m.onGround = (cx, cy) => drawDeskFloor(desk, cx, cy);
}

export { studioFx };
