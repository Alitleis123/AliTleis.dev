import {
  AdditiveBlending, BackSide, BoxGeometry, Color, CylinderGeometry, DoubleSide, Group, HalfFloatType, InstancedBufferAttribute,
  InstancedBufferGeometry, Matrix4, Mesh, MeshBasicMaterial, MirroredRepeatWrapping, PMREMGenerator, PerspectiveCamera, Plane,
  PlaneGeometry, Scene as World, ShaderMaterial, SphereGeometry, Vector2, Vector3, Vector4, WebGLRenderTarget, type Texture, type WebGLRenderer,
} from "three";

const NOISE = /* glsl */ `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 h22(vec2 p){ float n = h21(p); return vec2(n, h21(p + n + 17.1)); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
`;

/** The skyline across the river, out of focus and wrapped into a ring that follows the camera. */
export function skyline(sky: Texture) {
  const map = sky.clone();
  map.wrapS = MirroredRepeatWrapping;
  map.repeat.set(4, 1);
  map.offset.x = 0.47;
  map.needsUpdate = true;
  const mesh = new Mesh(new CylinderGeometry(60, 60, 37.7, 72, 1, true), new MeshBasicMaterial({ map, side: BackSide, depthWrite: false, fog: false }));
  mesh.position.y = 37.7 / 2 - 0.35;
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return mesh;
}

