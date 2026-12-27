import { BoxGeometry, Color, Group, InstancedMesh, Mesh, MeshStandardMaterial, Object3D, PlaneGeometry, ShaderMaterial, SphereGeometry, Vector2, Vector3, Vector4 } from "three";
import type { Kit } from "../kit";

/** The beats the video covers. scripts/make-reel-footage.py cuts it, with the finished edit on top and the raw footage underneath. */
export const FOOTAGE = { from: 8, to: 32 };

const PLAIN = "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }";
/** Both halves of the video. Video comes in as it is stored, and everything else here is in linear light. */
const HALVES = /* glsl */ `
  uniform sampler2D uTex;
  vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
  vec3 done(vec2 q){ q = clamp(q, .002, .998); return lin(texture2D(uTex, vec2(q.x, .5 + q.y * .5)).rgb); }
  vec3 raw(vec2 q){ q = clamp(q, .002, .998); return lin(texture2D(uTex, vec2(q.x, q.y * .5)).rgb); }`;

export type Slab = Group & { face: ShaderMaterial; back: ShaderMaterial };
/**
 * A picture on each side of a thick slab that stands on its bottom edge. `sheet`
 * and `cell` are where its last frame is kept, for when the video has moved on.
 * `uDone` is 0 for the raw footage and 1 for the finished shot.
 */
export function slab(kit: Kit, w: number, h: number, sheet: string, cell: [number, number, number, number], thick: number): Slab {
  const group = new Group() as Slab;
  const body = new Mesh(new BoxGeometry(w + thick * 0.16, h + thick * 0.16, thick), new MeshStandardMaterial({ color: "#0a0a0b", metalness: 0.9, roughness: 0.26, envMapIntensity: 1.3 }));
  body.position.set(0, h / 2, 0);
  const side = () => new Mesh(new PlaneGeometry(w, h), new ShaderMaterial({
    uniforms: { uTex: { value: kit.textures.making }, uStill: { value: kit.textures[sheet] }, uCell: { value: new Vector4(...cell) }, uLive: { value: 1 }, uDone: { value: 1 }, uGain: { value: 1 } },
    vertexShader: PLAIN,
    fragmentShader: /* glsl */ `
      ${HALVES} uniform sampler2D uStill; uniform vec4 uCell; uniform float uLive, uDone, uGain; varying vec2 v;
      void main(){
        vec3 c = uLive > .5 ? done(v) : texture2D(uStill, uCell.xy + clamp(v, .002, .998) * uCell.zw).rgb;
        /* Untouched footage sits back a little. */
        if (uDone < 1.) c = mix(raw(v) * .8, c, uDone);
        gl_FragColor = vec4(c * uGain, 1.);
      }`,
  }));
  const face = side(), back = side();
  face.position.set(0, h / 2, thick / 2 + 0.004);
  back.position.set(0, h / 2, -thick / 2 - 0.004);
  back.rotation.y = Math.PI;
  group.add(body, face, back);
  group.face = face.material;
  group.back = back.material;
  return group;
}

/**
 * What he added to a shot, lifted off it. The finished frame minus the raw one,
 * on two sheets: 0 is the light he put on it, and 1 is the part it is named
 * after. `uShot` is 1 for the green in the eyes, 2 for the word and 3 for the
 * second scene inside the first.
 */
export const layer = (kit: Kit, w: number, h: number, n: number) => {
  const m = new Mesh(new PlaneGeometry(w, h), new ShaderMaterial({
    transparent: true, depthWrite: false, side: 2,
    uniforms: { uTex: { value: kit.textures.making }, uShot: { value: 1 }, uKey: { value: n }, uA: { value: 1 }, uC: { value: new Color("#ffb04a") } },
    vertexShader: PLAIN,
    fragmentShader: /* glsl */ `
      ${HALVES} uniform float uShot, uKey, uA; uniform vec3 uC; varying vec2 v;
      float key(vec2 q){
        vec3 a = done(q), b = raw(q);
        if (uShot < 1.5) return max(smoothstep(.03, .16, a.g - max(a.r, a.b * .9)), smoothstep(.12, .3, min(a.r, a.b)) * smoothstep(.075, .055, abs(q.y - .105)) * smoothstep(.13, .1, abs(q.x - .505)));
        if (uShot < 2.5) return smoothstep(.03, .1, max(abs(a.r - b.r), abs(a.b - b.b))) * smoothstep(.36, .32, q.y) * smoothstep(.06, .1, q.y);
        return smoothstep(1.02, .94, length((q - vec2(.5, .39)) / vec2(.245, .47))) * step(.13, q.y);
      }
      void main(){
        vec3 a = done(v); float k = key(v), on = k;
        if (uKey < .5) {
          /* Read in a few places, so it is a soft light and not the edges of things. */
          float l = 0.;
          for (int i = 0; i < 9; i++) { vec2 q = v + (vec2(mod(float(i), 3.), floor(float(i) / 3.)) - 1.) * vec2(.012, .02); l += max(0., dot(done(q) - raw(q), vec3(.33))) / 9.; }
          on = smoothstep(.015, .16, l) * (1. - k) * .8;
          a = a * .7 + uC * l * .9;
        }
        /* The edge of the sheet it is on. */
        vec2 e = abs(v - .5) * 2., px = fwidth(v) * 2.;
        float rim = max(smoothstep(1. - .0025 - px.x, 1. - .0025, e.x), smoothstep(1. - .0045 - px.y, 1. - .0045, e.y));
        gl_FragColor = vec4(mix(a * mix(1., 1.6, uKey), vec3(1., .86, .7) * .5, rim * (1. - on)), max(on, rim * .5) * uA);
      }`,
  }));
  m.renderOrder = 4 + n;
  return m;
};

