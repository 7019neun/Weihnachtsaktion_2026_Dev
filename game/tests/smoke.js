// every entry of the developer menu: opened, played for a moment with a few keys; no errors allowed
const { chromium } = require('playwright');
const { gameUrl } = require('./url.js');
const EXPECT = { g0: 'garden', hens: 'garden', homeall: 'garden', meeting: 'office', church: 'church', market: 'market', station: 'station', forest: 'forest',
  all4: 'garden', race: 'race', homecut: 'studio', studio: 'studio', daw: 'studio', after: 'office', ending: 'garden', free: 'garden', garage: 'garage' };
// (Dec 16) the entries come from the developer menu itself (src/debug/dev-menu.js DEV_ITEMS): 'carkey' was removed there
const ITEMS = [...require('fs').readFileSync(require('path').join(__dirname, '../src/debug/dev-menu.js'), 'utf8').matchAll(/\{ k: '([a-z0-9-]+)'/g)].map(m => m[1]);
(async () => { const b = await chromium.launch(); let fail = 0;
  for (const k of ITEMS) {
    const errs = [], p = await b.newPage({ viewport: { width: 1280, height: 800 } });
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.addInitScript(() => { try { localStorage.setItem('fp-snd', '0'); } catch (e) {} });
    await p.goto(gameUrl('#dev')); await p.waitForTimeout(700); await p.click('#tplay'); await p.waitForTimeout(1200);
    await p.evaluate(k => document.querySelector(`#dp [data-dev="${k}"]`).click(), k); await p.waitForTimeout(2500);
    for (const key of ['Enter', 'ArrowRight', 'Space', 'ArrowUp', 'Enter', 'ArrowLeft']) { await p.keyboard.down(key); await p.waitForTimeout(250); await p.keyboard.up(key); }
    const place = await p.evaluate(() => __game.story.place); await p.screenshot({ path: `smoke-${k}.png` });
    const ok = !errs.length && (!EXPECT[k] || EXPECT[k] === place); if (!ok) fail++;
    console.log((ok ? 'ok  ' : 'FAIL') + ' ' + k.padEnd(12) + place + (errs.length ? '  errors: ' + errs.join(' | ') : ''));
    await p.close();
  }
  await b.close(); process.exit(fail ? 1 : 0); })();
