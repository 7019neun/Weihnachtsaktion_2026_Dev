/* The places on the map: texts, arrival thoughts, spawn points, missions and their quest wording. */
import { T } from '../engine/canvas.js';
import { cur } from '../engine/tilemap.js';
import { touchMode } from '../engine/touch.js';
import { Ln } from '../engine/i18n.js';
import { PROMPT, UI } from '../data/texts.js';
import { story } from './state.js';
import { thinkShow } from './hud.js';

/* =====================================================================
   The second half of the adventure: title screen, the map, four places
   to record, the studio and the ending.
   ===================================================================== */
Object.assign(UI.en, {
  tTitle: 'Santa Needs Help', tSub: 'A Klangerfinder Christmas adventure', tPlay: 'Play', tHow: 'Instructions', tBack: 'Back',
  tGoal: 'Santa has lost his jingle. Help the Klangerfinder team save Christmas: explore, record sounds and build a brand new jingle.',
  kSprint: 'Sprint', kSprintN: 'hold while walking', kMenuN: 'Sound, language, map, restart',
  mapT: 'Map', mClose: 'Close', mMap: 'Map', dawT: 'KE Studio', dClear: 'Clear', dExp: 'Export', dGo: 'Continue',
  eText: 'Klangerfinder wishes you a merry Christmas and a happy new year full of incredible sounds', eEnd: 'The End', eKeep: 'Keep exploring', eAgain: 'Play again'
});
Object.assign(UI.de, {
  tTitle: 'Santa braucht Hilfe', tSub: 'Ein Klangerfinder-Weihnachtsabenteuer', tPlay: 'Spielen', tHow: 'Anleitung', tBack: 'Zurück',
  tGoal: 'Der Weihnachtsmann hat seinen Jingle verloren. Hilf dem Klangerfinder-Team, Weihnachten zu retten: Erkunde, nimm Klänge auf und baue einen brandneuen Jingle.',
  kSprint: 'Rennen', kSprintN: 'beim Laufen gedrückt halten', kMenuN: 'Ton, Sprache, Karte, Neustart',
  mapT: 'Karte', mClose: 'Schließen', mMap: 'Karte', dawT: 'KE Studio', dClear: 'Leeren', dExp: 'Exportieren', dGo: 'Weiter',
  eText: 'Klangerfinder wünscht dir frohe Weihnachten und ein glückliches neues Jahr voller unglaublicher Klänge', eEnd: 'Ende', eKeep: 'Weiter erkunden', eAgain: 'Nochmal spielen'
});
Object.assign(PROMPT, {
  rope: { en: 'Pull the bell rope', de: 'Glockenseil ziehen' }, altar: { en: 'Look', de: 'Ansehen' }, trumpet: { en: 'Record the trumpet', de: 'Trompete aufnehmen' },
  ticket: { en: 'Record the ticket machine', de: 'Ticketautomat aufnehmen' }, flap: { en: 'Record the departure board', de: 'Anzeigetafel aufnehmen' }, drill: { en: 'Record the drill', de: 'Bohrer aufnehmen' },
  bird: { en: 'Record the bird', de: 'Vogel aufnehmen' }, pc: { en: 'Turn on the PC', de: 'PC einschalten' },
  stall1: { en: 'Look', de: 'Ansehen' }, stall2: { en: 'Look', de: 'Ansehen' }, stall3: { en: 'Look', de: 'Ansehen' }, stall4: { en: 'Look', de: 'Ansehen' }
});
function leaveLabel() { return cur.name === 'studio' ? { en: 'Leave', de: 'Verlassen' } : { en: 'Open map', de: 'Karte öffnen' }; }
const STALLTXT = {
  stall1: [Ln(null, 'Gingerbread hearts. One says "I love sound design". Tempting.', 'Lebkuchenherzen. Auf einem steht "Ich liebe Sounddesign". Verlockend.')],
  stall2: [Ln(null, 'Mulled wine. The steam smells of cloves and questionable decisions.', 'Glühwein. Der Dampf riecht nach Nelken und fragwürdigen Entscheidungen.')],
  stall3: [Ln(null, 'Hand-carved wooden toys. A tiny drum, a tiny trumpet. Sadly, no tiny budget.', 'Handgeschnitzte Holzspielzeuge. Eine kleine Trommel, eine kleine Trompete. Leider kein kleines Budget.')],
  stall4: [Ln(null, 'Roasted almonds. The crunch is a lovely sound too, but not today.', 'Gebrannte Mandeln. Das Knacken ist auch ein schöner Klang, aber nicht heute.')]
};
const ALTAR_TXT = [Ln(null, 'A quiet altar. High above, the bells wait for someone to pull the rope.', 'Ein stiller Altar. Hoch oben warten die Glocken darauf, dass jemand am Seil zieht.')];
const ARRIVE = {
  church: { en: 'So quiet in here. Where are those bells?', de: 'So still hier drin. Wo sind nur die Glocken?' },
  market: { en: 'Mulled wine, gingerbread... and somewhere, a trumpet.', de: 'Glühwein, Lebkuchen... und irgendwo eine Trompete.' },
  station: { en: 'Stuttgart 21. Still a building site. Still very loud.', de: 'Stuttgart 21. Immer noch Baustelle. Immer noch sehr laut.' },
  forest: { en: 'Birdsong! Now, where is that bird?', de: 'Vogelgesang! Und wo ist der Vogel?' },
  studio: { en: 'Four sounds, one PC. Let us make a jingle.', de: 'Vier Klänge, ein PC. Bauen wir einen Jingle.' }
};
const SPAWN = {
  church: { x: 10 * T, y: 13 * T + 8, dir: 'u' }, market: { x: 12 * T, y: 15 * T + 8, dir: 'u' }, station: { x: 4 * T, y: 8 * T, dir: 'r' },
  forest: { x: 4 * T, y: 16 * T, dir: 'u' }, studio: { x: 9 * T, y: 12 * T, dir: 'u' }
};
story.seen = {};
function onArrive(name) { if (ARRIVE[name] && !story.seen[name]) { story.seen[name] = 1; setTimeout(() => thinkShow(ARRIVE[name], 4), 450); } }

