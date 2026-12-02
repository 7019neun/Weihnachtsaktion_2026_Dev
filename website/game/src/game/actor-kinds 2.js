/* Actor kinds with their own behaviour (the bird, the visitors) register how they move and how they are drawn. */

const ACTOR_KINDS = {}; // kind -> { update(n, dt), draw(n, cx, cy) }; kinds without an entry use the common code
function registerActorKind(kind, def) { ACTOR_KINDS[kind] = def; }

export { ACTOR_KINDS, registerActorKind };