/** What metal sees: the skyline, a long amber light, a soft one overhead and a thin one behind. */
export function lights(renderer: WebGLRenderer, sky: Texture) {
  const room = new World();
  room.background = new Color("#050403");
  const ring = skyline(sky);
  (ring.material as MeshBasicMaterial).color.setScalar(2.2);
  room.add(ring);
  const lamp = (w: number, h: number, colour: string, power: number, x: number, y: number, z: number) => {
    const m = new Mesh(new BoxGeometry(w, h, 0.1), new MeshBasicMaterial({ color: new Color(colour).multiplyScalar(power) }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    room.add(m);
  };
  lamp(5, 16, "#ff9d33", 13, -16, 6, -10);
  lamp(2.2, 18, "#ffb768", 15, 17, 6, -7);
  lamp(16, 7, "#ffe3c0", 2.6, 0, 20, 4);
  lamp(1.2, 13, "#dfe8ff", 4.2, 9, 4, 17);
  lamp(7, 3, "#ffcf96", 1.5, -10, 2, 16);
  const maker = new PMREMGenerator(renderer);
  const env = maker.fromScene(room, 0.018, 0.1, 120).texture;
  maker.dispose();
  return env;
}

/** Things on this layer are only ever seen in the water. */
export const MIRROR = 2;

/** Black river water. It mirrors the scene, and rain, wind and the beat all disturb it. */
export class River {
  mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  rt: WebGLRenderTarget;
  private eye = new PerspectiveCamera();
  private matrix = new Matrix4();
  rings = [0, 1, 2, 3].map(() => new Vector4());
  constructor() {
    this.rt = new WebGLRenderTarget(512, 512, { type: HalfFloatType, samples: 0 });
    this.eye.layers.enable(MIRROR);
    this.mesh = new Mesh(new PlaneGeometry(2400, 2400), new ShaderMaterial({
      uniforms: {
        uMirror: { value: this.rt.texture }, uMat: { value: this.matrix }, uT: { value: 0 }, uRain: { value: 1 }, uSwell: { value: 1 },
        uRings: { value: this.rings }, uPx: { value: new Vector2(1 / 512, 1 / 512) }, uTint: { value: new Color("#070504") }, uFar: { value: 1 }, uGloss: { value: 1 }, uWood: { value: 0 }, uHole: { value: new Vector4() },
      },
      vertexShader: /* glsl */ `
        uniform mat4 uMat; varying vec4 vM; varying vec3 vW;
        void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vM = uMat * w; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMirror; uniform float uT, uRain, uSwell; uniform vec4 uRings[4]; uniform vec2 uPx; uniform vec3 uTint; uniform float uGloss, uWood; uniform vec4 uHole;
        varying vec4 vM; varying vec3 vW;
        ${NOISE}
        /* One drop per cell, each on its own clock, spreading as a ring. */
        vec2 drops(vec2 p, float t){
          vec2 sum = vec2(0.), c = floor(p);
          for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
            vec2 g = c + vec2(i, j); vec2 r = h22(g); float k = t * (.55 + r.x * .4) + r.y * 7.;
            vec2 at = g + h22(g + floor(k)) ; float a = fract(k);
            vec2 d = p - at; float l = length(d) + 1e-4;
            float w = sin((l - a * 1.1) * 26.) * smoothstep(.16, 0., abs(l - a * 1.1)) * (1. - a) * (1. - a);
            sum += d / l * w;
          }
          return sum;
        }
        void main(){
          if (uHole.z > 0. && abs(vW.x - uHole.x) < uHole.z && abs(vW.z - uHole.y) < uHole.w) discard;
          vec2 p = vW.xz; float dist = length(cameraPosition - vW); float nearby = exp(-dist * .07);
          float t = uT;
          vec2 q = p * vec2(.55, .8);
          float e = .12;
          float a = vn(q * 1.3 + t * vec2(.16, .22)) + .5 * vn(q * 3.1 - t * vec2(.23, .12)) + .25 * vn(q * 7. + t * .4);
          float ax = vn((q + vec2(e, 0)) * 1.3 + t * vec2(.16, .22)) + .5 * vn((q + vec2(e, 0)) * 3.1 - t * vec2(.23, .12)) + .25 * vn((q + vec2(e, 0)) * 7. + t * .4);
          float ay = vn((q + vec2(0, e)) * 1.3 + t * vec2(.16, .22)) + .5 * vn((q + vec2(0, e)) * 3.1 - t * vec2(.23, .12)) + .25 * vn((q + vec2(0, e)) * 7. + t * .4);
          vec2 n = (vec2(ax, ay) - a) / e * .055 * uSwell;
          if (uRain > .01) n += (drops(p * 2.1, t * 1.7) + .7 * drops(p * 3.7 + 9., t * 1.9)) * .12 * uRain * nearby;
          for (int i = 0; i < 4; i++) {
            vec4 r = uRings[i]; if (r.w <= 0.) continue;
            vec2 d = p - r.xy; float l = length(d) + 1e-4, front = r.z * 6.5, x = l - front;
            n += d / l * sin(x * 5.) * exp(-x * x * 1.4) * r.w * exp(-r.z * 1.5) * .5;
          }
          vec2 uv = vM.xy / vM.w;
          vec3 v = normalize(cameraPosition - vW);
          vec2 push = vec2(n.x * .5, n.y * 1.5) * (.35 + 1.4 / (1. + dist * .12));
          /* Lights stretch down towards you on rough water. */
          float jitter = h21(gl_FragCoord.xy + fract(t) * 61.) - .5;
          vec3 c = vec3(0.); float s = 0.;
          for (int i = 0; i < 6; i++) {
            float o = (float(i) - 2.5 + jitter) / 3.;
            float w = 1. - abs(o) * .55;
            c += texture2D(uMirror, uv + push * (1. + o * .35) + vec2(0., o * .022)).rgb * w; s += w;
          }
          c /= s;
          float f = .26 + .66 * pow(1. - clamp(v.y, 0., 1.), 3.2);
          float glint = pow(max(0., n.x + n.y), 2.) * 3. * nearby;
          vec3 col = uTint + c * f * (1. + glint) * uGloss;
          if (uWood > 0.) {
            /* Dark oiled walnut. The boards run away from you, and the grain runs along them. */
            float board = floor(p.x * .32 + .5), g = vn(vec2(p.x * 9. + board * 31., p.y * .55 + board * 7.)), h = vn(vec2(p.x * 42. + board * 3., p.y * 1.7));
            float seam = smoothstep(.0, .012, abs(fract(p.x * .32 + .5) - .5) * -1. + .5);
            vec3 wood = mix(vec3(.020, .012, .009), vec3(.052, .030, .021), g * .75 + h * .25) * (.8 + .4 * h21(vec2(board, 3.))) * mix(.35, 1., seam);
            col = mix(col, wood + c * (.07 + .5 * pow(1. - clamp(v.y, 0., 1.), 4.)) * (.75 + .5 * h) * uGloss, uWood);
          }
          gl_FragColor = vec4(col, 1.);
        }`,
    }));
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.frustumCulled = false;
  }
  size(w: number, h: number) {
    this.rt.setSize(Math.max(2, Math.round(w)), Math.max(2, Math.round(h)));
    (this.mesh.material.uniforms.uPx.value as Vector2).set(1 / w, 1 / h);
  }
  /** Draws the world again from under the water, cut off at the surface. */
  reflect(renderer: WebGLRenderer, scene: World, camera: PerspectiveCamera) {
    const eye = this.eye;
    const e = camera.matrixWorld.elements;
    const pos = new Vector3(e[12], -e[13], e[14]);
    const fwd = new Vector3(-e[8], e[9], -e[10]);
    const up = new Vector3(e[4], -e[5], e[6]);
    eye.position.copy(pos);
    eye.up.copy(up);
    eye.lookAt(pos.clone().add(fwd));
    eye.updateMatrixWorld();
    eye.near = camera.near;
    eye.far = camera.far;
    eye.projectionMatrix.copy(camera.projectionMatrix);
    /* Seen from below, left and right have swapped, so the sideways shift swaps too. */
    eye.projectionMatrix.elements[8] *= -1;
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    this.matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    const plane = new Plane(new Vector3(0, 1, 0), 0.02).applyMatrix4(eye.matrixWorldInverse);
    const c = new Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const P = eye.projectionMatrix.elements;
    const q = new Vector4((Math.sign(c.x) + P[8]) / P[0], (Math.sign(c.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]);
    c.multiplyScalar(2 / c.dot(q));
    P[2] = c.x; P[6] = c.y; P[10] = c.z + 1; P[14] = c.w;
    this.mesh.visible = false;
    renderer.setRenderTarget(this.rt);
    renderer.clear();
    renderer.render(scene, eye);
    this.mesh.visible = true;
  }
  dispose() { this.rt.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

/** Rain with its own clock, so it can fall, slow to beads, or hang still. */
export class Rain {
  mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private fall = 0;
  constructor(count: number) {
    const g = new InstancedBufferGeometry();
    const q = new PlaneGeometry(1, 1);
    g.index = q.index;
    g.setAttribute("position", q.getAttribute("position"));
    const r = new Float32Array(count * 4);
    for (let i = 0; i < r.length; i++) r[i] = Math.random();
    g.setAttribute("aR", new InstancedBufferAttribute(r, 4));
    g.instanceCount = count;
    this.mesh = new Mesh(g, new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
      uniforms: { uFall: { value: 0 }, uLen: { value: 1 }, uGain: { value: 1 }, uBox: { value: new Vector3(14, 9, 14) } },
      vertexShader: /* glsl */ `
        attribute vec4 aR; uniform float uFall, uLen; uniform vec3 uBox; varying vec2 vQ; varying float vA, vBead;
        void main(){
          vec3 p = aR.xyz * uBox; p.y -= uFall * (.8 + aR.w * .4); p.x += uFall * .06;
          vec3 c = vec3(cameraPosition.x, max(cameraPosition.y, uBox.y * .5 - .2), cameraPosition.z);
          p = mod(p - c + uBox * .5, uBox) - uBox * .5 + c;
          vec3 dir = normalize(vec3(-.06, 1., 0.)), to = cameraPosition - p; float d = length(to);
          vec3 side = normalize(cross(dir, to));
          vBead = 1. - smoothstep(.02, .16, uLen);
          float w = mix(.0032, .017 * (.5 + aR.w), vBead), l = max(uLen * (.7 + aR.w * .6), w);
          vec3 w3 = p + side * position.x * w * 2. + (vBead > .5 ? normalize(cross(to, side)) : dir) * position.y * l * 2. * mix(.5, 1., vBead);
          vQ = position.xy * 2.; vA = smoothstep(.35, 1.4, d) * smoothstep(7.5, 4., d) * step(0., p.y);
          gl_Position = projectionMatrix * viewMatrix * vec4(w3, 1.);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uGain; varying vec2 vQ; varying float vA, vBead;
        void main(){
          /* Streaks thinner than a pixel are read outside their own edges, where this would go below zero. */
          float r = length(vQ);
          float streak = max(0., 1. - vQ.x * vQ.x) * max(0., 1. - vQ.y * vQ.y) * .2;
          float edge = smoothstep(1., .86, r);
          float bead = edge * (smoothstep(.45, 1., r) * (.35 + .65 * smoothstep(-.6, .9, vQ.x - vQ.y)) * .8 + smoothstep(.3, .0, length(vQ - vec2(-.35, .4))) * 2.2 + .02);
          vec3 c = mix(vec3(1., .8, .56) * streak, vec3(1., .72, .42) * bead, vBead);
          gl_FragColor = vec4(c * vA * uGain, 1.);
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
  }
  step(dt: number, speed: number, left: number) {
    this.fall = (this.fall + dt * speed * 9) % 9000;
    const u = this.mesh.material.uniforms;
    u.uFall.value = this.fall;
    u.uLen.value = speed * 0.2;
    u.uGain.value = Math.min(1, 0.35 + speed) + (speed < 0.2 ? 0.3 : 0);
    u.uGain.value *= left;
  }
}

/** A soft pool of light on the air behind something. */
export function haze(colour: string, size: number) {
  const m = new Mesh(new PlaneGeometry(size, size), new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uC: { value: new Color(colour) }, uP: { value: 1 } },
    vertexShader: "varying vec2 v; void main(){ v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: "varying vec2 v; uniform vec3 uC; uniform float uP; void main(){ float r = max(0., 1. - length(v)); gl_FragColor = vec4(uC * uP * r * r * r, 1.); }",
  }));
  m.renderOrder = -5;
  return m;
}

export const holder = () => new Group();
export { SphereGeometry };
