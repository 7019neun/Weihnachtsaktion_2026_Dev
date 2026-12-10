/* Recorded dialogue: the lines of the intro and outro calls spoken by their recordings
   (assets/audio/dialog/ke_dialog_[speaker]_[language]_[name].wav). Which line plays which recording, and the music's
   ducking while it plays: DIALOG in src/AudioSettings.js.
   - prepareDialog(scene) loads a scene's recordings in the current language (the cutscene calls it as it starts);
   - dialog.js plays a line's recording when its bubble appears (dialogLine) and stops it when the next one comes;
   - a line with a recording has no typed syllables, and the call's bubble stays until the recording has ended
     (recordedLength); without the engine, or before the file has loaded, the line works as before. */
import { gameAudio } from '../engine/audio/audio.js';
import { lang } from '../engine/i18n.js';
import { SCENES } from '../data/dialogue.js';
import { DIALOG } from '../AudioSettings.js';

const sceneOf = lines => Object.keys(DIALOG.lines).find(k => SCENES[k] === lines) || null;
const perLang = v => (v != null && typeof v === 'object' ? v[lang] : v);

/* the recording of line i of these lines: { key, from, to } (in the current language), or null */
function specFor(lines, i) {
  const k = sceneOf(lines), r = k && DIALOG.lines[k][i];
  if (!r) return null;
  const o = typeof r === 'string' ? { clip: r } : r;
  return { key: o.clip.replace('{lang}', lang), from: perLang(o.from) || 0, to: perLang(o.to) };
}

/* load every recording of a scene (intro / outro) in the current language */
function prepareDialog(scene) {
  const L = DIALOG.lines[scene], lines = SCENES[scene]; if (!L || !lines) return;
  for (const i of Object.keys(L)) { const s = specFor(lines, +i); if (s) gameAudio.loadDialog(s.key); }
}

/* seconds the recording of line i lasts, or null (no recording, or not loaded yet) */
function recordedLength(lines, i) {
  const s = specFor(lines, i); if (!s) return null;
  const d = gameAudio.dialogDuration(s.key); if (d == null) return null;
  return Math.max(0, (s.to != null ? Math.min(s.to, d) : d) - s.from);
}

let playing = null;
function stopDialog(fade = DIALOG.stopFade) { if (playing) { try { playing.stop(fade); } catch (e) {} playing = null; } }
/* a bubble appears: its recording plays (any line before it stops). true = a recording plays */
function dialogLine(lines, i) {
  stopDialog();
  const s = specFor(lines, i); if (!s) return false;
  playing = gameAudio.playDialog(s.key, { from: s.from, to: s.to, volume: DIALOG.volume, duck: DIALOG.duck, duckFade: DIALOG.duckFade, restoreFade: DIALOG.restoreFade });
  return !!playing;
}

export { dialogLine, prepareDialog, recordedLength, stopDialog };
