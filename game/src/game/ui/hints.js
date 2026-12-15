/* Level hints (Dec 8): a card that explains a level once, at its start. The game pauses until the player taps the card
   (or presses ENTER / SPACE / ESC); after that this hint never shows again in this playthrough ("Restart game" starts
   over). Which hint is due is decided here, every frame (hintTick, from game/loop.js), so the levels need no code of
   their own. The quest card at the top left only names the goal; the explanations live here. */
import { $ } from '../../engine/canvas.js';
import { setPrev } from '../../engine/clock.js';
import { tr } from '../../engine/i18n.js';
import { kt } from '../../engine/touch.js';
import { cur } from '../../engine/tilemap.js';
import { story } from '../state.js';
import { frozen } from '../player.js';
import { dlg } from '../dialog.js';
import { RH } from '../../minigames/rhythm.js';
import { onOverlayEscape, setOv } from './overlays.js';
import { menuOpen, onMenuOpen, setMenu } from './menu.js';
import { flSteady } from '../effects.js';

const L = (en, de) => ({ en, de });
/* when: is this hint due now (the level has just started)? kb / tc: the text for keyboard / touch players */
const HINTS = [
  { k: 'walk', when: m => !m && cur.name === 'garden' && story.stage < 3 && flSteady(), /* after the flashlight has come on and stopped flickering (game/effects.js) */ now: m => !m && story.stage < 3,
    h: L('Getting around', 'Erste Schritte'),
    kb: L('Walk with WASD or the arrow keys, hold SHIFT to run. Walk up to things and press ENTER to talk, open or look.', 'Lauf mit WASD oder den Pfeiltasten, halte SHIFT zum Rennen. Geh zu Dingen hin und drück ENTER, um zu reden, zu öffnen oder nachzusehen.'),
    tc: L('Drag the joystick to walk, push it to the edge to run. Walk up to things and press ACTION to talk, open or look.', 'Zieh den Joystick zum Laufen, bis zum Rand zum Rennen. Geh zu Dingen hin und drück AKTION, um zu reden, zu öffnen oder nachzusehen.') },
  { k: 'hens', when: m => !m && cur.name === 'garden' && story.stage === 4,
    h: L('Find the hens', 'Finde die Hühner'),
    kb: L('Three hens are missing. Look all over the property and press ENTER next to a hen to pick her up. You can carry three, then put them on the roost in the pen. Hens run away: hold SHIFT to sprint, and SPACE jumps over the water.', 'Drei Hühner fehlen. Such das ganze Grundstück ab und drück ENTER neben einem Huhn, um es hochzuheben. Du kannst drei tragen und setzt sie dann auf die Stange im Stall. Hühner laufen weg: halte SHIFT zum Sprinten, LEERTASTE springt übers Wasser.'),
    tc: L('Three hens are missing. Look all over the property and press ACTION next to a hen to pick her up. You can carry three, then put them on the roost in the pen. Hens run away: push the joystick to the edge to sprint, and JUMP gets you over the water.', 'Drei Hühner fehlen. Such das ganze Grundstück ab und drück AKTION neben einem Huhn, um es hochzuheben. Du kannst drei tragen und setzt sie dann auf die Stange im Stall. Hühner laufen weg: drück den Joystick bis zum Rand zum Sprinten, SPRUNG bringt dich übers Wasser.') },
  { k: 'church', when: m => m && m.rw && m.phase === 'demo', now: m => m && m.rw && (m.phase === 'demo' || m.phase === 'play'), // first this card, then the demonstration (scenes/church/rose-window.js)
    h: L('How it works', "So geht's"),
    kb: L('Bring the three white panes to the bottom so the light falls on the bell. UP / DOWN picks a ring, LEFT / RIGHT turns it. You can also click a ring and drag it round with the mouse. The middle ring also turns the outer one.', 'Bring die drei weißen Scheiben nach unten, damit das Licht auf die Glocke fällt. HOCH / RUNTER wählt einen Ring, LINKS / RECHTS dreht ihn. Du kannst einen Ring auch anklicken und mit der Maus herumziehen. Der mittlere Ring dreht den äußeren mit.'),
    tc: L('Bring the three white panes to the bottom so the light falls on the bell. UP / DOWN on the arrows picks a ring, LEFT / RIGHT turns it. You can also tap a ring and swipe along it. The middle ring also turns the outer one.', 'Bring die drei weißen Scheiben nach unten, damit das Licht auf die Glocke fällt. HOCH / RUNTER auf den Pfeilen wählt einen Ring, LINKS / RECHTS dreht ihn. Du kannst einen Ring auch antippen und an ihm entlangwischen. Der mittlere Ring dreht den äußeren mit.') },
  { k: 'market', when: m => m && story.place === 'market' && !m.rc && m.phase === 'play',
    h: L('Over the market roofs', 'Über die Marktdächer'),
    kb: L('Run to the end of the roofs to find the trumpet. SPACE or UP jumps, hold it to jump higher. Silver bells hide off the easy way.', 'Lauf bis ans Ende der Dächer und finde die Trompete. LEERTASTE oder HOCH springt, halten springt höher. Silberglöckchen verstecken sich abseits des leichten Wegs.'),
    tc: L('Run to the end of the roofs to find the trumpet. JUMP jumps, hold it to jump higher. Silver bells hide off the easy way.', 'Lauf bis ans Ende der Dächer und finde die Trompete. SPRUNG springt, halten springt höher. Silberglöckchen verstecken sich abseits des leichten Wegs.') },
  { k: 'maze', when: m => m && m.mz,
    h: L('The building site', 'Die Baustelle'),
    kb: L('Find the ladder at the end of the maze, a security guard follows your footsteps, so keep moving and don’t turn back.', 'Finde die Leiter am Ende des Labyrinths, ein Wachmann folgt deinen Schritten, also bleib in Bewegung und kehr nicht um.'),
    tc: L('Find the ladder at the end of the maze, a security guard follows your footsteps, so keep moving and don’t turn back.', 'Finde die Leiter am Ende des Labyrinths, ein Wachmann folgt deinen Schritten, also bleib in Bewegung und kehr nicht um.') },
  { k: 'forest', when: m => m && m.hj && m.phase === 'play',
    h: L('Follow the bird', 'Folge dem Vogel'),
    kb: L('Follow the singing bird to the top of the tower.', 'Folge dem singenden Vogel auf den Turm'),
    tc: L('Follow the singing bird to the top of the tower.', 'Folge dem singenden Vogel auf den Turm.') },
  { k: 'rec', when: m => !!((RH && RH.song) || (m && m.song && m.phase === 'rec')),
    h: L('Recording', 'Aufnahme'),
    kb: L('Press the matching arrow key when an arrow reaches the frame.', 'Drück die passende Pfeiltaste, wenn ein Pfeil den Rahmen erreicht.'),
    tc: L('Tap the matching arrow when it reaches the frame.', 'Tipp den passenden Pfeil, wenn er den Rahmen erreicht.') },
  { k: 'race', when: m => m && m.rc && m.phase === 'count', now: m => m && m.rc && m.phase !== 'finish',
    h: L('Back to the office!', 'Zurück ins Büro!'),
    kb: L('LEFT / RIGHT steers, UP goes faster, DOWN brakes. Dodge the traffic!', 'LINKS / RECHTS lenkt, HOCH gibt Gas, RUNTER bremst. Weich dem Verkehr aus!'),
    tc: L('Steer with the joystick: push it up to go faster, pull it down to brake. Dodge the traffic!', 'Lenk mit dem Joystick: nach oben gibt Gas, nach unten bremst. Weich dem Verkehr aus!') },
  { k: 'studio', when: m => !m && cur.name === 'studio' && story.stage === 9,
    h: L('Make the jingle', 'Bau den Jingle'),
    kb: L('Walk to the PC and press ENTER to turn it on. Arrange your four sounds, then export the jingle.', 'Geh zum PC und drück ENTER, um ihn einzuschalten. Ordne deine vier Klänge an und exportiere dann den Jingle.'),
    tc: L('Walk to the PC and press ACTION to turn it on. Arrange your four sounds, then export the jingle.', 'Geh zum PC und drück AKTION, um ihn einzuschalten. Ordne deine vier Klänge an und exportiere dann den Jingle.') }
];
const TAG = L('Tip', 'Tipp'), GO_KB = L('Press ENTER to continue', 'ENTER drücken, um weiterzuspielen'), GO_TC = L('Tap to continue', 'Tippen, um weiterzuspielen');

