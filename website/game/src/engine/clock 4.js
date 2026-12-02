/* The frame clock. */

let prev = performance.now(); // time of the last frame (ms); an overlay that paused the game resets it when it closes
function setPrev(v) { prev = v; return v; }

export { prev, setPrev };
