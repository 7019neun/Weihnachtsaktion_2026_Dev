/* Developer menu, "Audio" section: the state of the wage audio engine, the audio scene (follow the game or force any
   delivered scene), the soundtrack's layers and the mixer (one fader per bus, including the old synth).
   Talks to the engine only through gameAudio.backend.dev (engine/audio/wage-backend.js). */
import { $ } from '../engine/canvas.js';
import { tr } from '../engine/i18n.js';
import { gameAudio } from '../engine/audio/audio.js';
import { halfLoops, setHalfLoops, wageStatus } from '../engine/audio/wage-backend.js';

const L = {
  head: { en: 'Audio', de: 'Audio' },
  scene: { en: 'Scene', de: 'Szene' },
  follow: { en: 'Follow the game', de: 'Dem Spiel folgen' },
  layers: { en: 'Layers', de: 'Spuren' },
  mixer: { en: 'Mixer', de: 'Mischpult' },
  reset: { en: 'Reset mixer', de: 'Mischpult zurücksetzen' },
  off: { en: 'Audio engine off', de: 'Audio-Engine aus' },
  game: { en: 'game', de: 'Spiel' },
  plays: { en: 'plays', de: 'spielt' },
  none: { en: 'nothing', de: 'nichts' },
  notDelivered: { en: 'no files', de: 'keine Dateien' },
  loading: { en: 'loading…', de: 'lädt…' },
  forced: { en: 'forced', de: 'erzwungen' },
  noLayers: { en: 'no soundtrack', de: 'kein Soundtrack' },
};
const BUS_NAME = {
  master: { en: 'Master', de: 'Master' }, music: { en: 'Music', de: 'Musik' }, fx: { en: 'FX', de: 'FX' },
  stinger: { en: 'Stinger', de: 'Stinger' }, sampler: { en: 'Sampler', de: 'Sampler' }, synth: { en: 'Synth (old)', de: 'Synth (alt)' },
  ambience: { en: 'Ambience', de: 'Atmo' }, ui: { en: 'UI sounds', de: 'UI-Klänge' }, dialog: { en: 'Dialogue', de: 'Dialog' },
};
const busName = b => (BUS_NAME[b] ? tr(BUS_NAME[b]) : b);   // (a bus without a label must not break the mixer)
Object.assign(L, {
  here: { en: 'This scene: ambience & FX', de: 'Diese Szene: Atmo & FX' },
  amb: { en: 'Ambience', de: 'Atmo' },
  noFx: { en: 'no ambience, no FX', de: 'keine Atmo, keine FX' },
  copy: { en: 'Copy levels', de: 'Pegel kopieren' },
  copied: { en: 'Copied: paste into src/AudioSettings.js', de: 'Kopiert: in src/AudioSettings.js einfügen' },
  exp: { en: 'Experimental', de: 'Experimentell' },
  halfOn: { en: 'Half-length loops: on (reloads)', de: 'Halbe Loops: an (lädt neu)' },
  halfOff: { en: 'Half-length loops: off (reloads)', de: 'Halbe Loops: aus (lädt neu)' },
  halfNote: { en: 'Soundtracks and atmospheres loop at half length: half the audio memory, for phones short on RAM.', de: 'Soundtracks und Atmos loopen mit halber Länge: halber Audio-Speicher, für Handys mit wenig RAM.' },
  halfHave: { en: 'This build has # half files.', de: 'Dieser Build hat # halbe Dateien.' },
  halfNone: { en: 'This build has none (npm run build with ffmpeg makes them; not in npm run dev without conversion).', de: 'Dieser Build hat keine (npm run build mit ffmpeg erzeugt sie).' },
});

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const dev = () => (gameAudio.backend && gameAudio.backend.dev) || null;