/* ---------- places and recordings ---------- */
const PLACES = [
  { k: 'church', ic: 'church', x: 56, y: 42, n: { en: 'Church', de: 'Kirche' }, s: { en: 'Bells', de: 'Glocken' } },
  { k: 'market', ic: 'market', x: 96, y: 66, n: { en: 'Christmas market', de: 'Weihnachtsmarkt' }, s: { en: 'Trumpet', de: 'Trompete' } },
  { k: 'station', ic: 'station', x: 142, y: 34, n: { en: 'Stuttgart Hbf', de: 'Stuttgart Hbf' }, s: { en: 'Machines', de: 'Maschinen' } },
  { k: 'forest', ic: 'forest', x: 44, y: 90, n: { en: 'Forest', de: 'Wald' }, s: { en: 'Bird song', de: 'Vogelgesang' } }
];
const REC_COLS = ['#f3d98a', '#f0a86a', '#7fb8d8', '#8fc79a'];
const recFlags = () => PLACES.map(pl => recDone(pl.k));
function recDone(k) { return k === 'station' ? Object.values(story.rec.station).every(Boolean) : !!story.rec[k]; }
const recCount = () => recFlags().filter(Boolean).length;
const REC_IDS = { rope: 1, trumpet: 1, ticket: 1, flap: 1, drill: 1, bird: 1 };
const SRC = {
  rope: { place: 'church', dur: 3.7, lab: { en: 'Church bells', de: 'Kirchenglocken' }, got: { en: 'Church bells recorded', de: 'Kirchenglocken aufgenommen' } },
  trumpet: { place: 'market', dur: 3.9, lab: { en: 'Trumpet', de: 'Trompete' }, got: { en: 'Trumpet recorded', de: 'Trompete aufgenommen' } },
  ticket: { place: 'station', sub: 'ticket', dur: 1.7, lab: { en: 'Ticket machine', de: 'Ticketautomat' }, got: { en: 'Ticket machine recorded', de: 'Ticketautomat aufgenommen' } },
  flap: { place: 'station', sub: 'flap', dur: 2.5, lab: { en: 'Departure board', de: 'Anzeigetafel' }, got: { en: 'Departure board recorded', de: 'Anzeigetafel aufgenommen' } },
  drill: { place: 'station', sub: 'drill', dur: 2.9, lab: { en: 'Drill', de: 'Bohrer' }, got: { en: 'Drill recorded', de: 'Bohrer aufgenommen' } },
  hbf: { place: 'station', sub: 'drill', dur: 5.4, lab: { en: 'Station sounds', de: 'Bahnhofsklänge' }, got: { en: 'Station sounds recorded', de: 'Bahnhofsklänge aufgenommen' } },
  bird: { place: 'forest', dur: 3.7, lab: { en: 'Bird song', de: 'Vogelgesang' }, got: { en: 'Bird song recorded', de: 'Vogelgesang aufgenommen' } }
};
function placeHint() {
  const pl = story.place;
  if (PLACES.some(x => x.k === pl) && recDone(pl)) return { en: 'Got it! Open the map for the next place.', de: 'Geschafft! Öffne die Karte für den nächsten Ort.' };
  if (pl === 'church') return { en: 'Line up the three clear panes at the bottom. UP/DOWN picks a ring, LEFT/RIGHT turns it.', de: 'Bring die drei klaren Scheiben nach unten. HOCH/RUNTER wählt einen Ring, LINKS/RECHTS dreht ihn.' };
  if (pl === 'market') return { en: 'Get across the crowded market and find the trumpet.', de: 'Kämpf dich durch den vollen Markt und finde die Trompete.' };
  if (pl === 'station') return { en: 'Stack the blocks to climb out of the building site, all the way up to the Mercedes star.', de: 'Stapel die Blöcke und klettere aus der Baustelle bis hoch zum Mercedes-Stern.' };
  if (pl === 'forest') return { en: 'Follow the singing bird up the giant tree. The branches do the jumping, you steer with LEFT/RIGHT.', de: 'Folge dem singenden Vogel den Riesenbaum hinauf. Das Hüpfen machen die Äste, du lenkst mit LINKS/RECHTS.' };
  return { en: 'Open the map in the menu and pick a place.', de: 'Öffne die Karte im Menü und wähle einen Ort.' };
}

