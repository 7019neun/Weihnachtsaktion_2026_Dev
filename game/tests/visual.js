// Visual regression: every entry of the developer menu, played on a fixed clock with fixed random numbers, rendered and
// compared pixel by pixel with its recorded picture (tests/golden/). The safety net for refactoring: a step that should
// change nothing on screen must pass with 0 differing pixels.
//   npm test -- visual                    compare (diff pictures of failures go to tests/out/)
//   UPDATE=1 node tests/visual.js         record the pictures again (after a change that is meant to look different)
//   VISUAL_ONLY=g0,market …               only these entries
// The garden entries and the forest run twice: without WebGL2 (the pixel fog) and with it (software WebGL: the GPU fog and smoke).
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const { gameUrl } = require('./url.js');

const GOLD = path.join(__dirname, 'golden'), UPDATE = !!process.env.UPDATE, LIMIT = Number(process.env.VISUAL_LIMIT || 0); // allowed share of differing pixels
// the entries come from the developer menu itself (src/debug/dev-menu.js DEV_ITEMS), so a new entry is tested at once
const ITEMS = [...fs.readFileSync(path.join(__dirname, '../src/debug/dev-menu.js'), 'utf8').matchAll(/\{ k: '([a-z0-9-]+)'/g)].map(m => m[1]);
const GPU_ITEMS = ['g0', 'hens', 'free', 'forest']; // (Dec 16) forest: its ground fog
// VISUAL_ONLY=g0,market: only these entries (faster while working on one place)
const ONLY = (process.env.VISUAL_ONLY || '').split(',').filter(Boolean), pick = list => ONLY.length ? list.filter(k => ONLY.includes(k)) : list;
const FRAME = 1000 / 60;

// in the page before anything else: a clock that only moves when the test says so, and seeded random numbers
function fixedWorld(noGL) {
  // without WebGL2 (the CPU mode): the game falls back to its pixel fog. Headless Chromium would otherwise run WebGL in
  // software, slowly
  if (noGL) { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, o) { return t === 'webgl2' || t === 'webgl' ? null : get.call(this, t, o); }; }
  let s = 0x2026C0DE >>> 0;
  Math.random = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  let vt = 1000; const q = [], T0 = Date.UTC(2026, 11, 16, 18, 0, 0);
  performance.now = () => vt; Date.now = () => T0 + vt;
  window.requestAnimationFrame = cb => { q.push(cb); return q.length; };
  window.__vt = { run(n, ms) { for (let i = 0; i < n; i++) { vt += ms; const c = q.splice(0); for (const f of c) f(vt); } } };
  try { localStorage.setItem('fp-snd', '0'); } catch (e) {}
}

async function shoot(browser, k, gpu) {
  const errs = [], p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const err = t => { t = String(t).split('\n')[0].slice(0, 160); if (!errs.includes(t) && errs.length < 5) errs.push(t); }; // each error once, the first few
  p.on('pageerror', e => err(e.message)); p.on('console', m => { if (m.type() === 'error') err(m.text()); });
  await p.addInitScript(fixedWorld, !gpu);
  await p.goto(gameUrl('#dev'));
  const run = n => p.evaluate(([n, ms]) => window.__vt.run(n, ms), [n, FRAME]);
  const closeHints = async () => { for (let i = 0; i < 3; i++) { const id = await p.evaluate(() => { for (const id of ['hintgo', 'hintov']) { const e = document.getElementById(id); if (e && e.offsetParent && !e.hidden) return id; } return null; }); if (!id) return; await p.evaluate(id => document.getElementById(id).click(), id); await run(10); } };
  await p.waitForTimeout(400); await run(30);
  await p.evaluate(() => document.getElementById('tplay').click()); await run(60);
  await p.evaluate(k => document.querySelector(`#dp [data-dev="${k}"]`).click(), k);
  await p.waitForTimeout(300); await run(150); await closeHints();
  await p.keyboard.down('ArrowRight'); await run(30); await p.keyboard.up('ArrowRight'); await run(20);
  const png = await p.evaluate(() => document.getElementById('game').toDataURL('image/png'));
  return { p, png, errs };
}

// compares two PNG data URLs in the page: the share of pixels that differ (any channel by more than 2) and a diff picture
async function compare(p, a, b) {
  return p.evaluate(async ([a, b]) => {
    const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
    const [A, B] = await Promise.all([load(a), load(b)]);
    if (A.width !== B.width || A.height !== B.height) return { share: 1, n: -1, size: `${A.width}x${A.height} vs ${B.width}x${B.height}` };
    const c = document.createElement('canvas'); c.width = A.width; c.height = A.height; const g = c.getContext('2d');
    g.drawImage(A, 0, 0); const da = g.getImageData(0, 0, c.width, c.height);
    g.clearRect(0, 0, c.width, c.height); g.drawImage(B, 0, 0); const db = g.getImageData(0, 0, c.width, c.height);
    const out = g.createImageData(c.width, c.height); let n = 0;
    for (let i = 0; i < da.data.length; i += 4) {
      const d = Math.max(Math.abs(da.data[i] - db.data[i]), Math.abs(da.data[i + 1] - db.data[i + 1]), Math.abs(da.data[i + 2] - db.data[i + 2]));
      const grey = (db.data[i] + db.data[i + 1] + db.data[i + 2]) / 12;
      if (d > 2) { n++; out.data[i] = 255; out.data[i + 1] = 40; out.data[i + 2] = 60; } else { out.data[i] = out.data[i + 1] = out.data[i + 2] = grey; }
      out.data[i + 3] = 255;
    }
    g.putImageData(out, 0, 0);
    return { share: n / (c.width * c.height), n, diff: n ? c.toDataURL('image/png') : null };
  }, [a, b]);
}

(async () => {
  fs.mkdirSync(GOLD, { recursive: true });
  let fail = 0;
  for (const mode of ['cpu', 'gpu']) {
    const browser = await chromium.launch(mode === 'gpu' ? { args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] } : {});
    for (const k of pick(mode === 'gpu' ? GPU_ITEMS : ITEMS)) {
      const name = `${k}${mode === 'gpu' ? '-gpu' : ''}`, file = path.join(GOLD, name + '.png');
      const { p, png, errs } = await shoot(browser, k, mode === 'gpu');
      const buf = Buffer.from(png.split(',')[1], 'base64');
      if (UPDATE || !fs.existsSync(file)) { fs.writeFileSync(file, buf); console.log(`rec  ${name.padEnd(16)}` + (errs.length ? 'errors: ' + errs.join(' | ') : '')); if (errs.length) fail++; await p.close(); continue; }
      const r = await compare(p, 'data:image/png;base64,' + fs.readFileSync(file).toString('base64'), png);
      const ok = !errs.length && r.share <= LIMIT;
      if (!ok) { fail++; fs.writeFileSync(name + '-now.png', buf); if (r.diff) fs.writeFileSync(name + '-diff.png', Buffer.from(r.diff.split(',')[1], 'base64')); }
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(16)}${r.n ? r.n + ' px differ (' + (r.share * 100).toFixed(2) + ' %)' : 'identical'}${r.size ? ' size ' + r.size : ''}${errs.length ? '  errors: ' + errs.join(' | ') : ''}`);
      await p.close();
    }
    await browser.close();
  }
  console.log(fail ? `errors [${fail} visual]` : 'errors []');
  process.exit(fail ? 1 : 0);
})();
