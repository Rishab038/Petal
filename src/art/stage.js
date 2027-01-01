// Renders the flat art of the page (seal, flowers, petals) from the same 3D
// flowers, colours and studio light as the globe. Run with `npm run art`.
import { BufferAttribute, BufferGeometry, DirectionalLight, DoubleSide, Group, HemisphereLight, Mesh, MeshPhysicalMaterial, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { studio } from '../globe/scene.js';
import { blossomFine, petal } from '../globe/blossom.js';
import { egg, join, limb, mesh } from '../globe/sdf.js';
import { TAU, clamp, dice, lerp, mixc, smooth, tint } from '../globe/util.js';

const canvas = document.createElement('canvas'), r = new WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
r.toneMapping = NeutralToneMapping; r.toneMappingExposure = 1; r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap; r.setClearColor(0, 0);
const env = studio(r);

function shoot(object, { size, fit = 1.15, sky = 0.7, key = 2.35, rim = 1.4, sun = '#FFF4F1' }) {
  const s = new Scene(), c = new PerspectiveCamera(14, 1, 1, 40); s.environment = env; s.environmentIntensity = 0.55;
  const k = new DirectionalLight(sun, key); k.position.set(-3.5, 5, 6); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); Object.assign(k.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 1, far: 16 }); k.shadow.radius = 5; k.shadow.bias = -0.0006; k.shadow.normalBias = 0.012;
  const b = new DirectionalLight('#FF8FB2', rim); b.position.set(4, 1, -3); s.add(k, b, new HemisphereLight('#FFF2F0', '#D98FA3', sky), object);
  object.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
  c.position.z = fit / Math.tan(7 * Math.PI / 180); r.setPixelRatio(1); r.setSize(size, size); r.render(s, c);
  return canvas.toDataURL('image/png');
}

const silk = () => { const m = new MeshPhysicalMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.55, sheen: 0.4, sheenColor: '#FFC9D8', sheenRoughness: 0.5 }); m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * .16;'); }; return m; };

/** Crimson wax, poured and pressed with a five-petal blossom. */
function seal() {
  const rings = 260, segs = 520, P = [], C = [], I = [], rand = dice(12), wob = Array.from({ length: 7 }, (_, i) => [rand.between(0.006, 0.034) / (1 + i * 0.28), rand() * TAU, i + 2]);
  const edge = (a) => 1 + wob.reduce((s, [k, p, n]) => s + k * Math.sin(a * n + p), 0) + 0.05 * Math.exp(-(((a - 3.9) / 0.22) ** 2)) + 0.04 * Math.exp(-(((a - 0.7) / 0.3) ** 2));
  const flower = (x, y) => { // height of the pressed blossom
    let best = 0;
    for (let i = 0; i < 5; i++) {
      const t = i / 5 * TAU, u = (x * Math.sin(t) + y * Math.cos(t)) / 0.6, v = (x * Math.cos(t) - y * Math.sin(t)) / 0.6; if (u < 0 || u > 1.02) continue;
      const w = 0.43 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.72) * 0.94 + 0.06)), 0.72), notch = 0.16 * Math.max(0, 1 - Math.abs(v) / 0.16), side = Math.min(w - Math.abs(v), (1 - notch - u) * 0.9);
      const h = smooth(0, 0.07, side) * (0.62 + 0.38 * smooth(0.1, 0.9, u)) - 0.3 * Math.exp(-((v / 0.022) ** 2)) * smooth(0.18, 0.3, u) * smooth(0.82, 0.6, u) * smooth(0, 0.1, side); best = Math.max(best, h);
    }
    const q = Math.hypot(x, y); best = Math.max(best, 1.15 * smooth(0.085, 0.05, q));
    for (let i = 0; i < 10; i++) { const a = (i + 0.5) / 10 * TAU, l = i % 2 ? 0.15 : 0.19; best = Math.max(best, 1.05 * smooth(0.03, 0.012, Math.hypot(x - Math.sin(a) * l, y - Math.cos(a) * l))); }
    return best;
  };
  const height = (t, a) => {
    const x = Math.sin(a) * t * edge(a), y = Math.cos(a) * t * edge(a), q = Math.hypot(x, y);
    const body = 0.2 * Math.pow(Math.max(0, 1 - Math.pow(t, 7)), 0.5), lip = 0.1 * Math.exp(-(((q - 0.845) / 0.06) ** 2)), press = -0.085 * smooth(0.79, 0.735, q), line = -0.02 * Math.exp(-(((q - 0.69) / 0.012) ** 2));
    return [x, y, body + lip + press + line + 0.07 * flower(x, y) + 0.006 * Math.sin(x * 7 + y * 3) * (1 - t)];
  };
  const a1 = tint('#A51C47'), a2 = tint('#7C0F31'), a3 = tint('#C23A62');
  for (let i = 0; i <= rings; i++) for (let j = 0; j < segs; j++) { const t = i / rings, a = j / segs * TAU, p = height(t, a); P.push(...p); const f = flower(p[0], p[1]); C.push(...mixc(mixc(a2, a1, smooth(0.02, 0.2, p[2])), a3, 0.35 * clamp(f))); }
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) { const n = (j + 1) % segs, p = i * segs + j, q = i * segs + n; I.push(p, p + segs, q, q, p + segs, q + segs); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(C), 3)); g.setIndex(I); g.computeVertexNormals();
  const m = new Mesh(g, new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.4, clearcoat: 0.45, clearcoatRoughness: 0.28, side: DoubleSide })); m.rotation.set(-0.06, 0.05, 0);
  const o = new Group(); o.add(m); return o;
}

