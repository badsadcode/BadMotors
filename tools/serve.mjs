// Static server for the tool: npm start, then open the printed address.
import http from 'node:http'; import { readFile } from 'node:fs/promises'; import { fileURLToPath } from 'node:url'; import path from 'node:path';
const root = fileURLToPath(new URL('..', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
export const serve = (port = 5180) => new Promise((ok) => {
  const s = http.createServer(async (q, r) => {
    const rel = decodeURIComponent(new URL(q.url, 'http://x').pathname), f = path.join(root, rel === '/' ? 'index.html' : rel);
    if (!f.startsWith(root)) { r.writeHead(403).end(); return; }
    try { const b = await readFile(f); r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(b); } catch { r.writeHead(404).end(); }
  }).listen(port, '127.0.0.1', () => ok(s));
});
if (process.argv[1] === fileURLToPath(import.meta.url)) { await serve(); console.log('BadMotors on http://localhost:5180/'); }
