# Santa Needs Help (KEGameWA26)

A Klangerfinder christmas adventure for the browser. Plain JavaScript (ES modules), bundled into one HTML file.

```
npm install
npx playwright install chromium   # once, for the tests
npm run build        # dist/index.html: the whole game in one file (dist/test.html: the same with the test hook)
npm run dev          # rebuild on every change, serve at http://localhost:8080/  (#dev opens the developer menu)
npm test             # Playwright tests against dist/test.html
```

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): folders, layers, registries, the travel map, how to add a place or a mini-game
- [docs/AUDIO-INTEGRATION.md](docs/AUDIO-INTEGRATION.md): what is prepared for the wage audio engine, audio scene ids, next steps, the sound inventory
- [docs/wage-engine/](docs/wage-engine/Home.md): the audio engine's documentation; [docs/schema/](docs/schema/): its JSON schemas

The audio engine itself goes into `src/wage_engine/` (not included here).
