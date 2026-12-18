// Puts the website together for publishing: _site/ (in the repository root) = the website's own files + the built game.
// The game lives inside the website (game/), so the website's "Spiel starten" card links to game/dist/.
// Locally that works as it is (npm run build, then serve the repository folder). For hosting, the game's sources,
// node_modules and the WAV masters must not go online, so this copies only what the site needs:
//   *              -> _site/            (without game/, _site/, .github/, netlify.toml)
//   game/dist/*    -> _site/game/dist/  (without test.html and the _headers/.htaccess rules, and without the WAVs that
//                                        have Opus/AAC copies: every browser decodes AAC, so the ~130 MB of WAV
//                                        fallbacks would only slow down every deploy. --with-wav keeps them)
//   assets/audio/**/*.wav (the website's own audio, e.g. the domino samples) -> Opus/AAC copies next to them, and the
//                                        file list into index.html; the WAVs stay out like the game's (tools/web-audio.mjs;
//                                        --no-audio-convert or AUDIO_CONVERT=0 ships the WAVs instead)
// plus what static hosts without server rules (GitHub Pages) need: small redirect pages for the short addresses
// (/spiel, /play, /game -> game/dist/), .nojekyll, and robots.txt while the site is not public (NOINDEX).
// Files of older builds are removed. Run by `npm run build:site`; .github/workflows/pages.yml runs it on every push to main.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { convertWebAudio, MARKER } from './web-audio.mjs';

const GAME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WEB = path.resolve(GAME, '..');
const args = process.argv.slice(2), withWav = args.includes('--with-wav');
const audioConvert = !args.includes('--no-audio-convert') && process.env.AUDIO_CONVERT !== '0';
const OUT = path.resolve(WEB, args.find(a => !a.startsWith('--')) || '_site');
const SKIP = new Set(['.DS_Store', '.git', '.github', '.gitignore', 'node_modules', 'netlify.toml', 'test.html', '_headers', '.htaccess']);
/* short addresses: GitHub Pages has no server redirects, so each gets a tiny page that forwards (relative, so it also
   works under https://<user>.github.io/<repository>/) */
const REDIRECTS = { spiel: 'game/dist/', play: 'game/dist/', game: 'game/dist/' };
const NOINDEX = false;         // (Dec 18) released: search engines may come in (true writes a robots.txt that keeps them out, for previews)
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

// the website's own audio: Opus/AAC copies (tools/web-audio.mjs); pages with the marker get the file list
let webAudio = null; const pages = new Map();
if (audioConvert) {
  try { webAudio = await convertWebAudio({ web: WEB, cache: path.join(GAME, 'node_modules', '.cache', 'web-audio') }); }
  catch (e) { console.warn(`web audio: ${e.message} (shipping the WAVs)`); }
}
if (webAudio) {
  if (!withWav) for (const w of webAudio.wavs) dropWav.add(w);
  const list = JSON.stringify({ formats: webAudio.formats, files: webAudio.files });
  for (const n of fs.readdirSync(WEB).filter(n => /\.html$/i.test(n) && !copy2(n))) {
    const text = fs.readFileSync(path.join(WEB, n), 'utf8');
    if (MARKER.test(text)) pages.set(path.join(WEB, n), text.replace(MARKER, () => list));
  }
  if (!pages.size) console.warn('web audio: no page holds the @web-audio-delivery marker, so none plays the Opus/AAC copies');
}

const keep = new Set(); let copied = 0;
function copy(from, to, skipDirs = []) {
  fs.mkdirSync(to, { recursive: true }); keep.add(to);
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    if (SKIP.has(e.name) || copy2(e.name)) continue;
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) { if (!skipDirs.includes(a)) copy(a, b); continue; }
    if (dropWav.has(a) || pages.has(a)) continue;
    keep.add(b);
    const sa = fs.statSync(a), sb = fs.existsSync(b) && fs.statSync(b);
    if (sb && sb.size === sa.size && sb.mtimeMs >= sa.mtimeMs) continue;
    fs.copyFileSync(a, b); copied++;
  }
}
copy(WEB, OUT, [GAME, OUT]);
copy(path.join(GAME, 'dist'), path.join(OUT, 'game', 'dist'));

function write(rel, text) {
  const p = path.join(OUT, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); keep.add(path.dirname(p)); keep.add(p);
  if (!fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== text) { fs.writeFileSync(p, text); copied++; }
}
for (const [from, to] of Object.entries(REDIRECTS)) {
  const target = '../' + to;
  write(`${from}/index.html`, `<!doctype html><meta charset="utf-8"><title>Santa braucht Hilfe</title>
<meta name="robots" content="noindex"><link rel="canonical" href="${target}"><meta http-equiv="refresh" content="0; url=${target}">
<script>location.replace(${JSON.stringify(target)} + location.search + location.hash)</script><a href="${target}">Zum Spiel</a>\n`);
}
for (const [from, text] of pages) write(path.relative(WEB, from), text);
if (webAudio) for (const o of webAudio.outputs) {
  const b = path.join(OUT, ...o.rel.split('/')), size = fs.statSync(o.file).size;
  fs.mkdirSync(path.dirname(b), { recursive: true }); keep.add(b);
  if (!fs.existsSync(b) || fs.statSync(b).size !== size) { fs.copyFileSync(o.file, b); copied++; }
}
write('.nojekyll', '');
if (NOINDEX) write('robots.txt', 'User-agent: *\nDisallow: /\n');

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
