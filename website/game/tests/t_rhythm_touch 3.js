// phone: in the rhythm game the arrows are bigger and a sloppy tapper (off-centre, between buttons) still gets through the song
const { chromium } = require('playwright');
const { gameUrl } = require('./url.js');
(async () => { const b = await chromium.launch(); const errs = [];
  for (const [n, w, h] of [['phone', 844, 390], ['iPhone SE', 667, 375]]) {
    const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }); p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { try { localStorage.setItem('fp-snd', '0'); } catch (e) {} });
    await p.goto(gameUrl('#dev')); await p.waitForTimeout(900); await p.tap('#tplay'); await p.waitForTimeout(2000);
    const G = (f, a) => p.evaluate(f, a);
    await G(() => document.querySelector('#dp [data-dev="church"]').click()); await p.waitForTimeout(400); await p.waitForFunction(() => __game.story.mg && __game.story.fadeDir === 0, null, { timeout: 15000 }); await p.waitForTimeout(400);
    const puzzle = await G(() => ({ ctx: __game.ctx(), arrow: Math.round(document.querySelector('.pad[data-k="up"]').getBoundingClientRect().width) }));
    await G(() => { const m = __game.story.mg; m.phase = 'beam'; m.bt = 1.45; });
    await p.waitForFunction(() => __game.rh() && __game.rh().song, null, { timeout: 8000 }); await p.waitForTimeout(300);
    const rh = await G(() => { const d = document.querySelector('#touch .dpad').getBoundingClientRect(), z = document.getElementById('rzone').getBoundingClientRect(); return { ctx: __game.ctx(), arrow: Math.round(document.querySelector('.pad[data-k="up"]').getBoundingClientRect().width), cross: Math.round(d.width), hitArea: Math.round(z.width), cx: d.left + d.width / 2, cy: d.top + d.height / 2, R: d.width / 2 }; });
    await p.screenshot({ path: `rt-${n.replace(' ', '')}.png` });
    const cdp = await p.context().newCDPSession(p); let taps = 0, sloppy = 0; const V = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    const t0 = Date.now();
    while (Date.now() - t0 < 30000) {
      const s = await G(() => { const R = __game.rh(); if (!R || !R.song) return null; const n = R.song.find(n => !n.res && Math.abs(R.st - n.t) < 0.05); return n ? n.dir : ''; });
      if (s === null) break;
      if (s) { const v = V[s], k = 0.35 + Math.random() * 0.75, jx = (Math.random() - 0.5) * rh.R * 0.9, jy = (Math.random() - 0.5) * rh.R * 0.9; // off-centre, often between buttons or past them
        const x = rh.cx + v[0] * rh.R * k + (v[0] ? 0 : jx), y = rh.cy + v[1] * rh.R * k + (v[1] ? 0 : jy);
        const onButton = await G(([x, y]) => { const e = document.elementsFromPoint(x, y).find(e => e.classList && e.classList.contains('pad')); return e ? e.dataset.k : null; }, [x, y]); if (onButton !== s) sloppy++;
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] }); await p.waitForTimeout(60); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); taps++; await p.waitForTimeout(120); }
      else await p.waitForTimeout(10);
    }
    await p.waitForFunction(() => __game.story.rec.church, null, { timeout: 8000 }).catch(() => {});
    const done = await G(() => ({ recorded: !!__game.story.rec.church, tries: (__game.rh() || {}).tries }));
    console.log(n.padEnd(9), JSON.stringify({ puzzle, rhythm: { ctx: rh.ctx, arrow: rh.arrow, cross: rh.cross, hitArea: rh.hitArea }, taps, tapsNotOnTheRightButton: sloppy, ...done }));
    await p.close(); }
  console.log('errors', errs); await b.close(); })();
