// Puts the whole page together: pictures, sound, fonts, code, and the seal.
import { createHash, randomBytes, webcrypto } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';
import sharp from 'sharp';
import { normal } from '../../src/gate/normal.js';
import { bars, decode, encode, stripTags, trim } from './audio.mjs';
import { copy } from './copy.mjs';

export const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const src = (f) => path.join(ROOT, 'src', f), asset = (f) => path.join(ROOT, 'assets', f), b64 = (b) => Buffer.from(b).toString('base64');
const ROUNDS = 210000, memo = new Map();
/** Remember slow work while the preview is running. */
async function once(key, file, work) { const s = await stat(file), k = `${key}|${file}|${s.mtimeMs}|${s.size}`; if (!memo.has(k)) memo.set(k, await work()); return memo.get(k); }

async function photo(file) {
  return once('photo', file, async () => {
    let input = await readFile(file), raw;
    const brand = input.toString('latin1', 4, 12); // iPhone photos are HEIC, which sharp can’t open by itself
    if (/^ftyp(heic|heix|hevc|heim|heis|mif1|msf1)/.test(brand)) { const { default: heic } = await import('heic-decode'); const { width, height, data } = await heic({ buffer: input }); raw = { raw: { width, height, channels: 4 } }; input = Buffer.from(data.buffer, data.byteOffset, data.byteLength); }
    // rotate() applies the camera’s orientation; nothing else from the original’s metadata is kept
    const { data, info } = await sharp(input, raw).rotate().flatten({ background: '#fff' }).resize(1200, 1200, { fit: 'inside', withoutEnlargement: true }).toColourspace('srgb').webp({ quality: 80, effort: 5 }).toBuffer({ resolveWithObject: true });
    return { bytes: data, size: [info.width, info.height] };
  });
}
async function sound(c) {
  return once(`clip${c.from}-${c.seconds}`, c.path, async () => { const part = trim(await decode(await readFile(c.path), path.basename(c.path)), c.from, c.seconds), length = part.channels[0].length / part.rate; if (length < 0.5) throw new Error(`${path.basename(c.path)} is shorter than ${c.from} seconds, so the clip is empty.`); return { bytes: encode(part, 96), length: +length.toFixed(1), bars: bars(part) }; });
}
async function music(media) {
  const own = path.join(media, 'music.mp3'), has = await stat(own).then(() => true, () => false), file = has ? own : asset('music/petal-loop.mp3');
  return { own: has, bytes: await once('music', file, async () => { const clean = stripTags(await readFile(file)); if (clean.length < 3.6e6) return clean; console.log('  Your music is large, making it lighter. This takes a moment.'); const all = await decode(clean, 'music.mp3'); return encode(all, 128); }) };
}

/** @font-face rules with the files inside, only for the letters that are used. */
async function fonts(text) {
  const want = new Set([...text].map((c) => c.codePointAt(0))), out = [], css = [['rosarivo', '400'], ['rosarivo', '400-italic'], ['laila', '500'], ['laila', '600']];
  for (const [family, file] of css) {
    const dir = path.join(ROOT, 'node_modules/@fontsource', family);
    for (const [, block] of (await readFile(path.join(dir, `${file}.css`), 'utf8')).matchAll(/@font-face\s*{([^}]+)}/g)) {
      const url = /url\(\.\/(files\/[^)]+\.woff2)\)/.exec(block)[1], range = /unicode-range:\s*([^;]+);/.exec(block)[1], get = (k) => new RegExp(`${k}:\\s*([^;]+);`).exec(block)[1];
      const hit = range.split(',').some((r) => { const [a, b = a] = r.trim().slice(2).split('-').map((x) => parseInt(x, 16)); if (b < 0x21 || a === 0xA0 || (b === a && a < 0x21)) return false; for (const c of want) if (c > 0x20 && c >= a && c <= b) return true; return false; });
      if (hit) out.push(`@font-face{font-family:${get('font-family')};font-style:${get('font-style')};font-weight:${get('font-weight')};font-display:block;src:url(data:font/woff2;base64,${b64(await readFile(path.join(dir, url)))}) format("woff2");unicode-range:${range}}`);
    }
  }
  return out.join('');
}

const noise = async () => { // a very faint paper grain
  const n = 128, px = Buffer.alloc(n * n * 4); let s = 7; for (let i = 0; i < n * n; i++) { s = Math.imul(s ^ s >>> 15, 2246822519) + 0x6D2B79F5 | 0; const v = ((s ^ s >>> 13) >>> 0) / 4294967296; px[i * 4] = 96; px[i * 4 + 1] = 48; px[i * 4 + 2] = 42; px[i * 4 + 3] = Math.round(v ** 2 * 17); }
  return sharp(px, { raw: { width: n, height: n, channels: 4 } }).blur(0.45).webp({ quality: 60, alphaQuality: 70 }).toBuffer();
};

async function code(entry, { preview, globalName }) {
  const r = await esbuild.build({ entryPoints: [src(entry)], bundle: true, write: false, format: 'iife', globalName, minify: !preview, target: ['es2021', 'safari15'], charset: 'utf8', legalComments: 'none', define: { __PREVIEW__: String(preview) }, logLevel: 'error' });
  return r.outputFiles[0].text.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
}

