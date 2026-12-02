/* The game canvas: view size (VW x VH game pixels), tile size, the 2D context and the $() element lookup. */

let VW = 320, VH = 180;
const T = 16;
const $ = id => document.getElementById(id);
const cv = $('game'), ctx = cv.getContext('2d');
ctx.imageSmoothingEnabled = false;
function setVW(v) { VW = v; return v; }
function setVH(v) { VH = v; return v; }

export { $, T, VH, VW, ctx, cv, setVH, setVW };
