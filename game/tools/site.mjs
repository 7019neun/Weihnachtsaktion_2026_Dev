// Puts the website together for publishing: website/_site/ = the website's own files + the built game.
// The game lives inside the website (website/game/), so the website's "Spiel starten" card links to game/dist/.
// Locally that works as it is (npm run build, then serve the website folder). For Netlify, the game's sources,
// node_modules and the WAV masters must not go online, so this copies only what the site needs:
//   website/*            -> _site/            (without game/, _site/, netlify.toml)
//   website/game/dist/*  -> _site/game/dist/  (without test.html and the _headers/.htaccess rules: Netlify reads
//                                              the cache rules from website/netlify.toml; and without the WAVs that
//                                              have Opus/AAC copies: every browser decodes AAC, so the ~130 MB of WAV
//                                              fallbacks would only slow down every deploy. --with-wav keeps them)
// Files of older builds are removed. Run by `npm run build:site` (website/netlify.toml runs it on every deploy).
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';

const GAME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WEB = path.resolve(GAME, '..');
const args = process.argv.slice(2), withWav = args.includes('--with-wav');
const OUT = path.resolve(WEB, args.find(a => !a.startsWith('--')) || '_site');
const SKIP = new Set(['.DS_Store', '.git', '.gitignore', 'netlify.toml', 'test.html', '_headers', '.htaccess']);
const copy2 = n => / 2(\.\w+)?$/.test(n);                     // Finder/iCloud copies like "index 2.html"

if (!fs.existsSync(path.join(GAME, 'dist', 'index.html'))) { console.error('site: no game/dist/index.html, run npm run build first'); process.exit(1); }

// WAVs with compressed copies (manifest.delivery, written by tools/audio-convert.mjs)
const AUDIO = path.join(GAME, 'dist', 'audio'), dropWav = new Set();
if (!withWav) {
  try {
    const m = JSON.parse(fs.readFileSync(path.join(AUDIO, 'manifest.json'), 'utf8'));
    for (const k of Object.keys((m.delivery && m.delivery.files) || {})) dropWav.add(path.join(AUDIO, k));
  } catch (e) {}
}

const keep = new Set(); let copied = 0;
function copy(from, to, skipDirs = []) {
  fs.mkdirSync(to, { recursive: true }); keep.add(to);
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    if (SKIP.has(e.name) || copy2(e.name)) continue;
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) { if (!skipDirs.includes(a)) copy(a, b); continue; }
    if (dropWav.has(a)) continue;
    keep.add(b);
    const sa = fs.statSync(a), sb = fs.existsSync(b) && fs.statSync(b);
    if (sb && sb.size === sa.size && sb.mtimeMs >= sa.mtimeMs) continue;
    fs.copyFileSync(a, b); copied++;
  }
}
copy(WEB, OUT, [GAME, OUT]);
copy(path.join(GAME, 'dist'), path.join(OUT, 'game', 'dist'));

let removed = 0;
(function prune(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { prune(p); if (!keep.has(p)) { try { fs.rmdirSync(p); } catch (x) {} } }
    else if (!keep.has(p)) { fs.unlinkSync(p); removed++; }
  }
})(OUT);

console.log(`site: ${path.relative(WEB, OUT)}/ ready (${copied} file(s) updated, ${removed} old removed`
  + (dropWav.size ? `, ${dropWav.size} WAVs left out: they have Opus/AAC copies)` : ')'));