/* the section, inserted above the Back button of the developer panel */
const root = el('div', 'daud'); root.id = 'daud';
const head = el('div', 'dh');
const status = el('p', 'dast');
const sceneRow = el('label', 'darow');
const sceneName = el('span');
const sel = el('select'); sel.id = 'dasc';
sceneRow.append(sceneName, sel);
const layHead = el('div', 'dsub');
const layers = el('div', 'dalay');
const layFaders = el('div', 'dafad');
const mixHead = el('div', 'dsub');
const faders = el('div', 'dafad');
const reset = el('button', 'mb'); reset.type = 'button'; reset.id = 'damixreset';
const hereHead = el('div', 'dsub');
const hereFaders = el('div', 'dafad');
const copyBtn = el('button', 'mb'); copyBtn.type = 'button'; copyBtn.id = 'dacopy';
/* experimental: half-length loops (low RAM); takes effect after the reload this button does */
const expHead = el('div', 'dsub');
const halfBtn = el('button', 'mb'); halfBtn.type = 'button'; halfBtn.id = 'dahalf';
const halfNote = el('p', 'dast');
halfBtn.addEventListener('click', () => { setHalfLoops(!halfLoops()); try { location.reload(); } catch (e) {} });
root.append(head, status, sceneRow, layHead, layers, layFaders, mixHead, faders, reset, hereHead, hereFaders, copyBtn, expHead, halfBtn, halfNote);
$('dp').querySelector('.mc').insertBefore(root, $('dback'));

function fader(label, value, onInput) {
  const row = el('label', 'darow');
  const name = el('span', null, label);
  const range = el('input'); range.type = 'range'; range.min = '0'; range.max = '1'; range.step = '0.01'; range.value = String(value);
  const out = el('output', null, Math.round(value * 100) + '%');
  range.addEventListener('input', () => { out.textContent = Math.round(range.value * 100) + '%'; onInput(Number(range.value)); });
  row.append(name, range, out);
  return row;
}

sel.addEventListener('change', () => { const d = dev(); if (d) d.setOverride(sel.value || null); });
reset.addEventListener('click', () => { const d = dev(); if (d) { d.resetMix(); build(); } });
copyBtn.addEventListener('click', () => {
  const d = dev(); if (!d) return;
  const text = d.levelsText();
  try { console.log('[audio] levels for src/AudioSettings.js:\n' + text); } catch (e) {}
  const done = () => { copyBtn.textContent = tr(L.copied); setTimeout(() => { copyBtn.textContent = tr(L.copy); }, 2500); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, done); else done();
});
/* a fader with a play button (FX): hear the sound at the level you set */
function fxRow(label, value, onInput, onPlay) {
  const row = fader(label, value, onInput);
  const play = el('button', 'mb daplay', '▶'); play.type = 'button'; play.addEventListener('click', e => { e.preventDefault(); onPlay(); });
  row.append(play);
  return row;
}

