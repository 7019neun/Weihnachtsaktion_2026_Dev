/* The arcade machine in the garage: menu, attract screen, games drawn on the arcade screen and games in frames. */
import { ARCADE_DOCS } from '../../arcade/docs.js';
import { $ } from '../../engine/canvas.js';
import { setPrev } from '../../engine/clock.js';
import { kfLogo32 } from '../../sprites/logo.js';
import { NOTE_COL } from '../garden/sprites.js';
import { lang, tr } from '../../engine/i18n.js';
import { story } from '../../game/state.js';
import { tone } from '../../engine/audio/synth.js';
import { ovOpen } from '../../game/player.js';
import { focusSoon, onOverlayEscape, setOv } from '../../game/ui/overlays.js';
import { arcText, arcTextW } from '../../engine/font3x5.js';

/* ==========================================================================================
   THE ARCADE SCREEN
   A game is an object { id, name: { en, de }, start(api), update(dt, input), render(g, W, H), stop() }.
   It draws on a 192x144 pixel screen. input = { left, right, up, down, a, b } (held) and api.pressed(k) (just pressed).
   Push games into ARCADE_GAMES; the menu lists them. With none, the menu says "more games coming soon".
   ========================================================================================== */
const ARCADE_GAMES = [];
const ARC_W = 192, ARC_H = 144;
const arc = { open: false, sel: 0, game: null, raf: 0, last: 0, t: 0, held: {}, edge: {} };
const ARC_KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Space: 'a', Enter: 'a', NumpadEnter: 'a', ShiftLeft: 'b', ShiftRight: 'b', KeyX: 'b' };
function openArcade() {
  if (ovOpen || story.fadeDir !== 0) return;
  arc.open = true; arc.sel = 0; arc.game = null; arc.t = 0; arc.held = {}; arc.edge = {};
  $('arcov').hidden = false; setOv('arcade'); arcMenu();
  tone(392, 0.06, 'square', 0.03); tone(523.25, 0.06, 'square', 0.03, 0.07); tone(659.25, 0.1, 'square', 0.03, 0.14);
  arc.last = performance.now(); arc.raf = requestAnimationFrame(arcFrame);
}
function closeArcade() {
  if (arc.frame) arcFrameStop(true);
  if (arc.game) arcStopGame();
  arc.open = false; cancelAnimationFrame(arc.raf); $('arcov').hidden = true; setOv(null); setPrev(performance.now());
}
function arcMenu() {
  const box = $('arclist'); box.textContent = '';
  ARCADE_GAMES.forEach((gm, i) => { const b = document.createElement('button'); b.className = 'mb arcgame'; b.type = 'button'; const n = document.createElement('b'); n.textContent = tr(gm.name); b.appendChild(n); if (gm.desc) { const d = document.createElement('span'); d.textContent = tr(gm.desc); b.appendChild(d); } b.addEventListener('click', () => { arc.sel = i; arcStartGame(); }); box.appendChild(b); });
  if (!ARCADE_GAMES.length) { const d = document.createElement('p'); d.className = 'arcsoon'; d.textContent = tr({ en: 'More games coming soon!', de: 'Bald gibt es hier Spiele!' }); box.appendChild(d); }
  $('arcback').hidden = !arc.game;
  focusSoon(box.querySelector('button') || $('arcx'));
}
function arcStartGame() {
  const gm = ARCADE_GAMES[arc.sel]; if (!gm) return;
  if (gm.frame) { arcFrameStart(gm); return; }
  arc.game = gm; $('arcback').hidden = false; $('arclist').hidden = true;
  $('arcov').classList.add('cg'); // shows the touch buttons for screen games
  try { gm.start({ pressed: k => !!arc.edge[k], tone, lang: () => lang }); } catch (e) { arc.game = null; }
  focusSoon($('arcback'));
}
function arcStopGame() { if (arc.frame) { arcFrameStop(); return; } $('arcov').classList.remove('cg'); arc.held = {}; try { arc.game && arc.game.stop && arc.game.stop(); } catch (e) {} arc.game = null; $('arclist').hidden = false; arcMenu(); }
function arcFrame(now) {
  if (!arc.open) return;
  const dt = Math.min(0.05, (now - arc.last) / 1000); arc.last = now; arc.t += dt;
  const cvA = $('arcv'), g = cvA.getContext('2d'); g.imageSmoothingEnabled = false;
  if (arc.game) { try { arc.game.update(dt, arc.held); arc.game.render(g, ARC_W, ARC_H); } catch (e) { arcStopGame(); } }
  else arcAttract(g);
  arc.edge = {};
  arc.raf = requestAnimationFrame(arcFrame);
}
// the attract screen: starfield, the title, seven bouncing note bars, a blinking line
let arcLogo = null;
function arcAttract(g) {
  const t = arc.t;
  g.fillStyle = '#0d0c18'; g.fillRect(0, 0, ARC_W, ARC_H);
  for (let i = 0; i < 40; i++) { const x = (i * 53 + t * (8 + i % 5 * 6)) % ARC_W, y = (i * 37) % (ARC_H - 20); g.fillStyle = i % 3 ? '#3a3966' : '#7a78b0'; g.fillRect(Math.floor(ARC_W - x), y, 1, 1); }
  const title = 'KLANGERFINDER', sub = 'ARCADE';
  if (!arcLogo) arcLogo = kfLogo32(); for (const [x, y] of arcLogo) { g.fillStyle = '#fff6e6'; g.fillRect(80 + x, 4 + y, 1, 1); } // the Klangerfinder mark
  arcText(g, title, Math.round((ARC_W - arcTextW(title, 2)) / 2), 24, '#f0d98a', 2);
  arcText(g, sub, Math.round((ARC_W - arcTextW(sub, 3)) / 2), 39, '#e8707c', 3);
  for (let i = 0; i < 7; i++) { const h = 6 + Math.round((Math.sin(t * 4 + i * 0.8) * 0.5 + 0.5) * 22); g.fillStyle = NOTE_COL[i]; g.fillRect(54 + i * 12, 104 - h, 8, h); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(54 + i * 12, 104 - h, 8, 1); }
  g.fillStyle = '#2b2a4a'; g.fillRect(40, 106, 112, 2);
  if (Math.floor(t * 1.6) % 2) { const s = ARCADE_GAMES.length ? (lang === 'de' ? 'Wähle ein Spiel' : 'Choose a game') : (lang === 'de' ? 'Bald verfügbar' : 'Coming soon'); arcText(g, s, Math.round((ARC_W - arcTextW(s, 1)) / 2), 120, '#fff6e6', 1); }
  arcText(g, lang === 'de' ? '1 Kredit' : '1 Credit', 4, ARC_H - 9, '#7a78b0', 1);
}
window.addEventListener('keydown', e => {
  if (!arc.open) return;
  const k = ARC_KEYS[e.code];
  if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (arc.game) arcStopGame(); else closeArcade(); return; }
  if (k && arc.game) { e.preventDefault(); e.stopImmediatePropagation(); if (!arc.held[k]) arc.edge[k] = true; arc.held[k] = true; }
}, true);
window.addEventListener('keyup', e => { if (!arc.open) return; const k = ARC_KEYS[e.code]; if (k) { arc.held[k] = false; if (arc.game) { e.preventDefault(); e.stopImmediatePropagation(); } } }, true);
$('arcx').addEventListener('click', closeArcade);
$('arcback').addEventListener('click', () => arcStopGame());

