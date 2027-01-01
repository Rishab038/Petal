// npm run art: draws the seal, flowers and petals once, as transparent WebP.
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { bytes, withBundle } from './lib/browser.mjs';

const root = fileURLToPath(new URL('..', import.meta.url)), out = `${root}assets/art`;
const SIZE = { seal: 420, bud: 200, 'blossom-1': 300, 'blossom-2': 260, 'blossom-3': 240, 'petal-1': 88, 'petal-2': 88, 'petal-3': 88 };
await mkdir(out, { recursive: true });
const shots = await withBundle(`${root}src/art/stage.js`, (page) => page.evaluate(() => window.shootAll()));
const made = {};
for (const [name, url] of Object.entries(shots)) {
  const png = await sharp(bytes(url)).trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 2 }).resize(SIZE[name], SIZE[name], { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  made[name] = png;
  const webp = await sharp(png).webp({ quality: 84, alphaQuality: 90, effort: 6 }).toBuffer();
  await writeFile(`${out}/${name}.webp`, webp); console.log(name, `${(webp.length / 1024).toFixed(1)} KB`);
}

// The envelope's lining: the same flowers scattered over dark plum, as a tile.
const T = 280, spots = [['blossom-1', 78, 10, 12, 12], ['blossom-2', 66, 128, 40, -30], ['blossom-3', 58, 52, 118, 40], ['blossom-1', 60, 196, 120, 64], ['blossom-2', 56, 128, 196, 100], ['blossom-3', 48, 216, 220, -50], ['blossom-1', 46, 18, 206, 30], ['blossom-2', 44, 222, 14, 20], ['petal-1', 24, 102, 88, 30], ['petal-2', 22, 198, 92, 0], ['petal-3', 22, 92, 246, 80], ['petal-1', 20, 8, 128, 140], ['bud', 46, 132, 126, -20], ['petal-2', 20, 196, 196, 60]];
const layers = [];
for (const [name, size, x, y, turn] of spots) {
  const input = await sharp(await sharp(made[name]).resize(size * 2).png().toBuffer()).rotate(turn, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).resize(size, size, { fit: 'inside' }).modulate({ brightness: 0.86, saturation: 0.95 }).png().toBuffer();
  layers.push({ input, left: x, top: y });
}
const tile = await sharp({ create: { width: T, height: T, channels: 3, background: '#43193C' } }).composite(layers).webp({ quality: 80 }).toBuffer();
await writeFile(`${out}/liner.webp`, tile); console.log('liner', `${(tile.length / 1024).toFixed(1)} KB`);
