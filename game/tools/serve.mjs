// A small static server for dist/ (the audio engine loads its files with fetch, which browsers block on file://).
//   node tools/serve.mjs [port]      ->  http://localhost:8080/  (test page: /test.html#dev)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.wav': 'audio/wav', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

export function serve(port = 8080) {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
    const file = path.join(ROOT, path.normalize(p));
    if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('not found: ' + p); return; }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(data);
    });
  });
  server.listen(port, () => console.log(`serving dist/ at http://localhost:${port}/`));
  return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) serve(Number(process.argv[2]) || 8080);
