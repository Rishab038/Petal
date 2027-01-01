// Small sculpting kit: signed distance shapes, blended softly and turned into
// meshes with surface nets. Everything rounded in the globe (figures, hair,
// tree trunk, stones) is made with it, so no seams show where parts meet.
import { BufferGeometry, BufferAttribute } from 'three';

const { sqrt, abs, max, min, sign } = Math;

/** Tapered capsule between two points. */
export function limb(a, b, r1, r2 = r1) {
  const [ax, ay, az] = a;
  const bx = b[0] - ax, by = b[1] - ay, bz = b[2] - az;
  const l2 = bx * bx + by * by + bz * bz, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  return (x, y, z) => {
    const px = x - ax, py = y - ay, pz = z - az;
    const h = px * bx + py * by + pz * bz, k = h - l2;
    const qx = px * l2 - bx * h, qy = py * l2 - by * h, qz = pz * l2 - bz * h;
    const x2 = qx * qx + qy * qy + qz * qz, y2 = h * h * l2, z2 = k * k * l2;
    const kk = sign(rr) * rr * rr * x2;
    if (sign(k) * a2 * z2 > kk) return sqrt(x2 + z2) * il2 - r2;
    if (sign(h) * a2 * y2 < kk) return sqrt(x2 + y2) * il2 - r1;
    return (sqrt(x2 * a2 * il2) + h * rr) * il2 - r1;
  };
}

/** Ellipsoid, optionally turned around z, then y, then x. */
export function egg(c, r, rot) {
  const [cx, cy, cz] = c;
  const [rx, ry, rz] = typeof r === 'number' ? [r, r, r] : r;
  const m = rot && matrix(rot);
  return (x, y, z) => {
    let px = x - cx, py = y - cy, pz = z - cz;
    if (m) {
      const qx = m[0] * px + m[1] * py + m[2] * pz;
      const qy = m[3] * px + m[4] * py + m[5] * pz;
      pz = m[6] * px + m[7] * py + m[8] * pz; px = qx; py = qy;
    }
    const ax = px / rx, ay = py / ry, az = pz / rz;
    const k0 = sqrt(ax * ax + ay * ay + az * az);
    const bx = ax / rx, by = ay / ry, bz = az / rz;
    const k1 = sqrt(bx * bx + by * by + bz * bz);
    return k1 < 1e-9 ? -min(rx, ry, rz) : k0 * (k0 - 1) / k1;
  };
}

function matrix([a, b, c]) {
  const ca = Math.cos(-a), sa = Math.sin(-a), cb = Math.cos(-b), sb = Math.sin(-b), cc = Math.cos(-c), sc = Math.sin(-c);
  // inverse rotation: Rz(-c) * Ry(-b) * Rx(-a)
  return [
    cc * cb, cc * sb * sa - sc * ca, cc * sb * ca + sc * sa,
    sc * cb, sc * sb * sa + cc * ca, sc * sb * ca - cc * sa,
    -sb, cb * sa, cb * ca,
  ];
}

export const blend = (a, b, k) => {
  const h = max(k - abs(a - b), 0) / k;
  return min(a, b) - h * h * k * 0.25;
};
export const join = (k, ...fs) => (x, y, z) => {
  let d = fs[0](x, y, z);
  for (let i = 1; i < fs.length; i++) d = blend(d, fs[i](x, y, z), k);
  return d;
};
export const cut = (k, f, g) => (x, y, z) => -blend(-f(x, y, z), g(x, y, z), k);
export const both = (k, f, g) => (x, y, z) => -blend(-f(x, y, z), -g(x, y, z), k);
export const grow = (f, r) => (x, y, z) => f(x, y, z) - r;
export const ring = (c, R, r, squash = 1) => (x, y, z) => {
  const px = x - c[0], py = y - c[1], pz = (z - c[2]) / squash;
  const q = sqrt(px * px + pz * pz) - R;
  return (sqrt(q * q + py * py) - r) * min(1, squash);
};

/**
 * Mesh a shape inside a box. `paint(x,y,z,nx,ny,nz)` returns linear [r,g,b].
 */
