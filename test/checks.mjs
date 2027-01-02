// The quick checks: what is readable in the file, photos, pings, a slow
// connection, the keyboard, still pictures, and what the build refuses.
import { spawnSync } from 'node:child_process';
import { webcrypto } from 'node:crypto';
import http from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { check, readDetails } from '../scripts/lib/details.mjs';
import { OUT, ROOT, makeFixture } from './fixture.mjs';
import { listen, site, webhook } from './servers.mjs';
import { audit } from './walk.mjs';

const SHOTS = path.join(OUT, 'shots/checks'), un = (s) => Buffer.from(s, 'base64');
const html = (f) => readFile(path.join(f.dir, 'dist/index.html'), 'utf8');

/** In these checks nobody answers the ping, which Chrome mentions in its console. */
const real = (logs) => logs.filter((l) => !/ERR_CONNECTION_REFUSED/.test(l));

/** Opens the page in a fresh browser window, moved by hand unless `live`. */
async function visit(browser, url, { size = [390, 844], live = false, ...more } = {}) {
  const context = await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: true, isMobile: true, ...more }), page = await context.newPage(), logs = [];
  page.setDefaultTimeout(30000); page.on('pageerror', (e) => logs.push(e.message)); page.on('console', (m) => m.type() === 'error' && logs.push(m.text()));
  if (!live) await page.addInitScript(() => { window.__petalManual = true; });
  if (url) await page.goto(url); return { page, context, logs };
}
async function unlock(page, live = false) {
  await page.click('#start'); await page.waitForSelector('.asking'); await page.fill('#guess', 'lumiere'); await page.keyboard.press('Enter');
  if (!live) { await page.waitForFunction(() => window.petalOpened); await page.evaluate(() => window.petalOpened()); } await page.waitForFunction(() => !document.querySelector('#gate'));
}
/** From the letter to the question, with still pictures. */
async function toQuestion(page) {
  await page.evaluate(() => { const t = document.querySelector('.cards'); t.scrollTo({ left: t.scrollWidth, behavior: 'instant' }); }); await page.waitForFunction(() => !document.querySelector('#globe').hidden && document.querySelector('.stills'));
  await page.evaluate(() => scrollTo({ top: document.querySelector('#globe').offsetTop, behavior: 'instant' })); await page.waitForFunction(() => window.petalStep(0).seen && document.querySelector('.tell').textContent);
  for (let i = 0; i < 4; i++) { await page.keyboard.press('Space'); await page.evaluate(() => window.petalStep(3.4)); } await page.waitForSelector('.choice.in');
}
const shot = async (page, name) => { await mkdir(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, `${name}.png`) }); };

/* ---------------------------------------------------------------- without a browser */
export async function refuses() {
  const bad = [], run = spawnSync('node', ['scripts/build.mjs', '--details', path.join(OUT, 'template.json'), '--media', path.join(OUT, 'nothing'), '--out', path.join(OUT, 'never')], { cwd: ROOT, encoding: 'utf8' });
  for (const f of ['her is still TODO', 'lock.answers[0] is still TODO', 'days[0].photo', 'days[0].date', 'days[2].caption', 'days[0].clip.file', 'ticket.place', 'ticket.date']) if (!run.stderr.includes(f)) bad.push(`the build doesn’t name ${f}`); if (run.status !== 1) bad.push('the build accepts TODO');
  const base = await makeFixture('refuse'), good = JSON.parse(await readFile(path.join(base.dir, 'details.json'), 'utf8')), media = path.join(base.dir, 'media');
  const cases = {
    'nothing wrong': [() => {}, null], 'ping uses ntfy.sh': [(d) => { d.ping = 'https://ntfy.sh/x'; }, 'ping uses ntfy.sh'], 'ping http': [(d) => { d.ping = 'http://a.example/x'; }, 'ping isn’t a full'], 'no photos': [(d) => { d.days = []; }, null], 'two photos': [(d) => { d.days.pop(); }, 'days has 2 photos'], 'six photos': [(d) => { d.days.push(...d.days); }, 'days has 6 photos'],
    'odd date': [(d) => { d.days[1].date = '14/3/2026'; }, 'days[1].date is “14/3/2026”'], 'no such day': [(d) => { d.days[1].date = '2026-02-30'; }, 'days[1].date'], 'future photo': [(d) => { d.days[2].date = '2099-01-01'; }, 'in the future'], 'past date': [(d) => { d.ticket.date = '2020-01-01'; }, 'ticket.date (2020-01-01) has already passed'], 'odd time': [(d) => { d.ticket.time = '7pm'; }, 'ticket.time'],
    'missing photo': [(d) => { d.days[0].photo = 'nope.jpg'; }, 'days[0].photo points to media/nope.jpg'], 'any answer': [(d) => { d.lock.answers = 'any'; }, null], 'the word any in a list': [(d) => { d.lock.answers = ['any']; }, null], 'no answer': [(d) => { d.lock.answers = []; }, 'lock.answers needs'], 'empty answer': [(d) => { d.lock.answers = ['the cafe', '!!']; }, 'lock.answers[1]'], 'local number': [(d) => { d.whatsapp = '098765 43210'; }, 'whatsapp'], 'hair': [(d) => { d.look.him.hair = 'braid'; }, 'look.him.hair'], 'colour': [(d) => { d.look.her.skin = 'brown'; }, 'look.her.skin'], 'other case': [(d) => { d.days[0].photo = '1.JPEG'; }, null],
  };
  for (const [name, [change, want]] of Object.entries(cases)) { const d = structuredClone(good); change(d); const { problems } = await check(d, media, path.join(ROOT, 'assets/samples')); if (want ? !problems.some((p) => p.includes(want)) : problems.length) bad.push(`${name}: got ${problems.join(' | ') || 'no problem'}`); }
  return bad;
}

