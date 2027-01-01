// HDR target, a soft bloom and the final tone curve. The canvas stays
// see-through, so the room behind the globe is the page itself.
import { HalfFloatType, LinearFilter, Mesh, NoBlending, OrthographicCamera, PlaneGeometry, RGBAFormat, Scene, ShaderMaterial, UnsignedByteType, Vector2, WebGLRenderTarget } from 'three';

const QUAD = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const LEVELS = 5;

export function buildPost(renderer) {
  const ok = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  const type = ok ? HalfFloatType : UnsignedByteType, opt = { type, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false };
  const main = new WebGLRenderTarget(4, 4, { ...opt, depthBuffer: true, samples: 4 });
  const mips = Array.from({ length: LEVELS }, () => new WebGLRenderTarget(4, 4, opt)), ups = Array.from({ length: LEVELS - 1 }, () => new WebGLRenderTarget(4, 4, opt));
  const scene = new Scene(), cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new Mesh(new PlaneGeometry(2, 2)); quad.frustumCulled = false; scene.add(quad);
  const mat = (uniforms, fragmentShader) => new ShaderMaterial({ uniforms, vertexShader: QUAD, fragmentShader, blending: NoBlending, depthTest: false, depthWrite: false });

  const down = mat({ t: { value: null }, px: { value: new Vector2() }, first: { value: 0 } }, /* glsl */`
    varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first;
    vec3 g(vec2 o){ vec3 c = min(texture2D(t, vUv + o * px).rgb, vec3(24.)); if (first > .5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.92, 1.9, l); c /= 1. + .12 * l; } return c; }
    void main(){ vec3 s = g(vec2(0.)) * .125; s += (g(vec2(-1,-1)) + g(vec2(1,-1)) + g(vec2(-1,1)) + g(vec2(1,1))) * .125;
      s += (g(vec2(-2,0)) + g(vec2(2,0)) + g(vec2(0,-2)) + g(vec2(0,2))) * .0625; s += (g(vec2(-2,-2)) + g(vec2(2,-2)) + g(vec2(-2,2)) + g(vec2(2,2))) * .03125; gl_FragColor = vec4(s, 1.); }`);
  const up = mat({ a: { value: null }, b: { value: null }, px: { value: new Vector2() }, k: { value: 0.75 } }, /* glsl */`
    varying vec2 vUv; uniform sampler2D a, b; uniform vec2 px; uniform float k;
    void main(){ vec3 s = texture2D(b, vUv).rgb * 4.; s += 2. * (texture2D(b, vUv + px * vec2(1,0)).rgb + texture2D(b, vUv - px * vec2(1,0)).rgb + texture2D(b, vUv + px * vec2(0,1)).rgb + texture2D(b, vUv - px * vec2(0,1)).rgb);
      s += texture2D(b, vUv + px).rgb + texture2D(b, vUv - px).rgb + texture2D(b, vUv + px * vec2(1,-1)).rgb + texture2D(b, vUv + px * vec2(-1,1)).rgb; gl_FragColor = vec4(texture2D(a, vUv).rgb + s / 16. * k, 1.); }`);
  const final = mat({ t: { value: null }, b: { value: null }, bloom: { value: 0.3 }, exposure: { value: 1 }, dusk: { value: 0 } }, /* glsl */`
    varying vec2 vUv; uniform sampler2D t, b; uniform float bloom, exposure, dusk;
    vec3 curve(vec3 c){ float p = max(c.r, max(c.g, c.b)); const float s = .74; if (p < s) return c; float d = 1. - s, n = 1. - d * d / (p + d - s); c *= n / p; float g = 1. - 1. / (.16 * (p - n) + 1.); return mix(c, vec3(n), g); }
    vec3 enc(vec3 c){ return mix(1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, c * 12.92, vec3(lessThan(c, vec3(.0031308)))); }
    void main(){ vec4 s = texture2D(t, vUv); vec3 glow = texture2D(b, vUv).rgb * bloom; float a = clamp(s.a, 0., 1.);
      vec3 c = s.rgb * exposure + glow; float l = dot(c, vec3(.2126, .7152, .0722)); c = max(vec3(0.), mix(vec3(l), c, 1.06)); c = curve(pow(c, vec3(1.1)) * 1.02);
      vec3 whole = enc(c), part = a > .001 ? enc(min(c / a, vec3(1.))) * a : whole; vec3 o = mix(max(part, whole * (1. - a) * .55), whole, smoothstep(.55, 1., a));
      o += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255. * step(.01, a);
      gl_FragColor = vec4(o, a); }`);

  const draw = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(scene, cam); };
  return {
    final,
    resize(w, h) {
      main.setSize(w, h); let x = w, y = h;
      for (let i = 0; i < LEVELS; i++) { x = Math.max(2, x >> 1); y = Math.max(2, y >> 1); mips[i].setSize(x, y); if (i < LEVELS - 1) ups[i].setSize(x, y); }
    },
    render(world, camera) {
      renderer.setRenderTarget(main); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(world, camera);
      let from = main;
      mips.forEach((m, i) => { down.uniforms.t.value = from.texture; down.uniforms.px.value.set(1 / from.width, 1 / from.height); down.uniforms.first.value = i ? 0 : 1; draw(down, m); from = m; });
      for (let i = LEVELS - 2; i >= 0; i--) { const b = i === LEVELS - 2 ? mips[i + 1] : ups[i + 1]; up.uniforms.a.value = mips[i].texture; up.uniforms.b.value = b.texture; up.uniforms.px.value.set(1 / b.width, 1 / b.height); draw(up, ups[i]); }
      final.uniforms.t.value = main.texture; final.uniforms.b.value = ups[0].texture; draw(final, null);
    },
    dispose() { main.dispose(); mips.forEach((m) => m.dispose()); ups.forEach((m) => m.dispose()); },
  };
}
