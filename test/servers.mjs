import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

export const listen = (s, port = 0) => new Promise((ok) => s.listen(port, () => ok(s.address().port)));
export const site = (dir) => http.createServer(async (q, r) => { try { const f = q.url.split('?')[0]; if (f !== '/' && f !== '/index.html') throw 0; r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(await readFile(path.join(dir, 'index.html'))); } catch { r.statusCode = 404; r.end(); } });
/** A webhook that, like the real ones, sends no CORS headers. */
export function webhook({ failFirst = 0 } = {}) {
  const got = []; let fail = failFirst;
  const s = http.createServer((q, r) => { const parts = []; q.on('data', (d) => parts.push(d)); q.on('end', () => { if (fail-- > 0) { q.socket.destroy(); return; } const body = Buffer.concat(parts).toString('utf8'), o = { method: q.method }; for (const m of body.matchAll(/name="(\w+)"\r\n\r\n([\s\S]*?)\r\n--/g)) o[m[1]] = m[2]; got.push(o); r.statusCode = 204; r.end(); }); });
  return { server: s, got };
}
