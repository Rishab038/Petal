// The envelope. This small script runs before anything else has arrived:
// first tap, music, ping, the question, and the opening of the letter.
import { normal } from './normal.js';
import { audio, begin, prepare } from './audio.js';
import { playOpening } from './opening.js';

const G = window.PETAL, $ = (s, el = document) => el.querySelector(s), root = document.documentElement;
const query = new URLSearchParams(location.search), test = query.has('test'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

/* art: one copy of each picture, shared by every page */
const ART = {};
for (const [name, data] of Object.entries(G.art)) ART[name] = URL.createObjectURL(new Blob([unpack(data)], { type: 'image/webp' }));
for (const img of document.querySelectorAll('[data-art]')) img.src = ART[img.dataset.art];
root.style.setProperty('--grain', `url(${ART.grain})`);
for (const img of document.querySelectorAll('[data-pattern]')) img.setAttribute('href', ART[img.dataset.pattern]);

export function unpack(b64) { const s = atob(b64.trim()), n = s.length, out = new Uint8Array(n); for (let i = 0; i < n; i++) out[i] = s.charCodeAt(i); return out; }
const pack = (u8) => btoa(String.fromCharCode(...u8));

/* pieces that arrive further down the file */
const parts = {}, part = (n) => parts[n] ||= (() => { let done; const p = new Promise((ok) => { done = ok; }); p.done = done; return p; })();
const got = (n) => part(n).done();

/* what this phone remembers */
const KEY = test ? 'petal-test' : 'petal';
const memory = { read() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, write(more) { try { localStorage.setItem(KEY, JSON.stringify({ ...this.read(), ...more })); } catch { /* private window */ } } };

/* the ping */
async function ping(event, message) {
  if (!G.ping) return false;
  const text = (test || __PREVIEW__ ? 'Test: ' : '') + message, body = new FormData();
  for (const [k, v] of Object.entries({ event, message: text, content: text, text, time: new Date().toString() })) body.append(k, v);
  for (let i = 0; i < 2; i++) {
    try { await fetch(G.ping, { method: 'POST', mode: 'no-cors', keepalive: true, body }); return true; } catch { if (!i) await wait(1500); }
  }
  return false;
}

/* the lock */
async function tryAnswer(guess) {
  const word = normal(guess), c = window.crypto?.subtle;
  if (!c) { if (__PREVIEW__ && (G.lock.open || G.preview?.answers.includes(word))) return 'preview'; if (__PREVIEW__) return null; throw new Error('insecure'); }
  if (G.lock.open) return unpack(G.lock.open);
  const base = await c.importKey('raw', new TextEncoder().encode(word), 'PBKDF2', false, ['deriveKey']);
  const wrap = await c.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: unpack(G.lock.salt), iterations: G.lock.rounds }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  for (const k of G.lock.keys) { try { return new Uint8Array(await c.decrypt({ name: 'AES-GCM', iv: unpack(k.iv) }, wrap, unpack(k.key))); } catch { /* not this one */ } }
  return null;
}
async function unseal(key) {
  await part('sealed');
  let plain;
  if (__PREVIEW__ && key === 'preview') plain = unpack($('#plain').textContent);
  else {
    const all = unpack($('#sealed').textContent), k = await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['decrypt']);
    plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.subarray(0, 12) }, k, all.subarray(12)));
  }
  const n = new DataView(plain.buffer, plain.byteOffset).getUint32(0), data = JSON.parse(new TextDecoder().decode(plain.subarray(4, 4 + n))), files = {};
  for (const [name, [type, at, size]] of Object.entries(data.files)) { let url; Object.defineProperty(files, name, { get: () => url ||= URL.createObjectURL(new Blob([plain.subarray(4 + n + at, 4 + n + at + size)], { type })) }); }
  return { ...data, files };
}

/* the two sides of the envelope */
const gate = $('#gate'), stage = $('#gate-front'), start = $('#start'), form = $('#ask'), input = $('#guess'), says = $('#says'), send = $('#send');
let tries = 0, busy = false, flipped = false;

function fit() { // keep everything above the phone keyboard
  const v = window.visualViewport, h = Math.round(v ? v.height : innerHeight), top = Math.round(v ? v.offsetTop : 0), w = innerWidth, asked = form.offsetHeight, gap = Math.max(12, Math.min(38, h * 0.045));
  const ew = Math.round(Math.max(70, Math.min(w * 0.86, 410, (h - asked - gap - (h < 470 ? 16 : Math.max(70, h * 0.15))) * 34 / 23))), eh = ew * 23 / 34, y = Math.max(h < 470 ? 6 : 24, (h - asked - gap - eh) * 0.5);
  for (const [k, n] of [['--vh', h], ['--vt', top], ['--ew', ew], ['--back-top', Math.round(y)], ['--ask-top', Math.round(y + eh + gap)]]) root.style.setProperty(k, `${n}px`);
}
function fitName() { const b = $('.to > b'); b.style.setProperty('--name', '5.8em'); const room = b.parentNode.clientWidth, wide = b.offsetWidth; const size = Math.min(5.8, Math.max(2.2, 5.8 * room / wide)); b.style.setProperty('--name', `${size.toFixed(2)}em`); const under = Math.min(1, Math.max(0, (Math.min(1, wide / room) - 0.5) / 0.3)); b.parentNode.style.top = `${(9.3 + (5.8 - size) * 0.72 + under * 1.9).toFixed(2)}em`; } // a long name is smaller, and keeps clear of the postmark and the stamp
window.visualViewport?.addEventListener('resize', fit); window.visualViewport?.addEventListener('scroll', fit); addEventListener('resize', fit);

