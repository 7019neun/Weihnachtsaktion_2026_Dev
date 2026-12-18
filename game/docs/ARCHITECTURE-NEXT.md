# Architecture, next version (target)

Status: proposal, December 16. This is where the code is going. `ARCHITECTURE.md` describes the code as it is today; when
the migration below is done, this file replaces it.

## Why

Today the game works, but it grows by hooks: `onGround`, `onAir`, `afterNight`, `registerActorKind`, `if (cur.name ===
'garden')` in the shared update, draw order spread over `game/render.js`, `game/effects.js` and each scene. Actors are
plain objects with a `kind`, and each kind's behaviour is a branch somewhere else (`game/actors.js`, `game/draw.js`,
`game/actor-kinds.js`, `scenes/colleagues.js`). Adding the fog meant finding the right gap in four files.

The target: every scene, every thing in a scene and every render step is an object with a written contract. New
features plug in as a class or a module, without editing a central switch.

## What stays

- The two layer rules from `ARCHITECTURE.md`: **imports only point downwards**, and **no import cycles**.
- The audio engine (`engine/audio/`, `engine/wage/`) as it is. Scenes only declare which audio scene they want.
- Plain JavaScript (ES modules) and the one-file build. Types come from JSDoc, checked by TypeScript (`checkJs`), so the
  editor and `npm run check` know every class's contract without a TypeScript rewrite.
- The pixel-art 320x180 canvas and the look of every scene: the migration is verified screenshot by screenshot.

## Layers and folders

```
src/
  main.js                     creates the Game, registers the scenes, starts
  engine/                     the framework: nothing in here knows the story
    core/       Game.js       the loop: time, the active scene, error capture, frame-rate cap
                clock.js, random.js, events.js (a small event bus), registry.js
    input/      Input.js      actions (up, down, left, right, use, jump, menu) from keyboard, touch and gamepad
    gfx/        Renderer.js   runs a scene's render pipeline each frame
                RenderPass.js the base class of every render step
                Camera.js, canvas.js, gfx.js, palette.js, fonts
                passes/       generic passes (Ground, Objects, Night, Air, Bloom, Weather, Fade, …)
                LightSet.js   the lights of a scene, shared by every pass that needs them
    fx/         ParticleEffect.js   the contract of a particle effect; Emitter, Snowfall, SpriteParticles follow it
                Smoke3D.js, GroundFog.js, pixels.js (shades, stamps, drawPix)
                volume-fog.js       fog and smoke on the GPU
    world/      TileMap.js    solid tiles, ground, the baked ground image
                HeightMap.js  how high what is seen at each pixel is (fog, snow, shadows)
                Pathfinder.js A* on the tile grid
    audio/, wage/             unchanged
  game/                       the game's own systems: no single scene in here
    core/       Scene.js, WalkScene.js, MinigameScene.js, CutsceneScene.js
                SceneManager.js   switching scenes, the fade, building a scene on its first visit
                Story.js          where the story stands (named stages), save and load
    objects/    GameObject.js, Character.js, Player.js, NPC.js, Animal.js, Prop.js, Vehicle.js
      components/ Component.js + Breath, Smoking, Wander, Pathfind, Flee, Carriable, Talk, Shadow, LightSource, …
    systems/    dialog, quest, hud, interact, achievements, recording (today's modules, moved)
    ui/         as today
  content/      data, no logic: characters.js, dialogue (today's data/), places
  scenes/<place>/             one folder per place
                GardenScene.js    extends WalkScene
                RoseWindow.js     a mini-game: extends MinigameScene
                sprites.js
  debug/                      developer menu
```

Import direction: `engine` ← `game` ← `content`, `scenes`. Scenes never import each other; anything that crosses
scenes goes through `Story` or the event bus (`events.emit('hens:home')`).

## One frame

