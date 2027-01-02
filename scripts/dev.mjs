// npm run dev: a local preview that reloads when details.json, a photo or the code changes.
import http from 'node:http';
import https from 'node:https';
import { existsSync, watch } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
import selfsigned from 'selfsigned';
import { Trouble, check, ownDetails, readDetails } from './lib/details.mjs';
import { ROOT, makePage } from './lib/page.mjs';

const media = path.join(ROOT, 'media'), port = Number(process.env.PORT) || 5173, open = new Set(); let page, timer;
await ownDetails(ROOT);
async function make() {
  const { data, problems, samples } = await check(await readDetails(await ownDetails(ROOT)), media, path.join(ROOT, 'assets/samples'));
  return (await makePage(data, { media, preview: true, samples, problems })).html;
}
const sorry = (e) => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Preview</title><body style="font:18px/1.6 Georgia,serif;max-width:34em;margin:12vh auto;padding:0 20px;color:#3B1526;background:#FBF0E4"><h1 style="font-weight:400">The preview can’t be drawn yet</h1><p>${String(e.message).replace(/</g, '&lt;').replace(/\n/g, '<br>')}</p><p>It reloads by itself once that’s fixed.</p><script>new EventSource('/changes').onmessage=()=>location.reload()</script>`;
const fresh = () => { page = make().catch((e) => { if (!(e instanceof Trouble)) console.error(e); else console.error(`  ${e.message}`); return sorry(e); }); return page; };

// Phones only report shaking to pages that come over https, so the phone gets its
// own address with a home-made certificate. It warns once; that is expected.
const home = (a) => (a.startsWith('192.168.') ? 0 : a.startsWith('10.') ? 1 : 2), ips = Object.values(networkInterfaces()).flat().filter((i) => i.family === 'IPv4' && !i.internal).map((i) => i.address).sort((a, b) => home(a) - home(b));
async function certificate() {
  const file = path.join(ROOT, 'node_modules/.cache/petal-globe/certificate.json'), name = ips.join();
  try { const c = JSON.parse(await readFile(file, 'utf8')); if (c.name === name && c.until > Date.now() + 864e5) return c; } catch { /* make a new one */ }
  const until = Date.now() + 300 * 864e5, p = await selfsigned.generate([{ name: 'commonName', value: 'Petal Globe preview' }], { keySize: 2048, algorithm: 'sha256', notAfterDate: new Date(until), extensions: [{ name: 'subjectAltName', altNames: [{ type: 2, value: 'localhost' }, ...ips.map((ip) => ({ type: 7, ip }))] }] }), c = { name, until, key: p.private, cert: p.cert };
  await mkdir(path.dirname(file), { recursive: true }); await writeFile(file, JSON.stringify(c), { mode: 0o600 }); return c;
}

const answer = async (q, r) => {
  const where = q.url.split('?')[0], host = (q.headers.host || '').replace(/:\d+$/, '');
  if (safe && !q.socket.encrypted && ips.includes(host)) { r.writeHead(302, { location: `https://${host}:${port + 1}${q.url}` }); return r.end(); }
  if (where === '/changes') { r.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' }); r.write(': hello\n\n'); open.add(r); q.on('close', () => open.delete(r)); return; }
  if (where !== '/' && where !== '/index.html') { r.writeHead(404); return r.end(); }
  const html = await (page || fresh()); r.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); r.end(html);
};
let safe = null; const server = http.createServer(answer);
const changed = (what) => { clearTimeout(timer); timer = setTimeout(async () => { console.log(`  ${what} changed, reloading`); await fresh(); for (const r of open) r.write('data: reload\n\n'); }, 120); };
watch(ROOT, (_, f) => f === 'details.json' && changed(f)); if (existsSync(media)) watch(media, (_, f) => !f?.startsWith('.') && changed(`media/${f}`)); watch(path.join(ROOT, 'src'), { recursive: true }, (_, f) => changed(f));
server.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `\n  Port ${port} is busy. Try: PORT=${port + 1} npm run dev\n` : e); process.exit(1); });
server.listen(port, async () => {
  if (ips.length) try { const c = await certificate(), t = https.createServer(c, answer); await new Promise((ok, no) => t.once('error', no).listen(port + 1, ok)); safe = t; } catch (e) { console.warn(`  No address for your phone: ${e.code === 'EADDRINUSE' ? `port ${port + 1} is busy` : e.message}`); }
  console.log(`\n  Preview: http://localhost:${port}`);
  if (safe) console.log(`  On your phone, same wifi: https://${ips[0]}:${port + 1}\n  The phone warns about this address once. It’s your own computer, so go on:\n    iPhone: Show Details, then “visit this website”. Android: Advanced, then Proceed.${ips.length > 1 ? `\n  If that one doesn’t open, try ${ips.slice(1).map((i) => `https://${i}:${port + 1}`).join(' or ')}` : ''}`);
  console.log('\n  Anything marked “sample” still needs your own words or photo.\n'); fresh();
});
