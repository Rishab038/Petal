// What holds the garden: glass, wooden foot, brass collar and plate, table.
import {
  BackSide, CatmullRomCurve3, CustomBlending, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, FrontSide, Group, LatheGeometry, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, OneFactor,
  OneMinusSrcAlphaFactor, PlaneGeometry, RepeatWrapping, ShaderMaterial, Shape, SphereGeometry, Vector2, Vector3, Color, CylinderGeometry, ZeroFactor,
} from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { grain, R } from './garden.js';
import { TAU, canvasTexture } from './util.js';

const veil = { blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneMinusSrcAlphaFactor, transparent: true, depthWrite: false };
/** Adds light without making the canvas more opaque. */
export const LIGHT_ONLY = { blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor, transparent: true, depthWrite: false };

const NOISE = /* glsl */`
float hash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ return .5 * noise(p) + .27 * noise(p * 2.1 + 3.1) + .15 * noise(p * 4.3 + 7.7) + .08 * noise(p * 8.9); }`;

const SHELL = /* glsl */`
varying vec3 vN; varying vec3 vV; varying vec3 vP;
void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = position; vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`;

export function buildGlass(shared) {
  const cap = Math.acos(-1.6 / R), sphere = new SphereGeometry(R, 72, 56, 0, TAU, 0, cap), group = new Group();
  const back = new Mesh(sphere, new ShaderMaterial({
    ...veil, side: BackSide, uniforms: shared, vertexShader: SHELL, fragmentShader: /* glsl */`
      varying vec3 vN; varying vec3 vV; varying vec3 vP; uniform float uDusk;
      void main(){ float n = abs(dot(normalize(vN), normalize(vV))), e = pow(1. - n, 2.2), up = smoothstep(-.6, 1., vP.y / ${R}.);
        vec3 day = mix(vec3(1., .86, .85), vec3(1., .95, .93), up), eve = mix(vec3(.95, .42, .40), vec3(.34, .14, .42), up);
        float a = mix(.34 + .16 * up, .30, uDusk) * (1. - .5 * e) + .22 * e; gl_FragColor = vec4(mix(day, eve, uDusk) * a, a); }`,
  }));
  back.renderOrder = -5;
  const front = new Mesh(sphere, new ShaderMaterial({
    ...veil, side: FrontSide, uniforms: shared, vertexShader: SHELL, fragmentShader: /* glsl */`
      varying vec3 vN; varying vec3 vV; varying vec3 vP; uniform float uDusk;
      // the room's window, mirrored in the curve of the glass
      float pane(vec3 r, vec3 d, float w, float h, float soft){
        vec3 x = normalize(cross(vec3(0., 1., 0.), d)), y = cross(d, x); float k = dot(r, d); if (k < .05) return 0.;
        vec2 p = vec2(dot(r, x), dot(r, y)) / k, q = abs(p) / vec2(w, h);
        float a = smoothstep(1., 1. - soft, q.x) * smoothstep(1., 1. - soft, q.y);
        float bars = smoothstep(.035, .075, abs(q.x)) * smoothstep(.03, .07, abs(q.y - .12));
        return a * mix(.12, 1., bars) * (.62 + .38 * smoothstep(-1., 1., p.y / h)); }
      void main(){
        vec3 N = normalize(vN), V = normalize(vV); float n = clamp(dot(N, V), 0., 1.), f = 1. - n;
        vec3 r = reflect(-V, N);
        float rim = pow(f, 3.) * .22 + smoothstep(.80, 1., f) * .42;
        float line = smoothstep(.0, .05, n) * smoothstep(.17, .07, n) * (.75 + .25 * N.y) * 1.15;
        float inner = smoothstep(.42, .74, f) * (1. - smoothstep(.78, .9, f));
        float win = pane(r, normalize(vec3(-.80, .62, .26)), .44, .6, .2);
        float side = smoothstep(.3, 1., dot(r, normalize(vec3(.9, .15, -.35)))) * pow(f, 2.);
        float sky = smoothstep(.1, 1., r.y) * .05;
        vec3 day = vec3(1., .965, .95), eve = vec3(1., .62, .60);
        vec3 light = mix(day, eve, uDusk) * (rim * mix(.9, .62, uDusk) + line * .55) + mix(day, vec3(.75, .6, .95), uDusk) * (win * mix(.31, .11, uDusk) + sky)
          + mix(vec3(1., .72, .78), vec3(1., .5, .45), uDusk) * side * .55;
        float shade = inner * mix(.17, .22, uDusk);
        float a = clamp(shade + rim * .45 + win * .2, 0., 1.);
        gl_FragColor = vec4(light + mix(vec3(.80, .42, .50), vec3(.24, .08, .28), uDusk) * shade, a); }`,
  }));
  front.renderOrder = 30;

  const cloud = new Mesh(new SphereGeometry(R * 0.975, 48, 40, 0, TAU, 0, Math.acos(-1.6 / (R * 0.975))), new ShaderMaterial({
    ...veil, side: FrontSide, uniforms: shared, vertexShader: SHELL, fragmentShader: /* glsl */`
      varying vec3 vN; varying vec3 vV; varying vec3 vP; uniform float uDusk, uCloud, uTime; ${NOISE}
      void main(){ if (uCloud < .002) discard; float n = clamp(dot(normalize(vN), normalize(vV)), 0., 1.);
        float a = atan(vP.x, vP.z) + uTime * .55 * (1. - .2 * vP.y); float q = length(vP.xz);
        vec3 p = vec3(sin(a) * q, vP.y + uTime * .25, cos(a) * q) * .85; float k = fbm(p + .8 * fbm(p * 1.3 + uTime * .2));
        float thick = smoothstep(0., .42, n), body = clamp(uCloud * 1.9 - (1. - k) * .95 * (1. - uCloud * .55), 0., 1.);
        float alpha = clamp(body * thick + uCloud * uCloud * .55 * thick, 0., 1.);
        vec3 c = mix(vec3(.84, .37, .47), vec3(.90, .63, .67), smoothstep(.2, .72, k)); c = mix(c, c * vec3(.75, .5, .72), uDusk);
        gl_FragColor = vec4(c * alpha, alpha); }`,
  }));
  cloud.renderOrder = 10;
  group.add(back, cloud, front);
  return { group, cloud };
}

