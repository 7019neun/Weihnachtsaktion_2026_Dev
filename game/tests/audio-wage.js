// the wage audio engine in the game (http only: the engine fetches its files, which browsers block on file://):
// it starts, the developer menu's Audio section lists the delivered scenes, a forced scene plays, the mixer works,
// and the menu (but not the developer menu) turns the music down.
//   npm run serve            then   GAME_URL=http://localhost:8080/test.html npm test -- audio-wage
const { chromium } = require('playwright');
const { gameUrl } = require('./url.js');
if (!/^https?:/.test(process.env.GAME_URL || '')) { console.log('skipped: needs GAME_URL over http (the engine fetches its files)'); console.log('errors []'); process.exit(0); }

(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { localStorage.setItem('fp-snd', '1'); });
  const until = async (fn, arg, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await p.evaluate(fn, arg)) return true; await p.waitForTimeout(100); } return false; };
  const dev = () => p.evaluate(() => { const d = __game.audio.backend.dev; return d && { requested: d.requested, playing: d.playing, override: d.override, loading: d.loading, mix: d.mix, active: d.audio.activeScene && d.audio.activeScene.name, delivered: d.delivered }; });
  let fail = 0; const check = (ok, what, info) => { if (!ok) fail++; console.log((ok ? 'ok  ' : 'FAIL') + ' ' + what + (info ? ' ' + JSON.stringify(info) : '')); };

  await p.goto(gameUrl('#dev'));
  check(await until(() => __game.audio.backend.name === 'wage'), 'engine started (manifest loaded)', await p.evaluate(() => __game.audio.backend.name));
  await p.click('#tplay'); await p.waitForTimeout(1000);
  let d = await dev();
  check(d && d.delivered.length > 0, 'delivered scenes in the manifest', d && d.delivered);

  await p.keyboard.press('+'); await p.waitForTimeout(400);                 // developer menu
  check(await p.isVisible('#daud #dasc'), 'Audio section with scene picker');
  const opts = await p.$$eval('#dasc option', os => os.map(o => o.value));
  check(opts[0] === '' && d && opts.slice(1).join() === d.delivered.join(), 'picker lists Follow + every delivered scene', opts);
  check(!(await p.evaluate(() => __game.audio.paused)), 'music not ducked while the developer menu is open');

  const target = d.delivered.includes('forest') ? 'forest' : d.delivered[0];
  await p.selectOption('#dasc', target);
  check(await until(t => { const x = __game.audio.backend.dev; return x.playing === t && !x.loading && x.audio.activeScene && x.audio.activeScene.name === t; }, target), 'forced scene plays: ' + target, await dev());
  check(await p.$$eval('#daud .dalay [data-layer]', bs => bs.length) > 0, 'layer buttons for the forced soundtrack');

  await p.evaluate(() => { const r = document.querySelectorAll('#daud .dafad')[1].querySelectorAll('input')[1]; r.value = '0.4'; r.dispatchEvent(new Event('input')); });
  d = await dev(); check(d.mix.music === 0.4, 'music fader -> mix', d.mix);
  await p.click('#damixreset'); d = await dev(); check(Object.values(d.mix).every(v => v === 1), 'reset mixer', d.mix);

  await p.click('#dback'); await p.waitForTimeout(300);                    // back to the normal menu
  check(await p.evaluate(() => __game.audio.paused && __game.audio.pauseKind === 'menu'), 'menu pauses (music down)');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  d = await dev(); check(d.override === target && d.active === target, 'override stays after closing the menu', d);

  await p.keyboard.press('+'); await p.waitForTimeout(300);
  await p.selectOption('#dasc', ''); await p.waitForTimeout(300);
  d = await dev(); check(d.override === null && d.playing === d.requested, 'Follow the game hands control back', d);

  console.log('errors', JSON.stringify(errs));
  await b.close(); process.exit(fail || errs.length ? 1 : 0);
})();
