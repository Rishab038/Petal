// The two porcelain figures. Each pose is sculpted once, painted into its
// vertices and merged, so a figure is a single draw call.
import { Matrix4, Euler, Vector3, CatmullRomCurve3, TubeGeometry, SphereGeometry, TorusGeometry, CylinderGeometry } from 'three';
import { limb, egg, join, cut, both, grow, ring, mesh, touch, blend } from './sdf.js';
import { blossomFine } from './blossom.js';
import { clamp, dice, dim, fuse, mixc, paintAll, smooth, tint } from './util.js';

const { sin, cos, atan2, exp, hypot, PI } = Math;
const mirror = (p) => [-p[0], p[1], p[2]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

const HAIR = { her: '#3B1C12', him: '#2A1814' };
const LINE = '#2B120D';

/* ---------------------------------------------------------------- heads */

function skull(kind) {
  const ears = kind === 'him' ? [egg([0.2, -0.03, -0.01], [0.032, 0.046, 0.026]), egg([-0.2, -0.03, -0.01], [0.032, 0.046, 0.026])] : [];
  const round = join(0.07,
    egg([0, 0.01, -0.005], [0.2, 0.208, 0.196]),
    egg([0.08, -0.078, 0.078], 0.108), egg([-0.08, -0.078, 0.078], 0.108),
    egg([0, kind === 'him' ? -0.142 : -0.135, 0.06], [kind === 'him' ? 0.09 : 0.075, 0.066, 0.085]));
  return join(0.022, round, egg([0, -0.042, 0.196], [0.017, 0.015, 0.02]), ...ears);
}

const strands = (f, n, depth) => (x, y, z) => {
  const r = hypot(x, z);
  return f(x, y, z) + depth * sin(atan2(x, z + 0.02) * n + y * 14) * smooth(0.03, 0.14, r) * (1 - 0.75 * smooth(0.06, 0.15, z));
};

function hairFor(kind, style) {
  if (kind === 'her') {
    const cap = cut(0.03, egg([0, 0.022, -0.024], [0.232, 0.232, 0.222]), egg([0, -0.1, 0.23], [0.172, 0.21, 0.175]));
    const sweep = join(0.035, cap,
      limb([0.055, 0.196, 0.115], [-0.165, 0.07, 0.125], 0.046, 0.032), limb([-0.165, 0.07, 0.125], [-0.2, -0.06, 0.055], 0.032, 0.02),
      limb([0.06, 0.196, 0.115], [0.172, 0.075, 0.118], 0.044, 0.032), limb([0.172, 0.075, 0.118], [0.2, -0.06, 0.055], 0.032, 0.02));
    if (style === 'short') return strands(join(0.05, sweep,
      egg([0, -0.06, -0.075], [0.212, 0.2, 0.165]),
      limb([0.185, 0, 0.0], [0.172, -0.155, 0.035], 0.055, 0.045), limb([-0.185, 0, 0.0], [-0.172, -0.155, 0.035], 0.055, 0.045)), 21, 0.0034);
    if (style === 'open') return strands(join(0.05, sweep,
      egg([0, -0.1, -0.115], [0.205, 0.22, 0.125]),
      limb([0.1, -0.1, -0.15], [0.11, -0.43, -0.135], 0.09, 0.05), limb([-0.1, -0.1, -0.15], [-0.11, -0.43, -0.135], 0.09, 0.05), limb([0, -0.1, -0.16], [0, -0.47, -0.15], 0.09, 0.05),
      limb([0.19, -0.02, -0.01], [0.185, -0.2, 0.02], 0.045, 0.042), limb([0.185, -0.2, 0.02], [0.15, -0.37, 0.085], 0.042, 0.018)), 19, 0.0042);
    return strands(join(0.04, sweep, egg([0.06, -0.125, -0.13], [0.11, 0.075, 0.085])), 21, 0.0036);
  }
  const cap = cut(0.028, egg([0, 0.034, -0.03], [0.218, 0.214, 0.206]), egg([0, -0.1, 0.225], [0.178, 0.212, 0.19]));
  const trimmed = cut(0.03, cap, egg([0, -0.24, 0.03], [0.3, 0.155, 0.22]));
  if (style === 'curly') {
    const rand = dice(41), balls = [trimmed];
    for (let i = 0; i < 70; i++) {
      const y = 1 - (i + 0.5) / 70 * 1.25, r = Math.sqrt(1 - y * y), a = i * 2.39996;
      const d = [cos(a) * r, y, sin(a) * r];
      if (d[2] > 0.25 && d[1] < 0.5) continue;
      if (Math.abs(d[0]) > 0.75 && d[1] < 0.05) continue;
      balls.push(egg([d[0] * 0.212, 0.04 + d[1] * 0.212, -0.02 + d[2] * 0.2], 0.042 + rand() * 0.018));
    }
    return join(0.022, ...balls);
  }
  return strands(join(0.03, trimmed,
    limb([0.13, 0.15, 0.1], [-0.1, 0.215, 0.145], 0.045, 0.052), limb([0.11, 0.195, 0.06], [-0.13, 0.225, 0.07], 0.05, 0.05),
    limb([-0.1, 0.205, 0.14], [-0.172, 0.13, 0.11], 0.046, 0.024), limb([0.09, 0.215, -0.02], [-0.12, 0.225, -0.03], 0.05, 0.045)), 17, 0.0036);
}

/** A thin painted line that follows the surface of the head. */
function stroke(f, pts, r, color) {
  const on = pts.map(([x, y]) => { const p = touch(f, [x * 1.35, y, 0.42], [x * 0.55, y, 0]); return new Vector3(p[0], p[1], p[2] + 0.001); });
  const curve = new CatmullRomCurve3(on), t = new TubeGeometry(curve, pts.length * 3, r, 6);
  const ends = [on[0], on[on.length - 1]].map((p) => { const s = new SphereGeometry(r, 6, 5); s.translate(p.x, p.y, p.z); return paintAll(s, color); });
  return [paintAll(t, color), ...ends];
}

export function buildHead(kind, look) {
  const f = skull(kind), skin = tint(look.skin), flush = mixc(skin, tint('#D8402F'), 0.62), hair = tint(HAIR[kind]), line = tint(LINE), parts = [];
  parts.push(mesh(f, [-0.26, -0.24, -0.24], [0.26, 0.25, 0.26], 0.0125, (x, y, z) => {
    const d = hypot(Math.abs(x) - 0.118, (y + 0.072) * 1.15, (z - 0.14) * 0.6), n = hypot(x, y + 0.042, z - 0.21);
    return mixc(mixc(skin, flush, 0.85 * exp(-(d * d) / 0.0019)), flush, 0.35 * exp(-(n * n) / 0.0006));
  }));
  const crown = hairFor(kind, look.hair), low = look.hair === 'open' ? -0.56 : -0.28;
  parts.push(mesh(crown, [-0.3, low, -0.3], [0.3, 0.32, 0.26], 0.0125, (x, y, z, nx, ny) => dim(hair, 0.85 + 0.35 * clamp(ny) + 0.12 * sin(atan2(x, z) * 21 + y * 14))));

  const ex = 0.078, ey = -0.014;
  for (const s of [-1, 1]) {
    const arc = []; for (let i = 0; i <= 8; i++) { const t = i / 8 * 2 - 1; arc.push([s * ex + t * 0.037, ey + 0.021 * (1 - t * t)]); }
    parts.push(...stroke(f, arc, 0.0068, line));
    if (kind === 'her') {
      const o = s * ex + s * 0.037;
      parts.push(...stroke(f, [[o, ey], [o + s * 0.014, ey - 0.006]], 0.0044, line), ...stroke(f, [[o - s * 0.008, ey + 0.009], [o + s * 0.012, ey + 0.008]], 0.0038, line));
    }
    const brow = []; for (let i = 0; i <= 5; i++) { const t = i / 5 * 2 - 1; brow.push([s * 0.082 + t * 0.03, (kind === 'him' ? 0.046 : 0.05) + 0.009 * (1 - t * t)]); }
    parts.push(...stroke(f, brow, kind === 'him' ? 0.0062 : 0.0042, mixc(hair, skin, 0.25)));
  }
  const smile = []; for (let i = 0; i <= 8; i++) { const t = i / 8 * 2 - 1; smile.push([t * 0.032, -0.098 - 0.013 * (1 - t * t)]); }
  const lips = kind === 'her' ? '#9E2B30' : '#7A3024';

  if (look.beard && kind === 'him') {
    const shell = cut(0.012, both(0.02, grow(f, 0.013), egg([0, -0.15, 0.03], [0.21, 0.11, 0.2])), egg([0, -0.088, 0.21], [0.046, 0.022, 0.09]));
    parts.push(mesh(shell, [-0.25, -0.27, -0.2], [0.25, 0, 0.26], 0.011, () => mixc(hair, skin, 0.12)));
  }
  parts.push(...stroke(f, smile, 0.0054, tint(lips)));

  if (look.glasses) {
    const metal = tint('#5A3320'), z = touch(f, [ex, ey, 0.42], [ex * 0.5, ey, 0])[2] + 0.022;
    for (const s of [-1, 1]) {
      const rim = new TorusGeometry(0.058, 0.0062, 8, 28); rim.rotateY(s * 0.32); rim.translate(s * 0.083, ey + 0.002, z);
      parts.push(paintAll(rim, metal));
      const arm = new CylinderGeometry(0.005, 0.005, 0.19, 6); arm.rotateX(PI / 2); arm.rotateY(s * -0.12); arm.translate(s * 0.192, ey + 0.012, z - 0.13);
      parts.push(paintAll(arm, metal));
    }
    const bridge = new TorusGeometry(0.025, 0.005, 6, 10, PI); bridge.translate(0, ey - 0.002, z + 0.016);
    parts.push(paintAll(bridge, metal));
  }
  if (kind === 'her') {
    const rand = dice(5), dir = [[0.19, 0.075, 0.1, 0.062], [0.212, 0.012, 0.055, 0.05], [0.16, 0.14, 0.105, 0.046]];
    for (const [x, y, z, r] of dir) {
      const b = blossomFine({ rows: 5, cols: 4, stamens: 0, rand, base: '#E57F9F', tip: '#FFF0F3' });
      b.applyMatrix4(new Matrix4().lookAt(new Vector3(x, y * 0.7, z), new Vector3(0, 0, 0), new Vector3(0, 1, 0)).scale(new Vector3(r, r, r)).setPosition(x * 1.1, y * 1.12, z * 1.12));
      parts.push(b);
    }
  }
  return { geometry: fuse(parts), f, hair };
}

/* ---------------------------------------------------------------- bodies */

function spine({ hip, tilt = 0, bow = 0.04, turn = 0 }, k = 1) {
  const up = new Vector3(sin(tilt), cos(tilt) * cos(bow), sin(bow)).normalize();
  const side = new Vector3(cos(turn), 0, -sin(turn)); side.addScaledVector(up, -side.dot(up)).normalize();
  const on = (h, s = 0, f = 0) => {
    const front = new Vector3().crossVectors(side, up);
    return [hip[0] + up.x * h * k + side.x * s * k + front.x * f * k, hip[1] + up.y * h * k + side.y * s * k + front.y * f * k, hip[2] + up.z * h * k + side.z * s * k + front.z * f * k];
  };
  return on;
}

/** pose.head = { yaw, pitch, roll }, pose.arms = [viewer's left, viewer's right]. */
export function buildPose(kind, pose, look, head) {
  const on = spine(pose, pose.k || (kind === 'her' ? 0.95 : 1)), skin = tint(look.skin), cloth = tint(look.clothes), parts = [], solid = [];
  const shade = (f, c) => (x, y, z, nx, ny, nz) => dim(typeof c === 'function' ? c(x, y, z, ny) : c, occlude(x, y, z, nx, ny, nz));
  const neck = on(0.385), h = pose.head, turn = (pose.turn || 0);
  const M = new Matrix4().makeTranslation(...neck).multiply(new Matrix4().makeRotationFromEuler(new Euler(h.pitch || 0, (h.yaw || 0) + turn, h.roll || 0, 'ZYX'))).multiply(new Matrix4().makeTranslation(0, 0.212, 0.016));
  const centre = new Vector3().applyMatrix4(M).toArray();
  solid.push(egg(centre, 0.205));
  const occlude = (x, y, z, nx, ny, nz) => {
    let k = 1;
    for (const t of [0.035, 0.09]) {
      let d = 9;
      for (const f of solid) d = Math.min(d, f(x + nx * t, y + ny * t, z + nz * t));
      k *= 0.72 + 0.28 * clamp(d / t);
    }
    return k * (0.9 + 0.1 * ny);
  };
  const box = (pts, r) => { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const p of pts) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i] - r); hi[i] = Math.max(hi[i], p[i] + r); } return [lo, hi]; };
  const put = (f, pts, r, cell, color) => { solid.push(f); parts.push(() => { const [lo, hi] = box(pts, r); return mesh(f, lo, hi, cell, shade(f, color)); }); };

  const her = kind === 'her';
  const S = [on(0.305, her ? -0.132 : -0.158), on(0.305, her ? 0.132 : 0.158)];

  if (her) {
    const H = pose.hip, kx = pose.knees || 0;
    const K = [[H[0] - 0.07 + kx, H[1] - 0.035, H[2] + 0.35], [H[0] + 0.07 + kx, H[1] - 0.035, H[2] + 0.35]];
    const F = [[H[0] - 0.075 + kx * 1.3, 0.14, H[2] + 0.42], [H[0] + 0.075 + kx * 1.3, 0.14, H[2] + 0.42]];
    const bodice = join(0.06, limb(H, on(0.16), 0.15, 0.098), limb(on(0.15), on(0.27), 0.098, 0.112), egg(on(0.235, 0, 0.055), [0.105, 0.062, 0.07]));
    const skirt = join(0.11, egg([H[0], H[1] - 0.015, H[2]], [0.185, 0.135, 0.17]),
      limb([H[0] - 0.06, H[1] - 0.02, H[2] + 0.02], K[0], 0.125, 0.1), limb([H[0] + 0.06, H[1] - 0.02, H[2] + 0.02], K[1], 0.125, 0.1),
      limb(K[0], F[0], 0.1, 0.13), limb(K[1], F[1], 0.1, 0.13), limb([H[0] + kx, H[1] - 0.08, H[2] + 0.26], [H[0] + kx * 1.3, 0.13, H[2] + 0.38], 0.1, 0.17));
    const folds = (x, y, z) => {
      const low = smooth(H[1] + 0.02, 0.16, y), a = atan2(x - H[0] - kx * 1.2, z - H[2] - 0.26);
      return skirt(x, y, z) + 0.019 * low * sin(a * 9 + 0.6 * sin(a * 3)) - 0.012 * low;
    };
    const dress = cut(0.02, join(0.05, bodice, folds), egg(on(0.4, 0, 0.065), [0.092, 0.105, 0.11]));
    const hemmed = (x, y, z) => -blend(-dress(x, y, z), y - 0.075, 0.03);
    const light = mixc(cloth, tint('#FFF1D6'), 0.35), deep = dim(cloth, 0.78);
    put(hemmed, [[H[0] - 0.2, 0.06, H[2] - 0.17], [H[0] + 0.2, 0.06, H[2] - 0.17], F[0], F[1], K[0], K[1], on(0.34)], 0.19, 0.019,
      (x, y, z) => mixc(mixc(cloth, deep, 0.5 * smooth(0.5, 0.1, y)), light, 0.75 * exp(-(((y - 0.13) / 0.018) ** 2)) * smooth(0.1, 0.2, z - H[2])));
    // sash
    const shell = grow(bodice, 0.014), up = on(1), low = on(0), ax = [up[0] - low[0], up[1] - low[1], up[2] - low[2]];
    const slab = (x, y, z) => Math.abs((x - H[0]) * ax[0] + (y - H[1]) * ax[1] + (z - H[2]) * ax[2] - 0.158) - 0.021;
    put(both(0.012, shell, slab), [on(0.158)], 0.135, 0.011, tint('#FFF3DF'));
    // neck and chest
    put(join(0.05, limb(on(0.3), on(0.44), 0.05, 0.052), egg(on(0.27, 0, 0.012), [0.108, 0.062, 0.085])), [on(0.26), on(0.44)], 0.12, 0.0135, skin);
    // shoes
    for (const [s, p] of [[-1, F[0]], [1, F[1]]]) {
      const shoe = join(0.02, egg([p[0] + s * 0.004, 0.045, p[2] + 0.12], [0.046, 0.04, 0.085], [0, s * 0.12, 0]), limb([p[0], 0.05, p[2] + 0.06], [p[0], 0.1, p[2] + 0.03], 0.04, 0.036));
      put(shoe, [[p[0], 0.045, p[2] + 0.1]], 0.12, 0.0125, tint('#A51C47'));
    }
  } else {
    const A = on(0), B = on(1), up = [B[0] - A[0], B[1] - A[1], B[2] - A[2]];
    const whole = join(0.06, limb(on(-0.05), on(0.14), 0.158, 0.132), limb(on(0.14), on(0.265), 0.132, 0.136), limb(S[0], S[1], 0.064, 0.064));
    const hem = (x, y, z) => (x - A[0]) * up[0] + (y - A[1]) * up[1] + (z - A[2]) * up[2] - 0.012;
    const shirtF = (x, y, z) => -blend(-whole(x, y, z), hem(x, y, z), 0.016);
    const shirt = cut(0.014, shirtF, egg(on(0.405, 0, 0.055), [0.062, 0.085, 0.09]));
    const trousers = tint('#E6D2AE'), shoeC = tint('#6B3A22');
    put(shirt, [on(-0.03), on(0.3), S[0], S[1]], 0.16, 0.018, (x, y, z) => cloth);
    // collar, placket and buttons
    for (const s of [-1, 1]) {
      const wing = egg(on(0.335, s * 0.052, 0.088), [0.048, 0.014, 0.036], [0.95, s * 0.5, s * -0.75]);
      put(wing, [on(0.335, s * 0.052, 0.088)], 0.075, 0.0095, mixc(cloth, [1, 1, 1], 0.16));
    }
    for (const t of [0.09, 0.165, 0.24]) put(egg(on(t, 0, 0.139 - Math.abs(t - 0.12) * 0.05), 0.0125), [on(t, 0, 0.135)], 0.03, 0.008, tint('#FFF6E8'));
    put(join(0.05, limb(on(0.3), on(0.45), 0.056, 0.056), egg(on(0.275, 0, 0.02), [0.1, 0.06, 0.09])), [on(0.27), on(0.45)], 0.12, 0.0135, skin);
    const legs = pose.legs.map(({ knee, foot }, i) => {
      const s = i ? 1 : -1, hipJ = [pose.hip[0] + s * 0.07, pose.hip[1] - 0.02, pose.hip[2] + 0.01];
      const shoe = join(0.02, egg([foot[0], 0.048, foot[2] + 0.055], [0.054, 0.046, 0.102], [0, s * 0.16, 0]), limb([foot[0], 0.06, foot[2]], [foot[0], 0.1, foot[2]], 0.05, 0.045));
      put(shoe, [[foot[0], 0.05, foot[2] + 0.045]], 0.14, 0.0135, (x, y) => y < 0.02 ? tint('#F3E4CC') : shoeC);
      return join(0.03, limb(hipJ, knee, 0.108, 0.084), limb(knee, [foot[0], 0.115, foot[2]], 0.084, 0.07));
    });
    put(join(0.05, egg([pose.hip[0], pose.hip[1] - 0.02, pose.hip[2]], [0.147, 0.11, 0.138]), ...legs), [pose.hip, ...pose.legs.map((l) => l.knee), ...pose.legs.map((l) => [l.foot[0], 0.11, l.foot[2]])], 0.17, 0.019, trousers);
  }

  pose.arms.forEach(({ elbow, hand, palm }, i) => {
    const s = i ? 1 : -1, a = S[i];
    const shoulder = her ? add(a, [s * 0.004, -0.02, 0]) : a;
    if (her) {
      put(join(0.03, limb(shoulder, elbow, 0.046, 0.039), limb(elbow, hand, 0.039, 0.032), egg(hand, [0.043, 0.036, 0.046])), [shoulder, elbow, hand], 0.07, 0.0145, skin);
      const d = new Vector3(...elbow).sub(new Vector3(...shoulder)).normalize();
      put(join(0.03, egg(add(shoulder, d.toArray(), 0.028), [0.074, 0.07, 0.072]), egg(add(shoulder, d.toArray(), 0.07), 0.056)), [shoulder, add(shoulder, d.toArray(), 0.07)], 0.09, 0.013, (x, y) => cloth);
    } else {
      const d = new Vector3(...hand).sub(new Vector3(...elbow)), cuff = add(elbow, d.toArray(), 0.3), cuff2 = add(elbow, d.toArray(), 0.42);
      put(join(0.03, limb(elbow, hand, 0.042, 0.037), egg(hand, [0.05, 0.043, 0.053])), [elbow, hand], 0.075, 0.0145, skin);
      put(join(0.03, limb(shoulder, elbow, 0.066, 0.054), limb(elbow, cuff, 0.054, 0.05)), [shoulder, elbow, cuff], 0.09, 0.0165, cloth);
      put(limb(cuff, cuff2, 0.053, 0.053), [cuff, cuff2], 0.07, 0.012, mixc(cloth, [1, 1, 1], 0.16));
    }
  });

  if (her && look.hair === 'braid') {
    const from = new Vector3(0.14, -0.15, -0.1).applyMatrix4(M), rope = new CatmullRomCurve3([from, ...pose.braid.map((p) => new Vector3(...p))]);
    const beads = [], n = 15, P = new Vector3(), T = new Vector3(), pts = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1) * 0.94; rope.getPointAt(t, P); rope.getTangentAt(t, T);
      const r = 0.05 * (1 - 0.42 * t), side = i % 2 ? 1 : -1, across = new Vector3(0, 0, 1).cross(T).normalize();
      P.addScaledVector(across, side * r * 0.42);
      beads.push(egg(P.toArray(), [r * 0.78, r * 1.05, r * 0.8], [0, 0, side * 0.62 + atan2(T.x, -T.y)]));
      pts.push(P.toArray());
    }
    const end = rope.getPointAt(1).toArray(), tie = rope.getPointAt(0.955).toArray();
    put(join(0.008, ...beads), pts, 0.07, 0.0105, (x, y, z, ny) => dim(head.hair, 0.95 + 0.3 * clamp(ny)));
    put(join(0.012, limb(tie, end, 0.02, 0.03), limb(end, add(end, [0.006, -0.045, 0.004]), 0.03, 0.008)), [tie, end], 0.08, 0.0105, head.hair);
    put(egg(tie, [0.032, 0.018, 0.032]), [tie], 0.045, 0.009, tint('#A51C47'));
    const rand = dice(9);
    for (const t of [0.2, 0.5, 0.78]) {
      rope.getPointAt(t, P);
      const b = blossomFine({ rows: 5, cols: 4, stamens: 0, rand, base: '#E57F9F', tip: '#FFF0F3' }), r = 0.044;
      b.applyMatrix4(new Matrix4().makeRotationFromEuler(new Euler(-0.25, 0.3, t * 9)).scale(new Vector3(r, r, r)).setPosition(P.x + 0.012, P.y, P.z + 0.046));
      parts.push(() => b);
    }
  }
  const body = parts.map((make) => make());
  const headGeo = head.geometry.clone().applyMatrix4(M);
  return { geometry: fuse([...body, headGeo]), head: centre };
}

