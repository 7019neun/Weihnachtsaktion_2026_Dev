/* A complete 3x5 pixel font (arcade screen, race time trial, mini-game captions). */

// a full 3x5 pixel font for the arcade screen (the game's own pixel font only has the letters of the signs)
const ARC_FONT = (() => {
  const d = 'A:7d7d5,B:6d6d6,C:74447,D:6ddd6,E:74647,F:74644,G:7455f,H:5d7d5,I:72227,J:11157,K:5d6d5,L:44447,M:5ffd5,N:6dddd,O:7ddd7,P:7d744,Q:7dd7a,R:6d6d5,S:74717,T:72222,U:5ddd7,V:5dd52,W:5dff5,X:5d2d5,Y:5d222,Z:71247,0:7ddd7,1:26227,2:71747,3:71317,4:5d711,5:74717,6:747d7,7:71111,8:7d7d7,9:7d711,!:22202,?:61202,-:00700,.:00002, :00000,::02020,\':22000';
  const F = {}; d.split(',').forEach(e => { const k = e[0], v = e.slice(2); F[k] = [...v].map(h => { const n = parseInt(h, 16); return [n & 4, n & 2, n & 1].map(Boolean); }); });
  return F;
})();
function arcText(g, s, x, y, col, sc) {
  s = s.toUpperCase().replace(/Ä/g, 'AE').replace(/Ö/g, 'OE').replace(/Ü/g, 'UE').replace(/ß/g, 'SS');
  g.fillStyle = col; sc = sc || 1;
  for (let i = 0; i < s.length; i++) { const gl = ARC_FONT[s[i]] || ARC_FONT[' ']; for (let j = 0; j < 5; j++) for (let k = 0; k < 3; k++) if (gl[j][k]) g.fillRect(x + (i * 4 + k) * sc, y + j * sc, sc, sc); }
}
const arcTextW = (s, sc) => s.length * 4 * (sc || 1) - (sc || 1);

export { arcText, arcTextW };
