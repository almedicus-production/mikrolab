import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { WebSocketServer } from 'ws';
import { Lobby } from './lobby.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
// Faqat shu yo'llar tashqariga beriladi (server kodi, node_modules va h.k. emas).
const PUBLIC = [/^\/index\.html$/, /^\/config\.js$/, /^\/src\/(client|shared)\//, /^\/vendor\//, /^\/assets\//];
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.md': 'text/plain; charset=utf-8',
};
const ZIP = new Set(['.html', '.js', '.css', '.json', '.svg']);
const zipCache = new Map();

function serve(req, res) {
  const fail = (code) => { res.writeHead(code, { 'content-type': 'text/plain; charset=utf-8' }); res.end(code === 404 ? 'Topilmadi' : 'Xato'); };
  if (req.method !== 'GET' && req.method !== 'HEAD') return fail(405);
  let url;
  try { url = path.posix.normalize(decodeURIComponent(req.url.split('?')[0])); } catch { return fail(400); }
  if (url === '/health') return res.writeHead(200).end('ok');
  if (url === '/') url = '/index.html';
  if (url.includes('\0') || !PUBLIC.some((r) => r.test(url))) return fail(404);
  const file = path.join(ROOT, url);
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return fail(404);
    const ext = path.extname(file), etag = `"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`;
    const head = {
      'content-type': TYPES[ext] ?? 'application/octet-stream', etag, 'x-content-type-options': 'nosniff',
      'cache-control': /^\/(vendor|assets)\//.test(url) ? 'public, max-age=86400' : 'no-cache',
    };
    if (req.headers['if-none-match'] === etag) return res.writeHead(304, head).end();
    if (ZIP.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '')) {
      let hit = zipCache.get(file);
      if (hit?.etag !== etag) zipCache.set(file, hit = { etag, buf: zlib.gzipSync(fs.readFileSync(file)) });
      res.writeHead(200, { ...head, 'content-encoding': 'gzip', vary: 'accept-encoding', 'content-length': hit.buf.length });
      return res.end(req.method === 'HEAD' ? undefined : hit.buf);
    }
    res.writeHead(200, { ...head, 'content-length': st.size });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });
}

export function createServer(options = {}) {
  const server = http.createServer(serve);
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 2048 });
  const lobby = new Lobby(options);
  wss.on('connection', (ws) => {
    ws.isAlive = true;
    let tokens = 30, last = Date.now();
    const conn = lobby.connect((msg) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(msg)));
    ws.on('pong', () => { ws.isAlive = true; });
    ws.on('message', (data, binary) => {
      const now = Date.now();
      tokens = Math.min(30, tokens + ((now - last) / 1000) * 10); last = now;
      if (--tokens < 0) return ws.close(1008, 'juda tez');
      let msg;
      try { msg = binary ? null : JSON.parse(data); } catch { /* yaroqsiz */ }
      if (msg && typeof msg === 'object' && !Array.isArray(msg)) lobby.handle(conn, msg);
    });
    ws.on('error', () => {});
    ws.on('close', () => lobby.disconnect(conn));
  });
  const beat = setInterval(() => wss.clients.forEach((ws) => {
    if (!ws.isAlive) return ws.terminate();
    ws.isAlive = false; ws.ping();
  }), 15000);
  server.on('close', () => clearInterval(beat));
  return { server, wss, lobby };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT) || 3000;
  createServer().server.listen(port, () => console.log(`Zerikma tayyor: http://localhost:${port}`));
}