export function mesh(f, lo, hi, cell, paint) {
  const nx = Math.ceil((hi[0] - lo[0]) / cell) + 1, ny = Math.ceil((hi[1] - lo[1]) / cell) + 1, nz = Math.ceil((hi[2] - lo[2]) / cell) + 1;
  const grid = new Float32Array(nx * ny * nz), nxy = nx * ny;
  for (let k = 0, i = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let n = 0; n < nx; n++, i++)
    grid[i] = f(lo[0] + n * cell, lo[1] + j * cell, lo[2] + k * cell);

  const at = new Int32Array(grid.length).fill(-1), pos = [], idx = [];
  const corner = [0, 1, nx, nx + 1, nxy, nxy + 1, nxy + nx, nxy + nx + 1];
  const edges = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let n = 0; n < nx - 1; n++) {
    const i = n + j * nx + k * nxy;
    let inside = 0;
    for (let c = 0; c < 8; c++) if (grid[i + corner[c]] < 0) inside++;
    if (!inside || inside === 8) continue;
    let sx = 0, sy = 0, sz = 0, count = 0;
    for (const [a, b] of edges) {
      const da = grid[i + corner[a]], db = grid[i + corner[b]];
      if (da < 0 === db < 0) continue;
      const t = da / (da - db);
      sx += (a & 1) + ((b & 1) - (a & 1)) * t;
      sy += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t;
      sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
      count++;
    }
    at[i] = pos.length / 3;
    pos.push(lo[0] + (n + sx / count) * cell, lo[1] + (j + sy / count) * cell, lo[2] + (k + sz / count) * cell);
  }
  const quad = (a, b, c, d, flip) => flip ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c);
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let n = 1; n < nx - 1; n++) {
    const i = n + j * nx + k * nxy, here = grid[i] < 0;
    if (here !== grid[i + 1] < 0) quad(at[i - nx - nxy], at[i - nxy], at[i - nx], at[i], !here);
    if (here !== grid[i + nx] < 0) quad(at[i - 1 - nxy], at[i - nxy], at[i - 1], at[i], here);
    if (here !== grid[i + nxy] < 0) quad(at[i - 1 - nx], at[i - nx], at[i - 1], at[i], !here);
  }

  const count = pos.length / 3, P = new Float32Array(pos), N = new Float32Array(pos.length), C = new Float32Array(pos.length), e = cell * 0.4;
  for (let v = 0; v < count; v++) {
    let x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], gx = 0, gy = 0, gz = 0;
    for (let pass = 0; pass < 2; pass++) {
      gx = f(x + e, y, z) - f(x - e, y, z); gy = f(x, y + e, z) - f(x, y - e, z); gz = f(x, y, z + e) - f(x, y, z - e);
      const l = 1 / (sqrt(gx * gx + gy * gy + gz * gz) || 1);
      gx *= l; gy *= l; gz *= l;
      if (pass) break;
      const d = max(-cell, min(cell, f(x, y, z)));
      x -= gx * d; y -= gy * d; z -= gz * d;
    }
    P[v * 3] = x; P[v * 3 + 1] = y; P[v * 3 + 2] = z;
    N[v * 3] = gx; N[v * 3 + 1] = gy; N[v * 3 + 2] = gz;
    const c = paint(x, y, z, gx, gy, gz);
    C[v * 3] = c[0]; C[v * 3 + 1] = c[1]; C[v * 3 + 2] = c[2];
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(P, 3));
  g.setAttribute('normal', new BufferAttribute(N, 3));
  g.setAttribute('color', new BufferAttribute(C, 3));
  g.setIndex(idx);
  return g;
}

/** Walk from outside towards `to` until the surface of `f` is met. */
export function touch(f, from, to) {
  const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]], l = Math.hypot(...d);
  let t = 0;
  for (let i = 0; i < 60; i++) {
    const s = f(from[0] + d[0] * t, from[1] + d[1] * t, from[2] + d[2] * t);
    if (s < 5e-4 || t > 1) break;
    t += s * 0.8 / l;
  }
  return [from[0] + d[0] * t, from[1] + d[1] * t, from[2] + d[2] * t];
}