export async function sealed(f) {
  const bad = [], page = await html(f), d = f.details, low = page.toLowerCase(), plain = Buffer.from(page.replace(/[^\x20-\x7e]/g, ' ')).toString();
  const copy = (await import('../scripts/lib/copy.mjs')).copy(d.her, d.him), words = [...d.letter, ...d.days.flatMap((x) => [x.caption, x.line, x.date]), d.question, ...Object.values(d.ticket), ...d.lock.answers, '919876543210', ...Object.values(copy).flatMap((v) => (typeof v === 'string' ? [v] : Object.values(v)))].filter((w) => String(w).length > 6);
  const pieces = new Set(words.flatMap((w) => [w, ...w.split(/[.!?…]\s*/)]).filter((w) => w.length > 6));
  for (const w of pieces) if (low.includes(w.toLowerCase()) || low.includes(JSON.stringify(w).slice(1, -1).toLowerCase())) bad.push(`readable in the source: “${w}”`);
  if (/SecretPhone/.test(plain)) bad.push('camera name readable in the source'); if (!/<meta name="robots" content="noindex/.test(page)) bad.push('no noindex'); if (!page.includes('<title>For Anaya</title>')) bad.push('title');
  const links = [...page.replace(/<script type="text\/plain"[\s\S]*?<\/script>/g, '').matchAll(/(?:src|href)=["']?(https?:[^"'\s>]+)/g)].map((m) => m[1]); if (links.length) bad.push(`outside files: ${links.join(', ')}`);
  const order = ['id="gate"', 'id="music"', 'PetalApp=', 'id="sealed"'].map((s) => page.indexOf(s)); if (order.some((x, i) => x < 0 || (i && x < order[i - 1]))) bad.push(`order in the file: ${order}`);
  // open it by hand, without the page’s own code
  const lock = JSON.parse(/"lock":(\{.*?\]\})/.exec(page)[1]), c = webcrypto.subtle; if (lock.rounds !== 210000) bad.push(`rounds: ${lock.rounds}`);
  const open = async (word) => { const w = await c.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: un(lock.salt), iterations: lock.rounds }, await c.importKey('raw', Buffer.from(word), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['decrypt']); for (const k of lock.keys) try { return await c.decrypt({ name: 'AES-GCM', iv: un(k.iv) }, w, un(k.key)); } catch { /* next */ } return null; };
  if (await open('bluedoor')) bad.push('a wrong answer opens it'); const key = await open('lumiere'); if (!key) return [...bad, 'the right answer doesn’t open it'];
  const all = un(/id="sealed">([^<]+)</.exec(page)[1]), body = Buffer.from(await c.decrypt({ name: 'AES-GCM', iv: all.subarray(0, 12) }, await c.importKey('raw', key, 'AES-GCM', false, ['decrypt']), all.subarray(12))), n = body.readUInt32BE(0), data = JSON.parse(body.subarray(4, 4 + n));
  for (const day of data.days) { const [, at, size] = data.files[day.photo], pic = body.subarray(4 + n + at, 4 + n + at + size), m = await sharp(pic).metadata(); if (m.exif || m.xmp || m.iptc || /SecretPhone|GPS/.test(pic.toString('latin1'))) bad.push(`${day.photo} still has metadata`); if (Math.max(m.width, m.height) > 1200) bad.push(`${day.photo} is ${m.width}×${m.height}`); }
  const clip = data.days.find((x) => x.clip).clip; if (clip.length > 15) bad.push(`clip is ${clip.length} seconds`);
  return bad;
}

/* ---------------------------------------------------------------- in the browser */
export async function keyboard(browser, f) {
  const bad = [], s = site(path.join(f.dir, 'dist')), url = `http://localhost:${await listen(s)}/`;
  for (const [w, h] of [[390, 370], [360, 300], [375, 340]]) {
    const { page, context } = await visit(browser, url, { size: [w, 760] }); await page.click('#start'); await page.waitForSelector('.asking'); await page.click('#guess');
    await page.evaluate((k) => { const v = window.visualViewport; Object.defineProperty(v, 'height', { get: () => k, configurable: true }); Object.defineProperty(v, 'offsetTop', { get: () => 0, configurable: true }); v.dispatchEvent(new Event('resize')); }, h);
    for (const t of ['one', 'two']) { await page.fill('#guess', t); await page.keyboard.press('Enter'); await page.waitForTimeout(900); }
    const box = await page.evaluate(() => Object.fromEntries(['.env-back', '.only', '#ask label', '.slip', '#says'].map((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [q, [Math.round(r.top), Math.round(r.bottom)]]; })));
    for (const [q, [top, end]] of Object.entries(box)) if (top < 0 || end > h) bad.push(`keyboard ${w}×${h}: ${q} ${top}..${end}`); if (box['.env-back'][1] > box['.only'][0]) bad.push(`keyboard ${w}×${h}: envelope covers the question`);
    await mkdir(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, `keyboard-${w}x${h}.png`), clip: { x: 0, y: 0, width: w, height: h } }); await context.close();
  }
  s.close(); return bad;
}

