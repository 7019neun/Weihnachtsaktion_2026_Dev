/* Speech sounds: while a character's line types out in the speech bubble, the "voice" sampler
   (assets/audio/sampler/ke_voice_sampler_*: 4 recordings, round robin) plays a short syllable for the letters that
   appear, like the voices in Animal Crossing. Only lines with a speaker (NPCs and the team), not the narrator.
   - every speaker has their own pitch (VOICES, else one picked from the name), letters vary it a little;
   - at most one syllable every GAP seconds (the text types 48 letters a second), the sampler is monophonic,
     so each syllable ends the one before;
   - speakers with their own sampler (VOICE.speakers): the cats, and Santa (ke_santavoice_sampler; his phone lines
     are "...", so he answers with little random replies while the bubble shows, its dots bouncing: voiceLine);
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
/* a line without words (Santa on the phone: "..."): the speaker answers with little random replies for as long as
   the bubble shows, phrases of a few syllables with a pause between them; some fall at the end like a statement,
   some rise like a question (VOICE.speakers[who].mumble in AudioSettings.js). Timers, so the next bubble stops it. */
let mumbleTimers = [], mumbling = false;
const rnd = ([a, b]) => a + Math.random() * (b - a);
const rndInt = ([a, b]) => a + Math.floor(Math.random() * (b - a + 1));
function stopMumble() { mumbleTimers.forEach(clearTimeout); mumbleTimers = []; mumbling = false; }
function startMumble(sp) {
  stopMumble(); mumbling = true;
  const M = sp.mumble;
  const phrase = () => {
    if (!mumbling) return;
    const n = rndInt(M.syllables), question = Math.random() < M.question;
    let t = 0;
    for (let i = 0; i < n; i++) {
      const k = n > 1 ? i / (n - 1) : 0;                              // 0 .. 1 through the phrase
      const contour = question ? (i === n - 1 ? M.rise : 0) : Math.round(M.fall * k);   // a question rises on its last syllable
      const note = sp.pitch + contour + Math.floor(Math.random() * (2 * sp.spread + 1)) - sp.spread;
      const vel = Math.round(rnd(M.velocity) * (i === 0 ? 1 : 0.92));
      mumbleTimers.push(setTimeout(() => gameAudio.playNote(sp.instrument, note, vel), t * 1000));
      t += rnd(M.gap);
    }
    mumbleTimers.push(setTimeout(phrase, (t + rnd(M.pause)) * 1000));
  };
  phrase();
}
/* a speaker's line without words, who answers with a mumble (Santa's "...") */
const isMumble = (who, text) => { const sp = who && SPEAKERS[who]; return !!(sp && sp.mumble && !/[\p{L}\p{N}]/u.test(text)); };
/* a bubble appears (dialog.js): a mumble line starts the replies, anything else stops them. true = a mumble line */
function voiceLine(who, text) {
  if (isMumble(who, text)) { startMumble(SPEAKERS[who]); return true; }
  stopMumble(); return false;
}
/* the dialogue closed */
function stopVoice() { stopMumble(); }
/* the letters from..to of a line just appeared (dialog.js, every frame) */
function voiceLetters(who, text, from, to) {
  if (!who || to <= from) return;
  const sp = SPEAKERS[who];
  const now = performance.now() / 1000;
  if (isMumble(who, text)) return;   // voiceLine plays those
  if (now - last < (sp ? sp.gap : GAP)) return;
  const ch = text.slice(from, to).replace(/[^\p{L}\p{N}]/gu, '');      // letters and digits, not spaces or punctuation
  if (!ch) return;
  const c = ch.charCodeAt(ch.length - 1);
  if (sp) { if (gameAudio.playNote(sp.instrument, sp.pitch + ((c % (2 * sp.spread + 1)) - sp.spread), sp.velocity)) last = now; return; }
  const note = pitchOf(who) + ((c % 5) - 2) + (/[AEIOUÄÖÜaeiouäöü]/.test(ch) ? 1 : 0);   // vowels a touch higher
  if (gameAudio.playNote(INSTRUMENT, note, VELOCITY)) last = now;
}

export { SPEAKERS, VOICES, isMumble, prepareVoice, stopVoice, voiceLetters, voiceLine };
