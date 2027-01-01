import { Color, BufferAttribute, BufferGeometry, CanvasTexture, SRGBColorSpace } from 'three';

export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const ease = (t) => t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

/** Same numbers every time, so the tree looks the same on every phone. */
export function dice(seed) {
  const next = () => {
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  next.between = (a, b) => a + (b - a) * next();
  next.bell = () => (next() + next() + next() - 1.5) / 1.5;
  next.pick = (list) => list[Math.floor(next() * list.length)];
  return next;
}

export const tint = (hex) => { const c = new Color(hex); return [c.r, c.g, c.b]; };
export const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const dim = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

/** Give a plain geometry a flat or per-point colour. */
export function paintAll(g, color) {
  const p = g.attributes.position, C = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const c = typeof color === 'function' ? color(p.getX(i), p.getY(i), p.getZ(i)) : color;
    C[i * 3] = c[0]; C[i * 3 + 1] = c[1]; C[i * 3 + 2] = c[2];
  }
  g.setAttribute('color', new BufferAttribute(C, 3));
  return g;
}

/** Merge indexed or plain geometries that share position, normal and colour. */
export function fuse(list) {
  let verts = 0, tris = 0;
  for (const g of list) { verts += g.attributes.position.count; tris += g.index ? g.index.count : g.attributes.position.count; }
  const P = new Float32Array(verts * 3), N = new Float32Array(verts * 3), C = new Float32Array(verts * 3), I = new Uint32Array(tris);
  let v = 0, t = 0;
  for (const g of list) {
    const n = g.attributes.position.count;
    P.set(g.attributes.position.array, v * 3); N.set(g.attributes.normal.array, v * 3); C.set(g.attributes.color.array, v * 3);
    if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i++) I[t++] = a[i] + v; }
    else for (let i = 0; i < n; i++) I[t++] = v + i;
    v += n;
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new BufferAttribute(P, 3));
  out.setAttribute('normal', new BufferAttribute(N, 3));
  out.setAttribute('color', new BufferAttribute(C, 3));
  out.setIndex(new BufferAttribute(I, 1));
  return out;
}

export function canvasTexture(w, h, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new CanvasTexture(c);
  if (srgb) t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