/** A question without one right answer: whatever she types opens it, nothing doesn't. */
export async function anything(browser, f) {
  const bad = [], page0 = await html(f), s = site(path.join(f.dir, 'dist')), url = `http://localhost:${await listen(s)}/`, { page, context, logs } = await visit(browser, url, { size: [390, 664] });
  for (const w of [...f.details.letter, f.details.ticket.place]) if (page0.includes(w)) bad.push(`readable in the source: “${w}”`);
  await page.click('#start'); await page.waitForSelector('.asking'); await page.waitForTimeout(600); await shot(page, 'any-question'); if (await page.textContent('.only') !== 'Only you can answer this') bad.push('line above the question');
  await page.fill('#guess', '   '); await page.click('#send'); if (await page.textContent('#says') !== 'Type your answer first.') bad.push('an empty answer isn’t stopped');
  await page.fill('#guess', 'Your laugh 😂, and that you always listen'); await page.click('#send'); await page.waitForFunction(() => window.petalOpened).catch(() => bad.push('her answer doesn’t open it')); await page.evaluate(() => window.petalOpened?.()); await page.waitForSelector('.card .said.in').catch(() => bad.push('no letter'));
  await page.reload(); await page.waitForFunction(() => !document.querySelector('#gate') && document.querySelector('.card .said.in')).catch(() => bad.push('locked again after a refresh'));
  bad.push(...real(logs)); await context.close(); s.close(); return bad;
}