/** What a drop of water does to whatever is behind it. `n` and the ray are in the world's axes. */
const WATER = /* glsl */ `
  uniform sampler2D uSky; uniform float uPic, uSkyGain;
  vec3 city(vec3 d){
    float up = (d.y / max(.001, length(d.xz)) * 60. + .35) / 37.7, x = atan(d.x, -d.z) / 6.2832 * 4. + 1.47;
    float under = step(up, 0.); up = abs(up);
    return texture2D(uSky, vec2(abs(mod(x, 2.) - 1.), min(up, 1.)), 2.).rgb * uSkyGain * mix(1., .4, under) * smoothstep(1., .8, up);
  }
  /* The light on its skin: the city, one long lamp above and a thin line round the far edge. */
  vec3 skin(vec3 n, vec3 ray, float r){
    float edge = pow(r, 5.); vec3 b = reflect(ray, n);
    float lamp = smoothstep(.10, .03, length((b.xy - vec2(-.5, .72)) * vec2(.55, 1.)));
    return city(b) * (.08 + edge * .9) + vec3(1., .86, .66) * (lamp * 2.4 + pow(max(0., dot(n.xy, vec2(.6, -.8))), 3.) * smoothstep(.8, .97, r) * 1.3);
  }`;
const ROUND = /* glsl */ `
  varying vec3 vN, vW; varying vec4 vP; varying float vFar;
  void main(){
    vec3 at = position;
    #ifdef USE_INSTANCING
      vec4 w = modelMatrix * instanceMatrix * vec4(at, 1.); vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    #else
      vec4 w = modelMatrix * vec4(at, 1.); vN = normalize(mat3(modelMatrix) * normal);
    #endif
    vW = w.xyz; vFar = length(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; vP = gl_Position;
  }`;

/**
 * Rain that has stopped in the air. Every drop turns the world over, the way a
 * real one does, and then has the first shot of the edit in it instead.
 */
export function drops(kit: Kit, small: boolean, keep: (p: Vector3, r: number) => boolean) {
  const n = small ? 70 : 130, m = new InstancedMesh(new SphereGeometry(1, 24, 16), new ShaderMaterial({
    transparent: true, uniforms: { uTex: { value: kit.textures.making }, uSky: { value: kit.textures.sky }, uPic: { value: 0 }, uSkyGain: { value: 1.6 }, uIn: { value: 0 } },
    vertexShader: ROUND,
    fragmentShader: /* glsl */ `
      ${HALVES} ${WATER} uniform float uIn; varying vec3 vN, vW; varying float vFar;
      void main(){
        vec3 ray = normalize(vW - cameraPosition), n = normalize(vN), side = n - ray * dot(n, ray); float r = length(side);
        vec3 through = city(normalize(ray - side * 1.7)) * 1.2, pic = done(.5 - vec2(side.x * .5625, side.y) * (.42 + .1 * r * r)) * .8;
        vec3 c = mix(through, pic, uPic) * smoothstep(1., .72, r) + skin(n, ray, r);
        gl_FragColor = vec4(c * smoothstep(13., 5., vFar), uIn * smoothstep(.5, 1.1, vFar) * smoothstep(1., .97, r));
      }`,
  }), n);
  const o = new Object3D(), p = new Vector3();
  let s = 5;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < n;) {
    const r = 0.035 + 0.13 * Math.pow(rnd(), 2.2);
    p.set((rnd() - 0.5) * 13, 0.3 + rnd() * 6, -3 + rnd() * 9.5);
    if (!keep(p, r)) continue;
    o.position.copy(p);
    o.scale.set(r * (0.94 + rnd() * 0.06), r * (1 + rnd() * 0.12), r);
    o.updateMatrix();
    m.setMatrixAt(i++, o.matrix);
  }
  m.frustumCulled = false;
  m.renderOrder = 5;
  return m;
}

/**
 * The one you go into. `uTurn` runs from the picture upside down, through the
 * moment it is only one colour, to the right way up. `uFlat` is 1 when it is
 * the plain picture, laid over the screen the way the next chapter starts, with
 * `uFit` for how much of it shows.
 */
export function drop(kit: Kit) {
  const m = new Mesh(new SphereGeometry(1, 96, 64), new ShaderMaterial({
    transparent: true, uniforms: { uTex: { value: kit.textures.making }, uSky: { value: kit.textures.sky }, uPic: { value: 0 }, uSkyGain: { value: 1.6 }, uTurn: { value: -1 }, uFlat: { value: 0 }, uFit: { value: new Vector2(1, 1) }, uIn: { value: 0 } },
    vertexShader: ROUND,
    fragmentShader: /* glsl */ `
      ${HALVES} ${WATER} uniform float uTurn, uFlat, uIn; uniform vec2 uFit; varying vec3 vN, vW; varying vec4 vP;
      void main(){
        vec3 ray = normalize(vW - cameraPosition), n = normalize(vN), side = n - ray * dot(n, ray); float r = length(side);
        vec2 lens = .5 + vec2(side.x * .5625, side.y) * uTurn * (.42 + .1 * r * r), plain = .5 + vP.xy / vP.w * .5 * uFit;
        vec3 through = city(normalize(ray - side * 1.7)) * 1.2, pic = done(mix(lens, plain, uFlat));
        vec3 c = mix(through, pic, uPic) * mix(smoothstep(1., .72, r), 1., uFlat) + skin(n, ray, r) * (1. - uFlat);
        gl_FragColor = vec4(c, uIn * mix(smoothstep(1., .985, r), 1., uFlat));
      }`,
  }));
  m.frustumCulled = false;
  m.renderOrder = 7;
  return m;
}