async function seal(plain, answers, any) {
  const c = webcrypto.subtle, key = randomBytes(32), iv = randomBytes(12), salt = randomBytes(16);
  const body = Buffer.concat([iv, Buffer.from(await c.encrypt({ name: 'AES-GCM', iv }, await c.importKey('raw', key, 'AES-GCM', false, ['encrypt']), plain))]);
  const keys = [];
  for (const word of answers) {
    const base = await c.importKey('raw', Buffer.from(word), 'PBKDF2', false, ['deriveKey']), wrap = await c.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ROUNDS }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']), n = randomBytes(12);
    keys.push({ iv: b64(n), key: b64(await c.encrypt({ name: 'AES-GCM', iv: n }, wrap, key)) });
  }
  return { body: b64(body), lock: { salt: b64(salt), rounds: ROUNDS, keys, ...(any ? { open: b64(key) } : {}) } }; // any answer opens it, so the key has to come along
}

/** Accepted spellings, tidied; “and” and “&” count as the same thing. */
export const spellings = (answers) => [...new Set(answers.flatMap((a) => [a, a.replace(/\s*[&+]\s*/g, ' and '), a.replace(/\s+and\s+/gi, ' ')].map(normal)))].filter(Boolean);

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), inline = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, '');

export async function makePage(d, { media, preview = false, samples = [], problems = [] }) {
  const words = copy(d.her, d.him), files = {}, blobs = []; let at = 0;
  const pack = (name, type, bytes) => { files[name] = [type, at, bytes.length]; blobs.push(bytes); at += bytes.length; return name; };
  const days = [];
  for (const [i, day] of d.days.entries()) {
    const p = await photo(day.path), o = { photo: pack(`photo-${i}`, 'image/webp', p.bytes), size: p.size, date: day.date, caption: day.caption, line: day.line };
    if (day.clip) { const s = await sound(day.clip); o.clip = { file: pack(`clip-${i}`, 'audio/mpeg', s.bytes), length: s.length, bars: s.bars }; } days.push(o);
  }
  for (let n = 1; n <= 6; n++) pack(`still-${n}`, 'image/webp', await readFile(asset(`stills/${n}.webp`)));
  const open = { her: d.her, him: d.him, letter: d.letter, days, question: d.question, ticket: { what: d.ticket.what, place: d.ticket.place, date: d.ticket.date, time: d.ticket.time, note: d.ticket.note }, whatsapp: d.whatsapp, look: d.look, copy: words, files, ...(preview ? { samples } : {}) };
  const json = Buffer.from(JSON.stringify(open)), head = Buffer.alloc(4); head.writeUInt32BE(json.length);
  const plain = Buffer.concat([head, json, ...blobs]), answers = spellings(d.lock.answers), sealed = await seal(plain, answers, d.lock.any), tune = await music(media);

  const art = { grain: b64(await noise()) }; for (const n of ['seal', 'blossom-1', 'blossom-2', 'blossom-3', 'bud', 'petal-1', 'petal-2', 'petal-3', 'liner']) art[n] = b64(await readFile(asset(`art/${n}.webp`)));
  const setup = { her: d.her, him: d.him, hint: d.lock.hint, ping: d.ping, lock: sealed.lock, art, ...(preview ? { preview: { answers } } : {}) };
  const letters = `${JSON.stringify({ ...open, files: 0 })}${d.lock.question}${d.lock.hint}0123456789 abcxyzABCXYZ.,’“”`;
  const css = (await esbuild.transform(await readFile(src('style.css'), 'utf8'), { loader: 'css', minify: !preview, target: ['safari15', 'chrome100'] })).code;
  const fill = {
    her: esc(d.her), him: esc(d.him), ask: esc(d.lock.question), only: d.lock.any ? 'Only you can answer this' : 'Only you would know this', css: (await fonts(letters)) + css + (preview ? await readFile(src('preview.css'), 'utf8') : ''),
    icon: `data:image/png;base64,${b64(await sharp(asset('art/blossom-1.webp')).resize(64).png({ compressionLevel: 9, palette: true }).toBuffer())}`,
    gate: `window.PETAL=${inline(setup)};${await code('gate/gate.js', { preview })}`, music: b64(tune.bytes), app: await code('app/main.js', { preview, globalName: 'PetalApp' }), sealed: sealed.body,
    sampleHer: preview && samples.includes('her') ? ' data-sample' : '', sampleAsk: '', preview: preview ? previewPanel(d, problems, tune.own) + `<script type="text/plain" id="plain">${b64(plain)}</script>` : '',
  };
  const html = (await readFile(src('index.html'), 'utf8')).replace(/{{(\w+)}}/g, (_, k) => fill[k]);
  return { html, secrets: { details: open, answers }, ownMusic: tune.own, bytes: Buffer.byteLength(html), id: createHash('sha1').update(html).digest('hex') };
}

const previewPanel = (d, problems, own) => `<details id="preview-note"><summary>Preview${problems.length ? `: ${problems.length} to fill in` : ', all filled in'}</summary><div><p>${d.lock.any ? 'Any answer opens it.' : `In this preview, the answer is <b>${esc(d.lock.answers[0])}</b>.`}</p><button type="button" onclick="localStorage.removeItem('petal');localStorage.removeItem('petal-test');location.reload()">Start over</button>${problems.length ? `<p>Still to do in details.json:</p><ul>${problems.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}<p>Music: ${own ? 'your music.mp3' : 'the built-in loop'}.</p></div></details><script>new EventSource('/changes').onmessage=()=>{sessionStorage.petalAt=scrollY;location.reload()}</script>\n`;
