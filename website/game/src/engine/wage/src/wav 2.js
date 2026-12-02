// Minimal RIFF/WAVE header reader + 16-bit PCM writer.
// Dependency-free; runs in browsers and Node (used by the engine and the CLI tools).

export const WAVE_FORMAT_PCM = 1;
export const WAVE_FORMAT_IEEE_FLOAT = 3;
export const WAVE_FORMAT_EXTENSIBLE = 0xfffe;

function fourcc(dv, o) {
  return String.fromCharCode(dv.getUint8(o), dv.getUint8(o + 1), dv.getUint8(o + 2), dv.getUint8(o + 3));
}

/**
 * Parse the header of a WAV file. Only reads chunk headers, never sample data.
 * @param {ArrayBuffer|ArrayBufferView} input  whole file, or at least its first chunks
 * @param {number} [totalBytes]  real file size when `input` is only the head of the file
 * @returns {{format:number, channels:number, sampleRate:number, blockAlign:number,
 *            bitsPerSample:number, dataOffset:number, dataBytes:number, frames:number, duration:number}}
 */
export function parseWavHeader(input, totalBytes) {
  const dv = ArrayBuffer.isView(input)
    ? new DataView(input.buffer, input.byteOffset, input.byteLength)
    : new DataView(input);
  const total = totalBytes ?? dv.byteLength;
  if (dv.byteLength < 12 || fourcc(dv, 0) !== 'RIFF' || fourcc(dv, 8) !== 'WAVE') {
    throw new Error('not a RIFF/WAVE file');
  }
  let off = 12;
  let fmt = null;
  while (off + 8 <= dv.byteLength) {
    const id = fourcc(dv, off);
    const size = dv.getUint32(off + 4, true);
    const body = off + 8;
    if (id === 'fmt ') {
      if (body + 16 > dv.byteLength) break;
      let format = dv.getUint16(body, true);
      if (format === WAVE_FORMAT_EXTENSIBLE && size >= 40 && body + 26 <= dv.byteLength) {
        format = dv.getUint16(body + 24, true); // first two bytes of the SubFormat GUID
      }
      fmt = {
        format,
        channels: dv.getUint16(body + 2, true),
        sampleRate: dv.getUint32(body + 4, true),
        blockAlign: dv.getUint16(body + 12, true),
        bitsPerSample: dv.getUint16(body + 14, true),
      };
    } else if (id === 'data') {
      if (!fmt) throw new Error('data chunk before fmt chunk');
      const dataBytes = Math.min(size, Math.max(0, total - body)); // tolerate truncated/streamed sizes
      const frames = fmt.blockAlign ? Math.floor(dataBytes / fmt.blockAlign) : 0;
      return { ...fmt, dataOffset: body, dataBytes, frames, duration: fmt.sampleRate ? frames / fmt.sampleRate : 0 };
    }
    off = body + size + (size & 1); // chunks are word aligned
  }
  throw new Error(fmt ? 'no data chunk found' : 'no fmt chunk found');
}

export function isPcm16(info) {
  return info.format === WAVE_FORMAT_PCM && info.bitsPerSample === 16;
}

export function describeFormat(info) {
  const kind = info.format === WAVE_FORMAT_PCM ? 'PCM'
    : info.format === WAVE_FORMAT_IEEE_FLOAT ? 'float' : `format 0x${info.format.toString(16)}`;
  return `${info.bitsPerSample}-bit ${kind}, ${info.channels} ch, ${info.sampleRate} Hz`;
}

/**
 * Encode Float32 channel data (-1..1) as a 16-bit PCM WAV file.
 * @param {Float32Array[]} channels
 * @param {number} sampleRate
 * @returns {ArrayBuffer}
 */
export function encodeWav16(channels, sampleRate) {
  const nCh = channels.length;
  const frames = channels[0].length;
  const blockAlign = nCh * 2;
  const dataBytes = frames * blockAlign;
  const ab = new ArrayBuffer(44 + dataBytes);
  const dv = new DataView(ab);
  const tag = (o, s) => { for (let i = 0; i < 4; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
  tag(0, 'RIFF'); dv.setUint32(4, 36 + dataBytes, true); tag(8, 'WAVE');
  tag(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, WAVE_FORMAT_PCM, true);
  dv.setUint16(22, nCh, true); dv.setUint32(24, sampleRate, true);
  dv.setUint32(28, sampleRate * blockAlign, true); dv.setUint16(32, blockAlign, true);
  dv.setUint16(34, 16, true);
  tag(36, 'data'); dv.setUint32(40, dataBytes, true);
  let o = 44;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < nCh; c++) {
      const s = Math.max(-1, Math.min(1, channels[c][i]));
      dv.setInt16(o, Math.round(s < 0 ? s * 0x8000 : s * 0x7fff), true);
      o += 2;
    }
  }
  return ab;
}

/**
 * Decode a 16-bit PCM WAV file into Float32 channel arrays (no Web Audio needed).
 * Handy for feeding the sampler directly: sampler_init([{ data: wav.channels, rootNote: 63 }], wav.sampleRate)
 * @param {ArrayBuffer|ArrayBufferView} input
 * @returns {{channels: Float32Array[], sampleRate: number}}
 */
export function decodeWav16(input) {
  const info = parseWavHeader(input);
  if (!isPcm16(info)) throw new Error(`expected 16-bit PCM WAV, got ${describeFormat(info)}`);
  const dv = ArrayBuffer.isView(input)
    ? new DataView(input.buffer, input.byteOffset, input.byteLength)
    : new DataView(input);
  const channels = Array.from({ length: info.channels }, () => new Float32Array(info.frames));
  let o = info.dataOffset;
  for (let i = 0; i < info.frames; i++) {
    for (let c = 0; c < info.channels; c++) { channels[c][i] = dv.getInt16(o, true) / 32768; o += 2; }
  }
  return { channels, sampleRate: info.sampleRate };
}
