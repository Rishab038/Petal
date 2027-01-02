// A complete, made-up set of details for the tests, including photos that
// carry a GPS position and a caption nobody should find in the page source.
import { copyFile, mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { readDetails } from '../scripts/lib/details.mjs';

export const ROOT = fileURLToPath(new URL('..', import.meta.url)), OUT = path.join(ROOT, 'test/out');
const shift = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export async function makeFixture(name, change = () => {}, ping = '') {
  const dir = path.join(OUT, name); await rm(dir, { recursive: true, force: true }); await mkdir(path.join(dir, 'media'), { recursive: true });
  const exif = { IFD0: { Make: 'SecretPhone', Model: 'Nine' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '26/1 8/1 41/1', GPSLongitudeRef: 'E', GPSLongitude: '91/1 44/1 10/1' } };
  for (const n of [1, 2, 3, 4, 5]) await sharp(path.join(ROOT, `assets/samples/${n}.webp`)).withExif(exif).withMetadata(n === 2 ? { exif, orientation: 1 } : { exif }).jpeg({ quality: 90 }).toFile(path.join(dir, 'media', `${n}.jpg`));
  await copyFile(path.join(ROOT, 'assets/samples/clip.mp3'), path.join(dir, 'media/1.mp3'));
  const d = await readDetails(path.join(ROOT, 'details.example.json'));
  d.letter = ['I kept starting this as a message. It got too long, and a little too honest.', 'Most evenings I save up the small things that happened, just to tell you about them. You always ask the right second question.', 'I would rather say this badly than not say it. So here it is, folded up, with something at the end.', 'First, a few days I think about more than I admit.'];
  Object.assign(d, { her: 'Anaya', him: 'Rishab', ping, whatsapp: '+91 98765 43210' });
  Object.assign(d.lock, { answers: ['Café Lumière & Sons', 'Lumiere'], hint: 'The one with the crooked blue door.' });
  const days = [[-141, 'The first evening neither of us checked the time', 'A line he typed himself, word by word.'], [-96, 'You laughed at the lamp post', ''], [-38, 'We missed the last bus and walked instead', 'Two tired feet and one long road.']];
  d.days = days.map(([n, caption, line], i) => ({ photo: `${i + 1}.jpg`, date: shift(n), caption, line, ...(i ? {} : { clip: { file: '1.mp3', from: 0, seconds: 12 } }) }));
  Object.assign(d.ticket, { what: 'Dinner, just us', place: 'Terrace Kitchen, 4 Hill Road', date: shift(8), note: 'Wear the green scarf.' });
  change(d); await writeFile(path.join(dir, 'details.json'), JSON.stringify(d, null, 2));
  return { dir, details: d, args: ['--details', path.join(dir, 'details.json'), '--media', path.join(dir, 'media'), '--out', path.join(dir, 'dist')] };
}
