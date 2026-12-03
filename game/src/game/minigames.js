/* Registries: the mini-games (update, drawing, on-screen buttons) and the missions that travelling to a place starts. */
import { story } from './state.js';

/* ---------- mini-games: each one registers itself with the key it sets on story.mg ---------- */
const MINIGAMES = [];
/* { key, update(dt), render(), pad(m), audio }: key = the flag on story.mg (story.mg.rw, …); the market jump and run has
   none and is the default; pad(m) names the on-screen buttons it needs (data-ctx of #touch); audio = its audio scene id;
   minVW (optional) = the narrowest view it needs in game pixels: upright, the screen zooms out while it runs (ui/layout.js);
   maxVH (optional) = the tallest view it uses: upright, the screen is no taller while it runs, so the quest card fits below it */
function registerMinigame(def) { MINIGAMES.push(def); }
function activeMinigame(m = story.mg) { if (!m) return null; return MINIGAMES.find(g => g.key && m[g.key]) || MINIGAMES.find(g => !g.key) || null; }
function minigameUpdate(dt) { const g = activeMinigame(); if (g) g.update(dt); }
function minigameRender() { const g = activeMinigame(); if (g) g.render(); }

/* ---------- missions: travelling to a place on the map starts its mission ---------- */
const MISSIONS = {};
function registerMission(place, start, on = () => true) { MISSIONS[place] = { start, on }; }
function startMission(place) { const ms = MISSIONS[place]; if (!ms || !ms.on()) return false; ms.start(); return true; }

export { activeMinigame, minigameRender, minigameUpdate, registerMinigame, registerMission, startMission };
