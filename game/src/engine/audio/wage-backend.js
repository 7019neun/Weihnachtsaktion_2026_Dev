/* The wage audio engine (src/engine/wage) as the backend of gameAudio (contract: AudioBackend in audio.js).

   startWage() creates the engine on the game's one AudioContext, routes the built-in synth through it (its own
   "synth" bus, so the engine's master volume and limiter apply to the old sounds too), loads assets/audio's
   manifest (dist/audio/manifest.json) and only then swaps gameAudio's silent backend for this one. Without a
   manifest (file://, nothing delivered yet) the game keeps running exactly as before.

   Scenes: the game asks for an audio scene every frame (game/audio.js). A scene that sound design has delivered is
   entered (crossfade); any other id fades the music out. The developer menu can override the scene (dev.setOverride)
   to audition any delivered soundtrack anywhere in the game.

   Pause: 'menu' turns only the music down (UI chimes of the synth stay audible), 'away' (phone held upright)
   suspends the whole context. Volumes: one value per bus (mixer in the developer menu), applied on top of the
   sound switch (master) and the menu pause (music). */
import { AudioEngine } from '@wage';
import { acx, setSynthTarget, setUiTarget } from './context.js';
import { gameAudio } from './audio.js';
import { ENGINE_OPTIONS, HUMANIZE, LEVELS, MENU_AUDIO, TRANSITIONS, ambienceLevel, busLevel, fxLevel, loopLevel } from '../../AudioSettings.js';
import { VOL, onPlayerVolume } from './volume.js';
import { perfEvent, setAudioProbe } from '../perf.js';

const BUSES = ['master', 'music', 'ambience', 'fx', 'stinger', 'sampler', 'dialog', 'synth', 'ui'];
const PLAYER_SOUND = ['ambience', 'fx', 'stinger', 'sampler', 'dialog'];   // (synth and ui: their own gain in context.js does it) // the Sounds slider (the synth: engine/audio/context.js)
const clamp01 = v => Math.min(1, Math.max(0, Number(v) || 0));

/* experimental (developer menu > Audio): half-length soundtrack and atmosphere loops for phones short on memory.
   Read once at start (the engine decodes what it loads with it); the developer menu sets it and reloads. #halfloops too. */
