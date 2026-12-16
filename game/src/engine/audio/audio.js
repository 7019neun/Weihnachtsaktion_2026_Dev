/* The game's audio interface. Game code talks only to gameAudio; what actually plays the sound is a backend.
   Until the wage audio engine (src/engine/wage) has loaded its manifest, the backend is a silent stand-in
   (NULL_BACKEND): every call is accepted and does nothing, the built-in synth makes all sounds. startWage()
   (wage-backend.js, called in main.js) then swaps in the engine — see docs/AUDIO-INTEGRATION.md.

   Rules: nothing in here may break the game (every backend call is guarded), and the game may call everything
   every frame (enterScene, setPaused and setEnabled only reach the backend when something changes). */

/**
 * The contract a backend fulfils. Scene ids, FX, stinger and layer names follow the audio delivery spec
 * (lowercase a-z 0-9 _; files ke_st_[scene]_layer_N.wav, ke_fx_[scene]_[name].wav, ke_stinger_[scene]_[name].wav).
 * @typedef {object} AudioBackend
 * @property {string} name
 * @property {(scene: string|null, opts?: object) => any} enterScene     make this scene's sounds current (null: silence)
 * @property {(name: string, opts?: object) => any} fx                  a one-shot of the current scene -> voice or null
 * @property {(name: string, opts?: object) => any} stinger             a win/lose jingle (ducks the music) -> voice or null
 * @property {(key: string, opts?: object) => any} [uiStinger]          a jingle of a sound-only scene by its file name ('mission_success'), over any scene -> voice or null
 * @property {(name: string, opts?: {rate?: number, volume?: number, tone?: number, fadeIn?: number}) => any} loop   a held loop of the current scene with live pitch -> handle or null
 * @property {(layers: Array<number|string>, opts?: object) => any} setLayers   the exact mix of soundtrack layers
 * @property {(layer: number|string, on: boolean, opts?: object) => any} setLayer
 * @property {(note: number|string, velocity?: number, opts?: {delay?: number}) => any} noteOn   the current scene's sampler (delay: seconds from now)
 * @property {(note: number|string) => any} noteOff
 * @property {() => any} allNotesOff
 * @property {(paused: boolean, kind?: 'menu'|'away') => any} setPaused  menu open ('menu'), phone held upright ('away')
 * @property {(enabled: boolean) => any} setEnabled                     the sound switch in the menu
 * @property {() => boolean} hasSampler                                  the current scene has a loaded sampler
 * @property {(level: number, fade?: number) => any} duckMusic          music bus x level (1 = back to normal)
 * @property {(scenes: string[]) => any} prefetch                       download these scenes' files in the background ('*' = all)
 * @property {(instrument: string, opts?: object) => Promise<any>} loadInstrument   a delivered sampler outside the scene (KE Studio)
 * @property {(instrument: string, note: number|string, velocity?: number, opts?: {delay?: number}) => any} playNote   -> voice or null
 * @property {(instrument: string) => any} unloadInstrument
 * @property {(scene: string) => Promise<any>} loadMidi                  load audio/midi/ke_midi_[scene].midi (parsed)
 * @property {(scene: string) => any} midi                              the parsed melody once loaded, else null
 * @property {(bus: string, value: number) => any} setVolume             'master' | 'music' | 'fx' | 'stinger' | 'sampler'
 * @property {(n?: number) => number[]} [musicBands]                    the music as it sounds now: n bands 40 Hz-8 kHz, 0..1 (band 0 = bass)
 * @property {() => ({ scene: string, position: number, duration: number }|null)} [music]  (Dec 16) the soundtrack playing now: its scene, where its loop is (s), how long the loop is (s); null: none
 */

import { TRANSITIONS } from '../../AudioSettings.js';

