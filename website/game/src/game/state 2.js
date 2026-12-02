/* The game state: where the story stands (story), the built maps, the map builders and the quest-card signature. */

/* ---------- story state ---------- */
const story = { stage: 0, t: 0, fade: 0, fadeDir: 0, fadeCb: null, petted: 0, toast: 0, meet: false, fin: null, trailN: 0, landed: false, gloom: 1, rainbow: 0, rec: { church: false, market: false, forest: false, station: { ticket: false, flap: false, drill: false } }, place: 'garden', busy: false, recording: null, end: null, started: false };
const maps = {};  // every map built so far (garden and office at load, the others on their first visit)
const BUILD = {}; // how to build the maps that are built on demand (each scene adds its own)
let qSig = '';    // signature of the quest card on screen; '#' forces a redraw
function setQSig(v) { qSig = v; return v; }

export { BUILD, maps, qSig, setQSig, story };