```
Game.frame(now)
  input.poll()
  scene = sceneManager.current
  scene.update(dt)              its objects (their components first, then their own logic), then the scene's rules
  renderer.render(scene)        the scene's pipeline, pass by pass
  ui.place()                    speech bubbles, prompts
  audio.sync(scene.audioScene)  unchanged audio interface
```

Mini-games and cutscenes are scenes too. The loop no longer asks "is a mini-game running?": the active scene is the
answer.

## Scene

```js
/** @abstract */
class Scene {
  /** @type {string} */ static id;          // 'garden', 'rose-window', …
  audioScene = null;                        // the audio scene id it wants (engine/audio, unchanged)
  view = { minVW: 0, maxVH: 0 };            // what it needs of the screen (upright phones)
  objects = [];                             // GameObjects, kept sorted for drawing
  lights = new LightSet();
  load() {}                                 // once, on the first visit: build the map, bake, make sprites
  enter(from, spawn) {}                     // every time you arrive
  exit(to) {}
  update(dt) { abstract(this, 'update'); }  // must be implemented
  pipeline(R) { abstract(this, 'pipeline'); } // the render passes, in order (below)
  spawn(Class, config) { … return obj; }    // creates an object, adds it, returns it
}
class WalkScene extends Scene { /* tile map, camera, player, interactions, height map; a default pipeline */ }
class MinigameScene extends Scene { /* its own update and drawing; touch pad layout (pad()), audio layers */ }
class CutsceneScene extends Scene { /* scripted, no player control */ }
```

`abstract()` throws a clear error naming the class and the method, the JavaScript stand-in for a pure virtual
function.

## Game objects

```
GameObject            x, y (on the ground), z (height), base (where it is sorted), visible, components
├─ Character          direction, animation, sprite set with anchors (mouth, hand, feet), attributes (below)
│  ├─ Player          input → movement, jump, duck, carry
│  ├─ NPC             the team, visitors, the trumpeter, Dome, Swobi
│  └─ Animal          hens, cats, the bird
├─ Prop               trees, fences, lanterns, the house, presents: mostly static, part of the height map
└─ Vehicle            the train, the Enyaq, the race cars
```

```js
class GameObject {
  components = [];
  add(c) { … }  remove(c) { … }  get(Type) { … }
  update(dt, scene) { for (const c of this.components) c.update?.(dt, this, scene); }
  draw(r) { abstract(this, 'draw'); }        // r: the render frame (ctx, camera, time)
  pose() { return null; }                    // sprite + position this frame, for torch shadows and masks
}
class Component { update(dt, owner, scene) {} draw(r, owner) {} attach(owner) {} detach(owner) {} }
```

Inheritance stays shallow on purpose. Behaviour comes from components, so a smoking NPC is an `NPC` with a `Smoking`
component, not a `SmokingNPC` class. That keeps the tree from branching for every combination.

### Character attributes

Every character is configured with plain attributes. Each attribute adds or removes a component, also while the game
runs:

```js
// content/characters.js
export const DOME = {
  id: 'dome', sprites: TEAM.dome, at: [239, 142], facing: 'd',
  isStatic: true,            // stands by the door, never walks
  enablePathfinding: false,
  emitsBreath: true,         // breath puffs in the cold (from the sprite's mouth anchor)
  hasCigarette: true,        // the joint: glowing tip, a thin stream, draws on it, breathes the smoke out
  litByLights: false,        // the window glow leaves him out
  talk: 'dome',              // dialogue id
  presentWhen: s => s.stage < STAGE.MEETING,
};

const dome = garden.spawn(NPC, DOME);
dome.hasCigarette = false;   // the joint and its smoke are gone at once
dome.emitsBreath = true;     // he still breathes visibly in the cold
```