const HALF_KEY = 'fp-halfloops';
function halfLoops() {
  try { if (/(^|[#&])halfloops\b/.test(location.hash)) return true; return localStorage.getItem(HALF_KEY) === '1'; } catch (e) { return false; }
}
function setHalfLoops(on) { try { localStorage.setItem(HALF_KEY, on ? '1' : '0'); } catch (e) {} }

/** status of the engine for the developer menu: 'off' | 'loading' | 'on' | 'failed' */
const wageStatus = { state: 'off', note: '' };

/**
 * @param {AudioEngine} audio      an engine with its manifest loaded
 * @param {{synthBus?: GainNode}} [o]  the node the built-in synth plays into (the "synth" bus of the mixer)
 */
function createWageBackend(audio, { synthBus = null, uiBus = null } = {}) {
  const mix = Object.fromEntries(BUSES.map(b => [b, busLevel(b)]));   // start levels: src/AudioSettings.js
  // each scene's atmosphere at its level (AudioSettings.js AMBIENCE), before the scene first plays
  for (const [id, sc] of Object.entries((audio.manifest && audio.manifest.scenes) || {})) {
    if (sc.ambience) sc.ambience = { ...(typeof sc.ambience === 'object' ? sc.ambience : {}), volume: ambienceLevel(id) };
  }
  let enabled = true, menuPaused = false, menuFiltered = false, awayPaused = false, musicDuck = 1;
  let anl = null, anlBuf = null; // (Dec 15) musicBands' analyser
  let requested = null, override = null, playing = null, loading = null, prefetchWish = null, loadingSince = 0, lastSceneLoad = null;
  const listeners = new Set();
  const notify = () => { for (const fn of listeners) { try { fn(); } catch (e) {} } };

  const delivered = id => !!(id && audio.manifest && audio.manifest.scenes && audio.manifest.scenes[id]);
  /* the scene the game should hear: the one being entered or playing (it may still be loading) */
  const scene = () => (playing && audio.scenes.get(playing)) || audio.activeScene || null;

  /* Bug fixed: mix.master min was set to 0.1f */
  function applyBus(bus, fade = TRANSITIONS.busFade) {
    let v = bus === 'master' ? (enabled ? mix.master : 0.0) : bus === 'music' ? (menuPaused ? 0 : mix.music * musicDuck)
      : bus === 'ambience' ? (menuPaused ? 0 : mix.ambience) : mix[bus];            // the menu silences music and atmospheres
    // the player's sliders (menu > Settings > Sound): Music = the music bus, Sounds = the rest (the synth's own gain does that one)
    if (bus === 'music') v *= VOL.music; else if (PLAYER_SOUND.includes(bus)) v *= VOL.sound;
    if (bus === 'synth' || bus === 'ui') { const n = bus === 'ui' ? uiBus : synthBus; if (n) n.gain.setTargetAtTime(v, audio.ctx.currentTime, Math.max(fade, 0.001) / 3); }
    else audio.setVolume(bus, v, { fade });
  }

  /* the game's own layer wishes apply only to the scene it asked for, never to one forced in the developer menu */
  const forced = () => !!override && override !== requested;

  /* A scene change while the menu has the music turned down (or just after it closed: Menu > Map) must not bring the
     old scene back for the moment the new one takes to load. So the old scene stops quietly right away, and the new
     one fades in when it is ready, instead of the usual crossfade from the old one. */
  let unduckedAt = -1e9;
  const QUIET_AFTER_MENU = TRANSITIONS.quietAfterMenuMs;         // ms after the menu closed
  /* (Dec 15) a detour through the map (TRANSITIONS.resumeAcross): the scene behind it stops at the exact sample and starts
     there again on the way back. resume = { scene, cue: { sample, seconds, sampleRate }, via } */
  let resume = null;
  function resumeFor(id) {
    const prev = audio.activeScene, detour = TRANSITIONS.resumeAcross || [];
    let offset;
    if (resume && resume.scene === id && detour.includes(playing)) offset = resume.cue;     // back from the detour
    if (prev && detour.includes(id) && !detour.includes(prev.name) && prev.soundtrack.playing) {
      resume = { scene: prev.name, cue: prev.soundtrack.cue, via: id };                     // into the detour: remember
      perfEvent('audio-resume', prev.name, null, { stoppedAt: resume.cue });
    } else if (!detour.includes(id)) resume = null;                                         // anywhere else: forget it
    return offset;
  }
  function sync(opts = {}) {
    const id = override || requested;
    if (id === playing) return;
    const offset = resumeFor(id);
    playing = id;
    const fade = opts.crossfade != null ? opts.crossfade : TRANSITIONS.sceneCrossfade;
    if (menuPaused || performance.now() - unduckedAt < QUIET_AFTER_MENU) {
      const s = audio.activeScene;
      if (s && s.name !== id) s.stop({ fade: TRANSITIONS.quietCut });   // silent anyway: cut it before the music bus comes back up
    }
    if (delivered(id)) {
      loading = id; loadingSince = performance.now();
      const t0 = loadingSince, cached = !!audio.scenes.get(id);
      audio.enter(id, { crossfade: fade, layers: id === requested ? opts.layers : undefined, offset })
        .catch(e => { try { console.warn('[audio] scene', id, e); } catch (x) {} })
        .then(() => {
          lastSceneLoad = perfEvent('audio-scene', id, performance.now() - t0, { cached, files: audio.sceneFiles(id).length });
          if (loading === id) loading = null; notify(); runPrefetch();
        });
    } else {
      const s = audio.activeScene;            // no delivery for this id: let the current music fade out
      if (s) { s.stop({ fade }); audio.unload(s, { stop: false }); }
      loading = null;
    }
    notify();
  }

  /* instruments: a delivered sampler as its own engine scene without music ('instrument_<name>'), so it plays
     whatever scene the game is in and survives scene changes (the active scene's own sampler does not) */
  const instruments = new Map();
  const instScene = name => 'instrument_' + name;
  /* opts: sampler options over the description's (e.g. range); opts.warm: notes to resample right after loading
     (otherwise each note is resampled on its first use; all notes of a wide range would cost a lot of memory) */
  function loadInstrument(name, { warm, ...opts } = {}) {
    if (!(audio.manifest && audio.manifest.samplers && audio.manifest.samplers[name])) return Promise.resolve(null);
    let p = instruments.get(name);
    if (!p) {
      const t0 = performance.now();
      p = audio.preload({ name: instScene(name), layers: [], fx: [], stingers: [], sampler: { instrument: name, ...opts } })
        .then(s => { perfEvent('audio-instrument', name, performance.now() - t0, { ok: s.sampler.ready }); return s.sampler.ready ? s : null; })
        .catch(e => { instruments.delete(name); try { console.warn('[audio] instrument', name, e && e.message); } catch (x) {} return null; });
      instruments.set(name, p);
    }
    if (warm && warm.length) p.then(s => { if (s) { try { s.sampler.sampler.prerender([...new Set(warm)]); } catch (e) {} } });
    return p;
  }

  /* melodies (audio/midi/ke_midi_[scene].midi): parsed once, then readable synchronously */
  const melodies = new Map();
  function loadMidi(name) {
    if (melodies.has(name)) return Promise.resolve(melodies.get(name));
    const t0 = performance.now();
    return audio.loadMidi(name).then(m => {
      if (m && !melodies.has(name)) perfEvent('audio-midi', name, performance.now() - t0, { notes: m.notes.length });
      if (m) melodies.set(name, m); return m;
    });
  }

  /* background downloads wait until the scene that is loading is done, so they never slow it down */
  function runPrefetch() {
    if (loading || !prefetchWish) return;
    const all = Object.keys((audio.manifest && audio.manifest.scenes) || {});
    const list = [...new Set(prefetchWish.flatMap(n => n === '*' ? all : [n]))].filter(delivered);
    prefetchWish = null;
    audio.prefetch(list).catch(() => {});
  }

  /* sound-only scenes: a delivered scene with stingers and nothing else (no soundtrack, FX, atmosphere or sampler) holds
     jingles that play over whatever scene is on, like the instruments above. stinger/ke_stinger_mission_success.wav is
     read as scene 'mission', sound 'success' (tools/ke-audio-check.mjs); the game asks for it by the file's name,
     'mission_success' (the quest finisher, game/ui/finisher.js). Each one is loaded once, in the background. */
  const uiStingers = new Map();   // 'mission_success' -> { scene: Scene | null, name: 'success' }
  for (const [id, sc] of Object.entries((audio.manifest && audio.manifest.scenes) || {})) {
    const only = sc && sc.stingers && sc.stingers.length && !(sc.layers && sc.layers.length) && !(sc.fx && sc.fx.length) && !sc.ambience && !sc.sampler && !(sc.loops && sc.loops.length);
    if (!only) continue;
    const entries = sc.stingers.map(n => { const e = { scene: null, name: n }; uiStingers.set(id + '_' + n, e); return e; });
    audio.preload(id).then(s => { for (const e of entries) e.scene = s; })
      .catch(e => { try { console.warn('[audio] stinger scene', id, e && e.message); } catch (x) {} });
  }

  /** @type {import('./audio.js').AudioBackend & {dev: object}} */
  const backend = {
    name: 'wage',
    enterScene(id, opts) { requested = id || null; sync(opts); },
    // fx, stingers and the sampler come from the scene that plays (a forced one too); layers only from the game's own
    fx(name, opts) {
      const s = scene(); if (!s) return null;
      const o = { ...(opts || {}) }; o.volume = (o.volume != null ? o.volume : 1) * fxLevel(s.name, name);   // AudioSettings.js FX
      return s.fx.play(name, o);
    },
    stinger(name, opts) { const s = scene(); return s ? s.stingers.play(name, opts) : null; },
    /* FX of a delivered scene that is not the one playing (the phone's ring, pickup, dial, hangup in the intro and outro
       calls: fx/ke_fx_phone_*.wav): loadFx(set) loads only that scene's FX, without its music; fxFrom plays one */
    loadFx(set) {
      const def = audio.manifest && audio.manifest.scenes && audio.manifest.scenes[set];
      if (!def || !(def.fx && def.fx.length)) return Promise.resolve(null);
      const s = audio.scenes.get(set);
      if (s) return s.load();
      const t0 = performance.now();
      return audio.preload({ name: set, layers: [], fx: def.fx, stingers: [] })
        .then(sc => { perfEvent('audio-fx', set, performance.now() - t0, { fx: def.fx.length }); return sc; })
        .catch(e => { try { console.warn('[audio] fx', set, e && e.message); } catch (x) {} return null; });
    },
    fxFrom(set, name, opts) {
      const s = audio.scenes.get(set); if (!s || !s.fx.has(name)) return null;
      const o = { ...(opts || {}) }; o.volume = (o.volume != null ? o.volume : 1) * fxLevel(set, name);
      return s.fx.play(name, o);
    },
    /* a stinger of a sound-only scene (above) by its file name ('mission_success') -> voice, or null while it is not
       loaded (the caller plays a synth fallback) */
    uiStinger(key, opts) { const e = uiStingers.get(key); return e && e.scene && e.scene.state === 'ready' ? e.scene.stingers.play(e.name, opts) : null; },
    /* a held loop of the scene that plays (loop/ke_loop_[scene]_[name].wav) -> handle { set({rate, volume, tone}, glide),
       setPitch(semitones, glide), stop({fade}), playing } or null while it is not loaded. Its level (AudioSettings.js LOOPS)
       applies to every volume; the menu silences the scene's loops like the music. */
    loop(name, opts) {
      const s = scene(); if (!s || !s.loops || !s.loops.has(name)) return null;
      const lv = () => loopLevel(s.name, name);
      const o = { ...(opts || {}) }; o.volume = (o.volume != null ? o.volume : 1) * lv();
      s.loops.setLevel(menuPaused ? 0 : 1, 0);
      const v = s.loops.start(name, o); if (!v) return null;
      let vol = opts && opts.volume != null ? opts.volume : 1;
      return {
        voice: v,
        get playing() { return !v.stopped; },
        set(p = {}, glide) { if (p.volume != null) vol = p.volume; v.set({ ...p, volume: vol * lv() }, glide); },
        setPitch(semitones, glide) { v.setPitch(semitones, glide); },
        stop(o2) { v.stop(o2); },
      };
    },
    setLayers(layers, opts) { const s = scene(); if (s && !forced()) s.soundtrack.setLayers(layers, opts); notify(); },
    setLayer(layer, on, opts) { const s = scene(); if (s && !forced()) s.soundtrack.setLayer(layer, on, opts); notify(); },
    noteOn(note, velocity, opts) {
      const s = scene(); if (!s) return null;
      const when = opts && opts.delay ? audio.ctx.currentTime + opts.delay : undefined;
      return s.sampler.noteOn(note, velocity, when);
    },
    noteOff(note) { const s = scene(); if (s) s.sampler.noteOff(note); },
    loadInstrument,
    loadMidi,
    /* recorded dialogue (dialog/ke_dialog_[key].wav): load first, then play (engine: loadDialog / playDialog) */
    loadDialog(key) { return audio.loadDialog(key); },
    dialogDuration(key) { return audio.dialogDuration(key); },
    playDialog(key, opts) { return audio.playDialog(key, opts); },
    releaseDialog(key) { audio.releaseDialog(key); },
    midi(name) { return melodies.get(name) || null; },
    playNote(name, note, velocity, opts) {
      const s = audio.scenes.get(instScene(name));
      if (!s || !s.sampler.ready) return null;
      const when = opts && opts.delay ? audio.ctx.currentTime + opts.delay : undefined;
      const H = HUMANIZE[name];                                   // AudioSettings.js: a little pitch and level per note
      if (H && H.velocity) velocity = Math.max(1, Math.min(127, Math.round((velocity == null ? 100 : velocity) + (Math.random() * 2 - 1) * H.velocity)));
      const v = s.sampler.noteOn(note, velocity, when);
      if (v && H && H.cents) { try { v.src.playbackRate.value = 2 ** ((Math.random() * 2 - 1) * H.cents / 1200); } catch (e) {} }
      return v;
    },
    unloadInstrument(name) { if (!instruments.delete(name)) return; const s = audio.scenes.get(instScene(name)); if (s) { s.sampler.allNotesOff(); audio.unload(s); } },
    /** download the files of these scenes (most likely next first; '*' = every delivered scene) without decoding */
    prefetch(scenes) { prefetchWish = [].concat(scenes || []); runPrefetch(); },
    /* does the scene that plays have a loaded sampler? */
    hasSampler() { const s = scene(), sm = s && s.sampler && s.sampler.sampler; try { return !!(sm && sm.describe().length); } catch (e) { return false; } },
    /* the music bus times level (1 = no ducking), on top of the mixer and the menu pause */
    duckMusic(level, fade = 0.3) { musicDuck = clamp01(level); applyBus('music', fade); notify(); },
    /* (Dec 15) what the music sounds like right now, for things that move with it (the studio's speakers and screens): n bands,
       log-spaced from 40 Hz to 8 kHz, each 0..1 (band 0: the bass, the kick). An analyser tapped off the music bus, made on the
       first call; it only listens. */
    musicBands(n = 8) {
      if (!anl) { anl = audio.ctx.createAnalyser(); anl.fftSize = 1024; anl.smoothingTimeConstant = 0.3; anl.minDecibels = -85; anl.maxDecibels = -5; /* a wide range: loud bass doesn't clip, the kick stands out */ audio.buses.music.connect(anl); anlBuf = new Uint8Array(anl.frequencyBinCount); }
      anl.getByteFrequencyData(anlBuf);
      const hz = audio.ctx.sampleRate / anl.fftSize, out = new Array(n);
      for (let i = 0; i < n; i++) {
        const f0 = 40 * Math.pow(200, i / n), f1 = 40 * Math.pow(200, (i + 1) / n);
        const b0 = Math.max(1, Math.floor(f0 / hz)), b1 = Math.max(b0 + 1, Math.ceil(f1 / hz)); let s = 0;
        for (let b = b0; b < b1 && b < anlBuf.length; b++) s += anlBuf[b];
        out[i] = s / (b1 - b0) / 255;
      }
      return out;
    },
    /* (Dec 16) the soundtrack playing now: its scene, where its loop is and how long the loop is (seconds); null while none plays */
    music() { const s = scene(), t = s && s.soundtrack; return t && t.playing && t.duration ? { scene: s.name, position: t.position, duration: t.duration } : null; },
    allNotesOff() { const s = scene(); if (s) s.sampler.allNotesOff(); },
    /* kind: 'away' (phone upright: everything suspended), 'menu' (the pause menu: MENU_AUDIO, the band filter by
       default), 'studio' (the KE Studio computer: music and atmospheres duck, its instruments play clearly) */
    setPaused(paused, kind) {
      const away = !!paused && kind === 'away';
      const filter = !!paused && kind === 'menu' && MENU_AUDIO.mode === 'filter';
      const menu = !!paused && !away && !filter;            // "silenced": music, atmospheres and loops down
      if (away !== awayPaused) { awayPaused = away; if (away) audio.pause(); else audio.resume(); }
      if (filter !== menuFiltered) {
        menuFiltered = filter;
        const M = MENU_AUDIO;
        audio.setGameFilter(filter, { centerHz: M.centerHz, octaves: M.octaves, resonance: M.resonance, level: M.level, time: filter ? M.closeTime : M.openTime });
      }
      if (menu !== menuPaused) {
        menuPaused = menu; if (!menu) unduckedAt = performance.now(); applyBus('music', TRANSITIONS.menuFade); applyBus('ambience', TRANSITIONS.menuFade);
        const s = scene(); if (s && s.loops) s.loops.setLevel(menu ? 0 : 1, TRANSITIONS.menuFade);   // held loops (the race engine) too
      }
      notify();
    },
    setEnabled(on) { enabled = !!on; applyBus('master', TRANSITIONS.soundSwitchFade); notify(); },
    setVolume(bus, value) { if (!(bus in mix)) return; mix[bus] = clamp01(value); applyBus(bus); notify(); },

    /* for the developer menu (src/debug/audio-dev.js) */
    dev: {
      audio,
      buses: BUSES,
      get mix() { return { ...mix }; },
      get requested() { return requested; },
      get override() { return override; },
      get playing() { return playing; },
      get loading() { return loading; },
      /** ms since the scene that is loading started loading (0 = nothing loading) */
      get loadingFor() { return loading ? performance.now() - loadingSince : 0; },
      get prefetched() { return audio.prefetched; },
      get formats() { return audio.deliveryFormats; },
      get instruments() { return [...instruments.keys()]; },
      get melodies() { return [...melodies.keys()]; },
      get menuPaused() { return menuPaused; },
      get menuFiltered() { return menuFiltered; },
      get musicDuck() { return musicDuck; },
      get delivered() { return Object.keys((audio.manifest && audio.manifest.scenes) || {}).sort(); },
      isDelivered: delivered,
      scene,
      /** play this delivered scene whatever the game asks for (null: follow the game again) */
      setOverride(id) {
        override = id && delivered(id) ? id : null;
        sync({ crossfade: TRANSITIONS.devOverrideCrossfade, layers: gameAudio.layers || undefined });   // back to following: the game's current layers
        notify();
      },
      resetMix() { for (const b of BUSES) { mix[b] = busLevel(b); applyBus(b); } notify(); },
      /* per-scene levels (AudioSettings.js), changed live from the developer menu */
      levels: LEVELS,
      setAmbienceLevel(id, v) {
        LEVELS.AMBIENCE[id] = v;
        const sc = audio.manifest && audio.manifest.scenes && audio.manifest.scenes[id];
        if (sc && sc.ambience) sc.ambience.volume = v;
        const s = audio.scenes.get(id); if (s && s.ambience) s.ambience.setVolume(v, 0.1);
        notify();
      },
      setFxLevel(id, name, v) { (LEVELS.FX[id] || (LEVELS.FX[id] = {}))[name] = v; notify(); },
      setLoopLevel(id, name, v) { (LEVELS.LOOPS[id] || (LEVELS.LOOPS[id] = {}))[name] = v; notify(); },   // applies with the loop's next set() (the race: every frame)
      /* the current levels as AudioSettings.js tables, to paste */
      levelsText() {
        const bus = Object.fromEntries(BUSES.filter(b => mix[b] !== 1).map(b => [b, Math.round(mix[b] * 100) / 100]));
        const r = o => JSON.stringify(o, (k, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)).replace(/"(\w+)":/g, '$1: ').replace(/"/g, "'").replace(/,(?=\w)/g, ', ');
        return `const BUSES = ${r(bus)};\nconst AMBIENCE = ${r(LEVELS.AMBIENCE)};\nconst FX = ${r(LEVELS.FX)};\nconst LOOPS = ${r(LEVELS.LOOPS)};`;
      },
      subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    },
  };
  for (const b of BUSES) applyBus(b, 0);
  /* metrics for the performance monitor (src/debug/perf-monitor.js) */
  setAudioProbe(() => {
    const ctx = audio.ctx, v = { fx: 0, stinger: 0, sampler: 0, loops: 0 };
    for (const s of audio.scenes.values()) {
      v.fx += s.fx.voices.length; v.stinger += s.stingers.voices.length;
      const sm = s.sampler && s.sampler.sampler; if (sm && sm.voices) v.sampler += sm.voices.length;
      if (s.loops) for (const n of s.loops.names) if (s.loops.get(n)) v.loops++;
    }
    v.total = v.fx + v.stinger + v.sampler + v.loops;
    const ms = x => (x == null ? null : Math.round(x * 10000) / 10);
    const playout = ctx.playoutStats ? (({ fallbackFramesEvents, fallbackFramesDuration, totalFramesDuration, averageLatency, maximumLatency }) =>
      ({ fallbackFramesEvents, fallbackFramesDuration, totalFramesDuration, averageLatency, maximumLatency }))(ctx.playoutStats) : null;
    return {
      engine: wageStatus.state, state: ctx.state, sampleRate: ctx.sampleRate, currentTime: Math.round(ctx.currentTime * 10) / 10,
      baseLatencyMs: ms(ctx.baseLatency), outputLatencyMs: ms(ctx.outputLatency), playout,
      scene: playing, requested, override, loading, loadingForMs: loading ? Math.round(performance.now() - loadingSince) : 0,
      lastSceneLoad: lastSceneLoad && { name: lastSceneLoad.name, ms: lastSceneLoad.ms, cached: lastSceneLoad.cached },
      scenesLoaded: [...audio.scenes.keys()], decoded: audio.cache.stats ? audio.cache.stats() : { files: audio.cache.size, bytes: 0 },
      prefetched: audio.prefetched, format: (audio.deliveryFormats || [])[0] || 'wav',
      voices: v, instruments: [...instruments.keys()], melodies: [...melodies.keys()],
      mix: { ...mix }, menuPaused, menuFiltered, musicDuck, resume,
      halfLoops: !!audio.options.reducedLoops,
      halfVariants: Object.values((audio.manifest && audio.manifest.delivery && audio.manifest.delivery.files) || {}).filter(f => f.half).length,
    };
  });
  onPlayerVolume(k => { if (k === 'music') applyBus('music', 0.05); else PLAYER_SOUND.forEach(b => applyBus(b, 0.05)); });
  return backend;
}

/**
 * Start the audio engine and make it gameAudio's backend once its manifest is loaded.
 * @param {{baseUrl?: string}} [o]  where the build put assets/audio (dist/audio/)
 */
function startWage({ baseUrl = 'audio/' } = {}) {
  if (typeof location !== 'undefined' && location.protocol === 'file:') {
    wageStatus.state = 'off'; wageStatus.note = 'file:// (the engine needs http: npm run dev)';
    return null;
  }
  wageStatus.state = 'loading'; wageStatus.note = baseUrl + 'manifest.json';
  // the manifest first: without one, no engine is created and the game sounds exactly as before
  // no-cache: always ask the server (304 if unchanged). Hosts that cache everything for a while (GitHub Pages: 10 min)
  // could otherwise hand out an old manifest that names audio files a new deploy has replaced.
  const t0 = performance.now();
  return fetch(baseUrl + 'manifest.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(manifest => {
    perfEvent('audio', 'manifest', performance.now() - t0, { scenes: Object.keys(manifest.scenes || {}).length });
    const ctx = acx();
    if (!ctx) throw new Error('no Web Audio');
    const audio = new AudioEngine({ ...ENGINE_OPTIONS, context: ctx, baseUrl, ignoreMuteSwitch: true, reducedLoops: halfLoops() });   // AudioSettings.js
    audio.setManifest(manifest);
    audio.on('error', ({ scene, error }) => { perfEvent('audio-error', scene ? scene.name : '', null, { error: error && error.message }); try { console.warn('[audio]', scene ? scene.name : '', error && error.message); } catch (x) {} });
    // every decoded file: download + decode time (performance monitor)
    audio.on('fileload', e => perfEvent('audio-file', e.url.split('/').pop(), e.ms, { format: e.format, waitMs: Math.round(e.waitMs), fetchMs: Math.round(e.fetchMs), decodeMs: Math.round(e.decodeMs), kB: Math.round(e.bytes / 1024), decodedKB: Math.round(e.decodedBytes / 1024), prefetched: e.prefetched }));
    audio.on('formatfallback', e => perfEvent('audio', 'format fallback', null, e));
    const synthBus = ctx.createGain();
    synthBus.connect(audio.buses.game);
    setSynthTarget(synthBus);                      // the old synth through the engine: the game bus (menu filter), master, limiter, pause
    const uiBus = ctx.createGain();
    uiBus.connect(audio.buses.master);
    setUiTarget(uiBus);                            // UI sounds: past the game bus, so the menu filter never touches them
    gameAudio.setBackend(createWageBackend(audio, { synthBus, uiBus }));
    wageStatus.state = 'on'; wageStatus.note = `${Object.keys(manifest.scenes).length} scenes`;
    perfEvent('audio', 'engine ready', performance.now() - t0);
    return audio;
  }).catch(e => {
    wageStatus.state = 'failed'; wageStatus.note = `no ${baseUrl}manifest.json (${e && e.message}); run npm run audio:check`;
    try { console.warn('[audio] playing without the audio engine:', e && e.message); } catch (x) {}
    return null;
  });
}

export { BUSES, createWageBackend, halfLoops, setHalfLoops, startWage, wageStatus };
