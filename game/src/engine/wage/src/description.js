// JSON audio descriptions: metadata that the WAV files can't carry, written by sound design.
//
//   sampler/ke_[instrument]_sampler.json   root notes, key ranges, tuning, gain, loop points per sample
//   soundtrack/ke_st_[scene].json          tempo/bars, layer names and levels, which sampler the scene uses
//
// The validator (tools/ke-audio-check.mjs) checks them and merges them into manifest.json, so the
// game loads one file. The same parsers are used at runtime by loadSamplerDescription().

import { noteToMidi, ID_RE, MAX_ROUND_ROBIN } from './naming.js';
import { decodeWav16 } from './wav.js';
import { sampleZone } from './sampler/Sampler.js';

const SAMPLER_OPTION_KEYS = ['release', 'attack', 'velocityCurve', 'maxVoices', 'range', 'retrigger', 'mono', 'monoFade', 'roundRobin', 'volume', 'pan'];
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isInt = (v) => Number.isInteger(v);

/**
 * Validate and normalise a sampler description.
 * @param {object} json  parsed ke_[instrument]_sampler.json
 * @param {{instrument?: string}} [ctx]  instrument name from the file name
 * @returns {{description: object|null, errors: string[], warnings: string[]}}
 *   description = { instrument, options, pitched, zones: [{ files, name, rootNote, keyLow, keyHigh, tune, gain, loopStart, loopEnd }] }
 *   (`pitched: false`: no clear pitch, e.g. birdsong or noises; the validator skips its pitch check)
 *   (`files`: 1-4 WAVs; several = round-robin variants of the same note. In the JSON a single one may be `file`.)
 *   (all notes as MIDI numbers)
 */
