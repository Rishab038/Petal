// About 500 loose petals with simple physics, and the heart they draw.
import { CatmullRomCurve3, Color, DoubleSide, DynamicDrawUsage, Euler, InstancedBufferAttribute, InstancedMesh, Mesh, MeshStandardMaterial, Object3D, Quaternion, ShaderMaterial, TubeGeometry, Vector3 } from 'three';
import { petal } from './blossom.js';
import { LIGHT_ONLY } from './stand.js';
import { R, RIM_R, TRUNK, ground } from './garden.js';
import { TAU, clamp, dice, lerp, smooth } from './util.js';

const WALL = R * 0.945, REST = 0, AIR = 1, HEART = 2;
const HEART_AT = { x: 0.58, y: 0.11, z: 1.0, s: 0.084 };

export function heartPoint(u, out = new Vector3()) {
  const t = u * TAU, s = Math.sin(t);
  return out.set(HEART_AT.x + 16 * s * s * s * HEART_AT.s, HEART_AT.y + (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2) * HEART_AT.s, HEART_AT.z);
}

export function buildPetals(count, spots, reduced) {
  const rand = dice(55), glow = { value: 0 }, soft = { value: 0.34 };
  const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.65, side: DoubleSide, transparent: true, envMapIntensity: 0.9 });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uGlow = glow; s.uniforms.uSoft = soft;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float lit; varying float vLit;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit = lit;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGlow, uSoft; varying float vLit;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * uSoft + vec3(2.1, .46, .66) * uGlow * vLit;');
  };
  const m = new InstancedMesh(petal({ rows: 3, cols: 2, cup: 0.5, base: '#F3A3BD', tip: '#FFFFFF' }), mat, count);
  m.instanceMatrix.setUsage(DynamicDrawUsage); m.renderOrder = 11; m.frustumCulled = false; m.receiveShadow = true;
  const lit = new InstancedBufferAttribute(new Float32Array(count), 1); m.geometry.setAttribute('lit', lit);

  const pos = new Float32Array(count * 3), vel = new Float32Array(count * 3), state = new Uint8Array(count), size = new Float32Array(count), phase = new Float32Array(count), age = new Float32Array(count), seat = new Float32Array(count);
  const spin = Array.from({ length: count }, () => new Vector3()), rot = Array.from({ length: count }, () => new Quaternion()), flat = Array.from({ length: count }, () => new Quaternion());
  const hues = ['#F9C0D0', '#F4A6BF', '#FCDDE5', '#EE8DAE', '#FFEFF2'], c = new Color(), e = new Euler(), d = new Object3D(), q = new Quaternion(), h = new Vector3();
  const drop = (i) => { // somewhere on the lawn, more of them under the tree
    const near = rand() < 0.36, a = rand() * TAU, r = near ? 1.35 * Math.sqrt(rand()) : RIM_R * 0.95 * Math.sqrt(rand());
    let x = Math.cos(a) * r + (near ? TRUNK[0] + 0.35 : 0), z = Math.sin(a) * r + (near ? TRUNK[1] + 0.75 : 0); const l = Math.hypot(x, z), lim = RIM_R * 0.95; if (l > lim) { x *= lim / l; z *= lim / l; }
    pos[i * 3] = x; pos[i * 3 + 1] = ground(x, z) + lie(i); pos[i * 3 + 2] = z;
  };
  const lie = (i) => 0.05 + 0.05 * ((i * 0.618) % 1);      // on top of the grass, not buried in it
  for (let i = 0; i < count; i++) {
    size[i] = rand.between(0.082, 0.13); phase[i] = rand() * TAU; seat[i] = i / count; drop(i);
    flat[i].setFromEuler(e.set(-Math.PI / 2 + rand.bell() * 0.5, rand.bell() * 0.35, rand() * TAU, 'YXZ')); flat[i].premultiply(q.setFromAxisAngle(h.set(0, 1, 0), rand() * TAU)); rot[i].copy(flat[i]);
    m.setColorAt(i, c.set(rand.pick(hues)));
  }

  // the line of light the petals run along
  const line = new Mesh(new TubeGeometry(new CatmullRomCurve3(Array.from({ length: 120 }, (_, i) => heartPoint(i / 120)), true), 220, 0.02, 6, true), new ShaderMaterial({
    ...LIGHT_ONLY, uniforms: { uK: { value: 0 }, uT: { value: 0 }, uDraw: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */`varying vec2 vUv; uniform float uK, uT, uDraw; void main(){
      float u = abs(vUv.x - .5) * 2.; float on = smoothstep(u - .06, u + .06, uDraw * 1.12 - .06);
      float run = pow(.5 + .5 * sin((vUv.x * 3. - uT * .42) * ${TAU.toFixed(5)}), 6.);
      gl_FragColor = vec4(mix(vec3(2.1, .42, .60), vec3(3.6, 1.7, 1.2), run) * (.6 + 1.4 * run) * uK * on, 1.); }`,
  }));
  line.renderOrder = 12; line.visible = false;

  let wind = 0, lift = 0, time = 0, heart = -1, idle = 1.2, moving = false, gone = null;
  const members = []; for (let i = 0; i < count; i++) if (i % 5 !== 4) members.push(i);

  const throwUp = (power = 1, keep = 0) => {
    wind = Math.max(wind, 3.6 * power) * (rand() < 0.5 || wind ? 1 : 1); lift = Math.max(lift, power);
    for (let i = 0; i < count; i++) {
      if (state[i] === HEART || rand() < keep) continue;
      if (state[i] === REST) age[i] = 0;
      state[i] = AIR; const k = i * 3;
      vel[k] += rand.bell() * 2.2 * power; vel[k + 1] += rand.between(1.6, 5.2) * power; vel[k + 2] += rand.bell() * 2.2 * power;
      spin[i].set(rand.bell(), rand.bell(), rand.bell()).multiplyScalar(9);
    }
    moving = true;
  };

  const step = (dt) => {
    time += dt; wind *= Math.exp(-dt * 1.05); lift *= Math.exp(-dt * 2.6);
    if (heart >= 0) heart += dt;
    if (heart < 0 && !reduced && (idle -= dt) < 0) { // now and then the tree lets one go
      idle = rand.between(0.5, 1.5); const i = Math.floor(rand() * count), s = spots[Math.floor(rand() * spots.length)];
      if (state[i] === REST && s) { pos[i * 3] = s.x; pos[i * 3 + 1] = s.y; pos[i * 3 + 2] = Math.min(s.z + 0.08, 1); vel[i * 3] = vel[i * 3 + 1] = vel[i * 3 + 2] = 0; state[i] = AIR; age[i] = 0.5; spin[i].set(rand.bell(), rand.bell(), rand.bell()).multiplyScalar(3.5); moving = true; }
    }
    const gather = smooth(0.9, 2.5, heart), runFor = 7.2, off = (Math.max(0, heart - 1.2)) * 0.075;
    if (heart > 2.5 + runFor + 0.6) { // let go
      heart = -1; for (const i of members) { state[i] = AIR; age[i] = 0.6; const k = i * 3; vel[k] = rand.bell() * 0.7; vel[k + 1] = rand.between(0, 0.8); vel[k + 2] = rand.bell() * 0.5; spin[i].set(rand.bell(), rand.bell(), rand.bell()).multiplyScalar(4); }
      if (gone) { const f = gone; gone = null; f(); }
    }
    let still = true;
    for (let i = 0; i < count; i++) {
      if (state[i] === REST) continue;
      still = false;
      const k = i * 3; let x = pos[k], y = pos[k + 1], z = pos[k + 2];
      age[i] += dt;
      if (state[i] === HEART) {
        const u = (seat[i] + off) % 1; heartPoint(u, h);
        const j = phase[i], r = 0.035 + 0.055 * ((j * 7.3) % 1); h.x += Math.cos(j * 5 + time * 1.3) * r; h.y += Math.sin(j * 5 + time * 1.3) * r; h.z += Math.sin(j * 3 + time) * 0.06;
        const a = 1 - Math.exp(-dt * lerp(0.4, 7.5, gather)), rise = (1 - gather) * dt;
        x += (h.x - x) * a + Math.cos(j + time * 2.2) * rise * 1.3; y += (h.y - y) * a + rise * 1.1; z += (h.z - z) * a + Math.sin(j + time * 2.2) * rise * 1.1;
      } else {
        const f = phase[i], drag = Math.exp(-dt * 1.9);
        vel[k] += (wind * (z * 0.95) - x * 0.34 * wind + Math.sin(time * 2.6 + f) * 1.15) * dt * 1.6;
        vel[k + 2] += (wind * (-x * 0.95) - z * 0.34 * wind + Math.cos(time * 2.1 + f * 1.7) * 0.9) * dt * 1.6;
        vel[k + 1] += (lift * 9 * (0.5 + 0.5 * Math.sin(f * 3)) - 2.1 + Math.sin(time * 4.3 + f * 2.3) * 0.75) * dt;
        vel[k] *= drag; vel[k + 1] *= drag; vel[k + 2] *= drag;
        x += vel[k] * dt; y += vel[k + 1] * dt; z += vel[k + 2] * dt;
      }
      const l = Math.hypot(x, y, z);
      if (l > WALL) { const s = WALL / l, nx = x / l, ny = y / l, nz = z / l, out = vel[k] * nx + vel[k + 1] * ny + vel[k + 2] * nz; x *= s; y *= s; z *= s; if (out > 0) { vel[k] -= nx * out * 1.15; vel[k + 1] -= ny * out * 1.15; vel[k + 2] -= nz * out * 1.15; } }
      if (state[i] === AIR) {
        const top = ground(x, z) + lie(i);
        if (y <= top) { if (age[i] > 0.45) { state[i] = REST; y = top; vel[k] = vel[k + 1] = vel[k + 2] = 0; rot[i].copy(flat[i]); } else { y = top; vel[k + 1] = Math.abs(vel[k + 1]) * 0.5; } }
      }
      pos[k] = x; pos[k + 1] = y; pos[k + 2] = z;
      if (state[i] !== REST) {
        const w = spin[i], calm = Math.exp(-dt * 0.45); w.multiplyScalar(calm);
        rot[i].multiply(q.setFromEuler(e.set((w.x + 0.9) * dt, w.y * dt, (w.z + 0.5) * dt)));
        const near = y - ground(x, z); if (state[i] === AIR && near < 0.3) rot[i].slerp(flat[i], clamp(dt * 5));
      }
    }
    if (heart >= 0) {
      const k = smooth(1.3, 2.6, heart) * (1 - smooth(2.5 + runFor, 2.5 + runFor + 0.7, heart));
      glow.value = k; line.visible = k > 0.002; line.material.uniforms.uK.value = k; line.material.uniforms.uT.value = heart; line.material.uniforms.uDraw.value = smooth(1.3, 2.9, heart);
    } else if (glow.value) { glow.value = Math.max(0, glow.value - dt * 1.4); line.visible = false; }
    if (moving || heart >= 0) write();
    if (still && heart < 0) moving = false;
  };

  const write = () => {
    for (let i = 0; i < count; i++) {
      d.position.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); d.quaternion.copy(rot[i]); d.scale.setScalar(size[i] * (state[i] === HEART ? 1 + 0.25 * clamp(glow.value) : 1)); d.updateMatrix(); m.setMatrixAt(i, d.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  };
  write();

  const drawHeart = (done) => {
    heart = 0; gone = done; moving = true;
    members.forEach((i, n) => { if (state[i] === REST) age[i] = 0; state[i] = HEART; seat[i] = (n * 0.6180339) % 1; lit.array[i] = 1; spin[i].set(rand.bell(), rand.bell(), rand.bell()).multiplyScalar(5); vel[i * 3] = vel[i * 3 + 1] = vel[i * 3 + 2] = 0; });
    lit.needsUpdate = true;
  };
  return { mesh: m, line, soft, glow, step, throwUp, drawHeart, busy: () => moving || heart >= 0, heartTime: () => heart };
}
