// the revised TV tower: the top with the basket and the antenna (camera a bit lower to show the mast), and the shaft
const { chromium } = require('playwright');
const { gameUrl } = require('./url.js');
(async () => { const b = await chromium.launch(); const errs = [];
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem('fp-snd', '0'); } catch (e) {} });
  await p.goto(gameUrl('#dev')); await p.waitForTimeout(900); await p.click('#tplay'); await p.waitForTimeout(2000);
  const G = (f, a) => p.evaluate(f, a);
  await G(() => document.querySelector('#dp [data-dev="forest"]').click()); await p.waitForTimeout(400); await p.waitForFunction(() => __game.story.mg && __game.story.mg.hj && __game.story.fadeDir === 0, null, { timeout: 15000 });
  await G(() => { document.getElementById('quest').style.visibility = 'hidden'; }); await p.waitForTimeout(400);
  await G(() => { const m = __game.story.mg; m.y = 800; m.cam = 720; m.maxY = 800; m.vy = 200; }); await p.waitForTimeout(400); await p.screenshot({ path: 'tw2-mid.png' });
  await G(() => { const m = __game.story.mg, g = m.P.find(q => q.type === 'goal'), VW = document.getElementById('game').width, VH = document.getElementById('game').height; m.x = VW / 2 + 30; m.y = g.y - 40; m.py = m.y; m.vy = 230; m.cam = g.y - VH * 0.55; m.maxY = m.y; });
  await p.waitForFunction(() => __game.story.mg && __game.story.mg.phase !== 'play', null, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(2200); await p.screenshot({ path: 'tw2-top.png' });
  console.log('errors', errs); await b.close(); })();