export function parseSamplerDescription(json, ctx = {}) {
  const errors = [];
  const warnings = [];
  if (!json || typeof json !== 'object' || Array.isArray(json)) return { description: null, errors: ['must be a JSON object'], warnings };

  const known = new Set(['$schema', 'type', 'instrument', 'middleC', 'description', 'pitched', 'zones', ...SAMPLER_OPTION_KEYS]);
  for (const k of Object.keys(json)) if (!known.has(k)) warnings.push(`unknown field "${k}" ignored`);
  if (json.type != null && json.type !== 'ke-sampler') errors.push(`"type" must be "ke-sampler"`);

  const instrument = json.instrument ?? ctx.instrument;
  if (!ID_RE.test(instrument || '')) errors.push(`invalid or missing "instrument"`);
  if (ctx.instrument && json.instrument && json.instrument !== ctx.instrument) {
    errors.push(`"instrument" is "${json.instrument}" but the file name says "${ctx.instrument}"`);
  }
  if (json.pitched != null && typeof json.pitched !== 'boolean') errors.push(`"pitched" must be true or false`);
  const middleC = json.middleC ?? 'C4';
  if (!['C3', 'C4'].includes(middleC)) errors.push(`"middleC" must be "C4" or "C3"`);

  const options = {};
  for (const k of SAMPLER_OPTION_KEYS) if (json[k] != null) options[k] = json[k];
  for (const k of ['release', 'attack', 'velocityCurve', 'range', 'volume']) {
    if (k in options && !(isNum(options[k]) && options[k] >= 0)) errors.push(`"${k}" must be a number >= 0`);
  }
  if ('maxVoices' in options && !(isInt(options.maxVoices) && options.maxVoices > 0)) errors.push(`"maxVoices" must be a positive integer`);
  if ('pan' in options && !(isNum(options.pan) && options.pan >= -1 && options.pan <= 1)) errors.push(`"pan" must be between -1 and 1`);
  if ('retrigger' in options && typeof options.retrigger !== 'boolean') errors.push(`"retrigger" must be true or false`);
  if ('mono' in options && typeof options.mono !== 'boolean') errors.push(`"mono" must be true or false`);
  if ('monoFade' in options && !(typeof options.monoFade === 'number' && options.monoFade >= 0)) errors.push(`"monoFade" must be a number of seconds >= 0`);
  if ('roundRobin' in options && !['cycle', 'random'].includes(options.roundRobin)) errors.push(`"roundRobin" must be "cycle" or "random"`);

  const zones = [];
  if (!Array.isArray(json.zones) || !json.zones.length) {
    errors.push(`"zones" must be a non-empty array`);
  } else {
    const zoneKeys = new Set(['file', 'files', 'name', 'rootNote', 'keyLow', 'keyHigh', 'tune', 'gain', 'loopStart', 'loopEnd']);
    json.zones.forEach((z, i) => {
      const at = `zones[${i}]${z?.name ? ` (${z.name})` : ''}`;
      if (!z || typeof z !== 'object') { errors.push(`${at}: must be an object`); return; }
      for (const k of Object.keys(z)) if (!zoneKeys.has(k)) warnings.push(`${at}: unknown field "${k}" ignored`);
      const note = (v) => (v == null ? null : noteToMidi(v, middleC));
      const out = {
        files: z.files != null ? z.files : z.file != null ? [z.file] : [],
        name: z.name ?? null,
        rootNote: note(z.rootNote),
        keyLow: note(z.keyLow),
        keyHigh: note(z.keyHigh),
        tune: z.tune ?? 0,
        gain: z.gain ?? 1,
        loopStart: z.loopStart ?? 0,
        loopEnd: z.loopEnd ?? 0,
      };
      const isWav = (f) => typeof f === 'string' && /\.wav$/i.test(f) && !f.includes('/');
      if (z.file != null && z.files != null) errors.push(`${at}: use "file" or "files", not both`);
      else if (z.files != null) {
        if (!Array.isArray(z.files) || !z.files.length) errors.push(`${at}: "files" must be a list of 1-${MAX_ROUND_ROBIN} .wav files`);
        else if (z.files.length > MAX_ROUND_ROBIN) errors.push(`${at}: ${z.files.length} round-robin files, max is ${MAX_ROUND_ROBIN}`);
        else if (!z.files.every(isWav)) errors.push(`${at}: "files" must be .wav file names in the same folder`);
      } else if (!isWav(z.file)) errors.push(`${at}: "file" must be a .wav file name in the same folder (or "files": [...] for round robin)`);
      if (out.rootNote == null) errors.push(`${at}: "rootNote" must be a MIDI number (0-127) or a note name like "C4", got ${JSON.stringify(z.rootNote)}`);
      if (z.keyLow != null && out.keyLow == null) errors.push(`${at}: invalid "keyLow" ${JSON.stringify(z.keyLow)}`);
      if (z.keyHigh != null && out.keyHigh == null) errors.push(`${at}: invalid "keyHigh" ${JSON.stringify(z.keyHigh)}`);
      if (out.keyLow != null && out.keyHigh != null && out.keyLow > out.keyHigh) errors.push(`${at}: keyLow is above keyHigh`);
      if (out.rootNote != null && ((out.keyLow != null && out.rootNote < out.keyLow) || (out.keyHigh != null && out.rootNote > out.keyHigh))) {
        warnings.push(`${at}: rootNote lies outside its own key range`);
      }
      if (!(isNum(out.tune) && Math.abs(out.tune) <= 1200)) errors.push(`${at}: "tune" must be cents between -1200 and 1200`);
      if (!(isNum(out.gain) && out.gain >= 0)) errors.push(`${at}: "gain" must be a number >= 0`);
      if (!(isInt(out.loopStart) && isInt(out.loopEnd) && out.loopStart >= 0 && out.loopEnd >= 0)) errors.push(`${at}: loop points must be whole sample numbers`);
      else if (out.loopEnd && out.loopEnd <= out.loopStart) errors.push(`${at}: loopEnd must be greater than loopStart`);
      zones.push(out);
    });
    const roots = zones.map((z) => z.rootNote).filter((r) => r != null);
    const dup = roots.filter((r, i) => roots.indexOf(r) !== i);
    if (dup.length) errors.push(`two zones share rootNote ${dup[0]}; several recordings of one note belong into one zone: "files": [ ... ] (round robin)`);
    const files = zones.flatMap((z) => (Array.isArray(z.files) ? z.files : []));
    if (new Set(files).size !== files.length) errors.push(`a file is used by more than one zone`);
  }
  return { description: errors.length ? null : { instrument, options, zones, pitched: json.pitched !== false }, errors, warnings };
}

/**
 * Validate and normalise a soundtrack description.
 * @param {object} json  parsed ke_st_[scene].json
 * @param {{scene?: string, maxLayers?: number}} [ctx]
 * @returns {{description: object|null, errors: string[], warnings: string[]}}
 *   description = { bpm?, bars?, beatsPerBar?, volume?, key?, sampler?, layerInfo?: [{layer, name?, volume?}] }
 */