| Attribute | Default | What it does | Component |
|---|---|---|---|
| `isStatic` | `false` | never moves (still turns and animates) | none (no `Move`) |
| `enablePathfinding` | `false` | walks to a target around obstacles | `Pathfind` (A* on tiles) |
| `wanders` | `false` | strolls inside its `leash` area | `Wander` |
| `fleesPlayer` | `false` | runs away when the player comes close | `Flee` |
| `emitsBreath` | `false` | breath puffs from the mouth when the scene is cold | `Breath` |
| `hasCigarette` | `false` | a cigarette/joint: glowing tip, tip smoke, drags, smoky exhale | `Smoking` (+ `Breath`) |
| `castsShadow` | `true` | the soft shadow under the feet | `Shadow` |
| `castsTorchShadow` | `true` | its silhouette in the torch light | (pose) |
| `litByLights` | `true` | `false`: lights leave it out (Dome before the window) | (mask) |
| `carriable`, `pettable` | `false` | the hens | `Carriable`, `Pet` |
| `talk` | `null` | a dialogue id: you can talk to it | `Talk` |
| `presentWhen` | always | a story condition: absent when false | — |
| `speed` | `32` | px per second | — |

Naming: JavaScript writes `emitsBreath`, the same idea as `emits_breath`. One style everywhere keeps searches simple;
the whole codebase is camelCase.

`Breath` reads the mouth from the sprite set's anchors (per direction), so any character can breathe. `Smoking` uses
the same `Breath` for its exhale, only denser and longer. Both emit `Smoke3D` puffs, drawn by the `Air` pass.

## Renderer and render pipeline

```js
/** @abstract */
class RenderPass {
  /** @type {string} */ static id;
  enabled(f) { return true; }                // e.g. only at night
  draw(f) { abstract(this, 'draw'); }        // f: the frame (below)
}
// f = { ctx, cam: { x, y }, scene, time, dt, lights: scene.lights, heights: scene.heights, gpu }
```

A scene's pipeline is an ordered list of passes. The renderer runs them in order; a pass that is not `enabled` is
skipped. Shared things (the lights, the height map, the GPU canvas) live on the frame, so the passes do not import
each other.

Default walk pipeline as built in step 1 (`game/render/walk-passes.js`, same order as the old `render()`). The table below
is the grouping it grows into; today's pass ids are Clear, Around, Ground, GroundFx, Objects, CarryBadge, Sprites2D,
IndoorLight, AirFallback, Phone, Night, Air, Gloom, Glow, Weather, Particles, Rainbow, Gift, Gear, Debug, Fade.

