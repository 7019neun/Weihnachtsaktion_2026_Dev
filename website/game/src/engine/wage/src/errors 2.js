export class KeAudioError extends Error {
  constructor(message) {
    super(message);
    this.name = this.constructor.name;
  }
}

/** A file could not be fetched or decoded. */
export class AudioLoadError extends KeAudioError {
  constructor(url, reason) {
    super(`could not load ${url}: ${reason}`);
    this.url = url;
  }
}

/** A file is not 16-bit PCM WAV (only raised when options.strictFormat is on). */
export class AudioFormatError extends KeAudioError {
  constructor(url, reason) {
    super(`${url}: ${reason}`);
    this.url = url;
  }
}

/** A soundtrack broke the spec (missing layer_0, unequal lengths, too long, ...). The whole soundtrack is rejected. */
export class SoundtrackValidationError extends KeAudioError {
  constructor(scene, issues) {
    super(`soundtrack of scene "${scene}" rejected:\n  - ${issues.join('\n  - ')}`);
    this.scene = scene;
    this.issues = issues;
  }
}

/** Bad scene definition or manifest (programming error). */
export class SceneDefinitionError extends KeAudioError {}

/** Thrown by engine.enter()/preload() in strict mode when anything in a scene failed. */
export class SceneLoadError extends KeAudioError {
  constructor(scene, errors) {
    super(`scene "${scene}" loaded with ${errors.length} error(s):\n${errors.map((e) => `  - ${e.message}`).join('\n')}`);
    this.scene = scene;
    this.errors = errors;
  }
}

export class NotImplementedError extends KeAudioError {}
