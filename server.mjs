// Optional standalone multiplayer host. Static-only hosting still supports local runs.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';
import { rooms, schema } from './rooms.mjs';
const types = {
  html: 'text/html',
  webmanifest: 'application/manifest+json',
  js: 'text/javascript',
  css: 'text/css',
  webp: 'image/webp',
  png: 'image/png',
  svg: 'image/svg+xml',
  mp3: 'audio/mpeg',
  txt: 'text/plain',
  ttf: 'font/ttf'
};

export function createGameServer() {
  const db = new DatabaseSync(':memory:');
  db.exec(schema);
  const adapter = {
    prepare(query) {
      const q = db.prepare(query);
      return { bind: (...args) => ({ first: () => q.get(...args), run: () => ({ meta: q.run(...args) }) }) };
    }
  };
  const server = createServer(async (req, res) => {
    const fail = (code) => {
      res.writeHead(code);
      res.end();
    };
    try {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname === '/api/rooms') {
        if (req.method !== 'POST') return fail(405);
        let body = '';
        req.setEncoding('utf8');
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 2048) return fail(413);
        }
        const request = new Request(url, {
          method: 'POST',
          headers: { 'content-type': req.headers['content-type'] || '' },
          body
        });
        const result = await rooms(request, adapter);
        res.writeHead(result.status, Object.fromEntries(result.headers));
        res.end(await result.text());
        return;
      }
      if (!['GET', 'HEAD'].includes(req.method)) return fail(405);
      const path = url.pathname === '/' ? '/index.html' : url.pathname;
      if (path !== '/index.html' && !/^\/(assets|src)\/(?:[\w-]+\/)*[\w.-]+$/.test(path)) return fail(404);
      const type = types[path.split('.').pop()];
      if (typeof type !== 'string') return fail(404);
      const file = await readFile(new URL('.' + path, import.meta.url));
      res.writeHead(200, {
        'Content-Type': type,
        'Content-Length': file.length,
        'X-Content-Type-Options': 'nosniff'
      });
      res.end(req.method === 'HEAD' ? null : file);
    } catch (e) {
      fail(e.code === 'ENOENT' ? 404 : 500);
    }
  });
  server.on('close', () => db.close());
  return server;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const host = process.env.HOST || '127.0.0.1',
    port = Number(process.env.PORT || 8000);
  createGameServer().listen(port, host, () => console.log('PeakShredX running on http://' + host + ':' + port));
}
