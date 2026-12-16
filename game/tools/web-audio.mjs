// The website's audio: converts every WAV below the website's assets/audio/ (e.g. assets/audio/sampler/Domino1.wav …
// Domino24.wav, the domino strokes in index.html) into Opus (.ogg) and AAC (.m4a), with the same formats and settings
// as the game's tools/audio-convert.mjs for one-shots. Run by tools/site.mjs when it assembles _site/:
//   - each encoded file goes next to its WAV as <name>.<content hash>.<ext>, so browsers may cache it for good,
//   - the WAVs stay out of _site/ (site.mjs --with-wav keeps them as the last fallback),
//   - the file list is written into every top-level page that holds the marker
//         null; /* @web-audio-delivery … */
//     as { formats: [{ ext, mime }], files: { 'assets/audio/sampler/Domino1.wav': { ogg: 'assets/…/Domino1.1a2b3c4d.ogg', m4a: … } } }
//     (the shape of the wage manifest's "delivery"). The page plays the first format the browser decodes, then the next
//     one, then the WAV. Served straight from the repository folder (no build) the marker stays null: the page plays the WAVs.
// Only new or changed WAVs are encoded (cache: node_modules/.cache/web-audio/). ffmpeg: $FFMPEG_PATH, the ffmpeg-static
// package (npm install) or one on the PATH; without one, or with --no-audio-convert / AUDIO_CONVERT=0, the site ships the WAVs.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import os from 'node:os';
import { spawn, spawnSync } from 'node:child_process';

const VERSION = 1;                       // bump to re-encode everything (changes every hash)
const FORMATS = [                        // as in tools/audio-convert.mjs (fx, stingers, samplers)
  { ext: 'ogg', mime: 'audio/ogg; codecs=opus', encoder: 'libopus', mux: 'ogg',
    args: ['-c:a', 'libopus', '-b:a', '96k', '-vbr', 'on', '-application', 'audio'] },
  { ext: 'm4a', mime: 'audio/mp4; codecs="mp4a.40.2"', encoder: 'aac', mux: 'mp4',
    args: ['-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart'] },
];
const CACHED = /^[0-9a-f]{40}\.(ogg|m4a)$/;

/** where a page holds the file list: `null` right before the marker comment */
export const MARKER = /\bnull(?=\s*;?\s*\/\*\s*@web-audio-delivery\b)/;

async function findFfmpeg() {
  const tries = [];
  if (process.env.FFMPEG_PATH) tries.push(process.env.FFMPEG_PATH);
  try { const m = await import('ffmpeg-static'); if (m && m.default) tries.push(m.default); } catch (e) { /* not installed */ }
  tries.push('ffmpeg');
  for (const bin of tries) {
    const r = spawnSync(bin, ['-hide_banner', '-encoders'], { encoding: 'utf8' });
    if (r.status === 0 && r.stdout) return { bin, encoders: new Set(FORMATS.map(f => f.encoder).filter(e => new RegExp('\\s' + e + '\\s').test(r.stdout))) };
  }
  return null;
}
function run(bin, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(bin, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = ''; p.stderr.on('data', d => { err += d; if (err.length > 8000) err = err.slice(-8000); });
    p.on('error', reject);
    p.on('close', code => code === 0 ? resolve() : reject(new Error(err.trim().split('\n').slice(-3).join(' | '))));
  });
}
function pool(n, jobs) {
  let i = 0;
  const worker = async () => { while (i < jobs.length) await jobs[i++](); };
  return Promise.all(Array.from({ length: Math.min(n, jobs.length) }, worker));
}
function wavsIn(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...wavsIn(p));
    else if (/\.wav$/i.test(e.name) && !/ 2\.wav$/i.test(e.name)) out.push(p);   // not Finder/iCloud copies ("x 2.wav")
  }
  return out.sort();
}
const mb = b => (b / 1048576).toFixed(1) + ' MB';

/**
 * @param {{ web: string, cache: string, log?: (s: string) => void }} o  web: the website folder, cache: folder for encoded files
 * @returns {Promise<null | { formats: {ext: string, mime: string}[], files: object,
 *   outputs: {rel: string, file: string}[], wavs: Set<string> }>}
 *   files: the list for the pages; outputs: encoded files to put into the site (rel to web); wavs: WAVs that have copies
 */
export async function convertWebAudio({ web, cache, log = s => console.log(s) }) {
  const src = path.join(web, 'assets', 'audio');
  const wavs = fs.existsSync(src) ? wavsIn(src) : [];
  if (!wavs.length) return null;
  const ff = await findFfmpeg();
  if (!ff) { log('web audio: no ffmpeg found (npm install adds ffmpeg-static, or set FFMPEG_PATH): shipping the WAVs'); return null; }
  const formats = FORMATS.filter(f => ff.encoders.has(f.encoder));
  if (!formats.length) { log(`web audio: ${ff.bin} has neither libopus nor aac: shipping the WAVs`); return null; }

  fs.mkdirSync(cache, { recursive: true });
  const files = {}, outputs = [], used = new Set(), jobs = [], bytes = Object.fromEntries(formats.map(f => [f.ext, 0]));
  let encoded = 0, wavBytes = 0;
  for (const wav of wavs) {
    const rel = path.relative(web, wav).split(path.sep).join('/'), base = rel.replace(/\.wav$/i, '');
    const data = fs.readFileSync(wav); wavBytes += data.length;
    const entry = files[rel] = {};
    for (const f of formats) {
      const hash = crypto.createHash('sha1').update(data).update(JSON.stringify({ VERSION, ext: f.ext, args: f.args })).digest('hex');
      const cached = path.join(cache, `${hash}.${f.ext}`), out = `${base}.${hash.slice(0, 8)}.${f.ext}`;
      used.add(path.basename(cached));
      const done = () => { entry[f.ext] = out; outputs.push({ rel: out, file: cached }); bytes[f.ext] += fs.statSync(cached).size; };
      if (fs.existsSync(cached)) { done(); continue; }
      jobs.push(async () => {
        const tmp = cached + '.tmp';
        try {
          await run(ff.bin, ['-hide_banner', '-loglevel', 'error', '-y', '-i', wav, '-map', '0:a', '-map_metadata', '-1', ...f.args, '-f', f.mux, tmp]);
          fs.renameSync(tmp, cached); encoded++; done();
        } catch (e) {
          try { fs.unlinkSync(tmp); } catch (x) {}
          log(`web audio: ${rel} -> ${f.ext} failed (${e.message}); browsers get the next format or the WAV`);
        }
      });
    }
  }
  if (jobs.length) log(`web audio: encoding ${jobs.length} file(s) with ${path.basename(ff.bin)} …`);
  await pool(Math.max(1, Math.min(4, os.cpus().length - 1)), jobs);

  // encodings of WAVs that changed or are gone out of the cache
  for (const n of fs.readdirSync(cache)) if (CACHED.test(n) && !used.has(n)) { try { fs.unlinkSync(path.join(cache, n)); } catch (e) {} }

  const have = new Set();
  for (const [rel, entry] of Object.entries(files)) {
    if (formats.some(f => entry[f.ext])) have.add(path.join(web, ...rel.split('/'))); else delete files[rel];
  }
  log(`web audio: ${Object.keys(files).length} WAVs (${mb(wavBytes)}) -> ` + formats.map(f => `${f.ext} ${mb(bytes[f.ext])}`).join(', ')
    + (encoded ? ` (${encoded} encoded, the rest cached)` : ' (all cached)'));
  return { formats: formats.map(({ ext, mime }) => ({ ext, mime })), files, outputs, wavs: have };
}