/** `f` must send its pings to `port`. */
export async function pings(browser, f, port) {
  const bad = [], h = webhook({ failFirst: 1 }), s = site(path.join(f.dir, 'dist')), url = `http://localhost:${await listen(s)}/`; await listen(h.server, port);
  const { page, context } = await visit(browser, `${url}?still&test`); await unlock(page); await page.waitForTimeout(1900);
  if (h.got.length !== 1 || h.got[0].content !== 'Test: Anaya just opened it.') bad.push(`after one failure: ${JSON.stringify(h.got)}`);
  for (const k of ['event', 'message', 'content', 'text', 'time']) if (!h.got[0]?.[k]) bad.push(`the ping has no ${k}`);
  await toQuestion(page); await page.click('.yes'); await page.waitForTimeout(700); await page.evaluate(() => window.petalStep(4)); await shot(page, 'still-dusk');
  if (h.got[1]?.event !== 'yes' || h.got[1].message !== 'Test: Anaya said yes!') bad.push(`yes: ${JSON.stringify(h.got[1])}`); if (await page.textContent('.good p') !== 'Rishab already knows. His phone just buzzed.') bad.push('line after a delivered ping');
  const keys = await page.evaluate(() => Object.keys(localStorage)); if (keys.join() !== 'petal-test') bad.push(`?test shares its memory: ${keys}`);
  await page.reload(); await page.waitForSelector('.again'); await page.waitForTimeout(500); if (h.got.length !== 2) bad.push(`a refresh sent ${h.got.length - 2} more`);
  await page.goto(`${url}?still`); await page.waitForSelector('#start'); if (!(await page.isVisible('#start'))) bad.push('a test run unlocked the real link');
  // nobody listening: she is told to go and say it herself
  h.server.closeAllConnections(); h.server.close(); await unlock(page); await toQuestion(page); await page.click('.yes'); await page.waitForTimeout(2600); await page.evaluate(() => window.petalStep(4)); if (await page.textContent('.good p') !== 'Now go and tell Rishab.') bad.push('line after a lost ping');
  await context.close(); s.close(); return bad;
}

export async function slow(browser, f) { // the rest of the file is held back
  const bad = [], page0 = await html(f), cut = [page0.indexOf('<script type="text/plain" id="music">') + 900, page0.indexOf('PetalApp=') + 5000, page0.indexOf('id="sealed"') + 4000], go = [], gates = [0, 1, 2].map(() => new Promise((ok) => go.push(ok)));
  const s = http.createServer(async (q, r) => { if (q.url !== '/') { r.statusCode = 404; return r.end(); } r.setHeader('content-type', 'text/html; charset=utf-8'); let at = 0; for (const [i, c] of cut.entries()) { r.write(page0.slice(at, c)); at = c; await gates[i]; } r.end(page0.slice(at)); }), url = `http://localhost:${await listen(s)}/`;
  const { page, context, logs } = await visit(browser, null); await page.goto(url, { waitUntil: 'commit' }); await page.waitForSelector('#start'); await page.waitForTimeout(300); await shot(page, 'slow-first');
  if (!(await page.isVisible('.env-front'))) bad.push('no envelope while loading'); const sent = (cut[0] / 1024).toFixed(0); if (sent > 420) bad.push(`the envelope needs ${sent} KB`);
  await page.click('#start'); await page.waitForSelector('.asking'); if (!(await page.isVisible('#sound.on'))) bad.push('no music pill while loading');
  await page.fill('#guess', 'Lumière'); await page.keyboard.press('Enter'); await page.waitForTimeout(1500); const t = await page.textContent('#says'); if (!/rest is still on its way/.test(t)) bad.push(`while waiting: “${t}”`); await shot(page, 'slow-waiting');
  go[0](); await page.waitForTimeout(500); go[1](); await page.waitForTimeout(300); if (await page.evaluate(() => !!window.petalOpened)) bad.push('opened before everything was here'); go[2]();
  await page.waitForFunction(() => window.petalOpened); await page.evaluate(() => window.petalOpened()); await page.waitForSelector('.card .said.in'); bad.push(...real(logs)); await context.close(); s.close(); return bad;
}

export async function stills(browser, f) { // no 3D, and reduced motion
  const bad = [], s = site(path.join(f.dir, 'dist')), url = `http://localhost:${await listen(s)}/`, { page, context, logs } = await visit(browser, `${url}?still`, { size: [390, 664], reducedMotion: 'reduce' });
  await shot(page, 'calm-gate'); await unlock2(page); await page.waitForTimeout(500); await shot(page, 'calm-letter');
  await page.evaluate(() => { const t = document.querySelector('.cards'); t.scrollTo({ left: t.scrollWidth, behavior: 'instant' }); }); await page.waitForFunction(() => document.querySelector('.stills') && !document.querySelector('#globe').hidden);
  await page.evaluate(() => scrollTo({ top: document.querySelector('#globe').offsetTop, behavior: 'instant' })); await page.waitForFunction(() => window.petalStep(0).seen && document.querySelector('.tell').textContent); await page.waitForTimeout(300); await shot(page, 'still-1');
  const say = ['He’s noticed her. Shake it again.', 'Now he’s being very casual about it. Again.', 'Nobody’s checking the time. Once more.'];
  for (let i = 0; i < 4; i++) { await page.keyboard.press('ArrowRight'); await page.evaluate(() => window.petalStep(2.4)); await page.waitForTimeout(250); if (i < 3) { if (await page.textContent('.tell') !== say[i]) bad.push(`still caption ${i + 2}`); await shot(page, `still-${i + 2}`); } }
  await page.waitForSelector('.choice.in'); await page.waitForTimeout(200); await shot(page, 'still-ask'); bad.push(...await audit(page));
  await page.click('.yes'); await page.evaluate(() => window.petalStep(6)); await page.waitForTimeout(300); await shot(page, 'still-ticket'); if (!(await page.isVisible('.ticket'))) bad.push('no ticket without 3D'); if (await page.locator('.confetti').count()) bad.push('confetti in spite of reduced motion'); bad.push(...await audit(page));
  bad.push(...real(logs)); await context.close(); s.close(); return bad;
}
async function unlock2(page) { await page.click('#start'); await page.waitForSelector('.asking'); await page.fill('#guess', 'lumiere'); await page.keyboard.press('Enter'); await page.waitForFunction(() => !document.querySelector('#gate')); }