export function parseSoundtrackDescription(json, ctx = {}) {
  const errors = [];
  const warnings = [];
  const maxLayers = ctx.maxLayers ?? 4;
  if (!json || typeof json !== 'object' || Array.isArray(json)) return { description: null, errors: ['must be a JSON object'], warnings };
  const known = new Set(['$schema', 'type', 'scene', 'description', 'key', 'bpm', 'bars', 'beatsPerBar', 'volume', 'sampler', 'layers']);
  for (const k of Object.keys(json)) if (!known.has(k)) warnings.push(`unknown field "${k}" ignored`);
  if (json.type != null && json.type !== 'ke-soundtrack') errors.push(`"type" must be "ke-soundtrack"`);
  if (ctx.scene && json.scene && json.scene !== ctx.scene) errors.push(`"scene" is "${json.scene}" but the file name says "${ctx.scene}"`);

  const d = {};
  if (json.bpm != null) { if (isNum(json.bpm) && json.bpm > 0) d.bpm = json.bpm; else errors.push(`"bpm" must be a positive number`); }
  if (json.bars != null) { if (isInt(json.bars) && json.bars > 0) d.bars = json.bars; else errors.push(`"bars" must be a positive whole number`); }
  if (json.beatsPerBar != null) { if (isInt(json.beatsPerBar) && json.beatsPerBar > 0 && json.beatsPerBar <= 32) d.beatsPerBar = json.beatsPerBar; else errors.push(`"beatsPerBar" must be a whole number 1-32`); }
  if (json.volume != null) { if (isNum(json.volume) && json.volume >= 0) d.volume = json.volume; else errors.push(`"volume" must be a number >= 0`); }
  if (json.key != null) { if (typeof json.key === 'string') d.key = json.key; else errors.push(`"key" must be text, e.g. "Eb major"`); }
  if (json.sampler != null) { if (ID_RE.test(json.sampler)) d.sampler = json.sampler; else errors.push(`"sampler" must be an instrument name`); }

  if (json.layers != null) {
    if (!Array.isArray(json.layers)) errors.push(`"layers" must be an array`);
    else {
      const seen = new Set();
      const names = new Set();
      d.layerInfo = [];
      json.layers.forEach((l, i) => {
        const at = `layers[${i}]`;
        if (!l || typeof l !== 'object') { errors.push(`${at}: must be an object`); return; }
        if (!(isInt(l.layer) && l.layer >= 0 && l.layer < maxLayers)) { errors.push(`${at}: "layer" must be 0-${maxLayers - 1}`); return; }
        if (seen.has(l.layer)) errors.push(`${at}: layer ${l.layer} described twice`);
        seen.add(l.layer);
        const info = { layer: l.layer };
        if (l.name != null) {
          if (typeof l.name !== 'string' || !ID_RE.test(l.name)) errors.push(`${at}: "name" may only contain letters, digits, _ and -`);
          else if (names.has(l.name)) errors.push(`${at}: name "${l.name}" used twice`);
          else { names.add(l.name); info.name = l.name; }
        }
        if (l.volume != null) { if (isNum(l.volume) && l.volume >= 0) info.volume = l.volume; else errors.push(`${at}: "volume" must be a number >= 0`); }
        d.layerInfo.push(info);
      });
    }
  }
  return { description: errors.length ? null : d, errors, warnings };
}

/**
 * Runtime loader for the C-style / class sampler API: fetch a sampler description and its WAV files.
 *
 *   const { zones, sampleRate, options } = await loadSamplerDescription('/audio/assets/sampler/ke_trumpet_sampler.json');
 *   sampler_init(zones, sampleRate, options);
 *
 * WAVs must be 16-bit PCM with one common sample rate.
 * @param {string} url
 * @param {{fetch?: Function}} [opts]
 * @returns {Promise<{instrument: string, zones: object[], sampleRate: number, options: object}>}
 */
export async function loadSamplerDescription(url, { fetch: f = globalThis.fetch.bind(globalThis) } = {}) {
  const res = await f(url);
  if (!res.ok) throw new Error(`could not load ${url}: HTTP ${res.status}`);
  const instrument = /ke_([A-Za-z0-9-]+)_sampler\.json$/i.exec(url)?.[1];
  const { description, errors } = parseSamplerDescription(await res.json(), { instrument });
  if (!description) throw new Error(`${url}:\n  - ${errors.join('\n  - ')}`);
  const base = url.slice(0, url.lastIndexOf('/') + 1);
  const load = async (file) => {
    const r = await f(base + file);
    if (!r.ok) throw new Error(`could not load ${base + file}: HTTP ${r.status}`);
    return decodeWav16(await r.arrayBuffer());
  };
  const wavs = await Promise.all(description.zones.map((z) => Promise.all(z.files.map(load))));
  const rates = new Set(wavs.flat().map((w) => w.sampleRate));
  if (rates.size > 1) throw new Error(`${url}: samples use different sample rates (${[...rates].join(', ')})`);
  const zones = description.zones.map(({ files, ...z }, i) => sampleZone({ ...z, variants: wavs[i].map((w) => w.channels) }));
  return { instrument: description.instrument, zones, sampleRate: wavs[0][0].sampleRate, options: description.options };
}
