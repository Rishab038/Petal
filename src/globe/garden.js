// Everything that stands still inside the glass: lawn, tree, bench, lamp.
import {
  BufferGeometry, BufferAttribute, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry, InstancedMesh,
  Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PointLight, Quaternion, RepeatWrapping, SphereGeometry, TorusGeometry, TubeGeometry, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { egg, join, limb, mesh } from './sdf.js';
import { blossomLite } from './blossom.js';
import { TAU, canvasTexture, clamp, dice, dim, fuse, lerp, mixc, paintAll, smooth, tint } from './util.js';

export const R = 3;                 // glass
export const RIM_Y = -1.62;         // where the lawn meets the collar
export const RIM_R = Math.sqrt(R * R - RIM_Y * RIM_Y);

const wave = (x, z) => Math.sin(x * 1.7 + 0.6) * Math.cos(z * 1.9 - 0.4) + 0.5 * Math.sin(x * 3.1 - z * 2.3);
/** Height of the lawn. */
export function ground(x, z) {
  const t = clamp(Math.hypot(x, z) / RIM_R);
  return RIM_Y + 0.4 * (1 - t ** 4) + 0.022 * wave(x, z) * (1 - t * t);
}

export const BENCH = { x: 0.7, z: 0.42, turn: -0.1, scale: 1.18 };
export const TRUNK = [-1.02, -0.8];
const STONES = [[-0.62, 2.12, 0.2, 0.3], [-0.28, 1.72, 0.22, 1.1], [0.02, 1.36, 0.185, 2.3], [-0.42, 1.16, 0.15, 0.4], [-0.72, 0.82, 0.17, 1.9]];
const onStone = (x, z, pad) => STONES.some(([a, b, r]) => Math.hypot(x - a, (z - b) * 1.25) < r + pad);

const dummy = new Object3D();
const place = (m, i, p, q, s) => { dummy.position.copy(p); dummy.quaternion.copy(q); dummy.scale.setScalar(s); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); };
const UP = new Vector3(0, 1, 0), FRONT = new Vector3(0, 0, 1);

/* ---------------------------------------------------------------- lawn */

function lawn() {
  const rings = 44, segs = 110, P = [], U = [], C = [], I = [], a = tint('#4F7D2E'), b = tint('#84A947'), rand = dice(3);
  for (let i = 0; i <= rings; i++) for (let j = 0; j < segs; j++) {
    const r = RIM_R * Math.pow(i / rings, 0.9), t = j / segs * TAU, x = Math.cos(t) * r, z = Math.sin(t) * r;
    P.push(x, ground(x, z), z); U.push(x * 0.55, z * 0.4);
    const k = clamp(0.45 + 0.3 * wave(x * 1.6, z * 1.6) + 0.16 * rand.bell()), shade = 0.6 + 0.4 * smooth(0.1, 0.75, Math.hypot(x - TRUNK[0], z - TRUNK[1]));
    C.push(...dim(mixc(a, b, k), shade));
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) {
    const n = (j + 1) % segs, p = i * segs + j, q = i * segs + n;
    I.push(p, q, p + segs, q, q + segs, p + segs);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(C), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(U), 2));
  g.setIndex(I); g.computeVertexNormals();
  const m = new Mesh(g, new MeshStandardMaterial({ vertexColors: true, map: turf(), roughness: 1, envMapIntensity: 0.5 }));
  m.receiveShadow = true;
  return m;
}

/** Short strokes of green, so the lawn has texture between the blades. */
function turf() {
  const t = canvasTexture(512, 512, (c, w, h) => {
    const rand = dice(31); c.fillStyle = '#d4dcb8'; c.fillRect(0, 0, w, h); c.lineCap = 'round';
    for (let i = 0; i < 5200; i++) { const x = rand() * w, y = rand() * h, l = rand.between(5, 15); c.strokeStyle = rand.pick(['#8fa864', '#b9c98a', '#ffffe0', '#7b9652', '#eef3c4']); c.globalAlpha = rand.between(0.25, 0.7); c.lineWidth = rand.between(1, 2.4); c.beginPath(); c.moveTo(x, y); c.lineTo(x + rand.bell() * 5, y - l); c.stroke(); }
    c.globalAlpha = 1;
  });
  t.wrapS = t.wrapT = RepeatWrapping; return t;
}

