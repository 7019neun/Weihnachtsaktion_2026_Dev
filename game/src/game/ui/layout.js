/* Placing speech bubbles, thoughts and prompts over the canvas; language switch; sizing; fullscreen. */
import { $, VH, VW, ctx, cv, setVH, setVW } from '../../engine/canvas.js';
import { actors, cur } from '../../engine/tilemap.js';
import { RM, lang, setLang, tr } from '../../engine/i18n.js';
import { NAMES, PROMPT, UI } from '../../data/texts.js';
import { SCENES } from '../../data/dialogue.js';
import { story } from '../state.js';
import { activeMinigame } from '../minigames.js';
import { toast, updateGoal } from '../hud.js';
import { p } from '../player.js';
import { view } from '../draw.js';
import { setMenu, sndLabel } from './menu.js';
import { MAX_CARRY, carriedList } from '../hens.js';
import { levelHud } from '../../scenes/garden/levels.js';
import { dlg } from '../dialog.js';
import { leaveLabel } from '../places.js';
import { setQuest } from '../quest.js';
import { callPos } from '../effects.js';
import { ipos, near } from '../interact.js';
import { garagePromptId } from '../../scenes/garage/garage.js';
import { extraLang } from '../extras.js';

/* ---------- prompt, language and sizing ---------- */
function headBubble(el, extraLift, who) {
  const sc = cv.clientWidth / VW, W = cv.clientWidth;
  const w = el.offsetWidth, h = el.offsetHeight;
  const A = who || p, head = who ? (who.sit ? 26 : 30) : 30 + Math.max(0, p.z || 0);
  const ax = (A.x - view.cx) * sc;
  const x = Math.max(6, Math.min(W - w - 6, ax - w / 2));
  const y = Math.max(9 * sc, (A.y - view.cy - head) * sc - h - sc * 7 - (extraLift || 0));
  el.style.setProperty('--ax', Math.round(ax - x) + 'px');
  el.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
  return h;
}
function placeDlg() { if (!dlg.open) return; const l = dlg.lines[dlg.i]; let who = l && l.who ? actors.find(n => n.team === l.who) : null;
  if (dlg.lines === SCENES.phone && !$('toast').hidden) $('toast').hidden = true; /* the 'Ari is calling' line would sit on her bubble */
  if (l && l.who === 'ariV') { const q = callPos(); who = { x: q.x, y: q.y + 30 - 2 }; } /* Ari on the phone: the bubble points at the phone next to the player */ $('dlg').classList.toggle('office', !!(cur && cur.name === 'office') || dlg.lines === SCENES.phone); /* the compact bubble: office scenes and Ari's call */ headBubble($('dlg'), 0, who || null); }
function placeThink() {
  const el = $('think');
  if (!(story.think > 0) || dlg.open || story.fadeDir !== 0) { el.hidden = true; return; }
  el.hidden = false;
  const lift = near ? $('prompt').offsetHeight + 12 : 0;
  headBubble(el, lift - (RM ? 0 : Math.round(Math.sin(story.thinkT * 3) * 3)));
  el.classList.toggle('out', story.think < 0.35);
}
function placePrompt() {
  placeThink();
  const el = $('prompt');
  if (!near || dlg.open) { el.hidden = true; return; }
  const sc = cv.clientWidth / VW, q = ipos(near);
  el.hidden = false;
  const label = near.id === 'garage' ? PROMPT[garagePromptId(near)] : near.id === 'door' ? { en: 'Enter office', de: 'Büro betreten' } : near.id === 'gate' ? (story.gateOpen ? PROMPT.gateC : PROMPT.gate) : near.id === 'pengate' ? (story.penOpen ? PROMPT.pengateC : PROMPT.pengate) : (near.id === 'hen' && near.ref.st === 'loose' && story.stage === 4) ? (carriedList().length >= MAX_CARRY ? PROMPT.full : PROMPT.pick) : near.id === 'restend' ? (p.rest.kind === 'hammock' ? PROMPT.getUp : PROMPT.standUp) : near.id === 'leave' ? leaveLabel() : PROMPT[near.id];
  el.textContent = 'ENTER · ' + tr(label);
  const w = el.offsetWidth, h = el.offsetHeight;
  const x = Math.max(2, Math.min(cv.clientWidth - w - 2, (p.x - view.cx) * sc - w / 2)), y = Math.max(2, (p.y - view.cy - 30 - Math.max(0, p.z || 0)) * sc - h - sc * 2);
  el.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
}
function applyLang() {
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i]').forEach(e => { e.textContent = UI[lang][e.dataset.i]; });
  cv.setAttribute('aria-label', UI[lang].alt); $('lang').textContent = UI[lang].mLangT + ': ' + (lang === 'en' ? 'English' : 'Deutsch');
  updateGoal(); sndLabel(); setQuest(); levelHud(); if (typeof extraLang === 'function') extraLang(); story.lvl = story.lvl; if (dlg.open) { const sh = dlg.shown / Math.max(1, dlg.full.length); const l = dlg.lines[dlg.i]; dlg.full = l[lang]; dlg.shown = dlg.full.length * sh; dlg.shownInt = -1; $('dn').textContent = l.who ? tr(NAMES[l.who]) : ''; $('dh').textContent = tr(UI).next; }
}
$('lang').addEventListener('click', e => { setLang(lang === 'en' ? 'de' : 'en'); try { localStorage.setItem('fp-lang', lang); } catch (x) {} applyLang(); });

