// Converts the delivered 16-bit WAVs (assets/audio) into small browser formats for dist/audio, and records them in
// dist/audio/manifest.json as "delivery" (the engine picks the first format the browser decodes, then falls back
// to the next one and finally to the WAV, which stays in dist/audio too).
//
//   ogg  Opus   (Chrome, Edge, Firefox, Android, Safari 17+ / iOS 17+)
//   m4a  AAC-LC (every browser: the fallback)
//
// Soundtracks are encoded with a little of the loop's own end before it and of its start after it ("pad"); the
// engine loops exactly over the source WAV's samples in between, so codec priming / padding never reaches the seam.
//
// Encoded files are named <wav name>.<content hash>.<ext> (so they can be cached forever) and kept in
// node_modules/.cache/audio-convert/,
// so only new or changed WAVs are encoded again. Needs ffmpeg with libopus + aac: $FFMPEG_PATH, the ffmpeg-static
// package (npm install) or an ffmpeg on the PATH. Without one the build ships the WAVs only, as before.
//
//   used by tools/build.mjs;  node tools/build.mjs --no-audio-convert  (or AUDIO_CONVERT=0) skips it
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import os from 'node:os';
import { spawn, spawnSync } from 'node:child_process';
import { isPcm16, parseWavHeader } from '../src/engine/wage/src/wav.js';

const VERSION = 1;                       // bump to re-encode everything (changes every hash)
const KINDS = ['soundtrack', 'ambience', 'loop', 'fx', 'stinger', 'sampler', 'dialog'];
const PAD_SECONDS = 0.25;                // soundtracks: wrap-around pad on each side (AAC priming is ~0.045 s)
const FORMATS = [
  { ext: 'ogg', mime: 'audio/ogg; codecs=opus', encoder: 'libopus',
    args: kind => ['-c:a', 'libopus', '-b:a', kind === 'soundtrack' || kind === 'ambience' ? '128k' : '96k', '-vbr', 'on', '-application', 'audio'] },
  { ext: 'm4a', mime: 'audio/mp4; codecs="mp4a.40.2"', encoder: 'aac',
    args: kind => ['-c:a', 'aac', '-b:a', kind === 'soundtrack' || kind === 'ambience' ? '192k' : '160k', '-movflags', '+faststart'] },
];
const HASHED = /\.[0-9a-f]{8}\.(ogg|m4a)$/;

/* ---------- experimental: half-length loops (manifest.delivery.files[..].half) ----------
   For phones short on memory the engine can play every soundtrack and atmosphere at half its loop length
   (engine option reducedLoops, the developer menu's "Half-length loops"): decoded audio needs half the RAM.
   A soundtrack is halved only when its loop has a known, even number of bars (bars, or bpm + beatsPerBar in its
   description) and is at least HALF_MIN_SECONDS long, so the half ends on a bar line; an atmosphere when it is at
   least HALF_MIN_SECONDS long. The seam: the first HALF_XFADE seconds of the half are crossfaded (equal power)
   with what follows the half in the full loop, so the end of the half flows into its start like it did into
   the second half (reverb tails included). */
const HALF_VERSION = 1;
const HALF_MIN_SECONDS = 16;
const HALF_XFADE = { soundtrack: 0.08, ambience: 1.0 };

/* frames of the half loop, or 0 when this file is not halved */
function halfFrames(kind, name, info, manifest) {
  if (info.duration < HALF_MIN_SECONDS) return 0;
  if (kind === 'ambience') return Math.floor(info.frames / 2);
  if (kind !== 'soundtrack') return 0;
  const m = /^ke_st_(.+)_layer_\d+\.wav$/i.exec(name), def = m && manifest.scenes && manifest.scenes[m[1]];
  if (!def) return 0;
  let bars = def.bars;
  if (bars == null && def.bpm) bars = info.duration * def.bpm / 60 / (def.beatsPerBar || 4);
  if (bars == null || Math.abs(bars - Math.round(bars)) > 0.02 || Math.round(bars) % 2) return 0;
  return Math.floor(info.frames / 2);
}

