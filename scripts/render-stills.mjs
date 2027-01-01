// npm run stills: still pictures of the globe, for phones without 3D.
// Uses the look from details.json. With --samples it also redraws the
// preview's stand-in photos and sound.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { bytes, withBundle } from './lib/browser.mjs';
import { check, ownDetails, readDetails } from './lib/details.mjs';
import { lookKey } from './lib/stills.mjs';
import { decode, encode, trim } from './lib/audio.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url)), samples = process.argv.includes('--samples');
const { data } = await check(await readDetails(await ownDetails(ROOT)), path.join(ROOT, 'media'), path.join(ROOT, 'assets/samples'));
const { stills, pics } = await withBundle(path.join(ROOT, 'src/art/stills.js'), (page) => page.evaluate(([l, s]) => window.stills(l, s), [data.look, samples]));
await mkdir(path.join(ROOT, 'assets/stills'), { recursive: true }); await mkdir(path.join(ROOT, 'assets/samples'), { recursive: true });
for (const [n, url] of Object.entries(stills)) { const w = await sharp(bytes(url)).webp({ quality: 74, alphaQuality: 80, effort: 6 }).toBuffer(); await writeFile(path.join(ROOT, `assets/stills/${n}.webp`), w); console.log(`still ${n}`, `${(w.length / 1024).toFixed(0)} KB`); }
await writeFile(path.join(ROOT, 'assets/stills/look.json'), `${JSON.stringify({ key: lookKey(data.look) })}\n`);
if (samples) {
  for (const [i, url] of pics.entries()) await sharp(bytes(url)).webp({ quality: 82 }).toFile(path.join(ROOT, `assets/samples/${i + 1}.webp`));
  await writeFile(path.join(ROOT, 'assets/samples/clip.mp3'), encode(trim(await decode(await readFile(path.join(ROOT, 'assets/music/petal-loop.mp3')), 'x.mp3'), 66, 15), 96));
}