const frames = (ms, draw) => new Promise((done) => { const t0 = performance.now(), go = (t) => { const k = Math.min(1, Math.max(0, (t - t0) / ms)); draw(k); k < 1 ? requestAnimationFrame(go) : done(); }; requestAnimationFrame(go); });
const front = $('.env-front'), back = $('.env-back');

start.addEventListener('click', async () => {
  if (flipped) return; flipped = true;
  begin(G, part('music')); $('#sound').hidden = false;
  if (!memory.read().opened) ping('opened', `${G.her} just opened it.`).then((ok) => ok && memory.write({ opened: true }));
  fit();
  if (calm) { front.style.visibility = 'hidden'; back.style.visibility = 'visible'; } else {
    const from = front.getBoundingClientRect(), to = back.getBoundingClientRect(), dy = to.top + to.height / 2 - from.top - from.height / 2; let half = false;
    $('.words').style.transition = 'opacity .3s'; $('.words').style.opacity = 0;
    await frames(880, (k) => {
      const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2, a = e * 180, lift = Math.sin(e * Math.PI);
      if (a >= 90 && !half) { half = true; front.style.visibility = 'hidden'; back.style.visibility = 'visible'; }
      (half ? back : front).style.transform = `translateY(${dy * (half ? e - 1 : e)}px) perspective(70em) translateY(${-lift * 1.2}em) rotateY(${half ? a - 180 : a}deg) rotateZ(${lift * -2.5 - (half ? 0 : 2.2 * (1 - e))}deg)`;
    });
    back.style.transform = '';
  }
  start.hidden = true; form.inert = false; gate.classList.add('asking'); $('.drift').classList.add('aside');
  if (matchMedia('(hover: hover)').matches) input.focus({ preventScroll: true });
});

const say = (t) => { says.textContent = t; };
form.addEventListener('submit', async (e) => {
  e.preventDefault(); if (busy) return;
  if (!(G.lock.open ? input.value.trim() : normal(input.value))) { say('Type your answer first.'); input.focus(); return; }
  busy = true; send.setAttribute('aria-busy', 'true'); let key;
  try { key = await tryAnswer(input.value); } catch { say('This page only opens from its https link.'); busy = false; send.removeAttribute('aria-busy'); return; }
  if (!key) {
    tries++; send.removeAttribute('aria-busy'); busy = false;
    say(tries === 1 ? 'Hmm, not that one.' : tries === 2 ? `Close, maybe. Not quite.${G.hint ? ` ${G.hint}` : ''}` : tries === 3 ? 'Nope. Think of us.' : `Stuck? Message ${G.him} for a clue.`);
    fit(); input.select();
    if (!calm) back.animate([0, -1, 1, -0.8, 0.7, -0.35, 0].map((x) => ({ transform: `perspective(70em) translateX(${x * 0.9}em) rotateY(${x * 9}deg) rotateZ(${x * 0.8}deg)` })), { duration: 560, easing: 'ease-in-out' });
    return;
  }
  const slow = setTimeout(() => say('That’s it. Just a second, the rest is still on its way.'), 350);
  const data = await unseal(key); await part('app'); clearTimeout(slow);
  memory.write(__PREVIEW__ ? { key: 'preview' } : { key: pack(key), id: G.lock.salt });
  input.blur(); await open(data);
});

async function open(data, straight = false) {
  const app = window.PetalApp.start(data, api);
  root.classList.add('opening');
  if (straight) { await frames(450, (k) => { gate.style.opacity = $('#gate-back').style.opacity = 1 - k; }); } else {
    window.scrollTo(0, 0); await wait(60);
    await playOpening({ calm, frames, back: $('#gate-back'), front: gate, letter: $('#letter') });
  }
  root.classList.remove('opening', 'gated'); gate.remove(); $('#gate-back').remove();
  for (const n of ['resize', 'scroll']) window.visualViewport?.removeEventListener(n, fit); removeEventListener('resize', fit);
  app.opened();
}

const api = { G, ART, ping, audio, memory, calm, test, wait };
window.Petal = { got };
prepare(part('music'));

/* a refresh: still unlocked, straight to the letter */
const was = memory.read();
if (__PREVIEW__ ? was.key : was.key && was.id === G.lock.salt && window.crypto?.subtle) {
  root.classList.add('returning');
  (async () => {
    try {
      const data = await unseal(__PREVIEW__ ? 'preview' : unpack(was.key)); await part('app');
      $('#sound').hidden = false; audio.arm(G, part('music')); await open(data, true);
    } catch { root.classList.remove('returning'); fit(); }
  })();
}
$('#pm-date').textContent = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
fitName(); fit(); document.fonts?.ready.then(() => { fitName(); fit(); });
