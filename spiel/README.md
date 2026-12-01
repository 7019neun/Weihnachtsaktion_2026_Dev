# KEGameWA26 – working project (rebuilt Nov 30)

The original multi-file project (part_*.js, build.py, tests, docs) was lost when the work container was reset.
The game was recovered from the delivered files; from now on these are the sources:

- game.js        – the whole game code (one closure)
- game.css       – all styles
- tpl_fragment.html / tpl_release.html – the page around them (markup, release meta tags and CSP)
- tpl_headers.txt – the security headers template; base_hashes.txt – the hashes the templates were taken with
- rebuild.py     – writes KEGameWA26.html (artifact), release.html (CSP hashes updated), security-headers.txt and test.html
- dbg.js         – debug hooks, inserted only into test.html
- t_*.js         – Playwright tests (run from this folder)

Upload this zip at the start of a new session to continue where we left off.

## Changes since the recovery
- Nov 30: rhythm games on touch: own touch layout 'rhythm' with bigger arrows (--pd clamp(56px, min(26vmin, 10.5vw), 116px),
  still within a third of the width) and an invisible hit area 30 % larger than the arrow cross (#rzone): the direction is picked
  from where the tap lands relative to the cross's centre, the arrow that is due next gets a larger share (+0.45 bias), and a tap
  in the middle counts as that arrow. Test: t_rhythm_touch.js (sloppy tapper finishes the church song).
- Nov 30: the dark beginning: in the garden until the map stage (darkStart: garden, stage < 7, no mission) the night is dark
  (an overlay rgba(8,6,26,.6) instead of the light gloom tint) and the player carries a flashlight: a cone in the facing direction
  (three soft wedges, 118 px, swinging smoothly when turning), a small halo around the player, a faint warm tint and the torch
  in the hand. Everything stays visible; the beam shows the full colours. From the map stage on the garden looks as before. Test: t_flash.js.
- Nov 30 (2): the flashlight is game-style now: a clear round shape (a cone ending in a round spot, D 68 / R 30), evenly bright
  with a crisp pixel edge (mask thresholded per pixel) and a thin warm one-pixel rim; a crisp halo (r 15) around the player.
  The torch is not drawn when facing up (it is behind the player). After stepping off the train there is a moment in the dark,
  then a click and two quick flickers before the beam stays on (flBeamOn). Test: t_flash2.js.
- Nov 30 (3): flashlight middle ground: the clear shape with two pixel steps of light: a bright core (halo r 10, cone to a round
  spot D 64 / R 19, full colours) inside the whole shape (r 15, D 68 / R 30) which is a dimmer band (night alpha 64 instead of 153),
  with the warm rim on the outer edge. The train blocks the light (its sprite is cut out of both masks), so it stays in the night.
- Nov 30 (4): the beam follows the movement: the joystick's exact angle on touch (stickAng from stickMove), otherwise the movement
  direction (p.vx/p.vy, diagonals too); when standing still it keeps its last direction; it still swings smoothly. No halo any more:
  the cone starts 7 px behind the player with a narrow end (8 px wide, core 5 px), so the player stands in the beam like holding a torch.
  The torch sprite is hidden while the beam points upwards (behind the player). Test: t_flash4.js.
- Nov 30 (5): the cone comes out of the torch's lamp (its narrow end 1.5 px / core 1 px at the lamp), with a small dim spill of
  light (r 6, dimmer band only) around the lamp that lights the hand. The torch is hidden only when the beam points (nearly)
  straight up (behind the player); on diagonals it is visible.
- Nov 30 (6): the forest climb's big tree is now the Stuttgart TV tower (background only; the 58 platforms are unchanged):
  a slender tapering concrete shaft (62 px at the foot, 40 at the top; pour joints, a strip of lift windows), a concrete foundation
  instead of roots, the windowed basket at the top (flared underside, four window bands, warm at dusk, observation deck with railing)
  whose roof is at the goal's height, so the bird lands on top of it, and the red-white antenna with a blinking light. The tree's
  knots and leafy limbs are gone; the surrounding forest, sky, stars, sunbeams and fireflies stay. Test: t_tower.js.
- Nov 30 (7): the TV tower redrawn after a reference photo of the Stuttgart Fernsehturm: a smooth, nearly straight light concrete
  shaft (42 -> 34 px, no window strip or joints); a barrel-shaped basket about as tall as wide (82 x 88 px, slight bulge, rounded
  corners, 9 stripes: continuous dark glass bands with a light reflection line, white bands between), a dark bronze collar underneath,
  a white roof with a fine railing (the goal deck, where the bird lands); a narrow equipment drum with dishes and antenna arms; a tall
  (170 px) red lattice mast with white bands, narrowing to the tip, with a blinking light. Layout unchanged. Test: t_tower2.js.
- Nov 30 (8): TV tower third pass: the basket stays whiter than the shaft (less evening tint), darker blue-teal glass with a light
  reflection line, a thick white top band, a slightly domed roof, a thinner mast (6 -> 2 px) with more red-white pattern.
  Background branches hold the platforms: each platform (not the goal) gets a branch from the nearer side tree (the far trunks at
  6 % / 93 % of the width), tapering, slightly arched, with a small fork under the platform and two twigs, in the background trees'
  muted colours (hjMix of fcol and the sky). Layout unchanged.

## Save: Nov 30 (after the TV tower pass 3 and background branches)