/** 3D that starts but draws nothing must end in still pictures. */
export async function blank(browser, f) {
  const bad = [], s = site(path.join(f.dir, 'dist')), url = `http://localhost:${await listen(s)}/`, { page, context, logs } = await visit(browser, null);
  await page.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...a) { const g = get.call(this, kind, ...a); if (/webgl/.test(kind) && g) { g.drawElements = g.drawArrays = g.drawElementsInstanced = g.drawArraysInstanced = () => {}; } return g; }; });
  await page.goto(url); await unlock(page); await page.evaluate(() => { const t = document.querySelector('.cards'); t.scrollTo({ left: t.scrollWidth, behavior: 'instant' }); }); await page.waitForFunction(() => !document.querySelector('#globe').hidden);
  await page.evaluate(() => scrollTo({ top: document.querySelector('#globe').offsetTop, behavior: 'instant' }));
  await page.waitForSelector('.stills', { state: 'attached' }).catch(() => bad.push('an empty globe stays empty')); bad.push(...real(logs)); await context.close(); s.close(); return bad;
}

/** Motion shaped like a phone's: gravity plus a hand going back and forth. */
const wave = (page, hz, amp, seconds, rate = 60) => page.evaluate(([hz, amp, seconds, rate]) => new Promise((ok) => { const t0 = performance.now(), id = setInterval(() => { const t = (performance.now() - t0) / 1000, k = Math.sin(t * hz * 6.2832) * amp; dispatchEvent(new DeviceMotionEvent('devicemotion', { accelerationIncludingGravity: { x: k, y: 6.5 + k * 0.2, z: 7 }, interval: 1000 / rate })); if (t > seconds) { clearInterval(id); ok(); } }, 1000 / rate); }), [hz, amp, seconds, rate]);
export async function shaking(browser, f) {
  const bad = [], s = site(path.join(f.dir, 'dist')), url = `http://localhost:${await listen(s)}/`;
  const toGlobe = async (permission) => {
    const v = await visit(browser, null), { page } = v; await page.addInitScript((p) => { DeviceMotionEvent.requestPermission = async () => { window.asked = true; return p; }; }, permission); await page.goto(`${url}?still`); await unlock(page);
    await page.evaluate(() => { const t = document.querySelector('.cards'); t.scrollTo({ left: t.scrollWidth, behavior: 'instant' }); }); await page.waitForFunction(() => !document.querySelector('#globe').hidden && document.querySelector('.stills')); await page.click('.turner .leaf'); await page.waitForTimeout(900);
    await page.evaluate(() => scrollTo({ top: document.querySelector('#globe').offsetTop, behavior: 'instant' })); await page.waitForFunction(() => window.petalStep(0).seen && document.querySelector('.tell').textContent); await page.waitForTimeout(1200); return v;
  };
  const step = (page, t) => page.evaluate((x) => window.petalStep(x), t), is = async (page, want, what) => { const g = (await step(page, 0)).stage; if (g !== want) bad.push(`${what}: stage ${g}, not ${want}`); }, how = (page) => page.textContent('.how');
  { // an iPhone that is asked and says yes
    const { page, context, logs } = await toGlobe('granted'); if (await page.textContent('.byhand') !== 'Shake it with my phone' || !(await page.isVisible('.byhand'))) bad.push('no button for the phone'); await shot(page, 'shake-button'); bad.push(...await audit(page));
    await page.click('.byhand'); if (!(await page.evaluate(() => window.asked)) || await how(page) !== 'Now shake your phone.') bad.push(`after a yes: ${await how(page)}`);
    await wave(page, 2, 4, 1.2); await step(page, 3); await is(page, 1, 'walking'); if (await how(page) !== 'Now shake your phone.') bad.push('motion arrives, the line goes');
    await wave(page, 3, 13, 1.1); await step(page, 3); await is(page, 2, 'a soft shake'); await page.waitForTimeout(1200); await wave(page, 4.5, 22, 1, 30); await step(page, 3); await is(page, 3, 'a hard shake, 30 readings a second');
    const box = await page.locator('.show').boundingBox(), y = box.y + 260; await page.mouse.click(200, y); await step(page, 3); await is(page, 3, 'a tap'); if (!(await page.isVisible('.nudge.in'))) bad.push('a tap shows no help');
    const cdp = await context.newCDPSession(page), t = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }); await t('touchStart', 90); for (let x = 105; x <= 300; x += 15) await t('touchMove', x); await t('touchEnd'); await step(page, 3); await is(page, 4, 'a swipe');
    bad.push(...real(logs)); await context.close();
  }
  { const { page, context } = await toGlobe('denied'); await page.keyboard.press('Space'); await step(page, 3); await is(page, 2, 'the space bar after “Go on”'); await page.click('.byhand'); await page.waitForTimeout(100); if (await how(page) !== 'This phone won’t allow that. Swipe across the globe.' || await page.isVisible('.byhand')) bad.push(`after a no: ${await how(page)}`); await context.close(); }
  s.close(); return bad;
}

