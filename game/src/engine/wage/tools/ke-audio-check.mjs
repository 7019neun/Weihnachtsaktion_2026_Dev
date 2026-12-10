#!/usr/bin/env node
// Validates an audio delivery against the KE Web Audio spec and writes the engine manifest.
//
//   node tools/ke-audio-check.mjs <assets-dir> [--manifest <file>] [--max-loop 60] [--max-fx 16] [--max-layers 4] [--flat]
//
// Expects the folder layout soundtrack/ fx/ stinger/ sampler/ (or one flat folder with --flat).
// JSON description files (ke_st_[scene].json, ke_[instrument]_sampler.json) are checked and
// merged into the manifest. Exit code 1 if there are errors (use it in CI).

import fs from 'node:fs';
import path from 'node:path';
import { parseWavHeader, isPcm16, describeFormat } from '../src/wav.js';
import { filePattern, DEFAULT_FOLDERS, MAX_ROUND_ROBIN, noteToMidi, midiToName } from '../src/naming.js';
import { parseMidi } from '../src/midi.js';
import { parseSamplerDescription, parseSoundtrackDescription } from '../src/description.js';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : def; };
const dir = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--') && args[i - 1] !== '--flat'));
if (!dir) {
  console.log('usage: ke-audio-check <assets-dir> [--manifest out.json] [--max-loop 60] [--max-fx 16] [--max-layers 4] [--flat]');
  process.exit(2);
}
const MAX_LOOP = Number(opt('--max-loop', 90));
const MAX_FX = Number(opt('--max-fx', 16));
const MAX_LAYERS = Number(opt('--max-layers', 4));
const FLAT = args.includes('--flat');
const manifestOut = opt('--manifest', null);

const errors = [];
const warnings = [];
const notes = [];
const err = (f, m) => errors.push(`${f}: ${m}`);
const warn = (f, m) => warnings.push(`${f}: ${m}`);

// ---------------------------------------------------------------- reading

function walk(d) {
  return fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(d, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}

function readInfo(file) {
  const size = fs.statSync(file).size;
  const fd = fs.openSync(file, 'r');
  try {
    let head = Buffer.alloc(Math.min(size, 65536));
    fs.readSync(fd, head, 0, head.length, 0);
    let info;
    try { info = parseWavHeader(head, size); } catch {
      head = fs.readFileSync(file);
      info = parseWavHeader(head, size);
    }
    info.loopJump = loopJump(fd, info);
    return info;
  } finally {
    fs.closeSync(fd);
  }
}

/** Read `frames` frames from `startFrame` as a mono Float32Array (16/24/32-bit int and 32-bit float). */
function readMono(file, info, startFrame, frames) {
  const bytes = info.bitsPerSample / 8;
  const n = Math.max(0, Math.min(frames, info.frames - startFrame));
  const buf = Buffer.alloc(n * info.blockAlign);
  const fd = fs.openSync(file, 'r');
  try { fs.readSync(fd, buf, 0, buf.length, info.dataOffset + startFrame * info.blockAlign); } finally { fs.closeSync(fd); }
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let c = 0; c < info.channels; c++) {
      const o = i * info.blockAlign + c * bytes;
      if (info.format === 3) s += buf.readFloatLE(o);
      else if (bytes === 2) s += buf.readInt16LE(o) / 32768;
      else if (bytes === 3) s += buf.readIntLE(o, 3) / 8388608;
      else if (bytes === 4) s += buf.readInt32LE(o) / 2147483648;
    }
    out[i] = s / info.channels;
  }
  return out;
}

// Largest jump (0..2 full scale) between the last and first frame: a hint for clicks at the loop point.
function loopJump(fd, info) {
  if (!isPcm16(info) || info.frames < 2) return 0;
  const first = Buffer.alloc(info.blockAlign);
  const last = Buffer.alloc(info.blockAlign);
  fs.readSync(fd, first, 0, info.blockAlign, info.dataOffset);
  fs.readSync(fd, last, 0, info.blockAlign, info.dataOffset + (info.frames - 1) * info.blockAlign);
  let max = 0;
  for (let c = 0; c < info.channels; c++) max = Math.max(max, Math.abs(first.readInt16LE(c * 2) - last.readInt16LE(c * 2)) / 32768);
  return max;
}

