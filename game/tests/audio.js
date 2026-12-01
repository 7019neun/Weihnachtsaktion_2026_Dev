// the audio interface (engine/audio/audio.js): the audio scene the game reports, pause with the menu,
// and the built-in synth: it still plays, and everything reaches the speakers through its one bus
const { chromium } = require('playwright');
const { gameUrl } = require('./url.js');
const EXPECT = { g0: 'garden', meeting: 'office', church: 'church_rosewindow', market: 'market_run', station: 'station_maze', forest: 'forest_climb', race: 'race', studio: 'studio', garage: 'garage' };
(async () => { const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); let fail = 0;
  for (const [k, want] of Object.entries(EXPECT)) {
    const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { localStorage.setItem('fp-snd', '1'); window.__snd = { osc: 0, toSpeakers: 0 };
      const c = AudioNode.prototype.connect; AudioNode.prototype.connect = function (t, ...a) { if (t instanceof AudioDestinationNode) __snd.toSpeakers++; return c.call(this, t, ...a); };
      const o = OscillatorNode.prototype.start; OscillatorNode.prototype.start = function (...a) { __snd.osc++; return o.apply(this, a); }; });
    await p.goto(gameUrl('#dev')); await p.waitForTimeout(600);
    const title = await p.evaluate(() => __game.audio.scene);
    await p.click('#tplay'); await p.waitForTimeout(1000);
    await p.evaluate(k => document.querySelector(`#dp [data-dev="${k}"]`).click(), k); await p.waitForTimeout(2500);
    const s = await p.evaluate(() => ({ scene: __game.audio.scene, paused: __game.audio.paused, snd: __snd }));
    await p.keyboard.press('Escape'); await p.waitForTimeout(200); const menu = await p.evaluate(() => __game.audio.paused);
    const ok = title === 'title' && s.scene === want && !s.paused && menu && s.snd.toSpeakers <= 1 && !errs.length; if (!ok) fail++;
    console.log((ok ? 'ok  ' : 'FAIL') + ' ' + k.padEnd(8) + JSON.stringify({ title, ...s, pausedInMenu: menu }), errs.join(' | '));
    await p.close();
  }
  await b.close(); process.exit(fail ? 1 : 0); })();