/** The real clock this time: nothing is moved by hand. */
export async function live(browser, f) {
  const bad = [], s = site(path.join(f.dir, 'dist')), url = `http://localhost:${await listen(s)}/`, { page, context, logs } = await visit(browser, url, { size: [320, 480], live: true });
  await page.evaluate(() => { window.blank = []; const look = () => { const n = document.querySelector('#letter'); if (document.documentElement.classList.contains('opening')) window.blank.push(getComputedStyle(n).visibility); requestAnimationFrame(look); }; look(); });
  await page.click('#start'); await page.waitForSelector('.asking'); await page.fill('#guess', 'lumiere'); await page.keyboard.press('Enter'); await page.waitForFunction(() => window.blank.length); const t0 = Date.now(); await page.waitForFunction(() => !document.querySelector('#gate'));
  const took = Date.now() - t0; if (took < 3600 || took > 6000) bad.push(`the opening took ${took} ms`); const playing = await page.evaluate(() => document.querySelector('#sound').classList.contains('on')); if (!playing) bad.push('music stopped during the opening');
  await page.evaluate(() => { const t = document.querySelector('.cards'); t.scrollTo({ left: t.scrollWidth, behavior: 'instant' }); }); await page.waitForFunction(() => !document.querySelector('#globe').hidden); await page.waitForSelector('.show.ready'); await page.evaluate(() => scrollTo({ top: document.querySelector('#globe').offsetTop, behavior: 'instant' }));
  const wait = (t) => page.waitForFunction((x) => { const n = document.querySelector('.tell'); return n.textContent === x && !n.classList.contains('out'); }, t); await wait('Give it a shake.');
  for (const t of ['He’s noticed her. Shake it again.', 'Now he’s being very casual about it. Again.', 'Nobody’s checking the time. Once more.']) { await page.keyboard.press('Space'); await wait(t); }
  await page.keyboard.press('Space'); await page.waitForSelector('.choice.in'); await page.waitForTimeout(1200); await shot(page, 'live-ask'); bad.push(...await audit(page)); await page.click('.yes'); await page.waitForSelector('.rise.in', { timeout: 40000 }); await page.waitForTimeout(1500); await shot(page, 'live-ticket');
  bad.push(...real(logs)); await context.close(); s.close(); return bad;
}
export const template = async () => { await mkdir(path.join(OUT, 'nothing'), { recursive: true }); const d = await readDetails(path.join(ROOT, 'details.example.json')), todo = { date: 'TODO', caption: 'TODO', line: '' }; d.days = [{ photo: '1.jpg', ...todo, clip: { file: '1.mp3', from: 0, seconds: 12 } }, { photo: '2.jpg', ...todo }, { photo: '3.jpg', ...todo }]; await writeFile(path.join(OUT, 'template.json'), JSON.stringify(d)); };
