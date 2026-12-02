// Where the tests open the game: dist/test.html (build first: npm run build).
// GAME_URL=http://localhost:8080/test.html runs them over http (needed once the audio engine loads its files).
const path = require('path');
exports.gameUrl = (hash = '') => (process.env.GAME_URL || 'file://' + path.resolve(__dirname, '../dist/test.html')) + hash;
