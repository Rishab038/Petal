// npm test            everything, a few minutes
// npm test -- quick   only the quick checks
// npm test -- phone   one screen size: phone, bars, small, wide or photos
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { openBrowser } from '../scripts/lib/browser.mjs';
import * as checks from './checks.mjs';
import { ROOT, makeFixture } from './fixture.mjs';
import { listen, site, webhook } from './servers.mjs';
import { SIZES, walk } from './walk.mjs';

const only = process.argv.slice(2), want = (...names) => !only.length || names.some((n) => only.includes(n)), HOOK = 4711;
/** A made-up page whose pings go to its own port. */
async function fixture(name, port, change = () => {}) { const f = await makeFixture(name, change, `http://localhost:${port}/hook`), r = spawnSync('node', ['scripts/build.mjs', ...f.args], { cwd: ROOT, encoding: 'utf8' }); if (r.status) throw new Error(r.stderr); return { ...f, port }; }

const jobs = []; let fixtures = 0;
async function walkIn(size, photos = false) {
  const f = await fixture(`walk-${++fixtures}`, HOOK + 10 + fixtures, photos ? undefined : (d) => { d.days = []; d.letter[3] = 'Turn the page. It is waiting under the tree.'; }), s = site(path.join(f.dir, 'dist')), h = webhook(), url = `http://localhost:${await listen(s)}/`; await listen(h.server, f.port);
  const browser = await openBrowser(); try {
    const { fails } = await walk(browser, url, size, { photos, hooks: `http://localhost:${f.port}/hook` }), got = h.got.map((g) => g.event).join(); if (got !== 'opened,yes') fails.push(`the webhook got: ${got}`); return fails;
  } finally { await browser.close(); s.close(); h.server.close(); }
}
for (const size of Object.keys(SIZES)) if (want(size)) jobs.push([`the whole page at ${SIZES[size].slice(0, 2).join('×')}`, () => walkIn(size)]);
if (want('photos')) jobs.push(['the whole page with photos', () => walkIn('phone', true)]);
if (want('quick')) {
  await checks.template(); const f = await fixture('quick', HOOK), heard = await fixture('pings', HOOK + 1), open = await fixture('any', HOOK + 2, (d) => { d.days = []; d.lock = { question: 'What’s one thing you like about me?', answers: 'any', hint: '' }; }), on = (fn, of = f) => async () => { const b = await openBrowser(); try { return await fn(b, of, of.port); } finally { await b.close(); } };
  jobs.unshift(['what the build refuses', checks.refuses], ['nothing private in the source', () => checks.sealed(f)], ['the question above a keyboard', on(checks.keyboard)], ['pings, one retry, ?test', on(checks.pings, heard)], ['a question any answer opens', on(checks.anything, open)], ['a slow connection', on(checks.slow)], ['without 3D, with reduced motion', on(checks.stills)], ['3D that draws nothing', on(checks.blank)], ['shaking the phone, swiping, tapping', on(checks.shaking)], ['on the real clock', on(checks.live)]);
}
// Two at a time: drawing 3D without a graphics card keeps a whole core busy.
let failed = 0; const next = async () => { for (let j; (j = jobs.shift());) { const t = Date.now(); let bad; try { bad = await j[1](); } catch (e) { bad = [e.message.split('\n').slice(0, 3).join(' ')]; } if (bad.length) failed++; console.log(`${bad.length ? 'FAILED' : 'ok    '} ${j[0]} (${Math.round((Date.now() - t) / 1000)} s)${bad.map((b) => `\n         ${b}`).join('')}`); } };
await Promise.all([next(), next()]); console.log(failed ? `\n${failed} failed.` : '\nAll fine. Pictures of every step are in test/out/shots.'); process.exit(failed ? 1 : 0);
