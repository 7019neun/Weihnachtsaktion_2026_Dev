/**
 * A light MIDI interpreter: reads Standard MIDI Files (type 0 and 1) into a flat, time-sorted note list in seconds,
 * following the file's tempo changes. Only what melodies need: notes, velocities, tempo, time signature, track
 * names; controllers, pitch bend, program changes and SysEx are read past.
 *
 *   const song = parseMidi(arrayBuffer);
 *   song.notes   // [{ time, duration, note, velocity, channel, track }]  seconds, MIDI note numbers, velocity 1-127
 *   song.duration, song.bpm (first tempo), song.timeSignature, song.ppq, song.tracks (names)
 *
 * writeMidi(notes, { bpm }) does the opposite (type 0, one track): for tools and tests.
 * File naming in a delivery: ke_midi_[scene].midi in the midi/ folder.
 */

/** @typedef {{time: number, duration: number, note: number, velocity: number, channel: number, track: number}} MidiNote */

export class MidiFormatError extends Error {
  constructor(message) { super(`MIDI: ${message}`); this.name = 'MidiFormatError'; }
}

/**
 * @param {ArrayBuffer|Uint8Array} input
 * @returns {{format: number, ppq: number, bpm: number, timeSignature: [number, number], tracks: string[],
 *            notes: MidiNote[], duration: number}}
 */
export function parseMidi(input) {
  const b = input instanceof Uint8Array ? input : new Uint8Array(input);
  let p = 0;
  const need = (n) => { if (p + n > b.length) throw new MidiFormatError('file ends too early'); };
  const u32 = () => { need(4); const v = ((b[p] << 24) | (b[p + 1] << 16) | (b[p + 2] << 8) | b[p + 3]) >>> 0; p += 4; return v; };
  const u16 = () => { need(2); const v = (b[p] << 8) | b[p + 1]; p += 2; return v; };
  const tag = () => { need(4); const s = String.fromCharCode(b[p], b[p + 1], b[p + 2], b[p + 3]); p += 4; return s; };
  const vlq = () => { let v = 0; for (let i = 0; i < 4; i++) { need(1); const c = b[p++]; v = (v << 7) | (c & 0x7f); if (!(c & 0x80)) return v; } throw new MidiFormatError('bad variable-length number'); };

  // RIFF-wrapped MIDI (.rmi): skip to the MThd chunk
  if (b.length > 20 && String.fromCharCode(b[0], b[1], b[2], b[3]) === 'RIFF') {
    for (let i = 12; i + 4 < b.length; i++) if (b[i] === 0x4d && b[i + 1] === 0x54 && b[i + 2] === 0x68 && b[i + 3] === 0x64) { p = i; break; }
  }
  if (tag() !== 'MThd') throw new MidiFormatError('not a MIDI file (no MThd header)');
  const hlen = u32(); const hstart = p;
  const format = u16(), ntracks = u16(), division = u16();
  p = hstart + hlen;
  if (format > 1) throw new MidiFormatError(`format ${format} is not supported (only 0 and 1)`);
  if (division & 0x8000) throw new MidiFormatError('SMPTE time division is not supported');
  const ppq = division || 480;

  const tempos = [];   // { tick, uspq }
  const raw = [];      // { tick, on, note, velocity, channel, track }
  const names = [];
  let timeSignature = [4, 4];
  for (let t = 0; t < ntracks && p < b.length; t++) {
    const id = tag(), len = u32(), end = p + len;
    if (id !== 'MTrk') { p = end; t--; continue; }                  // unknown chunk: skip
    let tick = 0, status = 0;
    names[t] = '';
    while (p < end) {
      tick += vlq();
      need(1);
      let s = b[p];
      if (s & 0x80) { p++; if (s < 0xf0) status = s; } else s = status; // running status
      if (s === 0xff) {                                            // meta event
        need(1); const type = b[p++], l = vlq(); need(l);
        if (type === 0x51 && l === 3) tempos.push({ tick, uspq: (b[p] << 16) | (b[p + 1] << 8) | b[p + 2] });
        else if (type === 0x58 && l >= 2) timeSignature = [b[p], 2 ** b[p + 1]];
        else if (type === 0x03 && !names[t]) names[t] = new TextDecoder().decode(b.subarray(p, p + l));
        p += l;
        if (type === 0x2f) break;                                  // end of track
      } else if (s === 0xf0 || s === 0xf7) { const l = vlq(); need(l); p += l; } // SysEx
      else {
        if (!s) throw new MidiFormatError('data byte without a status');
        const kind = s & 0xf0, channel = s & 0x0f;
        const n1 = () => { need(1); return b[p++]; };
        if (kind === 0x90 || kind === 0x80) {
          const note = n1(), vel = n1();
          raw.push({ tick, on: kind === 0x90 && vel > 0, note, velocity: vel, channel, track: t });
        } else if (kind === 0xc0 || kind === 0xd0) n1();
        else { n1(); n1(); }                                         // A0 B0 E0: two data bytes
      }
    }
    p = end;
  }

  // ticks -> seconds through the tempo map (default 120 bpm)
  tempos.sort((a, c) => a.tick - c.tick);
  const map = [{ tick: 0, sec: 0, uspq: 500000 }];
  for (const tp of tempos) {
    const last = map[map.length - 1];
    const sec = last.sec + (tp.tick - last.tick) * last.uspq / 1e6 / ppq;
    if (tp.tick === last.tick) last.uspq = tp.uspq; else map.push({ tick: tp.tick, sec, uspq: tp.uspq });
  }
  const seconds = (tick) => {
    let m = map[0];
    for (const x of map) { if (x.tick > tick) break; m = x; }
    return m.sec + (tick - m.tick) * m.uspq / 1e6 / ppq;
  };

  // pair note-ons with their note-offs (first in, first out per channel + note)
  raw.sort((a, c) => a.tick - c.tick || (a.on === c.on ? 0 : a.on ? 1 : -1)); // offs before ons on the same tick
  const open = new Map(), notes = [];
  for (const e of raw) {
    const key = e.channel * 128 + e.note;
    if (e.on) {
      if (!open.has(key)) open.set(key, []);
      open.get(key).push(e);
    } else {
      const q = open.get(key); const on = q && q.shift();
      if (on) notes.push(mk(on, e.tick));
    }
  }
  const lastTick = raw.length ? raw[raw.length - 1].tick : 0;
  for (const q of open.values()) for (const on of q) notes.push(mk(on, Math.max(lastTick, on.tick + ppq))); // never released
  function mk(on, offTick) {
    const time = seconds(on.tick);
    return { time, duration: Math.max(0, seconds(offTick) - time), note: on.note, velocity: on.velocity, channel: on.channel, track: on.track };
  }
  notes.sort((a, c) => a.time - c.time || a.note - c.note);
  const duration = notes.reduce((m, n) => Math.max(m, n.time + n.duration), 0);
  return { format, ppq, bpm: 60e6 / (tempos.length ? tempos[0].uspq : 500000), timeSignature, tracks: names, notes, duration };
}

