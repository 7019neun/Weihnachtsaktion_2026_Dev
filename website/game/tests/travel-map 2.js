// the travel map: opens from the menu entry, 4 pins, ESC closes, M reopens, a pin travels (and starts the mission there)
const { chromium } = require('playwright');
const { gameUrl } = require('./url.js');
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem('fp-snd', '0'); localStorage.setItem('fp-lang', 'de'); } catch (e) {} });
  await p.goto(gameUrl('#dev')); await p.waitForTimeout(700); await p.click('#tplay'); await p.waitForTimeout(1200);
  await p.evaluate(() => document.querySelector('#dp [data-dev="map"]').click()); await p.waitForTimeout(1500);
  const S = () => p.evaluate(() => ({ open: __game.map.isOpen, pins: document.querySelectorAll('#mapbody .pin').length, sel: __game.map.selected, go: document.getElementById('mapgo').textContent, place: __game.story.place, mg: !!__game.story.mg }));
  const a = await S(); await p.screenshot({ path: 'travel-map.png' });
  await p.keyboard.press('Escape'); await p.waitForTimeout(300); const esc = await S();
  await p.keyboard.press('KeyM'); await p.waitForTimeout(300); const m = await S();
  await p.click('#mapbody .pin[data-k="forest"]'); await p.waitForTimeout(2500); const go = await S();
  const checks = { opens: a.open && a.pins === 4 && a.sel === 'church' && a.go === 'ENTER · Kirche', escCloses: !esc.open, mOpens: m.open, pinTravels: !go.open && go.place === 'forest' && go.mg, noErrors: !errs.length };
  console.log(JSON.stringify(checks), errs); await b.close(); process.exit(Object.values(checks).every(Boolean) ? 0 : 1); })();
