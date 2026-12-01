// A small static server for dist/ (the audio engine loads its files with fetch, which browsers block on file://).
//   node tools/serve.mjs [port]      ->  http://localhost:8080/  (test page: /test.html#dev)
// It listens on every network interface, so phones and other computers in the same network can open
// http://<this computer's IP>:8080/. Caching as in production (tools/cache-headers.mjs): the converted audio is kept
// by the browser, everything else is revalidated (304 when unchanged); text is gzipped.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { cacheControl } from './cache-headers.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const GZIP = /^(text\/|application\/json|image\/svg)/;

export function serve(port = 8080) {
  const server = http.createServer((req, res) => {
    let p; try { p = decodeURIComponent((req.url || '/').split(/[?#]/)[0]).replace(/\/{2,}/g, '/'); } catch (e) { res.writeHead(400); res.end(); return; }
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(ROOT, path.normalize(p));
    if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
    fs.stat(file, (err, st) => {
      if (err || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('not found: ' + p); return; }
      const type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
      const etag = `"${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}"`;
      const head = { 'Content-Type': type, 'Cache-Control': cacheControl(file), ETag: etag, 'Last-Modified': st.mtime.toUTCString(), Vary: 'Accept-Encoding' };
      if (req.headers['if-none-match'] === etag) { res.writeHead(304, head); res.end(); return; }
      fs.readFile(file, (err2, data) => {
        if (err2) { res.writeHead(500); res.end(); return; }
        if (GZIP.test(type) && /\bgzip\b/.test(req.headers['accept-encoding'] || '') && data.length > 1024) {
          zlib.gzip(data, (e3, z) => {
            if (e3) { res.writeHead(200, head); res.end(data); return; }
            res.writeHead(200, { ...head, 'Content-Encoding': 'gzip' }); res.end(z);
          });
          return;
        }
        res.writeHead(200, head); res.end(req.method === 'HEAD' ? undefined : data);
      });
    });
  });
  server.listen(port, () => console.log(`serving dist/ at http://localhost:${port}/ (other devices: http://<this computer's IP>:${port}/)`));
  return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) serve(Number(process.argv[2]) || 8080);