/**
 * Notes (seconds) -> a type-0 Standard MIDI File.
 * @param {{time: number, duration: number, note: number, velocity?: number, channel?: number}[]} notes
 * @param {{bpm?: number, ppq?: number, name?: string}} [o]
 * @returns {Uint8Array}
 */
export function writeMidi(notes, { bpm = 120, ppq = 480, name = '' } = {}) {
  const tps = ppq * bpm / 60;                                        // ticks per second
  const ev = [];
  for (const n of notes) {
    const ch = (n.channel || 0) & 15, on = Math.round(n.time * tps), off = Math.round((n.time + n.duration) * tps);
    ev.push({ tick: on, o: 1, bytes: [0x90 | ch, n.note & 127, Math.max(1, Math.min(127, n.velocity ?? 100))] });
    ev.push({ tick: Math.max(off, on + 1), o: 0, bytes: [0x80 | ch, n.note & 127, 64] });
  }
  ev.sort((a, c) => a.tick - c.tick || a.o - c.o);
  const out = [];
  const vlq = (v) => { const s = [v & 0x7f]; while ((v >>= 7)) s.unshift((v & 0x7f) | 0x80); out.push(...s); };
  if (name) { const t = new TextEncoder().encode(name); vlq(0); out.push(0xff, 0x03); vlq(t.length); out.push(...t); }
  const uspq = Math.round(60e6 / bpm);
  vlq(0); out.push(0xff, 0x51, 3, (uspq >> 16) & 255, (uspq >> 8) & 255, uspq & 255);
  vlq(0); out.push(0xff, 0x58, 4, 4, 2, 24, 8);
  let last = 0;
  for (const e of ev) { vlq(e.tick - last); last = e.tick; out.push(...e.bytes); }
  vlq(0); out.push(0xff, 0x2f, 0);
  const head = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, (ppq >> 8) & 255, ppq & 255];
  const len = out.length;
  return new Uint8Array([...head, 0x4d, 0x54, 0x72, 0x6b, (len >>> 24) & 255, (len >> 16) & 255, (len >> 8) & 255, len & 255, ...out]);
}