/** Fundamental frequency (YIN). Returns Hz or null when there's no clear pitch. */
function detectPitch(x, sr, fmin = 40, fmax = 2500) {
  const W = Math.floor(x.length / 2);
  const tauMin = Math.floor(sr / fmax);
  const tauMax = Math.min(W - 1, Math.ceil(sr / fmin));
  if (tauMax <= tauMin + 2) return null;
  const d = new Float64Array(tauMax + 1);
  for (let tau = 1; tau <= tauMax; tau++) {
    let s = 0;
    for (let j = 0; j < W; j++) { const v = x[j] - x[j + tau]; s += v * v; }
    d[tau] = s;
  }
  const cmnd = new Float64Array(tauMax + 1);
  cmnd[0] = 1;
  let run = 0;
  for (let tau = 1; tau <= tauMax; tau++) { run += d[tau]; cmnd[tau] = run ? (d[tau] * tau) / run : 1; }
  let tau = -1;
  for (let t = tauMin; t < tauMax; t++) {
    if (cmnd[t] < 0.15) { while (t + 1 < tauMax && cmnd[t + 1] < cmnd[t]) t++; tau = t; break; }
  }
  if (tau < 0) return null;
  const a = cmnd[tau - 1], b = cmnd[tau], c = cmnd[tau + 1];
  const shift = (a - 2 * b + c) ? (0.5 * (a - c)) / (a - 2 * b + c) : 0;
  return sr / (tau + shift);
}

/** Measured pitch of a sample as a fractional MIDI note, from a window in its sustain. */
function measureNote(file, info) {
  const len = 8192;
  const start = Math.max(0, Math.min(info.frames - len, Math.floor(info.frames / 3)));
  const f = detectPitch(readMono(file, info, start, len), info.sampleRate);
  return f ? { hz: f, midi: 69 + 12 * Math.log2(f / 440) } : null;
}

// ---------------------------------------------------------------- collect files

const root = path.resolve(dir);
const all = walk(root).filter((f) => !path.basename(f).startsWith('.'));
const wavs = [];
const jsons = [];
const midis = [];   // melodies: midi/ke_midi_[scene].midi
const seen = new Map();
for (const f of all) {
  const base = path.basename(f);
  const rel = path.relative(root, f);
  if (base === 'manifest.json') continue;
  const lower = base.toLowerCase();
  if (seen.has(lower)) { err(rel, `same name as ${seen.get(lower)} (differs only in case/folder)`); continue; }
  seen.set(lower, rel);
  if (base !== lower) warn(rel, 'contains uppercase letters; use lowercase (web servers are case-sensitive)');
  if (/\.json$/i.test(base)) { jsons.push({ file: f, rel, base, name: lower }); continue; }
  if (/\.midi?$/i.test(base)) {
    const m = lower.match(filePattern.midi);
    if (!m) { err(rel, 'MIDI files are named ke_midi_[scene].midi'); continue; }
    const want = FLAT ? '' : DEFAULT_FOLDERS.midi;
    const have = path.dirname(rel) === '.' ? '' : `${path.dirname(rel).split(path.sep).join('/')}/`;
    if (have !== want) err(rel, `must be in ${want ? `"${want}"` : 'the assets folder itself (--flat)'}`);
    let song;
    try { song = parseMidi(fs.readFileSync(f)); } catch (e) { err(rel, e.message); continue; }
    if (!song.notes.length) err(rel, 'has no notes');
    midis.push({ rel, base, scene: m[1], song });
    continue;
  }
  if (!/\.wav$/i.test(base)) { warn(rel, 'not a .wav, .json or .midi file, ignored'); continue; }
  let info;
  try { info = readInfo(f); } catch (e) { err(rel, `unreadable WAV (${e.message})`); continue; }
  if (!isPcm16(info)) err(rel, `must be 16-bit PCM, is ${describeFormat(info)}  (convert with: node tools/to16bit.mjs <files>)`);
  if (![44100, 48000].includes(info.sampleRate)) warn(rel, `unusual sample rate ${info.sampleRate} Hz`);
  wavs.push({ file: f, rel, base, name: lower, info });
}