/* Portrait (Dec 3): played like a Game Boy. The screen fills the upper two thirds (below the menu chip), the universal
   controls (#gb) the lower third. The view follows that shape: about PORTRAIT_VW game pixels wide and as tall as the
   space allows (up to PORTRAIT_VH_MAX), so the scenes show more above and below the player instead of black bars.
   The scale is a whole number of DEVICE pixels per game pixel (4 on a 2x screen = 2 CSS px), so it stays sharp. */
const PORTRAIT_VW = 200, PORTRAIT_VH_MAX = 400, TOP_BAR = 52, CONTROLS = 0.3, LANDSCAPE_CONTROLS = 0.5;
UI.en.gbUse = 'Action'; UI.de.gbUse = 'Aktion';
UI.en.mSize = 'Button size'; UI.de.mSize = 'Tastengröße';
UI.en.mPadGb = 'Controls: Game Boy'; UI.de.mPadGb = 'Steuerung: Game Boy';
UI.en.mPadSt = 'Controls: Joystick'; UI.de.mPadSt = 'Steuerung: Joystick';
function size() {
  const W = window.innerWidth || 800, H = window.innerHeight || 600;
  const portrait = H > W;
  document.body.classList.toggle('portrait', portrait);
  const touchOn = document.body.classList.contains('tc') || document.body.classList.contains('padsforce');
  const fb = Math.max(2, Math.round(Math.min(W, H) * 0.01));     // the noisy frame around the screen (~1 % of the width)
  document.documentElement.style.setProperty('--fb', fb + 'px');
  let s;
  if (portrait) {
    const dpr = window.devicePixelRatio || 1;
    s = Math.max(1, Math.round((W - 2 * fb) * dpr / PORTRAIT_VW)) / dpr;
    /* a mini-game that needs a wider view (the station maze and climb: 320): zoom out until it fits, still sharp */
    const g = story.mg ? activeMinigame() : null, minVW = (g && g.minVW) || 0, maxVH = (g && g.maxVH) || PORTRAIT_VH_MAX;
    if (minVW && (W - 2 * fb) / s < minVW) s = Math.max(1, Math.floor((W - 2 * fb) * dpr / minVW)) / dpr;
    // touch: no Menu chip (START opens the menu), so the screen starts right under the notch / status bar
    const top = (touchOn ? 6 : TOP_BAR) + (($('sat') && $('sat').offsetHeight) || 0) + fb;
    const pads = touchOn ? Math.round(H * CONTROLS) : 0;          // the control layer: the lower part (touch mode)
    document.documentElement.style.setProperty('--ctlh', pads + 'px');
    setVW(Math.floor((W - 2 * fb) / s)); setVH(Math.min(PORTRAIT_VH_MAX, maxVH, Math.max(120, Math.floor((H - top - pads - fb) / s))));
    $('frame').style.top = top + 'px';
    /* room between the screen and the controls? then the quest card goes there instead of over the screen */
    const below = top + VH * s + 8, room = H - pads - below;
    document.body.classList.toggle('qbelow', room >= 130);
    document.documentElement.style.setProperty('--scrb', Math.round(below) + 'px');
  } else {
    // landscape: the controls lie over the game, translucent (their height: half the screen)
    document.documentElement.style.setProperty('--ctlh', Math.round(H * LANDSCAPE_CONTROLS) + 'px');
    const w = W - 2 * fb, h = H - 2 * fb;
    s = w < 600 ? Math.max(2, Math.floor(w / 190)) : Math.max(1, Math.floor(Math.min(w / 280, h / 160)));
    setVW(Math.max(160, Math.floor(w / s))); setVH(Math.min(240, Math.max(120, Math.floor(h / s))));
    $('frame').style.top = '';
  }
  cv.width = VW; cv.height = VH; ctx.imageSmoothingEnabled = false;
  cv.style.width = VW * s + 'px'; cv.style.height = VH * s + 'px';
  screenShape(VW * s, VH * s);
  document.documentElement.style.setProperty('--u', String(Math.max(1, Math.round(s))));
}
window.addEventListener('resize', size);
/* the controls appear, vanish (touch / keyboard mode) or change size: the portrait screen gets the space above them */
if (window.ResizeObserver && $('tprobe')) new ResizeObserver(() => size()).observe($('tprobe'));
/* touch / keyboard mode switches the portrait controls on and off: resize the screen with them */
if (window.MutationObserver) { let tcWas = document.body.className; new MutationObserver(() => { const c = document.body.classList.contains('tc') + '|' + document.body.classList.contains('padsforce'); if (c !== tcWas) { tcWas = c; size(); } }).observe(document.body, { attributes: true, attributeFilter: ['class'] }); }
/* the screen's outline: 45° corners bottom left and top right (CUT, a share of the shorter side), every corner rounded
   (ROUND px). A clip path, so the canvas itself keeps its size and pixels. */