/** A small tuft. Its normals point up, so the blades take the lawn's light. */
function tuft() {
  const P = [], N = [], C = [], I = [], rand = dice(11), low = tint('#4E7E2C'), top = tint('#A9CB62');
  for (let b = 0; b < 5; b++) {
    const a = b / 5 * TAU + rand() * 1.2, lean = 0.25 + rand() * 0.45, h = 0.75 + rand() * 0.4, w = 0.075, off = 0.12 * rand();
    const cx = Math.cos(a), cz = Math.sin(a), sx = -cz, sz = cx, base = P.length / 3;
    for (let i = 0; i < 3; i++) {
      const t = i / 3, d = off + lean * t * t, c = mixc(low, top, t);
      for (const s of [-1, 1]) { P.push(cx * d + sx * s * w * (1 - t * 0.6), h * t, cz * d + sz * s * w * (1 - t * 0.6)); N.push(cx * 0.15, 1, cz * 0.15); C.push(...c); }
    }
    P.push(cx * (off + lean), h, cz * (off + lean)); N.push(cx * 0.15, 1, cz * 0.15); C.push(...top);
    for (let i = 0; i < 2; i++) { const k = base + i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    I.push(base + 4, base + 5, base + 6);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(C), 3));
  g.setIndex(I);
  return g;
}

/** Both sides of a blade are lit as if seen from above. */
const noFlip = (m) => { m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n\tnormal = normalize( vNormal );'); }; m.customProgramCacheKey = () => 'noflip'; return m; };

function grass(count) {
  const rand = dice(21), m = new InstancedMesh(tuft(), noFlip(new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: DoubleSide, envMapIntensity: 0.5 })), count), c = new Color(), q = new Quaternion(), p = new Vector3();
  for (let i = 0; i < count;) {
    const r = RIM_R * 0.975 * Math.sqrt(rand()), a = (i % 5 < 2 ? 0.05 + rand() * 0.4 : rand()) * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (onStone(x, z, 0.03) || Math.hypot(x - TRUNK[0], z - TRUNK[1]) < 0.22) continue;
    q.setFromAxisAngle(UP, rand() * TAU);
    place(m, i, p.set(x, ground(x, z) - 0.008, z), q, rand.between(0.1, 0.17) * (r > RIM_R * 0.92 ? 0.8 : 1));
    m.setColorAt(i++, c.setHSL(0.225 + rand() * 0.05, 0.45, 0.66 + rand() * 0.26));
  }
  m.receiveShadow = true;
  return m;
}

function daisies(count) {
  const parts = [], t = new Matrix4();
  for (let i = 0; i < 9; i++) {
    const g = new SphereGeometry(1, 5, 4); g.scale(0.17, 0.05, 0.42); g.translate(0, 0, 0.5); g.applyMatrix4(t.makeRotationY(i / 9 * TAU));
    parts.push(paintAll(g, tint('#FFFBF2')));
  }
  const eye = new SphereGeometry(0.25, 8, 6); eye.scale(1, 0.6, 1); eye.translate(0, 0.05, 0);
  const stem = new CylinderGeometry(0.035, 0.05, 1.6, 4); stem.translate(0, -0.8, 0);
  parts.push(paintAll(eye, tint('#F0B429')), paintAll(stem, tint('#6E9A3E')));
  const m = new InstancedMesh(fuse(parts), new MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), count), rand = dice(77), q = new Quaternion(), n = new Vector3(), p = new Vector3();
  const patches = [[-1.5, 1.35], [1.65, 1.35], [0.55, 1.95], [-1.95, 0.35], [2.1, 0.5], [-0.1, 0.55], [-1.05, 1.75]];
  for (let i = 0; i < count;) {
    const [a, b] = patches[i % patches.length], x = a + rand.bell() * 0.42, z = b + rand.bell() * 0.3;
    if (Math.hypot(x, z) > RIM_R * 0.94 || onStone(x, z, 0.04)) { rand(); continue; }
    const s = rand.between(0.058, 0.082);
    q.setFromUnitVectors(UP, n.set(rand.bell() * 0.5, 1, 0.55 + rand.bell() * 0.3).normalize());
    place(m, i++, p.set(x, ground(x, z) + s * 1.35, z), q, s);
  }
  m.castShadow = m.receiveShadow = true;
  return m;
}