/** Folder check: file of `kind` must sit in DEFAULT_FOLDERS[kind] (unless --flat). */
function checkFolder(w, kind) {
  const want = FLAT ? '' : DEFAULT_FOLDERS[kind];
  const have = path.dirname(w.rel) === '.' ? '' : `${path.dirname(w.rel).split(path.sep).join('/')}/`;
  if (have !== want) err(w.rel, `must be in ${want ? `"${want}"` : 'the assets folder itself (--flat)'}`);
}

// ---------------------------------------------------------------- classify WAVs

const scenes = new Map();
const scene = (n) => {
  if (!scenes.has(n)) scenes.set(n, { layers: new Map(), fx: [], stingers: [], loops: [] });
  return scenes.get(n);
};
const samplerFiles = new Map(); // instrument -> [w]
const st = [], fx = [], stingers = [], ambiences = [], loops = [], dialogs = [];
for (const w of wavs) {
  let m;
  if ((m = w.name.match(filePattern.soundtrack))) {
    checkFolder(w, 'soundtrack');
    const layer = Number(m[2]);
    if (layer >= MAX_LAYERS) err(w.rel, `layer ${layer} not allowed (layer_0 .. layer_${MAX_LAYERS - 1})`);
    else st.push({ ...w, scene: m[1], layer });
  } else if ((m = w.name.match(filePattern.sampler))) {
    checkFolder(w, 'sampler');
    if (!samplerFiles.has(m[1])) samplerFiles.set(m[1], []);
    samplerFiles.get(m[1]).push({ ...w, noteToken: m[2], rr: m[3] == null ? null : Number(m[3]) });
  } else if ((m = w.name.match(filePattern.ambience))) { checkFolder(w, 'ambience'); ambiences.push({ ...w, scene: m[1] }); }
  else if ((m = w.name.match(filePattern.dialog))) {
    checkFolder(w, 'dialog'); dialogs.push({ ...w, speaker: m[1].toLowerCase(), lang: m[2].toLowerCase(), line: m[3] });
  }
  else if ((m = w.name.match(filePattern.loop))) {
    checkFolder(w, 'loop'); loops.push({ ...w, rest: m[1] });
    if (w.info.loopJump > 0.1) warn(w.rel, `jump of ${(w.info.loopJump * 100).toFixed(0)}% FS between last and first sample - may click at loop point`);
  }
  else if ((m = w.name.match(filePattern.stinger))) { checkFolder(w, 'stinger'); stingers.push({ ...w, rest: m[1] }); }
  else if ((m = w.name.match(filePattern.fx))) { checkFolder(w, 'fx'); fx.push({ ...w, rest: m[1] }); }
  else err(w.rel, 'does not match the naming convention (ke_st_ / ke_amb_ / ke_fx_ / ke_stinger_ / ke_loop_ / ke_dialog_ / ke_<instrument>_sampler_)');
}
for (const s of st) scene(s.scene).layers.set(s.layer, s);
// atmospheres: one loop per scene (a scene may have an ambience and no soundtrack)
for (const a of ambiences) {
  if (a.info.duration > MAX_LOOP) err(a.rel, `ambience loop is ${a.info.duration.toFixed(2)} s, max ${MAX_LOOP} s`);
  else scene(a.scene).ambience = a;
  if (a.info.loopJump > 0.1) warn(a.rel, `jump of ${(a.info.loopJump * 100).toFixed(0)}% FS between last and first sample - may click at loop point`);
}

