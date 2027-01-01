// Opens a headless Chrome through Playwright for the scripts that draw.
import { createRequire } from 'node:module';
import http from 'node:http';
import esbuild from 'esbuild';

export async function openBrowser(options = {}) {
  let chromium;
  try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch {
    throw new Error('This script draws with a headless Chrome. Install it once:\n  npm i -D playwright\n  npx playwright install chromium');
  }
  return chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...options });
}

/** Bundle one file, open it in a page and hand the page to `work`. */
export async function withBundle(entry, work, { head = '' } = {}) {
  const js = (await esbuild.build({ entryPoints: [entry], bundle: true, write: false, format: 'iife', define: { __PREVIEW__: 'false' }, logLevel: 'error' })).outputFiles[0].text;
  const server = http.createServer((q, r) => {
    if (q.url === '/app.js') { r.setHeader('content-type', 'text/javascript; charset=utf-8'); return r.end(js); }
    r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(`<!doctype html><meta charset="utf-8">${head}<body style="margin:0"><script src="/app.js"></script>`);
  });
  await new Promise((ok) => server.listen(0, ok));
  const browser = await openBrowser();
  try {
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.error(e.message));
    await page.goto(`http://localhost:${server.address().port}/`);
    return await work(page);
  } finally { await browser.close(); server.close(); }
}
export const bytes = (dataUrl) => Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');
