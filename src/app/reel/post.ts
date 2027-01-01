import {
  AdditiveBlending, DepthTexture, FloatType, GLSL3, HalfFloatType, LinearFilter, Matrix4, Mesh, NoBlending, OrthographicCamera, PlaneGeometry,
  RawShaderMaterial, Scene as World, UnsignedIntType, Vector2, Vector3, WebGLRenderTarget, type PerspectiveCamera, type Texture, type WebGLRenderer,
} from "three";
import type { Fx } from "./kit";

const VERT = "in vec3 position; out vec2 v; void main(){ v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }";
const HEAD = "precision highp float; in vec2 v; out vec4 o;";

const DOWN = `${HEAD} uniform sampler2D uTex; uniform vec2 uPx; uniform float uCut;
void main(){
  vec3 c = vec3(0.); float s = 0.;
  for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) {
    vec3 x = min(texture(uTex, v + (vec2(i, j) * 2. - 1.) * uPx).rgb, vec3(24.));
    float l = max(x.r, max(x.g, x.b));
    if (uCut > 0.) x *= max(0., l - uCut) / max(l, 1e-4);
    float w = uCut > 0. ? 1. / (1. + l) : 1.; c += x * w; s += w;
  }
  o = vec4(c / s, 1.);
}`;
const UP = `${HEAD} uniform sampler2D uTex; uniform vec2 uPx; uniform float uGain;
void main(){
  vec3 c = texture(uTex, v).rgb * 4.;
  c += (texture(uTex, v + vec2(uPx.x, 0.)).rgb + texture(uTex, v - vec2(uPx.x, 0.)).rgb + texture(uTex, v + vec2(0., uPx.y)).rgb + texture(uTex, v - vec2(0., uPx.y)).rgb) * 2.;
  c += texture(uTex, v + uPx).rgb + texture(uTex, v - uPx).rgb + texture(uTex, v + vec2(uPx.x, -uPx.y)).rgb + texture(uTex, v + vec2(-uPx.x, uPx.y)).rgb;
  o = vec4(c / 16. * uGain, 1.);
}`;
/* The finish: blur that follows the camera's own movement, colour pulled apart along it,
   light shafts, bloom, and a grade that leaves screens and footage their own colours. */
const LAST = `${HEAD}
uniform sampler2D uTex, uDepth, uGlow, uSoft; uniform mat4 uBack; uniform vec2 uRes, uRayAt;
uniform float uZoom, uSplit, uRays, uBloom, uFlash, uDark, uT, uClean; uniform vec2 uPush;
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main(){
  float z = texture(uDepth, v).r;
  vec4 was = uBack * vec4(v * 2. - 1., z * 2. - 1., 1.);
  vec2 vel = v - (was.xy / was.w * .5 + .5);
  if (was.w <= 0.) vel = vec2(0.);
  vel += (v - .5) * uZoom + uPush;
  float len = length(vel * uRes), cap = uRes.y * .4;
  if (len > cap) vel *= cap / len;
  vec2 fringe = (v - .5) * dot(v - .5, v - .5) * .008 * (1. - uClean + uSplit * 7.) + vel * .07 * (1. + uSplit);
  vec3 c = vec3(0.);
  if (len < .7) {
    c = vec3(texture(uTex, v - fringe).r, texture(uTex, v).g, texture(uTex, v + fringe).b);
  } else {
    float j = ign(gl_FragCoord.xy + fract(uT) * 97.);
    /* Long streaks need more samples to stay smooth. Short ones need no more than they have pixels. */
    int n = len > uRes.y * .06 ? 22 : int(clamp(ceil(len * 1.2), 3., 11.)); float w = 1. / float(n);
    for (int i = 0; i < n; i++) {
      vec2 p = v - vel * ((float(i) + j) * w - .5);
      c += vec3(texture(uTex, p - fringe).r, texture(uTex, p).g, texture(uTex, p + fringe).b);
    }
    c *= w;
  }
  vec3 glow = texture(uGlow, v).rgb;
  c += glow * uBloom;
  if (uRays > .001) {
    vec2 d = (uRayAt - v) / 18.; vec2 p = v + d * ign(gl_FragCoord.yx); vec3 r = vec3(0.); float w = 1.;
    for (int i = 0; i < 18; i++) { r += texture(uSoft, p).rgb * w; w *= .93; p += d; }
    c += r / 10. * uRays;
  }
  c *= 1. - uDark;
  c = c * (1. + uFlash * 3.) + vec3(1., .52, .16) * uFlash * uFlash * .55;
  vec2 q = v - .5; c *= 1. - dot(q, q) * .8 * (1. - uFlash) * (1. - uClean);
  float knee = mix(.72, .96, uClean); vec3 over = max(c - knee, 0.);
  c = min(c, knee) + (1. - knee) * (1. - exp(-over / (1. - knee)));
  c = mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, c));
  float g = ign(gl_FragCoord.xy * 1.37 + fract(uT * 3.1) * 311.) + ign(gl_FragCoord.yx * 1.11 + fract(uT * 2.3) * 173.) - 1.;
  c += g * mix(.021, .004, uClean);
  o = vec4(c, 1.);
}`;