// "[scene]_[name]" -> longest scene prefix that has a soundtrack (scene names may contain underscores).
// Without a matching soundtrack the split is a guess: the last underscore (sound names are usually one word).
const withSoundtrack = [...scenes.keys()].sort((a, b) => b.length - a.length);
function splitSceneName(w) {
  const hit = withSoundtrack.find((s) => w.rest.startsWith(`${s}_`) && w.rest.length > s.length + 1);
  if (hit) return [hit, w.rest.slice(hit.length + 1)];
  const i = w.rest.lastIndexOf('_');
  if (i <= 0 || i === w.rest.length - 1) return null;
  const [sc, name] = [w.rest.slice(0, i), w.rest.slice(i + 1)];
  warn(w.rel, `no soundtrack for a scene matching this name; read as scene "${sc}", sound "${name}"`);
  return [sc, name];
}
for (const [list, key] of [[fx, 'fx'], [stingers, 'stingers'], [loops, 'loops']]) {
  for (const w of list) {
    const r = splitSceneName(w);
    if (!r) { err(w.rel, 'expected <prefix>_[scene]_[name].wav'); continue; }
    scene(r[0])[key].push({ ...w, sound: r[1] });
  }
}

// ---------------------------------------------------------------- descriptions (JSON)

const stDescs = new Map(); // scene -> description
const smpDescs = new Map(); // instrument -> description
for (const j of jsons) {
  let kind, key;
  let m;
  if ((m = j.name.match(filePattern.samplerDescription))) { kind = 'sampler'; key = m[1]; }
  else if ((m = j.name.match(filePattern.soundtrackDescription))) { kind = 'soundtrack'; key = m[1]; }
  else { warn(j.rel, 'unknown JSON file (expected ke_st_[scene].json or ke_[instrument]_sampler.json), ignored'); continue; }
  checkFolder(j, kind);
  let json;
  try { json = JSON.parse(fs.readFileSync(j.file, 'utf8')); } catch (e) { err(j.rel, `invalid JSON: ${e.message}`); continue; }
  const r = kind === 'sampler'
    ? parseSamplerDescription(json, { instrument: key })
    : parseSoundtrackDescription(json, { scene: key, maxLayers: MAX_LAYERS });
  r.warnings.forEach((w) => warn(j.rel, w));
  r.errors.forEach((e) => err(j.rel, e));
  if (r.description) (kind === 'sampler' ? smpDescs : stDescs).set(key, { ...r.description, rel: j.rel });
}

// ---------------------------------------------------------------- samplers

