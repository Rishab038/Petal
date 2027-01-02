// Goes through the built page the way she will, at one screen size, and keeps
// a picture of every step. The 3D is stepped by hand, because headless Chrome
// draws it slowly.
import { mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { OUT } from './fixture.mjs';

export const SIZES = { phone: [390, 844, 2], bars: [390, 664, 1], small: [360, 640, 1], wide: [1280, 800, 1] };

/** Small text, small buttons and things sticking out of the screen. */
export const audit = (page) => page.evaluate(() => {
  const bad = [], W = innerWidth, seen = (n) => { const r = n.getBoundingClientRect(), s = getComputedStyle(n); let o = 1, hide = false; for (let p = n; p; p = p.parentElement) { const c = getComputedStyle(p); o *= +c.opacity; if (c.clipPath === 'inset(50%)') hide = true; } return !hide && r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && o > 0.05 && r.bottom > 0 && r.top < innerHeight; };
  const name = (n) => `${n.tagName.toLowerCase()}${n.id ? `#${n.id}` : ''}.${[...n.classList].join('.')} “${(n.textContent || n.getAttribute('aria-label') || '').trim().slice(0, 30)}”`;
  for (const n of document.querySelectorAll('body *')) {
    if (n.closest('svg, .env, [aria-hidden=true]') || !seen(n)) continue; const own = [...n.childNodes].some((c) => c.nodeType === 3 && c.data.trim()), r = n.getBoundingClientRect();
    if (own && parseFloat(getComputedStyle(n).fontSize) < 13) bad.push(`small text: ${name(n)}`);
    if (own && !n.closest('.cards') && (r.left < -1 || r.right > W + 1)) bad.push(`sticks out: ${name(n)} ${Math.round(r.left)}..${Math.round(r.right)}`);
    if (own && n.scrollWidth > n.clientWidth + 2 && getComputedStyle(n).display !== 'inline') bad.push(`cut off: ${name(n)}`);
    if (n.matches('button, a, input') && !n.closest('.dots') && (r.height < 43.5 || r.width < 43.5)) bad.push(`small target: ${name(n)} ${Math.round(r.width)}×${Math.round(r.height)}`);
  }
  const box = [...document.querySelectorAll('button, a, input, .toast.in, h2, .tell, .good p, .thanks, #says, label, .only')].filter((n) => seen(n) && !n.closest('.dots, .only-read, #start') && !(n.matches('.out'))).map((n) => [n, n.getBoundingClientRect()]);
  for (let i = 0; i < box.length; i++) for (let j = i + 1; j < box.length; j++) { const [a, p] = box[i], [b, q] = box[j]; if (a.contains(b) || b.contains(a) || (a.id === 'sound' && b.closest('#days'))) continue; // the music pill floats over what scrolls by
    const x = Math.min(p.right, q.right) - Math.max(p.left, q.left), y = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top); if (x > 3 && y > 3) bad.push(`overlap: ${name(a)} / ${name(b)}`); }
  if (document.documentElement.scrollWidth > W + 1) bad.push(`page is ${document.documentElement.scrollWidth} wide`);
  return bad;
});