| # | Pass | Today |
|---|---|---|
| 1 | `Ground` | `world` image, `cur.above` |
| 2 | `GroundFx` | `cur.onGround` (the studio's desk light) |
| 3 | `Objects` | the depth-sorted entities and actors, `e.after` |
| 4 | `Sprites2D` | `parts` (Zzz, hearts), the carry badge |
| 5 | `AirFallback` | `cur.onAir` (pixel fog without WebGL2) |
| 6 | `Night` | `drawFlashlight`: darkness, torch, its shadows, lanterns and windows cut out |
| 7 | `Air` | `cur.afterNight`: GPU fog and smoke |
| 8 | `Gloom` | the gloom tint and mist bands |
| 9 | `Glow` | lantern and window glow, bloom |
| 10 | `Weather` | snow |
| 11 | `Overlays` | the phone, Santa's bell, the gear |
| 12 | `Fade` | the black fade |

Adding a module is one class and one line:

```js
class Fireflies extends RenderPass { static id = 'fireflies'; draw(f) { … } }
garden.pipeline = R => R.walk().insertAfter('Air', new Fireflies());
```

Mini-games keep drawing themselves (one `SceneDraw` pass), followed by the shared passes they want (`Weather`, `Fade`).

### Shared per scene

- `LightSet`: every light registers itself (lanterns, windows, the torch, the market's lamps) through a `LightSource`
  component. Today the same lanterns are listed three times (effects, bloom, fog).
- `HeightMap`: built from the scene's props when it loads. Fog, smoke, snow and torch shadows all use it.

## Extension points (step 2)

Each map carries its own resources; the frame (`game/render/pipelines.js frameFor`) hands them to every pass:

| On the map | Type | What it is for |
|---|---|---|
| `map.lights` | `LightSet` (`engine/gfx/LightSet.js`) | lanterns, windows, …: the night, the glow, the GPU fog read them by kind |
| `map.heights` | any `HeightMap` (`engine/world/HeightMap.js`) | fog and smoke only in front of things; snow and leaves hidden behind them |
| `map.effects` | `ParticleEffect[]` (`engine/fx/ParticleEffect.js`) | moved and drawn by the `Particles` pass, after the snow |
| `map.indoor` | `{ rects, ambient, sun, dust }` | (Dec 16) light indoors: the IndoorLight pass (`game/render/indoor-light.js`) multiplies a light map over the rooms (`rects`, or one `rect`) (`ambient` plus the map's lights: `'sun'` windows with shafts and shadows, `'sky'` windows, `'lamp'`s with pools, blooms, `spr`, `flicker`) and lets dust (an `Emitter`) drift in the sun |
| `map.around` | `(f) => void` | (Dec 16) what is round a map narrower than the screen, drawn first (the Around pass): the office's snowy garden round the house |

- **A new kind of height map**: subclass `HeightMap` and implement `at(x, y)`. `GridHeightMap.fromEntities` builds one
  from a map's sprites; `FnHeightMap` takes a function (a side view, a slope, anything computed); `toGrid()` turns any
  kind into the grid the GPU fog needs.
- **A new particle effect**: subclass `ParticleEffect` (`update(dt, f)`, `draw(f)`) and push it to `map.effects`.
  `SpriteParticles` already spawns sprites as particles (frames, gravity with a top speed, sway, wind, landing, resting,
  fading, hidden behind the height map): falling leaves are `new SpriteParticles({ frames: LEAVES }).fall({ rate: 3 })`.
- **Fog strength per frame**: `fogDraw(…, { fog, amb, k })`: `k` scales the fog's density this frame, so a scene can thin
  it out as the player climbs (the forest: `k = 1 - height / top`). The forest's side view needs its own fog layer shape
  in the shader (a later step); the lights, height map and strength plumbing are in place.
- **Light indoors** (Dec 16): a map with `map.indoor` gets the IndoorLight pass. Its lights say what shines: a `'sun'` light is a window
  (`rect` on the wall, `panes`, its own `len`), its shaft laid on the floor along `indoor.sun.dir` (`len`, `k`: shadow length per px of height),
  everything standing in it casting its silhouette (an entity's `shadowH`: its real height when its sprite is seen from above,
  `noShadow`); a `'lamp'` has a pool on the floor (`R`, `a`, `flat`) and a bloom where it shines from (`glow`, `bloom`), may carry
  a sprite drawn over everyone (`spr`: a pendant) and twinkle (`flicker`, `ph`). The office (`scenes/office/map.js`) is the example.
- **Fog seen from the side** (Dec 16): `fogSide({ cam, full, top, col, k })` in `engine/fx/volume-fog.js` draws a ground fog
  for a side view (the forest's tree climb: thick on the floor, gone `top` px up, thinner the higher the player is). It
  shares the noise, oversampling, dither and the developer menu's faders with the garden's fog.

## Scenes as built (step 3)

- `engine/core/Scene.js`: the contract (`load`, `enter`, `exit`, `update`, `render`, `frame`, `audioScene`, `minVW`,
  `maxVH`); `engine/core/SceneManager.js` keeps them by id, loads each once and asks the game's rule which one is active.
- `game/core/scenes.js`: the game's manager and its rule (a running mini-game, else the place you walk in).
- `game/core/WalkScene.js`: a walking place; one subclass per place, `scenes/<place>/<Place>Scene.js` (Garden, Office,
  Church, Market, Station, Forest, Studio, Garage), registered in `game/world.js`. A place's own per-frame rules go in
  `tick(dt)` (the garden's silver bells are there now).
- `game/core/MinigameScene.js`: a mini-game or cutscene, made from what it registers (`registerMinigame`); the loop
  (`game/loop.js`) only calls `scenes.active().frame(dt, paused)`.
- Still to come: the scene-specific rules inside the shared `game/update.js` move into their places' `tick` (step 6);
  the mini-games become real subclasses when their objects are converted (step 4).

## Game objects as built (step 4)

- `engine/world/GameObject.js` (components, `update`, `draw`, `pose`), `engine/world/Component.js`, `engine/world/Prop.js`
  (every map entity: `addEnt` makes one), `engine/world/Vehicle.js` (the train, the car).
- `game/objects/`: `Character` (attributes), `Player` (the one `p`), `NPC` with `Person` (the team, the trumpeter) and
  `Visitor`, `Animal` with `Hen`, `Cat`, `Bird`; components in `game/objects/components/` (`Smoking`; Dec 16: `Holding`,
  something in one hand, from the attribute `holds`: Alec's trumpet, laid out on his drawings in `sprites/team.js` TEAM_HOLDS).
- Scene-owned characters live with their scene: `scenes/garden/Dome.js`, `scenes/studio/Swobi.js`.
- Attributes working now: `hasCigarette` (adds or removes `Smoking`, live), `isStatic`, `holds`, (Dec 16) `emitsBreath` (adds or
  removes `Breath`, game/objects/components/Breath.js; the player breathes where the place says so: `WalkScene.playerBreath`, the garden). (Dec 16) `Smoking`'s glowing tip is a light of its own
  (kind `'ember'`, `LightSet.remove` takes it out again): Dome puts it in the garden's lights while he stands outside (`shine`/`out`);
  the night, a small glow (`game/effects.js`) and the GPU's air read it. `enablePathfinding`,
  `wanders`, `fleesPlayer`, … follow in step 5.
- The `registerActorKind` registry and its switch in `game/draw.js` / `game/actors.js` are gone: `updateActors` calls
  `n.update(dt)`, the Objects pass calls `n.draw(cx, cy)` and `e.draw(…)` for props.

## Story

`story.stage` is a number today (`3.2`, `10.5`, 56 places compare it). `Story` gets named stages
(`STAGE.HEN_HUNT`, `STAGE.MEETING`, …) with the same numeric values, so the change is a search-and-replace that keeps
saves working. Scene-specific rules move out of `game/update.js` into their scene's `update`.

## Migration, step by step

Each step ships a working game. Before and after each step every developer-menu entry is rendered on a fixed clock and
compared pixel by pixel (`npm test -- visual`), and the frame time is measured.

| Step | What | Check |
|---|---|---|
| 0 | Safety net: screenshot comparison of every dev entry, with and without WebGL2 | goldens recorded |
| 1 | `Renderer` + `RenderPass`; today's drawing moved into passes, same order | **done Dec 16**: identical screenshots |
| 2 | `LightSet` and `HeightMap` shared by Night, Air, Glow, Weather | **done Dec 16**: identical |
| 3 | `Scene` base, `SceneManager`; scenes and mini-games as subclasses (garden first) | **done Dec 16**: identical (see below) |
| 4 | `GameObject` tree and components; hens, cats, bird, team, Dome, player | **done Dec 16**: identical (see below) |
| 5 | Character attributes; `Breath`, `Smoking`, `Pathfind` | new behaviour, reviewed |
| 6 | Named story stages; scene rules out of `game/update.js` | identical |
| 7 | `checkJs` + JSDoc types, lint, this file becomes `ARCHITECTURE.md` | `npm run check` |

Particles use random numbers, so a step that changes the order of random calls changes where the smoke pixels are; the
comparison shows those as small diffs, which are reviewed by eye.

## Conventions

- One class per file, the file named after the class (`Character.js`). Small helpers stay in plain modules.
- A comment on every class and every public method: what it is for, in a sentence or two, as today.
- Abstract methods throw through `abstract()`; nothing silently does nothing.
- No module-level mutable state outside the owner of that state (today: `cur`, `MW`, … in `engine/tilemap.js`); a scene
  owns its map.