const manifest = { version: 2, generated: new Date().toISOString(), scenes: {}, samplers: {} };
// melodies: by scene name (they need no soundtrack; the game decides which sampler plays them)
if (midis.length) {
  manifest.midi = {};
  for (const x of midis) {
    const s = x.song, notesRange = s.notes.length ? `${midiToName(Math.min(...s.notes.map((n) => n.note)))}-${midiToName(Math.max(...s.notes.map((n) => n.note)))}` : '';
    manifest.midi[x.scene] = { file: x.base, notes: s.notes.length, seconds: Math.round(s.duration * 1000) / 1000, bpm: Math.round(s.bpm * 100) / 100, range: notesRange };
  }
}
// recorded dialogue: by key [speaker]_[language]_[name] (the game decides which line plays which recording)
if (dialogs.length) {
  manifest.dialog = {};
  for (const d of dialogs.sort((a, b) => a.name.localeCompare(b.name))) {
    const key = d.base.replace(/^ke_dialog_/i, '').replace(/\.wav$/i, '');
    manifest.dialog[key] = { file: d.base, speaker: d.speaker, lang: d.lang, line: d.line, seconds: Number(d.info.duration.toFixed(3)) };
  }
}
const samplerReport = [];
const instruments = new Set([...samplerFiles.keys(), ...smpDescs.keys()]);
for (const instr of [...instruments].sort()) {
  const files = samplerFiles.get(instr) || [];
  const byName = new Map(files.map((w) => [w.name, w]));
  const desc = smpDescs.get(instr);
  // zones: { files: [names], wavs: [w], rootNote, ... }; several files = round-robin variants of one note
  let zones;
  if (desc) {
    zones = desc.zones.map((z) => ({ ...z, wavs: z.files.map((f) => byName.get(f.toLowerCase())) }));
    for (const z of zones) z.files.forEach((f, i) => { if (!z.wavs[i]) err(desc.rel, `zone file "${f}" not found in sampler folder`); });
    const used = new Set(desc.zones.flatMap((z) => z.files.map((f) => f.toLowerCase())));
    for (const w of files) if (!used.has(w.name)) warn(w.rel, `not used by ${desc.rel}`);
    for (const z of zones) z.wavs = z.wavs.filter(Boolean);
  } else {
    const byNote = new Map();
    for (const w of files) {
      const midi = noteToMidi(w.noteToken);
      if (midi == null) { err(w.rel, `"${w.noteToken}" is not a MIDI note or note name`); continue; }
      if (!byNote.has(midi)) byNote.set(midi, []);
      byNote.get(midi).push(w);
    }
    zones = [...byNote].map(([rootNote, ws]) => {
      ws.sort((x, y) => (x.rr ?? -1) - (y.rr ?? -1));
      return { files: ws.map((w) => w.base), wavs: ws, rootNote, tune: 0 };
    });
    if (files.some((w) => !/^\d+$/.test(w.noteToken))) {
      warn(`sampler ${instr}`, `no ke_${instr}_sampler.json: root notes taken from note names in the file names (C4 = 60)`);
    }
  }
  for (const z of zones) {
    if (z.wavs.length > MAX_ROUND_ROBIN) err(`sampler ${instr}`, `${z.wavs.length} files for ${midiToName(z.rootNote)}: max ${MAX_ROUND_ROBIN} round-robin variants`);
    const nums = z.wavs.map((w) => w.rr);
    if (z.wavs.length > 1 && !desc && nums.some((n) => n == null)) warn(`sampler ${instr}`, `${midiToName(z.rootNote)}: mix of files with and without _N suffix`);
  }
  zones = zones.filter((z) => z.wavs.length).sort((a, b) => a.rootNote - b.rootNote);
  if (!zones.length) continue;

  const rates = new Set(zones.flatMap((z) => z.wavs.map((w) => w.info.sampleRate)));
  if (rates.size > 1) err(`sampler ${instr}`, `mixed sample rates (${[...rates].join(', ')} Hz); all samples must share one`);
  if (zones.length > 3) warn(`sampler ${instr}`, `${zones.length} root notes; spec is one per octave over 3 octaves`);

  // Pitch check: does each recording (every round-robin variant) really sound at rootNote (+ tune)?
  // Skipped for instruments the description marks as unpitched ("pitched": false: birdsong, noises, ...).
  const pitched = !desc || desc.pitched !== false;
  for (const z of zones) {
    if (!pitched) { z.measured = z.wavs.map(() => null); continue; }
    const expected = z.rootNote - (z.tune || 0) / 100; // tune corrects the recording, so it sounds at root - tune
    z.measured = [];
    for (const w of z.wavs) {
      const m = measureNote(w.file, w.info);
      z.measured.push(m);
      if (!m) { notes.push(`${w.rel}: no clear pitch detected (skipped pitch check)`); continue; }
      const diff = m.midi - expected;
      const octaves = Math.round(diff / 12);
      const near = Math.round(m.midi);
      const cents = Math.round((m.midi - near) * 100);
      const heard = `${m.hz.toFixed(1)} Hz = ${midiToName(near)} (${near})${cents ? ` ${cents > 0 ? '+' : ''}${cents} ct` : ''}`;
      if (Math.abs(diff) > 0.3) {
        const hint = octaves && Math.abs(diff - octaves * 12) < 0.3 ? ` - ${Math.abs(octaves)} octave(s) ${octaves > 0 ? 'higher' : 'lower'} than declared` : '';
        warn(w.rel, `declared root ${midiToName(z.rootNote)} (${z.rootNote}) but sounds at ${heard}${hint}. Set "rootNote": "${midiToName(near)}", "tune": ${-cents}`);
      } else if (Math.abs(diff) > 0.1) {
        warn(w.rel, `sounds at ${heard}; consider "tune": ${-Math.round((m.midi - z.rootNote) * 100)}`);
      }
    }
  }

  manifest.samplers[instr] = {
    options: desc?.options ?? {},
    zones: zones.map(({ wavs, measured, files: fl, ...z }) => ({
      ...(wavs.length === 1 ? { file: wavs[0].base } : { files: wavs.map((w) => w.base) }),
      ...Object.fromEntries(Object.entries(z).filter(([k, v]) => v != null && !(k === 'tune' && v === 0) && !(k === 'gain' && v === 1) && !(k.startsWith('loop') && v === 0))),
    })),
  };
  samplerReport.push([instr, zones, !!desc]);
}

