// The snow globe: builds it, lights it, shakes it, and plays the ending.
import {
  BackSide, BoxGeometry, DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, PCFShadowMap, PerspectiveCamera, PMREMGenerator, PointLight, Scene, Vector3, WebGLRenderer, Color, NoToneMapping,
} from 'three';
import { BENCH, buildGarden, ground } from './garden.js';
import { buildFoot, buildGlass, buildTable } from './stand.js';
import { buildHead, buildPose, POSES } from './figures.js';
import { buildPetals } from './petals.js';
import { buildPost } from './post.js';
import { clamp, ease, lerp, smooth } from './util.js';

const WIDE = 6.5, TALL = 7.2, MID = -0.4, DIST = 21, LOOK = 0.165;

/** Who sits where at each stage: [pose, along the bench]. */
const CAST = [
  { her: ['alone', 0.64] },
  { her: ['alone', 0.64], him: ['standing', null] },
  { her: ['alone', 0.64], him: ['casual', -0.64] },
  { her: ['near', 0.36], him: ['near', -0.32] },
  { her: ['together', 0.25], him: ['together', -0.27] },
];

export function studio(renderer) { // a little room with softboxes, only ever seen in reflections
  const s = new Scene(), box = (w, h, d, x, y, z, color, k) => { const m = new Mesh(new BoxGeometry(w, h, d), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(k) })); m.position.set(x, y, z); s.add(m); return m; };
  const room = box(20, 12, 20, 0, 1, 0, '#F2BFC6', 0.62); room.material.side = BackSide;
  box(20, 0.2, 20, 0, -4.9, 0, '#C98C80', 0.55); box(20, 0.2, 20, 0, 6.9, 0, '#FFF0EA', 1.0);
  for (const [x, y] of [[-1.25, 1.35], [1.25, 1.35], [-1.25, -1.35], [1.25, -1.35]]) { const p = box(2.2, 2.4, 0.1, 0, 0, 0, '#FFF1DE', 9); const g = new Group(); p.position.set(x, y, 0); s.remove(p); g.add(p); g.position.set(-7, 4, 6); g.lookAt(0, 0, 0); s.add(g); }
  box(0.1, 6, 5, 9.6, 1.5, 1, '#FFD9DC', 2.2); box(9, 1.4, 0.1, 1, 4.6, -9.6, '#FF9DBB', 4.5); box(5, 0.1, 3, 2, 6.6, 3, '#FFFFFF', 3.2);
  const pm = new PMREMGenerator(renderer), t = pm.fromScene(s, 0.025).texture; pm.dispose();
  return t;
}