const flower = (seed, open, rx, ry, rz, extra = {}) => { const m = new Mesh(blossomFine({ rows: 22, cols: 18, rand: dice(seed), open, tip: '#FFE3EB', base: '#DE6E94', ...extra }), silk()); m.rotation.set(rx, ry, rz); const o = new Group(); o.add(m); return o; };

function bud() {
  const g = new Group(), pink = tint('#F3A0BA'), deep = tint('#D9648C'), red = tint('#8E2F42'), green = tint('#7C7A3C');
  const body = join(0.04, egg([0, 0.22, 0], [0.4, 0.52, 0.4]), limb([0, 0.5, 0], [0.02, 0.76, 0], 0.16, 0.05));
  const wrapped = (x, y, z) => { const a = Math.atan2(x, z); return body(x, y, z) + 0.028 * Math.pow(0.5 + 0.5 * Math.sin(a * 3 + y * 3.4), 7) * smooth(0.8, 0.5, y) + 0.008 * Math.sin(a * 17 + y * 5); };
  const a = mesh(wrapped, [-0.5, -0.4, -0.5], [0.5, 0.9, 0.5], 0.02, (x, y, z) => mixc(mixc(deep, pink, smooth(-0.3, 0.55, y)), tint('#FFE3EA'), 0.4 * smooth(0.3, 0.75, y)));
  const cup = join(0.05, egg([0, -0.28, 0], [0.25, 0.25, 0.25]), limb([0, -0.45, 0], [-0.05, -0.68, 0], 0.13, 0.055), limb([-0.05, -0.68, 0], [0.05, -1.18, -0.02], 0.045, 0.036), ...[0, 1, 2, 3, 4].map((i) => { const t = i / 5 * TAU + 0.3; return limb([Math.sin(t) * 0.25, -0.2, Math.cos(t) * 0.25], [Math.sin(t) * 0.37, 0.14, Math.cos(t) * 0.37], 0.08, 0.018); }));
  const b = mesh(cup, [-0.5, -1.3, -0.5], [0.5, 0.25, 0.5], 0.02, (x, y) => mixc(green, red, smooth(-1, -0.35, y)));
  const wax = new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, sheen: 0.4, sheenColor: '#FFC9D8' });
  g.add(new Mesh(a, wax), new Mesh(b, wax)); g.position.y = 0.14; const o = new Group(); o.add(g); o.rotation.z = -0.28; return o;
}

const single = (cup, tip, base, rx, ry, rz) => { const g = petal({ rows: 26, cols: 20, cup, base, tip, wave: 1.6, heart: 0.13 }); g.translate(0, -0.5, -cup * 0.14); g.scale(1.25, 1, 1); const m = new Mesh(g, silk()); m.rotation.set(rx, ry, rz); const o = new Group(); o.add(m); return o; };

window.shootAll = () => ({
  seal: shoot(seal(), { size: 1040, fit: 1.13, sky: 0.45, key: 2.3, rim: 0.8, sun: '#FFEBD3' }),
  'blossom-1': shoot(flower(3, 1, -0.12, 0.1, 0.1), { size: 640, fit: 1.06 }),
  'blossom-2': shoot(flower(7, 0.9, -0.55, 0.62, 0.5, { tip: '#FFDCE6', base: '#D9628A' }), { size: 640, fit: 1.04 }),
  'blossom-3': shoot(flower(11, 0.78, -0.72, -0.5, 0.35, { tip: '#FFD6E1', base: '#D2557F' }), { size: 640, fit: 1.0 }),
  bud: shoot(bud(), { size: 480, fit: 1.18 }),
  'petal-1': shoot(single(0.55, '#FFE8EE', '#E98FAC', -0.25, 0.3, 0.5), { size: 256, fit: 0.58 }),
  'petal-2': shoot(single(0.9, '#FBD3DE', '#E27C9D', -0.7, -0.5, -0.9), { size: 256, fit: 0.58 }),
  'petal-3': shoot(single(1.2, '#FFF0F3', '#EE9DB6', 0.5, 0.9, 2.1), { size: 256, fit: 0.56 }),
});
export { lerp };
