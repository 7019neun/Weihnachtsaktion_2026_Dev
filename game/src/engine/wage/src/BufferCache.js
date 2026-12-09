/**
 * WAGE Audio Engine
 * 
 * Copyright 2026 Nicolas Verspohl 
 * GNU License 
 */
import { parseWavHeader, isPcm16, describeFormat } from './wav.js';
import { decodeAudio, createLimiter } from './util.js';
import { AudioLoadError, AudioFormatError } from './errors.js';

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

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
      const queued = now();
      entry = { refs: 0, value: null, promise: this._limit(() => this._timed(url, queued)) };
      this.entries.set(url, entry);
      entry.promise.then((r) => { entry.value = r; }, () => { entry.failed = true; });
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

  /** Decoded audio held right now: files and bytes (32-bit float per sample and channel, as the browser keeps it). */
  stats() {
    let files = 0, bytes = 0, seconds = 0, pending = 0, failed = 0;
    for (const e of this.entries.values()) {
      const b = e.value && e.value.buffer;
      if (!b) { if (e.failed) failed++; else pending++; continue; }
      files++; bytes += b.length * b.numberOfChannels * 4; seconds += b.duration;
    }
    return { files, bytes, seconds, pending, failed };
  }

  /* _load with its timing, reported as a 'fileload' event: { url, format, ms (total), waitMs (queued behind other
     loads), fetchMs, decodeMs, bytes (downloaded), decodedBytes, prefetched } */
  async _timed(url, queued) {
    const t = { start: now(), fetchMs: 0, decodeMs: 0, bytes: 0, prefetched: false };
    const r = await this._load(url, t);
    const e = this.engine;
    if (e.hasListeners && e.hasListeners('fileload')) {
      const b = r.buffer;
      e.emit('fileload', { url, format: r.info && r.info.compressed ? r.info.format : 'wav', ms: now() - queued,
        waitMs: t.start - queued, fetchMs: t.fetchMs, decodeMs: t.decodeMs, bytes: t.bytes, prefetched: t.prefetched,
        decodedBytes: b ? b.length * b.numberOfChannels * 4 : 0, seconds: b ? b.duration : 0 });
    }
    return r;
  }

  /** The compressed delivery variants first (when the manifest has them), then the WAV. */
  async _load(url, t = {}) {
    const cands = this.engine._candidates(url);
    for (const c of cands) {
      if (c.ext === 'wav') return this._loadWav(url, t);
      try {
        let t0 = now();
        const r = await this.engine._fetchBytes(c.url);
        t.fetchMs = (t.fetchMs || 0) + now() - t0;
        if (!r.ok) continue;                                         // not deployed: try the next one
        t.bytes = r.data.byteLength; t.prefetched = !!r.prefetched;
        let buffer;
        t0 = now();
        try { buffer = await decodeAudio(this.engine.ctx, r.data); } catch (e) { this.engine._formatFailed(c.ext); continue; } finally { t.decodeMs = (t.decodeMs || 0) + now() - t0; }
        const m = c.meta;
        // the source WAV's numbers (checked at build time); the buffer itself may be longer (pad, codec padding)
        const info = { compressed: true, format: c.ext, url: c.url, sampleRate: m.sampleRate, channels: m.channels,
          bitsPerSample: 16, audioFormat: 1, frames: m.frames, duration: m.frames / m.sampleRate, pad: m.pad || 0,
          reduced: m.reducedFrom ? m.frames / m.reducedFrom : null };   // reducedLoops: the half variant (0.5)
        return { buffer, info };
      } catch (e) { /* network error: next candidate */ }
    }
    return this._loadWav(url, t);
  }

  async _loadWav(url, t = {}) {
    const { strictFormat } = this.engine.options;
    let res;
    const t0 = now();
    try {
      res = await this.engine._fetchBytes(url);
      t.fetchMs = (t.fetchMs || 0) + now() - t0;
    } catch (e) {
      throw new AudioLoadError(url, e.message || String(e));
    }
    if (!res.ok) throw new AudioLoadError(url, `HTTP ${res.status}`);
    const data = res.data;
    t.bytes = data.byteLength; t.prefetched = !!res.prefetched;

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

    const t1 = now();
    try {
      const buffer = await decodeAudio(this.engine.ctx, data);
      t.decodeMs = now() - t1;
      return { buffer, info };
    } catch (e) {
      throw new AudioLoadError(url, `decode failed (${e?.message || e})`);
    }
  }
}
