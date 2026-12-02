import { SceneComponent } from './SceneComponent.js';
import { Sampler } from './sampler/Sampler.js';
import { fileName, ID_RE, noteToMidi } from './naming.js';
import { SceneDefinitionError } from './errors.js';

/**
 * The sampler of a scene. Where the samples and their root notes come from:
 *   1. manifest.samplers[instrument] = { options, zones: [{ file, rootNote, ... }] }
 *      (from the description file sampler/ke_[instrument]_sampler.json, merged by the validator)
 *   2. def.notes / a plain note list in the manifest: files ke_[instrument]_sampler_[note].wav,
 *      the note in the file name is the root note
 *
 * Scene definition:
 *   sampler: 'trumpet'                                   everything from the manifest
 *   sampler: { instrument: 'trumpet', notes: [51, 63, 75], release: 0.3, prerender: true,
 *              zones: { 63: { keyLow: 57, keyHigh: 70, tune: -8, gain: 0.9 } } }   // SampleZone fields per root note
 *
 * The same files used in several scenes are loaded only once (shared buffer cache).
 */
export class SceneSampler extends SceneComponent {
  constructor(scene, def) {
    super(scene);
    this.def = typeof def === 'string' ? { instrument: def } : def || null;
    /** @type {Sampler|null} */
    this.sampler = null;
    this.errors = [];
    this._urls = [];
  }

  get ready() { return !!this.sampler?.ready; }

  async load() {
    const d = this.def;
    if (!d) return;
    const { instrument, notes: defNotes, prerender, zones: zoneDefs = {}, ...defOpts } = d;
    if (!ID_RE.test(instrument || '')) throw new SceneDefinitionError(`scene "${this.scene.name}": invalid sampler instrument "${instrument}"`);
    const entry = this.engine.manifest?.samplers?.[instrument];

    // Zone list: { files (or file), rootNote, ...SampleZone fields }; several files = round-robin variants
    let zoneList;
    let descOpts = {};
    if (defNotes) zoneList = defNotes.map((n) => ({ file: fileName.sampler(instrument, n), rootNote: n }));
    else if (Array.isArray(entry)) zoneList = entry.map((n) => ({ file: fileName.sampler(instrument, n), rootNote: n }));
    else if (entry?.zones) { zoneList = entry.zones; descOpts = entry.options || {}; }
    if (!zoneList?.length) throw new SceneDefinitionError(`scene "${this.scene.name}": no samples for sampler "${instrument}" (sampler description, manifest.samplers or def.notes)`);
    const opts = { ...descOpts, ...defOpts }; // scene definition overrides the description
    const roots = zoneList.map((z) => noteToMidi(z.rootNote));

    const fileLists = zoneList.map((z) => z.files || [z.file]);
    this._urls = fileLists.flat().map((f) => this.engine.resolveUrl(f, 'sampler'));
    const results = await Promise.allSettled(this._urls.map((u) => this.cache.acquire(u)));
    this._acquired = true;
    if (this.scene.state === 'unloaded') return this.unload();

    const zones = [];
    let k = 0;
    zoneList.forEach((z, i) => {
      const buffers = [];
      for (let n = 0; n < fileLists[i].length; n++) {
        const r = results[k++];
        if (r.status === 'fulfilled') buffers.push(r.value.buffer);
        else this.errors.push(r.reason);           // a missing variant: the zone plays with the others
      }
      if (!buffers.length) return;
      const { file, files, ...fields } = z; // eslint-disable-line no-unused-vars
      zones.push({ ...fields, name: fields.name ?? `${instrument}_${roots[i]}`, ...zoneDefs[roots[i]], variants: buffers, rootNote: roots[i] });
    });
    if (!zones.length) return;
    this.sampler = new Sampler({ ...opts, context: this.ctx, destination: this.engine.buses.sampler });
    this.sampler.init(zones, this.ctx.sampleRate); // decoded buffers are already at the context rate
    if (prerender) this.sampler.prerender();
  }

  noteOn(note, velocity, when) { return this.sampler ? this.sampler.noteOn(note, velocity, when) : null; }
  noteOff(note, velocity) { return this.sampler ? this.sampler.noteOff(note, velocity) : 0; }
  allNotesOff(fade) { this.sampler?.allNotesOff(fade); }

  stop({ fade } = {}) { this.sampler?.allNotesOff(fade); }

  unload() {
    const s = this.sampler;
    this.sampler = null;
    if (s) {
      // Free the sample data now; already-released notes keep their own buffers and may still be
      // fading out (scene crossfade), so disconnect only after the release time.
      s.deinit();
      if (s.voices.length && typeof setTimeout === 'function') setTimeout(() => s.dispose(), (s.options.release + 0.1) * 1000);
      else s.dispose();
    }
    if (this._acquired) {
      this._acquired = false;
      for (const u of this._urls) this.cache.release(u);
    }
  }
}
