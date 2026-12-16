/* Two colleagues with their own little scenes (Dec 9):
   Dome stands smoking (Dec 15: a joint) next to the office door until the meeting (scenes/garden/map.js; Dec 16: the class
   scenes/garden/Dome.js). Using the office door, or talking
   to him, the first time: "Hi, everyone's already here. Let's go in." (SCENES.dome), and you go in. After the meeting he
   is gone from the garden; later he sits at his desk in the studio (scenes/studio/map.js, NPC_TALK.dome).
   Swobi (Dec 16: scenes/studio/Swobi.js) sits on the second chair at the studio's mixing desk; when you first come into the studio to make the jingle,
   once your own thought has gone, he says his line (SCENES.swobi); talk to him for it again (NPC_TALK.swobi). */
import { actors, cur } from '../engine/tilemap.js';
import { SCENES } from '../data/dialogue.js';
import { maps, story } from '../game/state.js';
import { registerUseHandler } from '../game/interact.js';
import { say } from '../game/dialog.js';
import { changeMap } from '../game/world.js';
import { domeHere } from './garden/Dome.js';

/* the office door (or Dome himself), the first time while he is there: his line, then in you go */
registerUseHandler(it => {
  if (cur.name !== 'garden' || !domeHere()) return false;
  const isDome = it.id === 'npc' && it.ref && it.ref.team === 'dome';
  if (!isDome && !(it.id === 'door' && !story.domeSaid)) return false;
  const n = actors.find(a => a.team === 'dome'); if (n) n.dir = 'd';
  story.domeSaid = true;
  say(SCENES.dome, () => changeMap('office', maps.office.start));
  return true;
});