/* ---------------------------------------------------------------- poses */

const SIT = 0.605;
const sitLegs = (d = 0.37, spread = 0.09, back = 0) => [
  { knee: [-spread, SIT - 0.045, d], foot: [-spread - 0.01, 0, d + 0.03 + back] },
  { knee: [spread, SIT - 0.045, d], foot: [spread + 0.01, 0, d + 0.03 - back] },
];

export const POSES = {
  her: {
    alone: {
      hip: [0, SIT, 0], bow: 0.05, knees: -0.02, head: { yaw: -0.16, pitch: 0.16, roll: 0.05 },
      arms: [{ elbow: [-0.2, 0.735, 0.075], hand: [-0.035, 0.665, 0.25] }, { elbow: [0.2, 0.735, 0.075], hand: [0.035, 0.67, 0.265] }],
      braid: [[0.165, 0.98, 0.02], [0.16, 0.9, 0.12], [0.135, 0.79, 0.155], [0.14, 0.69, 0.165]],
    },
    near: {
      hip: [0, SIT, 0], bow: 0.03, tilt: -0.03, turn: -0.22, knees: -0.05, head: { yaw: -0.72, pitch: 0.02, roll: 0.07 },
      arms: [{ elbow: [-0.19, 0.74, 0.02], hand: [-0.2, 0.56, 0.15] }, { elbow: [0.185, 0.73, 0.1], hand: [0.01, 0.67, 0.27] }],
      braid: [[0.15, 0.98, -0.02], [0.17, 0.9, 0.1], [0.15, 0.79, 0.15], [0.15, 0.69, 0.165]],
    },
    together: {
      hip: [0, SIT, 0], k: 0.92, bow: 0.1, tilt: -0.3, turn: -0.04, knees: -0.07, head: { yaw: -0.02, pitch: 0.1, roll: 0.46 },
      arms: [{ elbow: [-0.255, 0.72, 0.13], hand: [-0.2, 0.635, 0.3] }, { elbow: [0.1, 0.735, 0.12], hand: [-0.08, 0.66, 0.3] }],
      braid: [[0.06, 0.97, 0.05], [0.085, 0.89, 0.15], [0.09, 0.78, 0.175], [0.115, 0.68, 0.175]],
    },
  },
  him: {
    standing: {
      hip: [0, 0.84, 0], bow: 0.0, head: { yaw: 0.12, pitch: 0.06, roll: -0.05 },
      arms: [{ elbow: [-0.235, 0.92, -0.045], hand: [-0.17, 0.79, 0.075] }, { elbow: [0.235, 0.92, -0.045], hand: [0.17, 0.79, 0.075] }],
      legs: [{ knee: [-0.085, 0.46, 0.015], foot: [-0.095, 0, -0.01] }, { knee: [0.09, 0.46, 0.035], foot: [0.11, 0, 0.03] }],
    },
    casual: {
      hip: [0, SIT, 0], bow: -0.04, turn: -0.12, head: { yaw: -0.62, pitch: -0.2, roll: -0.05 },
      arms: [{ elbow: [-0.235, 0.76, 0.06], hand: [-0.115, 0.645, 0.3] }, { elbow: [0.23, 0.76, 0.05], hand: [0.11, 0.645, 0.29] }],
      legs: sitLegs(0.38, 0.1, 0.03),
    },
    near: {
      hip: [0, SIT, 0], bow: 0.03, tilt: 0.03, turn: 0.2, head: { yaw: 0.74, pitch: 0.05, roll: -0.07 },
      arms: [{ elbow: [-0.22, 0.755, 0.08], hand: [-0.09, 0.645, 0.29] }, { elbow: [0.225, 0.755, 0.0], hand: [0.235, 0.56, 0.15] }],
      legs: sitLegs(0.38, 0.09, -0.02),
    },
    together: {
      hip: [0, SIT, 0], bow: -0.05, tilt: 0.045, turn: 0.05, head: { yaw: 0.06, pitch: 0.12, roll: -0.1 },
      arms: [{ elbow: [-0.225, 0.755, 0.05], hand: [-0.08, 0.645, 0.29] }, { elbow: [0.235, 0.76, 0.03], hand: [0.2, 0.64, 0.28] }],
      legs: sitLegs(0.38, 0.09, 0.015),
    },
  },
};