/* PCM 16/24/32-bit or 32-bit float WAV -> Float32Array per channel */
function readChannels(buf, info) {
  const bytes = info.bitsPerSample / 8, n = info.frames, ch = Array.from({ length: info.channels }, () => new Float32Array(n));
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < info.channels; c++) {
      const o = info.dataOffset + i * info.blockAlign + c * bytes;
      ch[c][i] = info.format === 3 ? buf.readFloatLE(o) : bytes === 2 ? buf.readInt16LE(o) / 32768
        : bytes === 3 ? buf.readIntLE(o, 3) / 8388608 : buf.readInt32LE(o) / 2147483648;
    }
  }
  return ch;
}
/* the half loop as a 32-bit float WAV (no requantising before the encoder) */
function halfLoopWav(buf, info, hf, xf) {
  const ch = readChannels(buf, info), nc = ch.length;
  const data = Buffer.alloc(hf * nc * 4);
  for (let i = 0; i < hf; i++) {
    let gin = 1, gout = 0;
    if (i < xf) { const th = (i / xf) * Math.PI / 2; gin = Math.sin(th); gout = Math.cos(th); }
    for (let c = 0; c < nc; c++) data.writeFloatLE(ch[c][i] * gin + (gout ? ch[c][hf + i] * gout : 0), (i * nc + c) * 4);
  }
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8); h.write('fmt ', 12); h.writeUInt32LE(16, 16);
  h.writeUInt16LE(3, 20); h.writeUInt16LE(nc, 22); h.writeUInt32LE(info.sampleRate, 24); h.writeUInt32LE(info.sampleRate * nc * 4, 28);
  h.writeUInt16LE(nc * 4, 32); h.writeUInt16LE(32, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

/* ffmpeg: $FFMPEG_PATH, the ffmpeg-static package, the PATH. -> { bin, encoders: Set } or null */
async function findFfmpeg() {
  const tries = [];
  if (process.env.FFMPEG_PATH) tries.push(process.env.FFMPEG_PATH);
  try { const m = await import('ffmpeg-static'); if (m && m.default) tries.push(m.default); } catch (e) { /* not installed */ }
  tries.push('ffmpeg');
  for (const bin of tries) {
    const r = spawnSync(bin, ['-hide_banner', '-encoders'], { encoding: 'utf8' });
    if (r.status === 0 && r.stdout) {
      const encoders = new Set(FORMATS.map(f => f.encoder).filter(e => new RegExp('\\s' + e + '\\s').test(r.stdout)));
      return { bin, encoders };
    }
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
  const worker = async () => { while (i < jobs.length) { const j = jobs[i++]; await j(); } };
  return Promise.all(Array.from({ length: Math.min(n, jobs.length) }, worker));
}

const mb = b => (b / 1048576).toFixed(1) + ' MB';

/**
 * @param {{root: string, src: string, out: string, log?: (s: string) => void}} o
 *   src: assets/audio, out: dist/audio (already a copy of src, manifest.json included)
 * @returns {Promise<{formats: string[], files: number, encoded: number, wavBytes: number, bytes: object}|null>}
 */
export async function convertAudio({ root, src, out, log = s => console.log(s) }) {
  const manifestPath = path.join(out, 'manifest.json');
  if (!fs.existsSync(manifestPath)) return null;
  const ff = await findFfmpeg();
  if (!ff) {
    log('audio: no ffmpeg found (npm install adds ffmpeg-static, or set FFMPEG_PATH): shipping the WAVs only');
    return null;
  }
  const formats = FORMATS.filter(f => ff.encoders.has(f.encoder));
  if (!formats.length) { log(`audio: ${ff.bin} has neither libopus nor aac: shipping the WAVs only`); return null; }

  const cacheDir = path.join(root, 'node_modules', '.cache', 'audio-convert');
  fs.mkdirSync(cacheDir, { recursive: true });
  const indexPath = path.join(cacheDir, 'index.json');
  let index = {}; try { index = JSON.parse(fs.readFileSync(indexPath, 'utf8')); } catch (e) {}
  const nextIndex = {};

  const files = {}, keep = new Set(), jobs = [];
  const manifest0 = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const manifest = manifest0;   // scenes: bars / bpm decide where a soundtrack can be halved

  /* one source -> every format (cached by hash); target[ext] = the dist path. file: path or () => Promise<path> */
  function encodeAll({ file, frames, pad, hash, kind, base, target }) {
    for (const f of formats) {
      const cached = path.join(cacheDir, `${hash}.${f.ext}`), rel = `${kind}/${base}.${hash.slice(0, 8)}.${f.ext}`;
      const finish = () => {
        const dst = path.join(out, rel), size = fs.statSync(cached).size;
        if (!fs.existsSync(dst) || fs.statSync(dst).size !== size) fs.copyFileSync(cached, dst);
        keep.add(rel);
        target[f.ext] = rel; bytes[f.ext] += size;
      };
      if (fs.existsSync(cached)) { finish(); continue; }
      jobs.push(async () => {
        const tmp = cached + '.tmp.' + f.ext;
        const src = typeof file === 'function' ? await file() : file;
        const input = ['-hide_banner', '-loglevel', 'error', '-y', '-i', src];
        const filter = pad ? ['-filter_complex',
          `[0:a]asplit=3[a][b][c];[a]atrim=start_sample=${frames - pad},asetpts=PTS-STARTPTS[x];` +
          `[c]atrim=end_sample=${pad},asetpts=PTS-STARTPTS[z];[x][b][z]concat=n=3:v=0:a=1[o]`, '-map', '[o]'] : ['-map', '0:a'];
        try {
          await run(ff.bin, [...input, ...filter, ...f.args(kind), '-f', f.ext === 'ogg' ? 'ogg' : 'mp4', tmp]);
          fs.renameSync(tmp, cached); encoded++; finish();
        } catch (e) {
          try { fs.unlinkSync(tmp); } catch (x) {}
          log(`audio: ${kind}/${base} -> ${f.ext} failed (${e.message}); the browser gets the WAV or another format`);
        }
      });
    }
  }

  let encoded = 0, wavBytes = 0; const bytes = Object.fromEntries(formats.map(f => [f.ext, 0]));
  for (const kind of KINDS) {
    const dir = path.join(src, kind);
    if (!fs.existsSync(dir)) continue;
    for (const name of fs.readdirSync(dir).filter(n => /\.wav$/i.test(n)).sort()) {
      const file = path.join(dir, name), st = fs.statSync(file), key = `${kind}/${name}`;
      const head = fs.readFileSync(file);
      let info; try { info = parseWavHeader(head.buffer.slice(head.byteOffset, head.byteOffset + head.byteLength)); } catch (e) { continue; }
      if (!isPcm16(info)) { log(`audio: ${key} is not 16-bit PCM, left as WAV`); continue; }
      wavBytes += st.size;
      const pad = (kind === 'soundtrack' || kind === 'ambience' || kind === 'loop') ? Math.min(Math.round(PAD_SECONDS * info.sampleRate), Math.floor(info.frames / 2)) : 0;
      const settings = JSON.stringify({ VERSION, pad, f: formats.map(f => [f.ext, f.args(kind)]) });
      const memo = index[key];
      const hash = memo && memo.mtime === st.mtimeMs && memo.size === st.size && memo.settings === settings ? memo.hash
        : crypto.createHash('sha1').update(head).update(settings).digest('hex');
      nextIndex[key] = { mtime: st.mtimeMs, size: st.size, settings, hash };
      const entry = { frames: info.frames, sampleRate: info.sampleRate, channels: info.channels, pad: pad / info.sampleRate };
      const base = name.replace(/\.wav$/i, '');
      encodeAll({ file, frames: info.frames, pad, hash, kind, base, target: entry });

      // experimental: a "half" variant of soundtrack layers and atmospheres (low-RAM phones; engine option
      // reducedLoops): the first half of the loop, its seam crossfaded with what follows it, so it loops on its own
      const hf = halfFrames(kind, name, info, manifest);
      if (hf) {
        const xf = Math.min(Math.round(HALF_XFADE[kind] * info.sampleRate), hf);
        const hpad = Math.min(Math.round(PAD_SECONDS * info.sampleRate), Math.floor(hf / 2));
        const hsettings = JSON.stringify({ VERSION, HALF_VERSION, hf, xf, pad: hpad, f: formats.map(f => [f.ext, f.args(kind)]) });
        const hmemo = index[key + '#half'];
        const hhash = hmemo && hmemo.mtime === st.mtimeMs && hmemo.size === st.size && hmemo.settings === hsettings ? hmemo.hash
          : crypto.createHash('sha1').update(head).update(hsettings).digest('hex');
        nextIndex[key + '#half'] = { mtime: st.mtimeMs, size: st.size, settings: hsettings, hash: hhash };
        entry.half = { frames: hf, pad: hpad / info.sampleRate };
        const halfWav = path.join(cacheDir, `${hhash}.half.wav`);
        let made = null;   // the half WAV, written once for both formats (only when something must be encoded)
        const source = () => made || (made = Promise.resolve().then(() => {
          if (!fs.existsSync(halfWav)) fs.writeFileSync(halfWav, Buffer.from(halfLoopWav(head, info, hf, xf)));
          return halfWav;
        }));
        encodeAll({ file: source, frames: hf, pad: hpad, hash: hhash, kind, base: base + '.half', target: entry.half });
      }
      files[key] = entry;
    }
  }
  if (jobs.length) log(`audio: encoding ${jobs.length} file(s) with ${path.basename(ff.bin)} …`);
  await pool(Math.max(1, Math.min(4, os.cpus().length - 1)), jobs);
  fs.writeFileSync(indexPath, JSON.stringify(nextIndex));

  // old hashed files (from earlier builds) out of dist/audio
  for (const kind of KINDS) {
    const dir = path.join(out, kind); if (!fs.existsSync(dir)) continue;
    for (const n of fs.readdirSync(dir)) if (HASHED.test(n) && !keep.has(`${kind}/${n}`)) { try { fs.unlinkSync(path.join(dir, n)); } catch (e) {} }
  }

  for (const k of Object.keys(files)) if (!formats.some(f => files[k][f.ext])) delete files[k];
  for (const k of Object.keys(files)) if (files[k].half && !formats.some(f => files[k].half[f.ext])) delete files[k].half;
  manifest.delivery = { version: 1, formats: formats.map(({ ext, mime }) => ({ ext, mime })), files };
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  log(`audio: ${Object.keys(files).length} WAVs (${mb(wavBytes)}) -> ` + formats.map(f => `${f.ext} ${mb(bytes[f.ext])}`).join(', ')
    + (encoded ? ` (${encoded} encoded, the rest cached)` : ' (all cached)'));
  return { formats: formats.map(f => f.ext), files: Object.keys(files).length, encoded, wavBytes, bytes };
}