export async function walk(browser, url, size, { photos = true, shots = true, hooks, query = '' } = {}) {
  const [width, height, scale] = SIZES[size], name = photos ? `${size}-photos` : size, dir = path.join(OUT, 'shots', name), fails = [], logs = []; await rm(dir, { recursive: true, force: true }); await mkdir(dir, { recursive: true });
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, hasTouch: size !== 'wide', isMobile: size !== 'wide' }), page = await context.newPage();
  page.setDefaultTimeout(45000);
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/GPU stall|GL Driver|swiftshader|parallel_shader/i.test(m.text())) logs.push(m.text()); }); page.on('pageerror', (e) => logs.push(e.message));
  const requests = []; page.on('request', (r) => { if (!/^(blob|data):/.test(r.url())) requests.push(r.url()); });
  await page.addInitScript(() => { window.__petalManual = true; });
  let n = 0; const ok = (v, what) => { if (!v) fails.push(what); }, is = (a, b, what) => ok(a === b, `${what}: expected “${b}”, got “${a}”`);
  const shot = async (label, check = true) => { n++; if (shots) await page.screenshot({ path: path.join(dir, `${String(n).padStart(2, '0')}-${label}.png`) }); if (check) for (const b of await audit(page)) fails.push(`${label}: ${b}`); };
  const step = (s) => page.evaluate((t) => window.petalStep(t), s), says = () => page.textContent('#says'), rest = (ms) => page.waitForTimeout(ms);

  const spoken = async (i) => ok(await page.evaluate((k) => [...document.querySelectorAll('.card')[k].querySelectorAll('.said')].every((s) => +getComputedStyle(s).opacity > 0.95), i - 1), `the text of card ${i} is there`);

  await page.goto(url + query); await rest(250); is(await page.title(), 'For Anaya', 'title'); await shot('gate');
  await page.mouse.click(width / 2, height * 0.8); await page.waitForSelector('.asking'); await rest(650); await shot('question'); ok(await page.isVisible('#sound.on'), 'music pill shows after the first tap');
  const tries = ['Blue Door', 'the cafe', 'Lumi', 'nope'], answers = ['Hmm, not that one.', 'Close, maybe. Not quite. The one with the crooked blue door.', 'Nope. Think of us.', 'Stuck? Message Rishab for a clue.'];
  for (let i = 0; i < 4; i++) { await page.fill('#guess', tries[i]); await page.click('#send'); await page.waitForFunction((t) => document.querySelector('#says').textContent === t, answers[i]).catch(async () => is(await says(), answers[i], `wrong answer ${i + 1}`)); if (i === 1 || i === 3) { await rest(650); await shot(`wrong-${i + 1}`); } }
  await page.fill('#guess', '  our lumiere, CAFE and sons!'); await page.keyboard.press('Enter'); await page.waitForFunction(() => window.petalOpen);
  for (const k of [0.06, 0.13, 0.22, 0.32, 0.42, 0.52, 0.62, 0.7, 0.78, 0.88, 0.96, 1]) { await page.evaluate((v) => window.petalOpen(v), k); await shot(`open-${Math.round(k * 100)}`, false); }
  await page.evaluate(() => window.petalOpened()); await page.waitForFunction(() => !document.querySelector('#gate')); await rest(4200); await spoken(1); await shot('letter-1');
  ok(!(await page.isVisible('#days, #path')), 'the rest is locked at first');
  for (let i = 2; i <= 4; i++) { if (i === 3) await page.keyboard.press('ArrowRight'); else await page.click('.turner .leaf'); await rest(i === 2 ? 4200 : 3600); await spoken(i); await shot(`letter-${i}`); }
  is(await page.textContent('.turner .leaf'), 'Go on', 'last button'); ok(await page.isVisible(photos ? '#days' : '#path'), 'the rest unlocks on the last card');
  if (photos) {
    await page.click('.turner .leaf'); await rest(1300); await shot('days-top');
    const days = await page.locator('.day').count(); for (let i = 0; i < days; i++) { await page.evaluate((k) => { const r = document.querySelectorAll('.day')[k].getBoundingClientRect(); scrollTo({ top: scrollY + r.top - Math.max(60, (innerHeight - r.height) / 2), behavior: 'instant' }); }, i); await rest(i === 0 ? 1500 : 4300); await shot(`day-${i + 1}`); if (i === 0) { await rest(2900); await shot('day-1-developed'); } }
    is(await page.textContent('.count'), 'Day 142', 'last count'); is(await page.textContent('.blank ~ .date'), 'Today, day 142', 'today');
    const clip = page.locator('.clip'); await clip.scrollIntoViewIfNeeded(); await clip.click(); await rest(500); ok(!(await page.isVisible('#sound.on')) && await page.isVisible('.clip.playing'), 'a clip pauses the music'); await shot('clip'); await clip.click(); await rest(120); ok(await page.isVisible('#sound.on'), 'the music resumes');
  } else { ok(!(await page.locator('#days').count()), 'no photo section'); await page.click('.turner .leaf'); await rest(1500); ok(await page.evaluate(() => Math.abs(document.querySelector('#globe').getBoundingClientRect().top) < 3), 'Go on leads to the globe'); await page.evaluate(() => scrollTo({ top: document.querySelector('#path').offsetTop - innerHeight * 0.4, behavior: 'instant' })); await rest(500); await shot('path'); }

  await page.waitForFunction(() => window.petalStep && window.petalStep(0).three, null, { timeout: 90000, polling: 400 });
  await page.evaluate(() => scrollTo({ top: document.querySelector('#globe').offsetTop, behavior: 'instant' })); await page.waitForFunction(() => document.querySelector('.tell').textContent); await rest(300); await step(0.8); await rest(800); await shot('globe-1'); is(await page.textContent('.tell'), 'Give it a shake.', 'caption 1'); is(await page.textContent('.how'), size === 'wide' ? 'Drag the globe from side to side.' : 'Swipe across the globe.', 'how to shake');
  await step(9.2); await rest(900); ok(await page.isVisible('.nudge.in'), 'help after nine idle seconds'); await shot('globe-help');
  const captions = ['He’s noticed her. Shake it again.', 'Now he’s being very casual about it. Again.', 'Nobody’s checking the time. Once more.'];
  for (let i = 0; i < 4; i++) {
    if (i === 0) await page.click('.nudge'); else if (i === 1) await page.keyboard.press('Space'); else { await page.mouse.move(width * 0.3, height * 0.4); await page.mouse.down(); for (const x of [0.45, 0.6, 0.72]) await page.mouse.move(width * x, height * 0.4); await step(0.12); if (i === 2) await shot('drag', false); await page.mouse.up(); }
    await step(0.5); await rest(60); if (i < 2) await shot(`cloud-${i + 1}`, false); await step(0.9); if (i === 0) await shot('whirl', false); await step(3.4); await rest(600);
    if (i < 3) { is(await page.textContent('.tell'), captions[i], `caption ${i + 2}`); await shot(`globe-${i + 2}`); }
  }
  await step(2.6); await rest(1100); await shot('ask'); is(await page.textContent('.choice h2'), 'Will you be my girlfriend?', 'the question');
  const no = '.pair .leaf:last-child', after = async (s, ms, label) => { await step(s); await rest(ms); await shot(label); };
  await page.click(no); await rest(450); await after(0.8, 200, 'no-1'); ok(await page.isVisible('.toast.in'), 'toast'); is(await page.textContent('.toast'), 'Bold choice. Try again?', 'first no'); is((await step(2.2)).stage, 3, 'he slides away'); await shot('no-1-after');
  await page.click(no); await after(0.8, 1300, 'no-2'); is(await page.textContent(no), 'Are you sure? I already ordered your favorite food.', 'second no'); is((await step(2.2)).stage, 2, 'he gets up'); await shot('no-2-after');
  await page.click(no); await after(0.8, 1700, 'no-3'); is(await page.textContent('.toast'), 'Look, now it’s coming loose.', 'third no'); is((await step(2.2)).stage, 4, 'he comes back'); await shot('no-3-after');
  await page.click(no); await shot('no-falls', false); await after(1, 800, 'no-4'); is(await page.textContent(no), 'Okay fine, Yes', 'fourth no'); is((await step(2.2)).stage, 5, 'they sit together again'); await rest(300); await shot('no-5');
  ok(!(await page.locator('.choice a, .choice .link').count()), 'only yes is left');
  await page.click(no); await step(0.6); await rest(200); await shot('yes-0', false); await step(1.2); await rest(1500); await shot('yes-1'); await step(1.8); await rest(1500); await shot('yes-2'); await step(2.5); await shot('yes-3'); await step(6.2); await rest(900); await step(2.2); await rest(1500); await shot('ticket'); await rest(3000);
  await page.locator('.deeds .leaf').last().scrollIntoViewIfNeeded(); await rest(600); await shot('deeds');
  is(await page.textContent('.good h2'), 'Good. Nobody move from this bench.', 'after yes'); is(await page.textContent('.good p'), hooks ? 'Rishab already knows. His phone just buzzed.' : 'Now go and tell Rishab.', 'line under it');
  const links = await page.$$eval('.deeds a', (a) => a.map((x) => x.href)); ok(/calendar\.google\.com.*dates=\d{8}T193000%2F\d{8}T213000/.test(links[0]), `calendar link ${links[0]}`); ok(/maps.*Terrace/.test(links[1]), 'maps link'); ok(/wa\.me\/919876543210\?text=Yes/.test(links[2]), 'whatsapp link');
  // she comes back later
  await page.reload(); await page.waitForFunction(() => !document.querySelector('#gate') && document.querySelector('.card .said.in')); await rest(1600); await shot('again');
  await page.click('.again .link'); await page.waitForFunction(() => window.petalStep && window.petalStep(0).three, null, { timeout: 90000, polling: 400 }); await step(0.3); await rest(1500); await step(0.1); await shot('again-ticket');
  await rest(300); const foreign = requests.filter((r) => !r.startsWith(url) && !(hooks && r === hooks)); ok(!foreign.length, `unexpected requests: ${foreign.join(', ')}`);
  ok(!logs.length, `console: ${logs.join(' | ')}`); await context.close();
  return { name, fails };
}
