/* Speech sounds: while a character's line types out in the speech bubble, the "voice" sampler
   (assets/audio/sampler/ke_voice_sampler_*: 4 recordings, round robin) plays a short syllable for the letters that
   appear, like the voices in Animal Crossing. Only lines with a speaker (NPCs and the team), not the narrator.
   - every speaker has their own pitch (VOICES, else one picked from the name), letters vary it a little;
   - at most one syllable every GAP seconds (the text types 48 letters a second), the sampler is monophonic,
     so each syllable ends the one before;
   - without the audio engine or the sampler: silent, as before. */
import { gameAudio } from '../engine/audio/audio.js';
import { VOICE } from '../AudioSettings.js';

/* the settings (gap, velocity, pitches, the cats' own sampler): VOICE in src/AudioSettings.js */
const GAP = VOICE.gap, VELOCITY = VOICE.velocity, VOICES = VOICE.pitches, SPEAKERS = VOICE.speakers;
const CENTER = VOICE.center, SPREAD = VOICE.spread, INSTRUMENT = VOICE.instrument;
const VOICE_NOTES = Array.from({ length: 2 * (SPREAD + 3) + 1 }, (_, i) => CENTER - SPREAD - 3 + i);

const hash = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
const pitchOf = who => (VOICES[who] != null ? VOICES[who] : CENTER - SPREAD + (hash(who) % (2 * SPREAD + 1)));

function prepareVoice() {
  for (const s of Object.values(SPEAKERS)) gameAudio.loadInstrument(s.instrument, { warm: [s.pitch - s.spread - 1, s.pitch, s.pitch + s.spread + 1].flatMap(n => [n - 1, n, n + 1]) });
  return gameAudio.loadInstrument(INSTRUMENT, { warm: VOICE_NOTES });
}

let last = -1;
/* the letters from..to of a line just appeared (dialog.js, every frame) */
function voiceLetters(who, text, from, to) {
  if (!who || to <= from) return;
  const sp = SPEAKERS[who];
  const now = performance.now() / 1000;
  if (now - last < (sp ? sp.gap : GAP)) return;
  const ch = text.slice(from, to).replace(/[^\p{L}\p{N}]/gu, '');      // letters and digits, not spaces or punctuation
  if (!ch) return;
  const c = ch.charCodeAt(ch.length - 1);
  if (sp) { if (gameAudio.playNote(sp.instrument, sp.pitch + ((c % (2 * sp.spread + 1)) - sp.spread), sp.velocity)) last = now; return; }
  const note = pitchOf(who) + ((c % 5) - 2) + (/[AEIOUÄÖÜaeiouäöü]/.test(ch) ? 1 : 0);   // vowels a touch higher
  if (gameAudio.playNote(INSTRUMENT, note, VELOCITY)) last = now;
}

export { SPEAKERS, VOICES, prepareVoice, voiceLetters };