function stones() {
  const parts = STONES.map(([x, z, r, a], i) => {
    const y = ground(x, z), rand = dice(i + 2), w = rand.between(0.72, 0.84), grey = mixc(tint('#AFA59B'), tint('#CDBFB2'), rand());
    const f = join(0.05, egg([x, y, z], [r, 0.05, r * w], [0, a, 0]), egg([x + r * 0.25, y, z - r * 0.15], [r * 0.72, 0.046, r * 0.6], [0, a * 2, 0]));
    return mesh(f, [x - r * 1.3, y - 0.01, z - r * 1.3], [x + r * 1.3, y + 0.08, z + r * 1.3], 0.022, (px, py, pz) => dim(grey, 0.86 + 0.14 * Math.sin(px * 31 + pz * 23)));
  });
  const m = new Mesh(fuse(parts), new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
  m.castShadow = m.receiveShadow = true;
  return m;
}

/* ---------------------------------------------------------------- tree */

const PUFFS = [
  [-1.78, 0.92, -0.45, 0.56], [-1.28, 1.42, -0.55, 0.64], [-0.62, 1.8, -0.5, 0.7], [0.08, 1.74, -0.45, 0.62], [0.62, 1.42, -0.35, 0.54], [1.06, 1.1, -0.28, 0.4],
  [-0.95, 1.14, -0.02, 0.58], [-0.25, 1.26, 0.06, 0.56], [-1.46, 0.84, 0.06, 0.42], [0.38, 1.02, -0.04, 0.4], [-2.08, 0.5, -0.35, 0.34],
  [-0.9, 1.3, -1.25, 0.6], [0.1, 1.28, -1.12, 0.54], [-0.5, 2.15, -0.35, 0.44],
];

function trunk() {
  const [x, z] = TRUNK, y = ground(x, z);
  const bare = join(0.13,
    limb([x, y - 0.05, z], [x + 0.06, y + 0.5, z + 0.02], 0.2, 0.145), limb([x + 0.06, y + 0.5, z + 0.02], [x + 0.28, y + 1.1, z + 0.06], 0.145, 0.125),
    limb([x + 0.28, y + 1.1, z + 0.06], [-1.28, 0.55, -0.66], 0.1, 0.075), limb([-1.28, 0.55, -0.66], [-1.82, 0.95, -0.48], 0.075, 0.035),
    limb([x + 0.28, y + 1.1, z + 0.06], [-0.38, 0.5, -0.66], 0.11, 0.08), limb([-0.38, 0.5, -0.66], [0.15, 1.0, -0.5], 0.08, 0.05), limb([0.15, 1.0, -0.5], [0.95, 1.1, -0.3], 0.05, 0.025),
    limb([x + 0.3, y + 1.15, z + 0.06], [-0.78, 0.85, -0.5], 0.09, 0.06), limb([-0.78, 0.85, -0.5], [-0.6, 1.7, -0.5], 0.06, 0.03), limb([-0.95, 0.5, -0.6], [-0.95, 1.0, -0.05], 0.05, 0.03),
    limb([x, y + 0.04, z], [x - 0.36, y - 0.04, z + 0.16], 0.1, 0.03), limb([x, y + 0.04, z], [x + 0.3, y - 0.04, z + 0.28], 0.1, 0.03), limb([x, y + 0.04, z], [x - 0.05, y - 0.04, z + 0.4], 0.1, 0.035), limb([x, y + 0.04, z], [x + 0.36, y - 0.04, z - 0.12], 0.1, 0.03));
  const bark = (px, py, pz) => bare(px, py, pz) + 0.008 * Math.sin(Math.atan2(pz - z, px - x - 0.1) * 9 + py * 2.6 + Math.sin(py * 7) * 0.7) ;
  const a = tint('#4A2A22'), b = tint('#8C5B45');
  const g = mesh(bark, [-2.0, y - 0.06, -1.15], [1.1, 1.8, 0.1], 0.036, (px, py, pz, nx, ny, nz) => {
    const groove = Math.sin(Math.atan2(pz - z, px - x - 0.1) * 9 + py * 2.6 + Math.sin(py * 7) * 0.7);
    return dim(mixc(b, a, 0.5 + 0.5 * groove), lerp(0.55, 1, smooth(0, 0.3, py - ground(px, pz))) * (0.85 + 0.15 * ny) * lerp(1, 0.6, smooth(0.4, 1.3, py)));
  });
  const m = new Mesh(g, new MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }));
  m.castShadow = m.receiveShadow = true;
  return m;
}

