# Santa Needs Help (KEGameWA26)

A Klangerfinder christmas adventure for the browser. Plain JavaScript (ES modules), bundled into one HTML file.

```
npm install
npx playwright install chromium   # once, for the tests
npm run build        # dist/index.html: the whole game in one file (dist/test.html: the same with the test hook)
npm run dev          # rebuild on every change, serve at http://localhost:8080/  (#dev opens the developer menu)
npm run build:wav    # build without converting the audio to Opus/AAC (needs no ffmpeg)
npm run build:site   # build, then assemble ../_site/ (website + game/dist, without sources): what GitHub Pages publishes
#                      (.github/workflows/pages.yml runs it on every push to main). The website's own WAVs
#                      (../assets/audio/, e.g. the domino samples) become Opus/AAC there too: tools/web-audio.mjs
# the website links the game as game/dist/: serve the website folder (npx serve ..) after npm run build
npm test             # Playwright tests against dist/test.html
npm run test:visual  # every dev-menu entry on a fixed clock, compared pixel by pixel with tests/golden/ (the refactoring safety net)
npm run test:golden  # record those pictures again, after a change that is meant to look different
```

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): folders, layers, registries, the travel map, how to add a place or a mini-game
- [docs/AUDIO-INTEGRATION.md](docs/AUDIO-INTEGRATION.md): how the wage audio engine is wired in, the developer menu's Audio section (scene override, mixer), audio scene ids, the sound inventory
- [docs/AUDIO-SCENES-TUTORIAL.md](docs/AUDIO-SCENES-TUTORIAL.md): tutorial, adding your own audio scene (files, when it plays, layers that follow the game)
- [docs/wage-engine/](docs/wage-engine/Home.md): the audio engine's documentation; [docs/schema/](docs/schema/): its JSON schemas

The audio engine is in `src/engine/wage/`; audio files go into `assets/audio/` (`npm run audio:check` after every delivery). It needs http: use `npm run dev`. The build converts the audio to Opus/AAC (about 10x smaller) and sets cache headers: see "Loading" in docs/AUDIO-INTEGRATION.md. After pulling this change run `npm install` once (it adds ffmpeg).

**Usage counter** (Dec 18): the game sends two anonymous +1s, "start" (Start tapped) and "finish" (the end card), from `src/game/usage.js` to `../api/count.php` (the website's folder; `npm run build:site` puts it into `_site/api/`). The script adds them up per day in `api/counts.json` on the server; open `api/count.php` for a table. No cookie, no id, nothing stored on the device. Needs PHP on the server (not GitHub Pages); nothing is counted locally, in tests, with `#dev` or `#notrack`. `counts.json` exists on the server only: don't delete it when uploading.