/** @type {AudioBackend} */
const NULL_BACKEND = {
  name: 'none',
  enterScene() {}, fx() { return null; }, fxFrom() { return null; }, loadFx() { return Promise.resolve(null); }, stinger() { return null; }, uiStinger() { return null; }, loop() { return null; }, setLayers() {}, setLayer() {},
  noteOn() { return null; }, noteOff() {}, allNotesOff() {}, hasSampler() { return false; }, duckMusic() {}, prefetch() {}, loadInstrument() { return Promise.resolve(null); }, playNote() { return null; }, unloadInstrument() {}, loadMidi() { return Promise.resolve(null); }, loadDialog() { return Promise.resolve(null); }, dialogDuration() { return null; }, playDialog() { return null; }, releaseDialog() {}, midi() { return null; }, setPaused() {}, setEnabled() {}, setVolume() {},
};

let backend = NULL_BACKEND;
const state = { scene: null, layers: null, paused: false, pauseKind: null, enabled: true };
const sameLayers = (a, b) => (a ? a.join() : '') === (b ? b.join() : '');
const warned = new Set();
function guard(what, fn, fallback) {
  try { return fn(); } catch (e) { if (!warned.has(what)) { warned.add(what); try { console.warn('[audio]', what, e); } catch (x) {} } return fallback; }
}