function crown(count) {
  const group = new Group(), rand = dice(8), P = new Vector3(), N = new Vector3(), q = new Quaternion(), spin = new Quaternion(), c = new Color();
  // a darker body behind the flowers, so no light leaks through
  const inner = PUFFS.map(([x, y, z, r]) => {
    const g = new IcosahedronGeometry(r * 0.84, 3); g.deleteAttribute('uv');
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { P.fromBufferAttribute(p, i); P.multiplyScalar(1 + 0.05 * Math.sin(P.x * 17 + P.y * 11) * Math.sin(P.z * 15)); p.setXYZ(i, P.x + x, P.y + y, P.z + z); }
    g.computeVertexNormals();
    return paintAll(g, (px, py) => mixc(tint('#B04A6C'), tint('#E78CA8'), smooth(-0.7, 0.7, (py - y) / r)));
  });
  const body = new Mesh(fuse(inner), new MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  body.castShadow = true; body.receiveShadow = true;
  const flowers = new InstancedMesh(blossomLite(), new MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: DoubleSide, envMapIntensity: 0.8 }), count);
  const pinks = [['#FBCFDB', 5], ['#F7B3C8', 5], ['#F294B2', 3.4], ['#FFE6EC', 3], ['#E97BA0', 1.8], ['#FFF6F4', 1]].flatMap(([h, w]) => Array(Math.round(w * 5)).fill(h));
  const sum = PUFFS.reduce((a, p) => a + p[3] ** 2, 0), spots = [];
  for (let i = 0; i < count;) {
    let pick = rand() * sum, k = 0;
    while ((pick -= PUFFS[k][3] ** 2) > 0) k++;
    const [x, y, z, r] = PUFFS[k];
    N.set(rand.bell(), rand.bell(), rand.bell()); if (N.lengthSq() < 0.02) continue; N.normalize();
    if (N.z < -0.25 && z < -0.3 && rand() < 0.75) continue;           // few at the back, nobody sees them
    const d = r * rand.between(0.86, 1.08) * (N.y < -0.55 ? 0.94 : 1);
    P.set(x + N.x * d, y + N.y * d, z + N.z * d);
    if (PUFFS.some((o, j) => j !== k && Math.hypot(P.x - o[0], P.y - o[1], P.z - o[2]) < o[3] * 0.82)) continue;
    const s = rand.between(0.066, 0.1);
    if (P.length() > R * 0.94) P.setLength(R * 0.94);
    N.x += rand.bell() * 0.5; N.y += rand.bell() * 0.5 + 0.08; N.z += rand.bell() * 0.4 + 0.28; N.normalize();
    q.setFromUnitVectors(FRONT, N); q.multiply(spin.setFromAxisAngle(FRONT, rand() * TAU));
    place(flowers, i, P, q, s);
    const under = smooth(-0.9, 0.5, (P.y - y) / r), deep = smooth(0.82, 1.02, d / r);
    c.set(rand.pick(pinks)); c.multiplyScalar(0.72 + 0.28 * under); c.g *= 0.8 + 0.2 * under * deep; c.b *= 0.88 + 0.12 * under;
    flowers.setColorAt(i++, c);
    if (N.z > 0.35 && spots.length < 400) spots.push(P.clone());
  }
  flowers.receiveShadow = true; flowers.castShadow = true;
  group.add(body, flowers);
  group.userData.spots = spots;
  return group;
}