/* ---------------------------------------------------------------- foot */

const turned = (pts, n) => {
  const c = new CatmullRomCurve3(pts.map(([r, y]) => new Vector3(r, y, 0)), false, 'centripetal');
  return c.getPoints(n).map((p) => new Vector2(Math.max(0, p.x), p.y));
};

const PLATE = { w: 1.86, h: 0.43, r: 2.745, y: -2.6 };

function plateFace(text, font) {
  const draw = (c, w, h, bump) => {
    c.fillStyle = bump ? '#808080' : '#fff'; c.fillRect(0, 0, w, h);
    if (!bump) { c.globalAlpha = 0.05; for (let y = 0; y < h; y += 2) { c.fillStyle = y % 4 ? '#7a4a00' : '#fff'; c.fillRect(0, y, w, 1); } c.globalAlpha = 1; }
    const cut = bump ? '#161616' : '#5E350B';
    c.strokeStyle = cut; c.lineWidth = 5; c.beginPath(); c.roundRect(30, 26, w - 60, h - 52, 30); c.stroke();
    let size = 128; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    do { c.font = `600 ${size}px ${font}`; size -= 4; } while (c.measureText(text).width > w - 250 && size > 40);
    const m = c.measureText(text), y = h / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
    if (!bump) { c.fillStyle = '#FFF3CF'; c.fillText(text, w / 2, y + 3.5); }
    c.fillStyle = cut; c.fillText(text, w / 2, y);
    for (const s of [-1, 1]) { const x = w / 2 + s * (w / 2 - 74); for (let i = 0; i < 5; i++) { c.save(); c.translate(x, h / 2); c.rotate(i / 5 * TAU); c.beginPath(); c.ellipse(0, -12, 6.5, 11, 0, 0, TAU); c.fill(); c.restore(); } }
  };
  return { map: canvasTexture(1280, 296, (c, w, h) => draw(c, w, h, false)), bump: canvasTexture(1280, 296, (c, w, h) => draw(c, w, h, true), false) };
}