/* ==========================================================================================
   ARCADE GAMES AS WHOLE HTML DOCUMENTS (KE Huzzle, Klangerfinder Land, Klangi Birds)
   Each game runs unchanged in its own srcdoc frame that fills the screen; a slim bar above it leads back.
   The frame inherits this page's CSP (build.py adds the games' script and style hashes). Closing removes the
   frame, which stops the game completely (its loops, sounds and listeners go with it).
   Each game sends {arc: 'ready'} when it starts; if that does not arrive, a message says it could not start.
   The documents are ARCADE_DOCS (made by build.py from arcade/*.html, which arcade/prep.py makes from the originals).
   ========================================================================================== */
ARCADE_GAMES.push(
  { id: 'huzzle', frame: 'huzzle', name: { en: 'KE Huzzle', de: 'KE Huzzle' },
    desc: { en: 'Run the agency: finish contracts before the money runs out. Best with mouse and keyboard.', de: 'Führ die Agentur: Schaff die Aufträge, bevor das Geld ausgeht. Am besten mit Maus und Tastatur.' } },
  { id: 'land', frame: 'land', name: { en: 'Klangerfinder Land', de: 'Klangerfinder Land' },
    desc: { en: 'A Game Boy platformer: every arrow is a note, collect them to build a track.', de: 'Ein Game-Boy-Jump-&-Run: Jeder Pfeil ist ein Ton, sammle sie für deinen Track.' } },
  { id: 'birds', frame: 'birds', name: { en: 'Klangi Birds', de: 'Klangi-Birds' },
    desc: { en: 'Five Christmas levels against the noise. Launch the Klangis!', de: 'Fünf Weihnachtslevel gegen das Rauschen. Schick die Klangis los!' } },
  { id: 'klanghaus', frame: 'klanghaus', name: { en: 'Klanghaus', de: 'Klanghaus' },
    desc: { en: 'A house full of sound, on a hillside, with hens. Walk, talk and explore.', de: 'Ein Haus voller Klang, am Hang, mit Hühnern. Laufen, reden, entdecken.' } },
  { id: 'pong', frame: 'pong', name: { en: 'Kling Klang Pong', de: 'Kling Klang Pong' },
    desc: { en: 'The classic, in Klangerfinder style. Keep the ball in play and outscore the other side.', de: 'Der Klassiker im Klangerfinder-Stil. Halt den Ball im Spiel und hol mehr Punkte.' } },
  { id: 'freekick', frame: 'freekick', name: { en: 'Free Kick', de: 'Freistoß' },
    desc: { en: 'Ten free kicks: aim, charge the shot and let go in the green zone.', de: 'Zehn Freistöße: zielen, Schuss aufladen und im grünen Bereich loslassen.' } }
);
function arcFrameStart(gm) {
  if (!ARCADE_DOCS[gm.frame]) return;
  cancelAnimationFrame(arc.raf);
  const host = $('arcplay'), box = $('arcfbox');
  $('arcpn').textContent = tr(gm.name); $('arcfail').hidden = true;
  host.hidden = false; document.body.classList.add('inarc');
  const f = document.createElement('iframe'); f.className = 'arcframe'; f.title = tr(gm.name); f.setAttribute('allow', 'autoplay; fullscreen');
  f.srcdoc = ARCADE_DOCS[gm.frame]; box.appendChild(f);
  arc.frame = f; arc.ready = false; arc.game = gm;
  f.addEventListener('load', () => { try { f.contentWindow.focus(); } catch (e) {} });
  clearTimeout(arc.readyT); arc.readyT = setTimeout(() => { if (arc.frame === f && !arc.ready) $('arcfail').hidden = false; }, 5000);
}
function arcFrameStop(closing) {
  clearTimeout(arc.readyT);
  if (arc.frame) { try { arc.frame.srcdoc = ''; } catch (e) {} arc.frame.remove(); arc.frame = null; }
  $('arcplay').hidden = true; document.body.classList.remove('inarc'); arc.game = null;
  if (closing) return;
  $('arclist').hidden = false; arcMenu(); arc.last = performance.now(); arc.raf = requestAnimationFrame(arcFrame);
}
window.addEventListener('message', e => {
  if (arc.frame && e.source === arc.frame.contentWindow && e.data && e.data.arc === 'ready') { arc.ready = true; $('arcfail').hidden = true; }
});
$('arcquit').addEventListener('click', () => arcFrameStop());
// up and down move through the game list
window.addEventListener('keydown', e => {
  if (!arc.open || arc.frame || arc.game || !(e.code === 'ArrowDown' || e.code === 'ArrowUp')) return;
  const bs = [...document.querySelectorAll('#arcov .arclist button, #arcx')]; if (!bs.length) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const i = bs.indexOf(document.activeElement), n = e.code === 'ArrowDown' ? (i + 1) % bs.length : (i <= 0 ? bs.length - 1 : i - 1);
  bs[n].focus();
}, true);

// touch buttons for games drawn on the arcade screen (A, B and the arrows), each finger on its own
document.querySelectorAll('#arcpad [data-ak]').forEach(btn => {
  const k = btn.dataset.ak;
  btn.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  btn.addEventListener('pointerdown', e => { e.preventDefault(); try { btn.setPointerCapture(e.pointerId); } catch (x) {} if (!arc.held[k]) arc.edge[k] = true; arc.held[k] = true; btn.classList.add('on'); });
  const up = () => { arc.held[k] = false; btn.classList.remove('on'); };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => btn.addEventListener(t, up));
});

onOverlayEscape('arcade', closeArcade);

export { ARCADE_GAMES, openArcade };