/* ---------- the quest card inside a mission: the CURRENT objective (header) and how to do it (sub), per phase.
   Keyboard and touch wording differ (mgTouch). The four sound pips stay on the card. ---------- */
function missionQuest() {
  const m = story.mg; if (!m) return null;
  const tc = touchMode, ph = m.phase;
  const Q = (k, h, s, sT) => ({ k: 'm-' + k, h, s: tc && sT ? sT : s });
  if (m.rw) {
    if (ph === 'play') return Q('rw', { en: 'Align the rose window', de: 'Richte das Rosenfenster aus' },
      { en: 'Bring the three clear panes to the bottom. UP/DOWN picks a ring, LEFT/RIGHT turns it. The middle ring also turns the outer one.', de: 'Bring die drei klaren Scheiben nach unten. HOCH/RUNTER wählt einen Ring, LINKS/RECHTS dreht ihn. Der mittlere Ring dreht den äußeren mit.' },
      { en: 'Bring the three clear panes to the bottom. Tap a ring to pick it, then tap its left or right half to turn it. The middle ring also turns the outer one.', de: 'Bring die drei klaren Scheiben nach unten. Tipp einen Ring an, dann seine linke oder rechte Hälfte zum Drehen. Der mittlere Ring dreht den äußeren mit.' });
    return Q('rw2', { en: 'Record the church bells', de: 'Nimm die Kirchenglocken auf' }, { en: 'The light hits the bell. Listen!', de: 'Das Licht trifft die Glocke. Hör hin!' });
  }
  if (m.tg) {
    if (ph === 'top') return Q('tg2', { en: 'Record the station sounds', de: 'Nimm die Bahnhofsklänge auf' },
      { en: 'Walk over to the gift on the platform.', de: 'Lauf zum Geschenk auf der Plattform.' });
    return Q('tg', { en: 'Climb up to the Mercedes star', de: 'Klettere hoch zum Mercedes-Stern' },
      { en: 'Every full line lifts you up. LEFT/RIGHT moves, UP turns, DOWN drops faster, SPACE drops at once.', de: 'Jede volle Reihe hebt dich höher. LINKS/RECHTS schiebt, HOCH dreht, RUNTER lässt schneller fallen, LEERTASTE sofort.' },
      { en: 'Every full line lifts you up. Arrows move, ▲ turns, ▼ drops faster, JUMP drops at once.', de: 'Jede volle Reihe hebt dich höher. Pfeile schieben, ▲ dreht, ▼ lässt schneller fallen, SPRUNG sofort.' });
  }
  if (m.hj) {
    if (ph === 'play') return Q('hj', { en: 'Climb the tree to record the bird', de: 'Kletter auf den Baum zum Vogel' },
      { en: 'Follow the singing bird to the top. The branches bounce you up, LEFT/RIGHT steers. Lanterns are checkpoints.', de: 'Folge dem singenden Vogel nach oben. Die Äste lassen dich hüpfen, LINKS/RECHTS lenkt. Laternen sind Kontrollpunkte.' },
      { en: 'Follow the singing bird to the top. The branches bounce you up, the joystick steers. Lanterns are checkpoints.', de: 'Folge dem singenden Vogel nach oben. Die Äste lassen dich hüpfen, der Joystick lenkt. Laternen sind Kontrollpunkte.' });
    return Q('hj2', { en: 'Record the bird song', de: 'Nimm den Vogelgesang auf' }, { en: 'Hold still, the bird is singing.', de: 'Halt still, der Vogel singt.' });
  }
  if (m.mz) return Q('mz', { en: 'Climb the ladder at the top in the middle', de: 'Kletter die Leiter oben in der Mitte hoch' },
    { en: 'Work your way up through the construction site to the ladder at the top in the middle (arrow keys or WASD), follow the yellow arrow. A security guard follows your footsteps: keep moving and don’t get caught backtracking.', de: 'Arbeite dich durch die Baustelle nach oben zur Leiter oben in der Mitte (Pfeiltasten oder WASD), folge dem gelben Pfeil. Ein Wachmann folgt deinen Schritten: bleib in Bewegung und lass dich beim Umkehren nicht erwischen.' },
    { en: 'Work your way up through the construction site to the ladder at the top in the middle (joystick), follow the yellow arrow. A security guard follows your footsteps: keep moving and don’t get caught backtracking.', de: 'Arbeite dich mit dem Joystick nach oben zur Leiter oben in der Mitte, folge dem gelben Pfeil. Ein Wachmann folgt deinen Schritten: bleib in Bewegung und lass dich beim Umkehren nicht erwischen.' });
  if (m.rc) return null;
  // Christmas market
  if (ph === 'rec') return Q('mg2', { en: 'Play Jingle Bells on the trumpet', de: 'Spiel Jingle Bells auf der Trompete' },
    { en: 'Press the matching arrow key when each arrow reaches the gold frame. Every note counts!', de: 'Drück die passende Pfeiltaste, wenn ein Pfeil den goldenen Rahmen erreicht. Jeder Ton zählt!' },
    { en: 'Tap the matching arrow button when each arrow reaches the gold frame. Every note counts!', de: 'Tipp den passenden Pfeil, wenn ein Pfeil den goldenen Rahmen erreicht. Jeder Ton zählt!' });
  if (ph === 'find') return Q('mg1', { en: 'You found the trumpet!', de: 'Du hast die Trompete gefunden!' }, { en: 'Get ready to play.', de: 'Mach dich bereit zum Spielen.' });
  return Q('mg', { en: 'Find the trumpet', de: 'Finde die Trompete' },
    { en: 'Run over the market roofs to the end. SPACE or UP jumps (hold for higher), DOWN ducks. 10 bells give an extra life.', de: 'Lauf über die Marktdächer bis ans Ende. LEERTASTE oder HOCH springt (halten = höher), RUNTER duckt. 10 Glocken geben ein Extra-Leben.' },
    { en: 'Run over the market roofs to the end. JUMP jumps (hold for higher), DUCK ducks. 10 bells give an extra life.', de: 'Lauf über die Marktdächer bis ans Ende. SPRUNG springt (halten = höher), DUCKEN duckt. 10 Glocken geben ein Extra-Leben.' });
}

export { ALTAR_TXT, PLACES, REC_COLS, REC_IDS, SPAWN, SRC, STALLTXT, leaveLabel, missionQuest, placeHint, recCount, recDone, recFlags };