const CUT = 0.07, ROUND = 5;
function screenShape(w, h) {
  const c = Math.round(Math.min(w, h) * CUT), r = ROUND;
  const pts = [[0, 0], [w - c, 0], [w, c], [w, h], [c, h], [0, h - c]];
  const n = pts.length, f = v => Math.round(v * 10) / 10;
  let d = '';
  pts.forEach((p, i) => {
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    const to = (q, k) => { const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1, t = Math.min(k, L / 2) / L; return [p[0] + dx * t, p[1] + dy * t]; };
    const p1 = to(a, r), p2 = to(b, r);
    d += (i ? 'L' : 'M') + f(p1[0]) + ' ' + f(p1[1]) + 'Q' + f(p[0]) + ' ' + f(p[1]) + ' ' + f(p2[0]) + ' ' + f(p2[1]);
  });
  cv.style.clipPath = "path('" + d + "Z')";
}
/* menu > Button size: the on-screen controls 80 %..120 % (testing, and for players who need bigger buttons), per device.
   The biggest sizes are limited by the phone's width (css/06-touch.css). */
const SIZES = [0.8, 0.9, 1, 1.1, 1.2];
let uiSize = 1.1;
try { const v = parseFloat(localStorage.getItem('fp-ui')); if (SIZES.includes(v)) uiSize = v; } catch (e) {}
function applySize() { document.documentElement.style.setProperty('--gbs', String(uiSize)); if ($('msizev')) $('msizev').textContent = Math.round(uiSize * 100) + ' %'; }
applySize();
if ($('msize')) $('msize').addEventListener('click', () => { uiSize = SIZES[(SIZES.indexOf(uiSize) + 1) % SIZES.length]; try { localStorage.setItem('fp-ui', String(uiSize)); } catch (e) {} applySize(); });
/* menu > Controls (portrait): the Game Boy D-pad or a joystick, remembered on this device */
try { if (localStorage.getItem('fp-pad') === 'stick') document.body.classList.add('padstick'); } catch (e) {}
if ($('mpad')) $('mpad').addEventListener('click', () => { const on = document.body.classList.toggle('padstick'); try { localStorage.setItem('fp-pad', on ? 'stick' : 'gb'); } catch (e) {} });

/* fullscreen (Nov 10): the standard API, or Safari's webkit one (iPad). iPhones have no fullscreen for web pages: there the
   button explains "Add to Home Screen" (the page carries web-app tags, so started from the home screen it has no browser bars). */
const fsBtn = $('fs'), fsRoot = document.documentElement;
const fsOK = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
const fsIPhone = !fsOK && /iPhone|iPod/.test(navigator.userAgent);
if (navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || (!fsOK && !fsIPhone)) fsBtn.hidden = true;
fsBtn.addEventListener('click', e => {
  if (fsIPhone) { setMenu(false); toast(tr({ en: 'Fullscreen on iPhone: tap Share, then “Add to Home Screen”, and start the game from its icon.', de: 'Vollbild am iPhone: Teilen antippen, dann „Zum Home-Bildschirm“, und das Spiel über das Symbol starten.' }), 7); return; }

  try {
    if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else { const r = (fsRoot.requestFullscreen || fsRoot.webkitRequestFullscreen).call(fsRoot); if (r && r.then) r.catch(() => {}); }
  } catch (x) {}
});

export { applyLang, placeDlg, placePrompt, size };