/* full rebuild: when the panel opens, the scene changes or the engine starts */
let builtFor = null;
function build() {
  head.textContent = tr(L.head); sceneName.textContent = tr(L.scene); layHead.textContent = tr(L.layers);
  mixHead.textContent = tr(L.mixer); reset.textContent = tr(L.reset); hereHead.textContent = tr(L.here); copyBtn.textContent = tr(L.copy);
  expHead.textContent = tr(L.exp);
  halfBtn.textContent = tr(halfLoops() ? L.halfOn : L.halfOff); halfBtn.classList.toggle('prim', halfLoops());
  { const d0 = dev(), n = d0 && d0.audio && d0.audio.manifest && d0.audio.manifest.delivery ? Object.values(d0.audio.manifest.delivery.files || {}).filter(f => f.half).length : 0;
    halfNote.textContent = tr(L.halfNote) + ' ' + (n ? tr(L.halfHave).replace('#', n) : tr(L.halfNone)); }
  const d = dev();
  for (const n of [sceneRow, layHead, layers, layFaders, mixHead, faders, reset, hereHead, hereFaders, copyBtn]) n.hidden = !d;
  if (!d) { builtFor = null; refresh(); return; }

  sel.replaceChildren(new Option(tr(L.follow), ''), ...d.delivered.map(id => new Option(id, id)));
  sel.value = d.override || '';

  const s = d.scene(), st = s && s.soundtrack;
  const ls = st && st.ready ? st.layers : [];
  layers.replaceChildren(...ls.map(l => {
    const b = el('button', 'mb', l.name ? `${l.index} ${l.name}` : `layer ${l.index}`); b.type = 'button'; b.dataset.layer = l.index;
    b.addEventListener('click', () => { st.setLayer(l.index, !st.isLayerOn(l.index), { fade: 0.4 }); refresh(); });
    return b;
  }));
  if (!ls.length) layers.replaceChildren(el('span', 'dnone', tr(L.noLayers)));
  layFaders.replaceChildren(...ls.map(l => fader(l.name || `layer ${l.index}`, l.volume, v => st.setLayerVolume(l.index, v))));

  const mix = d.mix;
  faders.replaceChildren(...d.buses.map(b => fader(busName(b), mix[b], v => gameAudio.setVolume(b, v))));

  // the playing scene's atmosphere and FX, each with its own level (src/AudioSettings.js)
  const rows = [];
  if (s && s.ambience && s.ambience.enabled) rows.push(fader(tr(L.amb), s.ambience.volume, v => d.setAmbienceLevel(s.name, v)));
  if (s && s.fx) for (const name of s.fx.sounds.keys()) {
    const lv = (d.levels.FX[s.name] && d.levels.FX[s.name][name] != null) ? d.levels.FX[s.name][name] : 1;
    rows.push(fxRow('FX ' + name, lv, v => d.setFxLevel(s.name, name, v), () => gameAudio.fx(name)));
  }
  if (s && s.loops) for (const name of s.loops.names) {
    const lv = (d.levels.LOOPS[s.name] && d.levels.LOOPS[s.name][name] != null) ? d.levels.LOOPS[s.name][name] : 1;
    rows.push(fader('Loop ' + name, lv, v => d.setLoopLevel(s.name, name, v)));
  }
  hereFaders.replaceChildren(...(rows.length ? rows : [el('span', 'dnone', tr(L.noFx))]));
  builtFor = (d.playing || '') + '|' + (st && st.ready ? 'r' : '');
  refresh();
}

/* cheap update: status line and layer buttons (every 250 ms while the panel is open) */
function refresh() {
  const d = dev();
  if (!d) { status.textContent = `${tr(L.off)}: ${wageStatus.note || wageStatus.state}`; return; }
  const s = d.scene(), st = s && s.soundtrack;
  const key = (d.playing || '') + '|' + (st && st.ready ? 'r' : '');
  if (key !== builtFor) return build();
  const req = d.requested;
  const reqText = req ? req + (d.isDelivered(req) ? '' : ` (${tr(L.notDelivered)})`) : '–';
  const play = d.playing ? d.playing + (d.loading ? ` ${tr(L.loading)}` : '') + (d.override ? ` (${tr(L.forced)})` : '') : tr(L.none);
  const tempo = s && s.def && s.def.bpm ? ` · ${s.def.bpm} bpm` : '';
  const pos = st && st.playing ? ` · ${st.position.toFixed(1)} / ${st.duration.toFixed(1)} s` : '';
  const want = gameAudio.layers && !d.override ? ` · ${tr(L.layers).toLowerCase()} ${gameAudio.layers.join(' ')}` : '';
  const fm = (d.formats && d.formats.length ? d.formats.join('/') : 'wav'), pf = d.prefetched && d.prefetched.files ? ` · prefetched ${d.prefetched.files} (${(d.prefetched.bytes / 1048576).toFixed(1)} MB)` : '';
  status.textContent = `${tr(L.game)}: ${reqText} · ${tr(L.plays)}: ${play}${want}${tempo}${pos} · ${d.audio.ctx.state} · ${fm}${pf}`;
  for (const b of layers.querySelectorAll('[data-layer]')) b.classList.toggle('on', !!(st && st.isLayerOn(Number(b.dataset.layer))));
}

/* follow the panel: build when it opens, refresh while it is open */
let timer = null, unsub = null;
function onPanel() {
  const open = !$('dp').hidden;
  if (open && !timer) {
    build();
    timer = setInterval(refresh, 250);
    const d = dev(); if (d && !unsub) unsub = d.subscribe(refresh);
  } else if (!open && timer) {
    clearInterval(timer); timer = null;
    if (unsub) { unsub(); unsub = null; }
  }
}
new MutationObserver(onPanel).observe($('dp'), { attributes: true, attributeFilter: ['hidden'] });

export { build as buildAudioDev };