export function buildFoot(words, font) {
  const g = new Group();
  const rings = grain('#4A2112', '#1E0B06', '#7A4126'); rings.wrapS = rings.wrapT = RepeatWrapping; rings.repeat.set(5, 1);
  const wood = new MeshPhysicalMaterial({ map: rings, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.22 });
  const body = new Mesh(new LatheGeometry(turned([[0.2, -3.25], [2.9, -3.25], [3.0, -3.22], [3.035, -3.14], [3.0, -3.05], [2.9, -3.01], [2.83, -2.97], [2.76, -2.88], [2.735, -2.74], [2.73, -2.55], [2.735, -2.38], [2.77, -2.27], [2.84, -2.23], [2.895, -2.16], [2.89, -2.07], [2.82, -2.01], [2.72, -1.99], [2.62, -1.98]], 130), 128), wood);
  const brass = new MeshPhysicalMaterial({ color: '#E8B65C', metalness: 1, roughness: 0.24, envMapIntensity: 1.15 });
  const collar = new Mesh(new LatheGeometry(turned([[2.66, -2.0], [2.76, -1.99], [2.805, -1.94], [2.79, -1.88], [2.735, -1.855], [2.7, -1.83], [2.675, -1.76], [2.665, -1.69], [2.68, -1.64], [2.665, -1.585], [2.615, -1.56], [2.56, -1.575], [2.53, -1.63], [2.52, -1.7]], 90), 128), brass);
  body.castShadow = body.receiveShadow = collar.receiveShadow = true;

  const shape = new Shape(), { w, h, r, y } = PLATE, c = 0.1, W = w / 2, Hh = h / 2;
  shape.moveTo(-W + c, -Hh); shape.lineTo(W - c, -Hh); shape.quadraticCurveTo(W, -Hh, W, -Hh + c); shape.lineTo(W, Hh - c); shape.quadraticCurveTo(W, Hh, W - c, Hh); shape.lineTo(-W + c, Hh); shape.quadraticCurveTo(-W, Hh, -W, Hh - c); shape.lineTo(-W, -Hh + c); shape.quadraticCurveTo(-W, -Hh, -W + c, -Hh);
  // a fine grid on the front face, so the plate can follow the curve of the wood
  const slab = new ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 6 });
  const face = new PlaneGeometry(w, h, 40, 1); face.translate(0, 0, 0.0325);
  const bend = (geo) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i) / r, d = p.getZ(i); p.setXYZ(i, Math.sin(a) * (r + d), p.getY(i), Math.cos(a) * (r + d) - r); } geo.computeVertexNormals(); return geo; };
  const sides = words.map((t) => plateFace(t, font)), skin = brass.clone();
  Object.assign(skin, { map: sides[0].map, emissiveMap: sides[0].map, emissiveIntensity: 0, bumpMap: sides[0].bump, bumpScale: 2.2, roughness: 0.3 }); skin.emissive.set('#F0A04A');
  // long edge needs more points before bending
  const rubbed = brass.clone(); rubbed.roughness = 0.5; const edge = subdivide(slab, 0.06), plate = new Group(), turner = new Group();
  turner.add(new Mesh(bend(edge), rubbed), new Mesh(bend(roundFace(face, w, h, c)), skin));
  plate.add(turner); plate.position.set(0, y, r);
  for (const s of [-1, 1]) { const pin = new Mesh(new CylinderGeometry(0.03, 0.03, 0.05, 14).rotateX(Math.PI / 2), brass); const a = s * (W + 0.075) / r; pin.position.set(Math.sin(a) * r, 0, Math.cos(a) * r - r + 0.01); pin.rotation.y = a; plate.add(pin); }
  g.add(body, collar, plate);

  let side = 0;
  /** k runs 0..1; the writing changes while the plate is edge on. */
  const turnPlate = (k) => {
    const want = k > 0.5 ? 1 : 0;
    turner.rotation.x = k < 0.5 ? -k * Math.PI : (1 - k) * Math.PI;
    turner.position.z = Math.sin(k * Math.PI) * 0.26;
    if (want !== side) { side = want; skin.map = skin.emissiveMap = sides[side].map; skin.bumpMap = sides[side].bump; }
  };
  /** After dusk the plate keeps a little light of its own, so the names can be read. */
  return { group: g, turnPlate, lit: (d) => { skin.emissiveIntensity = 0.42 * d; } };
}

