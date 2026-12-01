// the beam follows the movement (diagonal on keys, exact joystick angle on phones); no halo around the player
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const errs = [];
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem('fp-snd', '0'); } catch (e) {} });
  await p.goto('file://' + process.cwd() + '/test.html#dev'); await p.waitForTimeout(900); await p.click('#tplay'); await p.waitForTimeout(2000);
  const G = (f, a) => p.evaluate(f, a);
  await G(() => document.querySelector('#dp [data-dev="hens"]').click()); await p.waitForTimeout(400); await p.waitForFunction(() => __game.story.fadeDir === 0 && !__game.dlg.open, null, { timeout: 15000 }).catch(() => {});
  await G(() => { document.getElementById('quest').style.visibility = 'hidden'; __game.p.x = 12 * 16; __game.p.y = 30 * 16; }); await p.waitForTimeout(300);
  await p.keyboard.down('ArrowRight'); await p.keyboard.down('ArrowUp'); await p.waitForTimeout(450); await p.screenshot({ path: 'fl4-diag.png' }); await p.keyboard.up('ArrowUp'); await p.keyboard.up('ArrowRight');
  await p.waitForTimeout(500); await p.screenshot({ path: 'fl4-stop.png' }); await p.close();
  // phone: joystick at an odd angle
  const q = await b.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }); q.on('pageerror', e => errs.push(e.message));
  await q.addInitScript(() => { try { localStorage.setItem('fp-snd', '0'); } catch (e) {} });
  await q.goto('file://' + process.cwd() + '/test.html#dev'); await q.waitForTimeout(900); await q.tap('#tplay'); await q.waitForTimeout(2000);
  await q.evaluate(() => document.querySelector('#dp [data-dev="hens"]').click()); await q.waitForTimeout(400); await q.waitForFunction(() => __game.story.fadeDir === 0 && !__game.dlg.open, null, { timeout: 15000 }).catch(() => {});
  await q.evaluate(() => { document.getElementById('quest').style.visibility = 'hidden'; __game.p.x = 12 * 16; __game.p.y = 30 * 16; }); await q.waitForTimeout(300);
  const bb = await q.locator('#stick .sbase').boundingBox(), cdp = await q.context().newCDPSession(q), cx = bb.x + bb.width / 2, cy = bb.y + bb.height / 2;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cy, id: 1 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx + bb.width * 0.4, y: cy - bb.width * 0.15, id: 1 }] }); // about 20 degrees above the right
  await q.waitForTimeout(700); await q.screenshot({ path: 'fl4-stick.png' }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  console.log('errors', errs); await b.close(); })();