// ---------------------------------------------------------------- per-scene checks

for (const [name] of stDescs) if (!scenes.has(name) || !scenes.get(name).layers.size) err(stDescs.get(name).rel, `scene "${name}" has no soundtrack files`);

for (const [name, s] of [...scenes].sort(([a], [b]) => a.localeCompare(b))) {
  const entry = { layers: [], fx: s.fx.map((f) => f.sound).sort(), stingers: s.stingers.map((f) => f.sound).sort() };
  if (s.loops.length) entry.loops = s.loops.map((f) => f.sound).sort();
  const idx = [...s.layers.keys()].sort((a, b) => a - b);

  if (idx.length) {
    const l0 = s.layers.get(0);
    if (!l0) {
      err(`scene ${name}`, 'soundtrack has no layer_0 (base layer) - rejected');
    } else {
      let ok = true;
      for (const i of idx.slice(1)) {
        const l = s.layers.get(i);
        if (l.info.sampleRate !== l0.info.sampleRate) {
          ok = false; err(l.rel, `${l.info.sampleRate} Hz but layer_0 is ${l0.info.sampleRate} Hz`);
        } else if (l.info.frames !== l0.info.frames) {
          ok = false;
          err(l.rel, `${l.info.frames} samples (${l.info.duration.toFixed(3)} s) but layer_0 has `
            + `${l0.info.frames} (${l0.info.duration.toFixed(3)} s) - all layers must be identical length`);
        }
      }
      if (l0.info.duration > MAX_LOOP) { ok = false; err(l0.rel, `loop is ${l0.info.duration.toFixed(2)} s, max ${MAX_LOOP} s`); }
      if (idx.some((v, k) => v !== k)) warn(`scene ${name}`, `layer gap (${idx.join(', ')}); allowed, but intended?`);
      for (const i of idx) {
        const l = s.layers.get(i);
        if (l.info.loopJump > 0.1) warn(l.rel, `jump of ${(l.info.loopJump * 100).toFixed(0)}% FS between last and first sample - may click at loop point`);
      }
      if (ok) {
        entry.layers = idx;
        entry.loopSeconds = Number(l0.info.duration.toFixed(4));
      }
    }
  }
  if (entry.fx.length > MAX_FX) err(`scene ${name}`, `${entry.fx.length} FX, max ${MAX_FX}`);
  if (s.ambience) entry.ambience = { file: s.ambience.base, seconds: Number(s.ambience.info.duration.toFixed(3)) };

  const d = stDescs.get(name);
  if (d) {
    const { rel, layerInfo, ...fields } = d;
    Object.assign(entry, fields);
    if (layerInfo?.length) {
      for (const l of layerInfo) if (!idx.includes(l.layer)) err(rel, `describes layer ${l.layer}, which has no file`);
      entry.layerInfo = layerInfo.filter((l) => idx.includes(l.layer));
    }
    if (fields.sampler && !manifest.samplers[fields.sampler]) err(rel, `sampler "${fields.sampler}" not found`);
    if (entry.loopSeconds) {
      const bpb = fields.beatsPerBar ?? 4;
      if (fields.bpm && fields.bars) {
        const expect = (fields.bars * bpb * 60) / fields.bpm;
        if (Math.abs(expect - entry.loopSeconds) > 0.002) warn(rel, `${fields.bars} bars at ${fields.bpm} bpm = ${expect.toFixed(3)} s, but the loop is ${entry.loopSeconds} s`);
      } else if (fields.bpm) {
        const bars = entry.loopSeconds / ((bpb * 60) / fields.bpm);
        if (Math.abs(bars - Math.round(bars)) > 0.01) warn(rel, `loop is ${bars.toFixed(2)} bars at ${fields.bpm} bpm - not a whole number`);
      }
    }
  }
  manifest.scenes[name] = entry;
}

