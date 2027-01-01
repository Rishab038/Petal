// One five-petal cherry blossom, in two levels of detail, and a single petal.
import { BufferGeometry, BufferAttribute, SphereGeometry, CylinderGeometry, Matrix4 } from 'three';
import { TAU, tint, mixc, fuse, paintAll, smooth } from './util.js';

const WHITE = [1, 1, 1];

/** Half width of a petal at u (0 base, 1 tip). */
const halfWidth = (u) => 0.40 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.72) * 0.94 + 0.06), 0.72);

/**
 * A petal lying along +y from the origin, facing +z, one unit long.
 * `cup` curls it forward, `heart` is the depth of the little notch.
 */
export function petal({ rows = 3, cols = 2, cup = 0.25, heart = 0.13, base = '#F2A3BC', tip = '#FFFFFF', wave = 0 } = {}) {
  const P = [], N = [], C = [], I = [], a = tint(base), b = tint(tip);
  const point = (u, v) => {
    const w = halfWidth(u), notch = heart * Math.pow(u, 6) * Math.pow(1 - Math.abs(v), 1.6);
    const y = u - notch, x = v * w;
    const z = cup * (0.55 * u * u - 0.05 * u) + cup * 0.9 * (x * x) / 0.16 * 0.25 + wave * Math.sin(u * 7 + v * 3) * 0.02 * u + wave * 0.018 * Math.cos(v * 9) * u * u;
    return [x, y, z];
  };
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
    const u = 0.02 + 0.98 * i / rows, v = j / cols * 2 - 1, p = point(u, v), e = 0.01;
    const px = point(u, Math.min(1, v + e)), mx = point(u, Math.max(-1, v - e)), py = point(Math.min(1, u + e), v), my = point(Math.max(0.01, u - e), v);
    const ax = px.map((q, k) => q - mx[k]), ay = py.map((q, k) => q - my[k]);
    let n = [ax[1] * ay[2] - ax[2] * ay[1], ax[2] * ay[0] - ax[0] * ay[2], ax[0] * ay[1] - ax[1] * ay[0]];
    const l = Math.hypot(...n) || 1; n = n.map((q) => q / l);
    P.push(...p); N.push(...n); C.push(...mixc(a, b, smooth(0.02, 0.62, u)));
  }
  const w = cols + 1;
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const q = i * w + j;
    I.push(q, q + 1, q + w, q + 1, q + w + 1, q + w);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(C), 3));
  g.setIndex(I);
  return g;
}

/** Light version for the tree: faces +z, radius 1, about 60 triangles. */
export function blossomLite() {
  const parts = [], m = new Matrix4();
  for (let i = 0; i < 5; i++) {
    const g = petal({ rows: 3, cols: 2, cup: 0.34, base: '#E0809F' });
    g.applyMatrix4(m.makeRotationZ(i / 5 * TAU));
    parts.push(g);
  }
  const eye = new SphereGeometry(0.1, 5, 3); eye.scale(1, 1, 0.6); eye.translate(0, 0, 0.07);
  parts.push(paintAll(eye, tint('#F3C969')));
  return fuse(parts);
}

/** Detailed version, used for the printed art and the flowers in her hair. */
export function blossomFine({ rows = 14, cols = 12, cup = 0.42, open = 1, base = '#DE7397', tip = '#FFF3F5', stamens = 15, rand = () => 0.5 } = {}) {
  const parts = [], m = new Matrix4(), r = new Matrix4();
  for (let i = 0; i < 5; i++) {
    const g = petal({ rows, cols, cup: cup * (0.85 + rand() * 0.3), base, tip, wave: rows > 6 ? 1 : 0 });
    const s = 0.96 + rand() * 0.08;
    m.makeRotationZ(i / 5 * TAU + (rand() - 0.5) * 0.12).multiply(r.makeRotationX((1 - open) * 1.15 + (rand() - 0.5) * 0.12)).multiply(r.makeScale(s * 1.12, s, 1)).multiply(new Matrix4().makeTranslation(0, 0, (i % 2) * 0.012));
    g.applyMatrix4(m);
    parts.push(g);
  }
  if (stamens) {
    for (let i = 0; i < stamens; i++) {
      const a = i * 2.39996, lean = 0.16 + 0.5 * Math.sqrt(i / stamens), len = 0.3 + rand() * 0.14;
      const stalk = new CylinderGeometry(0.008, 0.012, len, 5); stalk.translate(0, len / 2, 0);
      const dot = new SphereGeometry(0.028, 8, 6); dot.translate(0, len, 0);
      m.makeRotationZ(a).multiply(r.makeRotationX(Math.PI / 2 - lean));
      stalk.applyMatrix4(m); dot.applyMatrix4(m);
      parts.push(paintAll(stalk, tint('#F7C3D2')), paintAll(dot, tint('#E9A93A')));
    }
  } else {
    const eye = new SphereGeometry(0.1, 8, 6); eye.translate(0, 0, 0.05);
    parts.push(paintAll(eye, tint('#F0B94F')));
  }
  return fuse(parts);
}
export { WHITE };
