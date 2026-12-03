// Runs every test against dist/test.html (or GAME_URL). Screenshots go to tests/out/.
//   npm run build && npm test          npm test -- smoke        (only the tests whose name contains "smoke")
import { spawnSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const DIR = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(DIR, 'out'), only = process.argv[2] || '';
if (!process.env.GAME_URL && !fs.existsSync(path.join(DIR, '../dist/test.html'))) { console.error('dist/test.html is missing: run `npm run build` first'); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });
const tests = fs.readdirSync(DIR).filter(f => f.endsWith('.js') && f !== 'url.js' && f.includes(only)).sort();
let failed = 0;
for (const t of tests) {
  process.stdout.write(`\n== ${t}\n`);
  const r = spawnSync(process.execPath, [path.join(DIR, t)], { cwd: OUT, stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8', timeout: 300000 });
  process.stdout.write(r.stdout || '');
  // the original tests print "errors [...]" at the end: anything but an empty list fails them
  const bad = r.status !== 0 || /errors \[(?!\])/.test(r.stdout || '');
  if (bad) { failed++; console.log(`!! ${t} failed`); }
}
console.log(`\n${tests.length - failed}/${tests.length} tests passed`); process.exit(failed ? 1 : 0);