// ---------------------------------------------------------------- report

const n = (x, w) => `${x} ${w}${x === 1 ? '' : 's'}`;
console.log(`\nKE audio check: ${dir}${FLAT ? ' (flat)' : ''}`);
console.log(`${n(wavs.length, 'WAV file')}, ${n(jsons.length, 'description')}, ${n(scenes.size, 'scene')}\n`);
for (const [name, e] of Object.entries(manifest.scenes)) {
  const loop = e.layers.length ? `${e.layers.length} layer(s), ${e.loopSeconds.toFixed(2)} s loop` : 'no soundtrack';
  const tempo = e.bpm ? `${e.bpm} bpm${e.bars ? `, ${e.bars} bars` : ''}` : e.bars ? `${e.bars} bars` : '';
  console.log(`  ${name.padEnd(14)} ${loop.padEnd(26)} ${tempo.padEnd(18)} ${e.fx.length} FX, ${n(e.stingers.length, 'stinger')}${e.sampler ? `, sampler ${e.sampler}` : ''}${e.ambience ? `, ambience ${e.ambience.seconds} s` : ''}${e.loops ? `, loops ${e.loops.join(' ')}` : ''}`);
}
for (const [instr, zones, hasDesc] of samplerReport) {
  console.log(`\n  sampler ${instr}${hasDesc ? '' : ' (no description)'}`);
  for (const z of zones) {
    z.wavs.forEach((w, k) => {
      const m = z.measured[k] ? `measured ${z.measured[k].hz.toFixed(1)} Hz` : hasDesc && smpDescs.get(instr).pitched === false ? 'unpitched' : 'no pitch detected';
      const head = k ? '' : `root ${`${midiToName(z.rootNote)} (${z.rootNote})`.padEnd(10)} tune ${String(z.tune || 0).padStart(4)} ct`;
      const rr = z.wavs.length > 1 ? `rr ${k + 1}/${z.wavs.length}` : '';
      console.log(`    ${w.base.padEnd(30)} ${head.padEnd(34)} ${rr.padEnd(8)} ${m}`);
    });
  }
}
for (const [key, x] of Object.entries(manifest.dialog || {})) console.log(`\n  dialog ${key.padEnd(44)} ${x.seconds} s`);
for (const [scene, x] of Object.entries(manifest.midi || {})) {
  console.log(`\n  midi ${scene.padEnd(13)} ${x.file.padEnd(30)} ${n(x.notes, 'note')}, ${x.seconds} s, ${x.bpm} bpm, ${x.range}`);
}
if (notes.length) console.log(`\nNotes:\n  ${notes.join('\n  ')}`);
if (warnings.length) console.log(`\nWarnings:\n  ${warnings.join('\n  ')}`);
if (errors.length) console.log(`\nERRORS:\n  ${errors.join('\n  ')}`);
console.log(errors.length ? `\n✗ ${n(errors.length, 'error')}` : '\n✓ delivery OK');

if (manifestOut) {
  fs.writeFileSync(manifestOut, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`manifest written to ${manifestOut}`);
}
process.exit(errors.length ? 1 : 0);
