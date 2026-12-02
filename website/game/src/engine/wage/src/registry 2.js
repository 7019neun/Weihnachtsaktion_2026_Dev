// Remembers the most recently created AudioEngine so the flat sampler_* API
// can be used without passing an engine around.
let current = null;
export const setDefaultEngine = (engine) => { current = engine; };
export const getDefaultEngine = () => current;
export const clearDefaultEngine = (engine) => { if (current === engine) current = null; };