story.hints = {};   // the hints already seen in this playthrough
let open = null;
function showHint(H) {
  story.hints[H.k] = 1; open = H;
  $('hintt').textContent = tr(TAG); $('hinth').textContent = tr(H.h); $('hints').textContent = tr(kt(H.kb, H.tc)); $('hintgo').textContent = tr(kt(GO_KB, GO_TC));
  $('hintov').hidden = false; setOv('hint');
}
function closeHint() {
  if (!open) return; open = null;
  $('hintov').hidden = true; setOv(null); setPrev(performance.now()); // no jump in time after the pause
}
/* every frame: show the first hint that is due, when nothing else is going on */
function hintTick(ovOpen) {
  if (open || ovOpen || menuOpen || dlg.open || story.fadeDir !== 0 || story.fade > 0 || story.cut || !story.started) return;
  const m = story.mg;
  if (!m && frozen) return;
  for (const H of HINTS) if (!story.hints[H.k]) { let due = false; try { due = !!H.when(m); } catch (e) {} if (due) { showHint(H); return; } }
}
$('hintov').addEventListener('pointerdown', e => { e.preventDefault(); closeHint(); });
window.addEventListener('keydown', e => { if (open && (e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter')) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) closeHint(); } }, true);
onOverlayEscape('hint', closeHint);

/* the ? in the menu (Dec 9): the hint of the level you are in, again (shown only where there is one) */
function currentHint() {
  const m = story.mg;
  for (const H of HINTS) { let on = false; try { on = !!(H.now || H.when)(m); } catch (e) {} if (on) return H; }
  return null;
}
onMenuOpen(() => { $('mhelp').hidden = !currentHint(); });
$('mhelp').addEventListener('click', () => { const H = currentHint(); if (!H) return; setMenu(false); showHint(H); });

export { closeHint, currentHint, hintTick };