/** Fairy lights draped over the crown: small glass bulbs by day. */
function fairyLights() {
  const group = new Group(), strings = [
    [[-2.2, 0.72], [-1.75, 0.98], [-1.2, 0.86], [-0.6, 1.06], [0.05, 0.94], [0.6, 1.12], [1.28, 1.0]],
    [[-1.95, 1.36], [-1.4, 1.42], [-0.8, 1.6], [-0.2, 1.52], [0.4, 1.66], [0.98, 1.4]],
    [[-1.35, 1.92], [-0.85, 2.12], [-0.35, 2.06], [0.15, 2.18], [0.6, 1.88]],
  ], all = (x, y) => { let z = -1; for (const [a, b, c, r] of PUFFS) { const d = (r * 1.12) ** 2 - (x - a) ** 2 - (y - b) ** 2; if (d > 0) z = Math.max(z, c + Math.sqrt(d)); } return z; };
  const bulbs = [], wires = [];
  for (const s of strings) {
    const flat = new CatmullRomCurve3(s.map(([x, y]) => new Vector3(x, y, 0))), pts = flat.getSpacedPoints(Math.round(flat.getLength() * 5.2)).map((p) => { p.z = Math.max(-0.5, all(p.x, p.y)) + 0.02; return p; });
    const w = new TubeGeometry(new CatmullRomCurve3(pts), pts.length * 3, 0.0065, 4); wires.push(paintAll(w, tint('#5B3A35')));
    bulbs.push(...pts.map((p) => p.clone().add(new Vector3(0, -0.035, 0.02))));
  }
  const glow = new MeshStandardMaterial({ color: '#FFF1D2', emissive: '#FFC56B', emissiveIntensity: 0, roughness: 0.25 });
  const m = new InstancedMesh(new SphereGeometry(0.034, 10, 8), glow, bulbs.length), q = new Quaternion();
  bulbs.forEach((p, i) => place(m, i, p, q, 1));
  group.add(new Mesh(fuse(wires), new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })), m);
  group.userData.glow = glow;
  return group;
}

/* ---------------------------------------------------------------- bench and lamp */

export function grain(base, dark, light) {
  return canvasTexture(512, 512, (c, w, h) => {
    const rand = dice(19);
    c.fillStyle = base; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const y = rand() * h, a = rand.between(0.04, 0.2); c.strokeStyle = rand() < 0.62 ? dark : light; c.globalAlpha = a; c.lineWidth = rand.between(0.6, 3.4);
      c.beginPath(); c.moveTo(0, y);
      const k = Math.ceil(rand() * 3), amp = rand.between(1, 7), ph = rand() * TAU;
      for (let x = 0; x <= w; x += 16) c.lineTo(x, y + Math.sin(x / w * TAU * k + ph) * amp);
      c.stroke();
    }
    c.globalAlpha = 1;
  });
}

const pipe = (pts, r, seg = 24) => new TubeGeometry(new CatmullRomCurve3(pts.map((p) => new Vector3(...p))), seg, r, 8);

function bench() {
  const g = new Group(), { x, z, turn, scale } = BENCH, wood = new MeshStandardMaterial({ map: grain('#8E5230', '#45200F', '#C0834F'), roughness: 0.5 }), iron = new MeshStandardMaterial({ color: '#39303A', metalness: 0.55, roughness: 0.42 });
  const slat = (w, h, d, px, py, pz, rx) => { const m = new Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(h, d) * 0.35), wood); m.position.set(px, py, pz); m.rotation.x = rx; m.castShadow = m.receiveShadow = true; g.add(m); };
  const L = 1.98;
  for (let i = 0; i < 4; i++) slat(L, 0.042, 0.1, 0, 0.452 - (i === 0 ? 0.006 : 0), 0.19 - i * 0.118, i === 0 ? 0.12 : 0);
  for (let i = 0; i < 3; i++) slat(L, 0.1, 0.036, 0, 0.6 + i * 0.135, -0.235 - i * 0.035, -0.24);
  const add = (geo) => { const m = new Mesh(geo, iron); m.castShadow = true; g.add(m); };
  for (const s of [-1, 1]) {
    const e = s * (L / 2 - 0.09);
    add(pipe([[e, 0.0, 0.25], [e, 0.1, 0.2], [e, 0.26, 0.19], [e, 0.42, 0.22]], 0.022));
    add(pipe([[e, 0.0, -0.34], [e, 0.16, -0.25], [e, 0.42, -0.21], [e, 0.66, -0.275], [e, 0.94, -0.345]], 0.022));
    add(pipe([[e, 0.415, 0.23], [e, 0.405, 0], [e, 0.415, -0.21]], 0.02));
    add(pipe([[e, 0.42, 0.22], [e, 0.55, 0.245], [e, 0.66, 0.2], [e, 0.685, 0.06], [e, 0.67, -0.12], [e, 0.69, -0.275]], 0.021, 30));
    add(pipe([[e, 0.24, 0.19], [e, 0.17, 0.07], [e, 0.2, -0.08], [e, 0.28, -0.06], [e, 0.27, 0.02], [e, 0.22, 0.0]], 0.013, 30));
  }
  g.position.set(x, ground(x, z) - 0.01, z); g.rotation.y = turn; g.scale.setScalar(scale);
  return g;
}

