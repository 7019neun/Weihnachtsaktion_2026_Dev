#!/usr/bin/env node
// Convert WAV files (24/32-bit integer or 32-bit float) to 16-bit PCM with TPDF dither.
// The source files are never modified.
//
//   node tools/to16bit.mjs --out <dir> <file.wav> [more.wav ...]
//
// Example: keep 24-bit masters in source-audio/, write delivery files to audio/assets/:
//   node tools/to16bit.mjs --out audio/assets/soundtrack source-audio/soundtrack/*.wav

import fs from 'node:fs';
import path from 'node:path';
import { parseWavHeader, encodeWav16, describeFormat } from '../src/wav.js';

const args = process.argv.slice(2);
const oi = args.indexOf('--out');
const out = oi >= 0 ? args[oi + 1] : null;
const files = args.filter((a, i) => a !== '--out' && i !== oi + 1);
if (!out || !files.length) {
  console.log('usage: to16bit --out <dir> <file.wav> [more.wav ...]');
  process.exit(2);
}
fs.mkdirSync(out, { recursive: true });

// Seeded generator so repeated conversions give identical files
let seed = 0x12345678;
const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };

let failed = 0;
for (const file of files) {
  const dest = path.join(out, path.basename(file));
  if (path.resolve(dest) === path.resolve(file)) { console.error(`✗ ${file}: --out must be a different folder`); failed++; continue; }
  try {
    const buf = fs.readFileSync(file);
    const info = parseWavHeader(buf);
    const bytes = info.bitsPerSample / 8;
    const float = info.format === 3;
    if (!(info.format === 1 || float) || ![2, 3, 4].includes(bytes)) throw new Error(`unsupported format ${describeFormat(info)}`);
    const chans = Array.from({ length: info.channels }, () => new Float32Array(info.frames));
    let peak = 0;
    for (let i = 0; i < info.frames; i++) {
      for (let c = 0; c < info.channels; c++) {
        const o = info.dataOffset + i * info.blockAlign + c * bytes;
        let v;
        if (float) v = buf.readFloatLE(o);
        else if (bytes === 2) v = buf.readInt16LE(o) / 32768;
        else if (bytes === 3) v = buf.readIntLE(o, 3) / 8388608;
        else v = buf.readInt32LE(o) / 2147483648;
        if (bytes > 2 || float) v += (rnd() - rnd()) / 32768; // TPDF dither, ±1 LSB at 16 bit
        chans[c][i] = v;
        peak = Math.max(peak, Math.abs(v));
      }
    }
    fs.writeFileSync(dest, Buffer.from(encodeWav16(chans, info.sampleRate)));
    const clip = peak > 1 ? ` (clipped, peak ${(20 * Math.log10(peak)).toFixed(1)} dBFS)` : '';
    console.log(`✓ ${path.basename(file)}: ${describeFormat(info)} -> 16-bit PCM${clip}`);
  } catch (e) {
    console.error(`✗ ${file}: ${e.message}`);
    failed++;
  }
}
process.exit(failed ? 1 : 0);