export class Post {
  rt: WebGLRenderTarget;
  private chain: WebGLRenderTarget[] = [];
  private quad: Mesh<PlaneGeometry, RawShaderMaterial>;
  private flat = new World();
  private eye = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private down: RawShaderMaterial;
  private up: RawShaderMaterial;
  private last: RawShaderMaterial;
  private was = new Matrix4();

  constructor(private renderer: WebGLRenderer, samples: number) {
    const depth = new DepthTexture(2, 2, UnsignedIntType);
    this.rt = new WebGLRenderTarget(2, 2, { type: HalfFloatType, samples, depthTexture: depth });
    for (let i = 0; i < 5; i++) this.chain.push(new WebGLRenderTarget(2, 2, { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter }));
    const make = (fragmentShader: string, uniforms: Record<string, unknown>, add = false) => new RawShaderMaterial({
      glslVersion: GLSL3, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, blending: add ? AdditiveBlending : NoBlending, transparent: add,
      uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])),
    });
    this.down = make(DOWN, { uTex: null, uPx: new Vector2(), uCut: 0 });
    this.up = make(UP, { uTex: null, uPx: new Vector2(), uGain: 1 }, true);
    this.last = make(LAST, {
      uTex: this.rt.texture, uDepth: depth, uGlow: this.chain[0].texture, uSoft: this.chain[1].texture, uBack: new Matrix4(), uRes: new Vector2(), uRayAt: new Vector2(),
      uZoom: 0, uSplit: 0, uRays: 0, uBloom: 0.5, uFlash: 0, uDark: 0, uT: 0, uClean: 0, uPush: new Vector2(),
    });
    this.quad = new Mesh(new PlaneGeometry(2, 2), this.last);
    this.quad.frustumCulled = false;
    this.flat.add(this.quad);
  }

  size(w: number, h: number) {
    this.rt.setSize(w, h);
    this.chain.forEach((c, i) => c.setSize(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1))));
    (this.last.uniforms.uRes.value as Vector2).set(w, h);
  }

  private pass(m: RawShaderMaterial, to: WebGLRenderTarget | null) {
    this.quad.material = m;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.flat, this.eye);
  }

  /** `before` is where the camera was a shutter's length ago. `only` is the part of the screen that will be seen, when it is not all of it. */
  render(scene: World, camera: PerspectiveCamera, before: Matrix4, fx: Fx, now: number, only?: [number, number, number, number]) {
    const r = this.renderer;
    this.rt.scissorTest = !!only;
    if (only) this.rt.scissor.set(...only);
    r.setRenderTarget(this.rt);
    r.clear();
    r.render(scene, camera);
    let from: Texture = this.rt.texture, w = this.rt.width, h = this.rt.height;
    this.chain.forEach((c, i) => {
      this.down.uniforms.uTex.value = from;
      (this.down.uniforms.uPx.value as Vector2).set(0.75 / w, 0.75 / h);
      this.down.uniforms.uCut.value = i ? 0 : 0.62;
      this.pass(this.down, c);
      from = c.texture; w = c.width; h = c.height;
    });
    for (let i = this.chain.length - 1; i > 0; i--) {
      const c = this.chain[i];
      this.up.uniforms.uTex.value = c.texture;
      (this.up.uniforms.uPx.value as Vector2).set(1 / c.width, 1 / c.height);
      this.up.uniforms.uGain.value = 0.85;
      this.pass(this.up, this.chain[i - 1]);
    }
    const u = this.last.uniforms;
    this.was.copy(camera.projectionMatrix).multiply(camera.matrixWorldInverse).invert();
    (u.uBack.value as Matrix4).copy(before).multiply(this.was);
    const at = fx.raysAt.clone().project(camera);
    (u.uRayAt.value as Vector2).set(at.x * 0.5 + 0.5, at.y * 0.5 + 0.5);
    u.uZoom.value = fx.zoom; u.uSplit.value = fx.split; u.uRays.value = at.z < 1 ? fx.rays : 0; u.uBloom.value = fx.bloom;
    u.uFlash.value = fx.flash; u.uDark.value = fx.dark; u.uT.value = now % 60; u.uClean.value = fx.clean;
    r.setScissorTest(!!only);
    if (only) r.setScissor(...only);
    this.pass(this.last, null);
    r.setScissorTest(false);
  }

  dispose() {
    this.rt.dispose();
    this.chain.forEach((c) => c.dispose());
    [this.down, this.up, this.last].forEach((m) => m.dispose());
    this.quad.geometry.dispose();
  }
}
export { FloatType, Vector3 };