function lamp() {
  const g = new Group(), iron = new MeshStandardMaterial({ color: '#3A3340', metalness: 0.55, roughness: 0.4 }), x = 2.14, z = -0.28, H = 2.02;
  const add = (geo, px, py, pz, mat = iron) => { const m = new Mesh(geo, mat); m.position.set(px, py, pz); m.castShadow = mat === iron; g.add(m); return m; };
  add(new CylinderGeometry(0.085, 0.12, 0.07, 20), 0, 0.03, 0); add(new CylinderGeometry(0.05, 0.085, 0.16, 20), 0, 0.14, 0); add(new TorusGeometry(0.052, 0.016, 8, 20).rotateX(Math.PI / 2), 0, 0.225, 0);
  add(new CylinderGeometry(0.026, 0.038, H - 0.2, 14), 0, 0.2 + (H - 0.2) / 2, 0); add(new TorusGeometry(0.036, 0.013, 8, 18).rotateX(Math.PI / 2), 0, H * 0.82, 0);
  add(new CylinderGeometry(0.075, 0.028, 0.07, 16), 0, H + 0.025, 0);
  const glow = new MeshStandardMaterial({ color: '#FFF4DF', emissive: '#FFBE63', emissiveIntensity: 0.05, roughness: 0.35 });
  add(new CylinderGeometry(0.118, 0.07, 0.25, 6), 0, H + 0.185, 0, glow);
  for (let i = 0; i < 6; i++) { const a = (i + 0) / 6 * TAU, s = Math.sin(a), c = Math.cos(a); add(new TubeGeometry(new CatmullRomCurve3([new Vector3(s * 0.073, H + 0.06, c * 0.073), new Vector3(s * 0.121, H + 0.31, c * 0.121)]), 1, 0.0085, 5), 0, 0, 0); }
  add(new CylinderGeometry(0.03, 0.155, 0.1, 6), 0, H + 0.36, 0); add(new CylinderGeometry(0.155, 0.135, 0.018, 6), 0, H + 0.308, 0); add(new SphereGeometry(0.03, 10, 8), 0, H + 0.43, 0); add(new ConeGeometry(0.012, 0.07, 8), 0, H + 0.48, 0);
  const light = new PointLight('#FFB765', 0, 5, 1.7); light.position.set(-0.3, H - 0.1, 0.95); g.add(light);
  g.position.set(x, ground(x, z), z);
  g.userData = { glow, light };
  return g;
}

/* ---------------------------------------------------------------- */

export async function buildGarden(scene, rest, { blossoms = 3000, blades = 1000 } = {}) {
  scene.add(lawn(), grass(blades)); await rest();
  scene.add(daisies(36), stones()); await rest();
  scene.add(trunk()); await rest();
  const top = crown(blossoms); scene.add(top); await rest();
  const fairy = fairyLights(); scene.add(fairy);
  scene.add(bench()); const post = lamp(); scene.add(post); await rest();
  return { spots: top.userData.spots, fairy: fairy.userData.glow, lampGlow: post.userData.glow, lampLight: post.userData.light };
}
export { MeshBasicMaterial };
