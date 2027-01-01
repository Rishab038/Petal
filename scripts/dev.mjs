// npm run dev: a local preview that reloads when details.json, a photo or the code changes.
import http from 'node:http';
import { existsSync, watch } from 'node:fs';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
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

const server = http.createServer(async (q, r) => {
  const where = q.url.split('?')[0];
  if (where === '/changes') { r.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' }); r.write(': hello\n\n'); open.add(r); q.on('close', () => open.delete(r)); return; }
  if (where !== '/' && where !== '/index.html') { r.writeHead(404); return r.end(); }
  const html = await (page || fresh()); r.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); r.end(html);
});
const changed = (what) => { clearTimeout(timer); timer = setTimeout(async () => { console.log(`  ${what} changed, reloading`); await fresh(); for (const r of open) r.write('data: reload\n\n'); }, 120); };
watch(ROOT, (_, f) => f === 'details.json' && changed(f)); if (existsSync(media)) watch(media, (_, f) => !f?.startsWith('.') && changed(`media/${f}`)); watch(path.join(ROOT, 'src'), { recursive: true }, (_, f) => changed(f));
server.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `\n  Port ${port} is busy. Try: PORT=${port + 1} npm run dev\n` : e); process.exit(1); });
server.listen(port, () => {
  const lan = Object.values(networkInterfaces()).flat().find((i) => i.family === 'IPv4' && !i.internal);
  console.log(`\n  Preview: http://localhost:${port}${lan ? `\n  On your phone, same wifi: http://${lan.address}:${port}` : ''}\n  Anything marked “sample” still needs your own words or photo.\n`); fresh();
});
