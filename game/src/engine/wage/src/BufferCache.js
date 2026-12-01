import { parseWavHeader, isPcm16, describeFormat } from './wav.js';
import { decodeAudio, createLimiter } from './util.js';
import { AudioLoadError, AudioFormatError } from './errors.js';

/**
 * Reference-counted cache of decoded AudioBuffers, keyed by URL.
 * - Concurrent requests for the same URL share one fetch + decode.
 * - Files shared between scenes stay in memory across a scene change.
 * - A buffer is dropped once no scene references it.
 */
export class BufferCache {
  constructor(engine) {
    this.engine = engine;
    this.entries = new Map();
    this._limit = createLimiter(engine.options.loadConcurrency);
  }

  /** @returns {Promise<{buffer: AudioBuffer, info: object|null}>} */
  acquire(url) {
    let entry = this.entries.get(url);
    if (!entry) {
      entry = { refs: 0, promise: this._limit(() => this._load(url)) };
      this.entries.set(url, entry);
      // Don't keep failures cached; a later scene may retry.
      entry.promise.catch(() => { if (this.entries.get(url) === entry && entry.refs <= 0) this.entries.delete(url); });
    }
    entry.refs++;
    return entry.promise;
  }

  release(url) {
    const entry = this.entries.get(url);
    if (!entry) return;
    if (--entry.refs <= 0) this.entries.delete(url);
  }

  get size() { return this.entries.size; }

  /** The compressed delivery variants first (when the manifest has them), then the WAV. */
  async _load(url) {
    const cands = this.engine._candidates(url);
    for (const c of cands) {
      if (c.ext === 'wav') return this._loadWav(url);
      try {
        const r = await this.engine._fetchBytes(c.url);
        if (!r.ok) continue;                                         // not deployed: try the next one
        let buffer;
        try { buffer = await decodeAudio(this.engine.ctx, r.data); } catch (e) { this.engine._formatFailed(c.ext); continue; }
        const m = c.meta;
        // the source WAV's numbers (checked at build time); the buffer itself may be longer (pad, codec padding)
        const info = { compressed: true, format: c.ext, url: c.url, sampleRate: m.sampleRate, channels: m.channels,
          bitsPerSample: 16, audioFormat: 1, frames: m.frames, duration: m.frames / m.sampleRate, pad: m.pad || 0 };
        return { buffer, info };
      } catch (e) { /* network error: next candidate */ }
    }
    return this._loadWav(url);
  }

  async _loadWav(url) {
    const { strictFormat } = this.engine.options;
    let res;
    try {
      res = await this.engine._fetchBytes(url);
    } catch (e) {
      throw new AudioLoadError(url, e.message || String(e));
    }
    if (!res.ok) throw new AudioLoadError(url, `HTTP ${res.status}`);
    const data = res.data;

    // Header must be read before decoding: decodeAudioData detaches the ArrayBuffer.
    let info = null;
    try {
      info = parseWavHeader(data);
    } catch (e) {
      if (strictFormat) throw new AudioFormatError(url, e.message);
    }
    if (info && strictFormat && !isPcm16(info)) {
      throw new AudioFormatError(url, `expected 16-bit PCM WAV, got ${describeFormat(info)}`);
    }

    try {
      const buffer = await decodeAudio(this.engine.ctx, data);
      return { buffer, info };
    } catch (e) {
      throw new AudioLoadError(url, `decode failed (${e?.message || e})`);
    }
  }
}
