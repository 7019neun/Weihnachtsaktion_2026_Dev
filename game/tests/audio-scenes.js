// the audio scenes the game asks for (game/audio.js), without the engine (works on file://):
// 'title' before Play, 'map' while the travel map is open, with one more soundtrack layer per recorded place,
// the walking scene again once the map is closed, and the garden's layers per caught hen.
const { chromium } = require('playwright');
const { gameUrl } = require('./url.js');
(async () => {
  const b = await chromium.launch(); let fail = 0;
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const state = () => p.evaluate(() => ({ scene: __game.audio.scene, layers: __game.audio.layers, map: __game.map.isOpen }));
  const dev = async (k, ms = 2500) => { await p.evaluate(k => document.querySelector(`#dp [data-dev="${k}"]`).click(), k); await p.waitForTimeout(ms); };
  const check = (ok, what, s) => { if (!ok) fail++; console.log((ok ? 'ok  ' : 'FAIL') + ' ' + what.padEnd(34) + JSON.stringify(s)); };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  // (Dec 10) a finished place shows the quest finisher first: accept the trophy, the hand-over runs, then the map opens
  const accept = async () => { await p.waitForSelector('#finok', { state: 'visible' }); await p.click('#finok'); await p.waitForTimeout(2300); };

  await p.goto(gameUrl('#dev')); await p.waitForTimeout(600);
  let s = await state(); check(s.scene === 'title' && s.layers === null, 'title screen', s);
  await p.click('#tplay'); await p.waitForTimeout(1000);

  await dev('map');                                         // the map, nothing recorded yet
  s = await state(); check(s.map && s.scene === 'map' && same(s.layers, [0]), 'map, 0/4 recorded -> layer 0', s);
  await p.evaluate(() => __game.map.close()); await p.waitForTimeout(300);
  s = await state(); check(!s.map && s.scene === 'garden_bright' && s.layers === null, 'map closed -> garden_bright', s); // stage 7: after the hens, the garden is bright

  await dev('end-church'); await accept();                                  // church recorded: the finisher, then the map opens by itself
  s = await state(); check(s.map && s.scene === 'map' && same(s.layers, [0, 1]), 'map, 1/4 recorded -> layers 0 1', s);
  await dev('end-market'); await accept();                                  // + market
  s = await state(); check(s.map && s.scene === 'map' && same(s.layers, [0, 1, 2]), 'map, 2/4 recorded -> layers 0 1 2', s);

  // the garden: one more layer per hen picked up, all layers once all 7 are home
  await dev('hens');                                        // hen hunt: 4 home, 3 loose, none caught yet
  s = await state(); check(s.scene === 'garden_dark' && same(s.layers, [0]), 'garden hunt, 0 caught -> layer 0', s);
  const catchHen = () => p.evaluate(() => { const h = __game.hens().find(x => x.st === 'loose'); h.st = 'carried'; h.cord = 90 + h.id; h.caught = true; });
  await catchHen(); await p.waitForTimeout(200);
  s = await state(); check(same(s.layers, [0, 1]), 'garden, 1 caught -> layers 0 1', s);
  await catchHen(); await p.waitForTimeout(200);
  s = await state(); check(same(s.layers, [0, 1, 2]), 'garden, 2 caught -> layers 0 1 2', s);
  await dev('homeall');                                     // all 7 home
  s = await state(); check(s.scene === 'garden_dark' && same(s.layers, [0, 1, 2, 3]), 'garden, all home -> all layers', s);

  console.log('errors', JSON.stringify(errs));
  await b.close(); process.exit(fail || errs.length ? 1 : 0);
})();