const gameAudio = {
  get backend() { return backend; },
  get scene() { return state.scene; },
  /** the soundtrack layers the game wants for the current scene (null: the soundtrack's default) */
  get layers() { return state.layers; },
  get paused() { return state.paused; },
  get pauseKind() { return state.pauseKind; },
  get enabled() { return state.enabled; },

  /** swap the backend; the new one is brought up to date (sound switch, pause, current scene) */
  setBackend(b) {
    backend = b || NULL_BACKEND;
    guard('setEnabled', () => backend.setEnabled(state.enabled));
    guard('setPaused', () => backend.setPaused(state.paused, state.pauseKind));
    if (state.scene) guard('enterScene', () => backend.enterScene(state.scene, { crossfade: 0, layers: state.layers || undefined }));
  },

  enterScene(scene, opts) {
    if (scene === state.scene) return;
    state.scene = scene; state.layers = (opts && opts.layers) || null;
    guard('enterScene', () => backend.enterScene(scene, opts));
  },
  setPaused(paused, kind) {
    paused = !!paused; kind = paused ? (kind || 'menu') : null;
    if (paused === state.paused && kind === state.pauseKind) return;
    state.paused = paused; state.pauseKind = kind; guard('setPaused', () => backend.setPaused(paused, kind));
  },
  setEnabled(enabled) { enabled = !!enabled; if (enabled === state.enabled) return; state.enabled = enabled; guard('setEnabled', () => backend.setEnabled(enabled)); },
  /** once per frame: the scene the game is in (and the layers it wants), whether (and why) it is paused, whether sound is on.
      A new scene starts with its layers; a change of layers within a scene fades in on the next bar. */
  sync({ scene, layers, paused, pauseKind, enabled }) {
    this.setEnabled(enabled);
    // leaving the menu into another scene (menu > Map, and back): switch the scene while the music is still paused,
    // then let it back in, so the old scene's music never comes up for a moment in between
    const unpausing = !paused && state.paused;
    if (!unpausing) this.setPaused(paused, pauseKind);
    if (scene !== undefined) {
      if (scene !== state.scene) this.enterScene(scene, layers ? { layers } : undefined);
      else if (layers && !sameLayers(layers, state.layers)) this.setLayers(layers, { fade: TRANSITIONS.layerFade, quantize: TRANSITIONS.layerQuantize });
    }
    if (unpausing) this.setPaused(paused, pauseKind);
  },

  fx(name, opts) { return guard('fx', () => backend.fx(name, opts), null); },
  /* FX of another delivered scene, whatever plays (the phone in the calls): loadFx(set) first, then fxFrom -> voice or null */
  loadFx(set) { return guard('loadFx', () => (backend.loadFx ? backend.loadFx(set) : null), null) || Promise.resolve(null); },
  fxFrom(set, name, opts) { return guard('fxFrom', () => (backend.fxFrom ? backend.fxFrom(set, name, opts) : null), null); },
  stinger(name, opts) { return guard('stinger', () => backend.stinger(name, opts), null); },
  /** a stinger that plays over any scene, by its file name: 'mission_success' = stinger/ke_stinger_mission_success.wav -> voice or null */
  uiStinger(key, opts) { return guard('uiStinger', () => (backend.uiStinger ? backend.uiStinger(key, opts) : null), null); },
  /* a held loop (the race engine): start once, then handle.set({ rate, volume, tone }) every frame; null while the scene
     is not loaded or without the engine (keep a synth fallback and try again later) */
  loop(name, opts) { return guard('loop', () => (backend.loop ? backend.loop(name, opts) : null), null); },
  setLayers(layers, opts) { state.layers = layers ? [...layers] : null; return guard('setLayers', () => backend.setLayers(layers, opts)); },
  setLayer(layer, on, opts) { return guard('setLayer', () => backend.setLayer(layer, on, opts)); },
  noteOn(note, velocity, opts) { return guard('noteOn', () => backend.noteOn(note, velocity, opts), null); },
  noteOff(note) { return guard('noteOff', () => backend.noteOff(note)); },
  allNotesOff() { return guard('allNotesOff', () => backend.allNotesOff()); },
  hasSampler() { return guard('hasSampler', () => !!(backend.hasSampler && backend.hasSampler()), false); },
  duckMusic(level, fade) { return guard('duckMusic', () => backend.duckMusic && backend.duckMusic(level, fade)); },
  prefetch(scenes) { return guard('prefetch', () => backend.prefetch && backend.prefetch(scenes)); },
  /* samplers that play whatever the scene is (the KE Studio's tracks): load first, then playNote (null = not loaded:
     keep a synth fallback). They stay loaded until unloadInstrument. */
  loadInstrument(name, opts) { return guard('loadInstrument', () => (backend.loadInstrument ? backend.loadInstrument(name, opts) : null), null) || Promise.resolve(null); },
  playNote(name, note, velocity, opts) { return guard('playNote', () => (backend.playNote ? backend.playNote(name, note, velocity, opts) : null), null); },
  unloadInstrument(name) { return guard('unloadInstrument', () => backend.unloadInstrument && backend.unloadInstrument(name)); },
  /* melodies from audio/midi/ke_midi_[scene].midi: load ahead, then read midi(scene) (null until loaded / without the
     engine: keep the built-in melody as the fallback) */
  /* recorded dialogue: loadDialog(key) first; playDialog -> { stop(fade), ended, duration } or null (not loaded) */
  loadDialog(key) { return guard('loadDialog', () => (backend.loadDialog ? backend.loadDialog(key) : null), null) || Promise.resolve(null); },
  dialogDuration(key) { return guard('dialogDuration', () => (backend.dialogDuration ? backend.dialogDuration(key) : null), null); },
  playDialog(key, opts) { return guard('playDialog', () => (backend.playDialog ? backend.playDialog(key, opts) : null), null); },
  releaseDialog(key) { return guard('releaseDialog', () => backend.releaseDialog && backend.releaseDialog(key)); },
  loadMidi(scene) { return guard('loadMidi', () => (backend.loadMidi ? backend.loadMidi(scene) : null), null) || Promise.resolve(null); },
  midi(scene) { return guard('midi', () => (backend.midi ? backend.midi(scene) : null), null); },
  setVolume(bus, value) { return guard('setVolume', () => backend.setVolume(bus, value)); },
  /** (Dec 15) the music as it sounds right now: n bands (40 Hz-8 kHz, 0..1, band 0 = the bass); null without the engine */
  musicBands(n) { return guard('musicBands', () => (backend.musicBands ? backend.musicBands(n) : null), null); },
  /** (Dec 16) the soundtrack playing now ({ scene, position, duration }, seconds) or null: for things that keep time with it (the credits' scroll) */
  music() { return guard('music', () => (backend.music ? backend.music() : null), null); },
};

export { gameAudio, NULL_BACKEND };