function roundFace(g, w, h, c) { // pull the corner points in, to stay inside the rounded slab
  const p = g.attributes.position, half = w / 2;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), over = Math.abs(x) - (half - c); if (over > 0) { const k = Math.sqrt(Math.max(0, c * c - over * over)); p.setY(i, Math.sign(p.getY(i)) * (h / 2 - c + k)); const uv = g.attributes.uv; uv.setY(i, p.getY(i) / h + 0.5); } }
  return g;
}

function subdivide(g, step) { // split long triangles along x so the slab can bend
  let pos = Array.from((g.index ? g.toNonIndexed() : g).attributes.position.array);
  for (let pass = 0; pass < 6; pass++) {
    const out = []; let split = false;
    for (let i = 0; i < pos.length; i += 9) {
      const v = [pos.slice(i, i + 3), pos.slice(i + 3, i + 6), pos.slice(i + 6, i + 9)]; let best = step, at = -1;
      for (let k = 0; k < 3; k++) { const d = Math.abs(v[k][0] - v[(k + 1) % 3][0]); if (d > best) { best = d; at = k; } }
      if (at < 0) { out.push(...v[0], ...v[1], ...v[2]); continue; }
      split = true; const a = v[at], b = v[(at + 1) % 3], c = v[(at + 2) % 3], m = a.map((q, k) => (q + b[k]) / 2);
      out.push(...a, ...m, ...c, ...m, ...b, ...c);
    }
    pos = out; if (!split) break;
  }
  const out = g.clone(); out.setIndex(null); out.deleteAttribute('uv'); out.deleteAttribute('normal');
  out.setAttribute('position', new Float32BufferAttribute(pos, 3)); out.clearGroups();
  return mergeVertices(out, 1e-4);
}

/** The table: only a soft shadow, and a warm glow at dusk. */
export function buildTable(shared) {
  const m = new Mesh(new PlaneGeometry(22, 12).rotateX(-Math.PI / 2), new ShaderMaterial({
    ...veil, side: DoubleSide, uniforms: shared,
    vertexShader: `varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */`varying vec2 p; uniform float uDusk;
      void main(){ vec2 q = p - vec2(.75, -.25); float near = smoothstep(4.1, 2.75, length(p)), far = smoothstep(6.6, 1.6, length(q * vec2(.86, 1.)));
        float a = near * near * .5 + far * far * .24; a *= mix(.85, 1.15, uDusk);
        vec2 l = (p - vec2(1.1, 2.9)) / vec2(3.2, 1.2); float warm = exp(-dot(l, l) * 1.2) * uDusk * .16;
        gl_FragColor = vec4(mix(vec3(.30, .09, .13), vec3(.10, .02, .12), uDusk) * a * .55 + vec3(1., .55, .25) * warm, a); }`,
  }));
  m.position.y = -3.25; m.renderOrder = -10;
  return m;
}
export { Color };