export class Globe {
  constructor(canvas, { look, words, font = 'Laila', reduced = false, blossoms = 3000, blades = 1500, petals = 500 }) {
    Object.assign(this, { canvas, look, words, font, reduced, sizes: { blossoms, blades, petals } });
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false, premultipliedAlpha: true });
    const r = this.renderer; r.toneMapping = NoToneMapping; r.autoClear = false; r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap; r.shadowMap.autoUpdate = false;
    this.post = buildPost(r);
    this.scene = new Scene(); this.camera = new PerspectiveCamera(20, 1, 8, 60); this.globe = new Group(); this.scene.add(this.globe);
    this.shared = { uDusk: { value: 0 }, uCloud: { value: 0 }, uTime: { value: 0 } };
    this.time = 0; this.stage = 0; this.next = null; this.shakeT = 9; this.dusk = 0; this.duskTo = 0; this.plate = 0; this.plateTo = 0; this.settle = 0;
    this.pull = 0; this.pullTo = 0; this.pullV = 0;
    this.view = { x: 0, y: 0, w: 100, h: 100, zoom: 1, tx: 0, ty: MID }; this.from = null; this.viewT = 1; this.viewFor = 1;
    this.size = [0, 0, 1];
  }

  async build(rest = async () => {}) {
    const { scene, globe, shared } = this;
    scene.environment = studio(this.renderer); await rest();
    this.sky = new HemisphereLight('#FFF1EC', '#A9744F', 0.85);
    this.key = new DirectionalLight('#FFE3BF', 3.3); this.key.position.set(-5.2, 8, 6.2); this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048); Object.assign(this.key.shadow.camera, { left: -3.3, right: 3.3, top: 3.3, bottom: -3.3, near: 2, far: 20 }); this.key.shadow.radius = 4.5; this.key.shadow.bias = -0.0008; this.key.shadow.normalBias = 0.018;
    this.rim = new DirectionalLight('#FF86AB', 2.6); this.rim.position.set(4.5, 4.2, -7);
    this.warm = new PointLight('#FFB46A', 0, 4.2, 1.4); this.warm.position.set(-0.5, 1.25, 1.25);
    scene.add(this.sky, this.key, this.rim); globe.add(this.warm);
    this.lights = await buildGarden(globe, rest, this.sizes);

    const skin = new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.22, envMapIntensity: 0.85 });
    this.figures = {};
    for (const kind of ['her', 'him']) {
      const head = buildHead(kind, this.look[kind]); await rest();
      for (const pose of Object.keys(POSES[kind])) { const m = new Mesh(buildPose(kind, POSES[kind][pose], this.look[kind], head).geometry, skin); m.castShadow = m.receiveShadow = true; m.visible = false; m.scale.setScalar(BENCH.scale); this.figures[`${kind}.${pose}`] = m; globe.add(m); await rest(); }
    }
    this.petals = buildPetals(this.sizes.petals, this.lights.spots, this.reduced); globe.add(this.petals.mesh, this.petals.line); await rest();
    const glass = buildGlass(shared), foot = buildFoot(this.words, this.font); this.foot = foot; globe.add(glass.group, foot.group); scene.add(buildTable(shared)); await rest();
    this.seat(1);
    await this.warmUp();
  }

  async warmUp() { // compile the shaders before she scrolls down here
    const all = Object.values(this.figures), was = all.map((m) => m.visible); this.petals.line.visible = true; this.shared.uCloud.value = 0.5;
    try { if (this.renderer.compileAsync) await this.renderer.compileAsync(this.scene, this.camera); } catch { /* compiled on first draw instead */ }
    all.forEach((m, i) => { m.visible = was[i]; }); this.petals.line.visible = false; this.shared.uCloud.value = 0;
  }

  /** Put the figures in place for stage 1..5. */
  seat(n) {
    this.stage = n;
    for (const m of Object.values(this.figures)) m.visible = false;
    const c = CAST[n - 1], cos = Math.cos(BENCH.turn), sin = Math.sin(BENCH.turn);
    for (const kind of ['her', 'him']) {
      if (!c[kind]) continue;
      const [pose, along] = c[kind], m = this.figures[`${kind}.${pose}`]; m.visible = true;
      if (along === null) { m.position.set(-0.82, ground(-0.82, 0.72) + 0.012, 0.72); m.rotation.y = 0.6; } else {
        const s = BENCH.scale, a = along * s, b = -0.03 * s;
        m.position.set(BENCH.x + a * cos + b * sin, ground(BENCH.x, BENCH.z) - 0.016, BENCH.z - a * sin + b * cos); m.rotation.y = BENCH.turn;
      }
    }
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** Shake. Returns false while the last one is still settling. */
  shake(power = 1) {
    if (this.shakeT < (this.reduced ? 0.9 : 1.7)) return false;
    this.shakeT = 0; this.petals.throwUp(this.reduced ? 0.25 : power, this.reduced ? 0.7 : 0);
    if (this.stage < 5 && !this.next) this.next = this.stage + 1;
    return true;
  }

  /** Put them somewhere else, behind a cloud of petals. */
  swap(n, power = 0.7) {
    this.next = n; if (this.shakeT < 0.5) return; // the cloud is on its way already
    this.mist = this.cloud || 0; this.shakeT = 0; this.petals.throwUp(this.reduced ? 0.25 : power, this.reduced ? 0.7 : 0);
  }

  drag(x) { this.pullTo = clamp(x, -1, 1); }

  /** Where the globe sits on the canvas, in CSS pixels. */
  frame(view, seconds = 0) {
    const now = this.viewNow(), to = { zoom: 1, tx: 0, ty: MID, ...view };
    if (!seconds || this.reduced) { this.view = to; this.viewT = this.viewFor = 1; } else { this.from = now; this.view = to; this.viewT = 0; this.viewFor = seconds; }
  }
  viewNow() {
    if (this.viewT >= this.viewFor || !this.from) return this.view;
    const k = ease(this.viewT / this.viewFor), o = {}; for (const p in this.view) o[p] = lerp(this.from[p], this.view[p], k); return o;
  }

  resize(w, h, ratio) {
    this.size = [w, h, ratio]; this.renderer.setPixelRatio(ratio); this.renderer.setSize(w, h, false);
    this.post.resize(Math.max(2, Math.floor(w * ratio)), Math.max(2, Math.floor(h * ratio)));
  }

  nightfall(now = false) { this.duskTo = 1; if (now) this.dusk = 1; }
  turnPlate(now = false) { this.plateTo = 1; if (now) { this.plate = 1; this.foot?.turnPlate(1); } }
  heart(done) { this.petals.drawHeart(done); }

  step(dt) {
    dt = Math.min(dt, 0.05);
    this.time += dt; this.shakeT += dt; this.viewT += dt;
    const s = this.shakeT, cloudFor = this.reduced ? 1.2 : 2.3, peak = this.reduced ? 0.35 : 0.5;
    const cloud = Math.max(smooth(0, peak, s), s < peak ? this.mist || 0 : 0) * (1 - smooth(peak + 0.28, cloudFor, s)); this.cloud = s < cloudFor ? cloud : 0; if (s > peak) this.mist = 0;
    if (this.next && s > peak + 0.06) { this.seat(this.next); this.next = null; this.onstage?.(this.stage); }
    const u = this.shared; u.uTime.value = this.time; u.uCloud.value = this.cloud;
    if (this.dusk !== this.duskTo) this.dusk = clamp(this.dusk + dt / 3 * Math.sign(this.duskTo - this.dusk));
    if (this.plate !== this.plateTo) { this.plate = clamp(this.plate + dt / 1.5); this.foot.turnPlate(ease(this.plate)); }
    // a spring, so the globe follows her finger and rocks back
    this.pullV += ((this.pullTo - this.pull) * 120 - this.pullV * 11) * dt; this.pull += this.pullV * dt;
    const wob = this.reduced ? 0 : Math.exp(-s * 3.2) * Math.sin(s * 27), g = this.globe;
    g.rotation.z = -this.pull * 0.07 - wob * 0.075; g.position.x = this.pull * 0.42 + wob * 0.2; g.position.y = Math.abs(g.rotation.z) * 1.4; g.rotation.y = this.pull * 0.16;
    this.petals.step(dt);
    this.light();
  }

  light() {
    const d = smooth(0, 1, this.dusk), on = smooth(0.35, 1, this.dusk), flick = 1 + 0.015 * Math.sin(this.time * 9.1) * Math.sin(this.time * 5.3), L = this.lights;
    this.shared.uDusk.value = d; this.petals.soft.value = lerp(0.34, 0.1, d); this.scene.environmentIntensity = lerp(0.5, 0.2, d);
    this.key.intensity = lerp(2.75, 0.42, d); this.key.color.set('#FFE3BF').lerp(DUSK_KEY, d); this.rim.intensity = lerp(1.8, 1.3, d); this.rim.color.set('#FF86AB').lerp(DUSK_RIM, d);
    this.sky.intensity = lerp(0.62, 0.5, d); this.sky.color.set('#FFF1EC').lerp(DUSK_SKY, d); this.sky.groundColor.set('#A9744F').lerp(DUSK_GROUND, d);
    this.foot.lit(d); L.lampLight.intensity = (15 + 9 * this.petals.glow.value) * on * flick; L.lampGlow.emissiveIntensity = lerp(0.05, 6.5, on) * flick; L.fairy.emissiveIntensity = lerp(0, 7, on) * (1 + 0.06 * Math.sin(this.time * 2.2)); this.warm.intensity = 2.3 * on;
    this.post.final.uniforms.bloom.value = lerp(0.13, 0.5, d); this.post.final.uniforms.dusk.value = d; this.post.final.uniforms.exposure.value = lerp(1, 1.06, d);
  }

  render() {
    const [w, h] = this.size, v = this.viewNow(); if (!w) return;
    const scale = Math.min(v.w / WIDE, v.h / TALL) * v.zoom, c = this.camera, dist = DIST - (v.zoom - 1) * 5;
    c.fov = 2 * Math.atan(h / (2 * scale * dist)) * 180 / Math.PI; c.aspect = w / h;
    c.position.set(v.tx, v.ty + Math.sin(LOOK) * dist, Math.cos(LOOK) * dist); c.lookAt(v.tx, v.ty, 0);
    c.setViewOffset(w, h, w / 2 - (v.x + v.w / 2), h / 2 - (v.y + v.h / 2), w, h);
    this.post.render(this.scene, c);
  }

  /** Still moving? Used to let the picture rest when nothing happens. */
  get busy() { return this.shakeT < 3 || this.petals.busy() || this.dusk !== this.duskTo || this.plate !== this.plateTo || this.viewT < this.viewFor || Math.abs(this.pullV) > 0.001 || Math.abs(this.pullTo - this.pull) > 0.001; }

  dispose() { this.post.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss?.(); }
}
const DUSK_KEY = new Color('#B58CFF'), DUSK_RIM = new Color('#FF7A6B'), DUSK_SKY = new Color('#8F6BB8'), DUSK_GROUND = new Color('#6B3340');
export { Vector3 };
