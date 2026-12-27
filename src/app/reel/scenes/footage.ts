import { BoxGeometry, Color, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, Vector4 } from "three";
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

export type Slab = Group & { face: ShaderMaterial };
/**
 * One shot, as a slab that stands on its bottom edge. `sheet` and `cell` are
 * where its last frame is kept, for when the video has moved on. `uDone` is 0
 * for the raw footage and 1 for the finished shot.
 */
export function slab(kit: Kit, w: number, h: number, sheet: string, cell: [number, number, number, number], thick = 0.16): Slab {
  const group = new Group() as Slab;
  const body = new Mesh(new BoxGeometry(w + thick * 0.5, h + thick * 0.5, thick), new MeshStandardMaterial({ color: "#0b0b0c", metalness: 0.85, roughness: 0.3 }));
  body.position.set(0, h / 2, -thick / 2 - 0.004);
  const face = new Mesh(new PlaneGeometry(w, h), new ShaderMaterial({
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
  face.position.y = h / 2;
  group.add(body, face);
  group.face = face.material;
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
        float rim = max(smoothstep(1. - .005 - px.x, 1. - .005, e.x), smoothstep(1. - .009 - px.y, 1. - .009, e.y));
        gl_FragColor = vec4(mix(a * mix(1., 1.5, uKey), uC * .8, rim * (1. - on)), max(on, rim * .6) * uA);
      }`,
  }));
  m.renderOrder = 4 + n;
  return m;
};

/**
 * The rain, once it has stopped. Every drop has the whole picture in it upside
 * down, the way a real one does, until it finds its place and is only its own
 * piece. `uGo` runs from hanging in the air to one flat picture.
 */
export function drops(kit: Kit, w: number, h: number, small: boolean) {
  const nx = small ? 64 : 96, ny = (nx * 9) / 16, n = nx * ny, g = new InstancedBufferGeometry(), q = new PlaneGeometry(2, 2);
  g.index = q.index;
  g.setAttribute("position", q.getAttribute("position"));
  const cell = new Float32Array(n * 2), rnd = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { cell[i * 2] = i % nx; cell[i * 2 + 1] = Math.floor(i / nx); }
  for (let i = 0; i < rnd.length; i++) rnd[i] = Math.random();
  g.setAttribute("aCell", new InstancedBufferAttribute(cell, 2));
  g.setAttribute("aR", new InstancedBufferAttribute(rnd, 4));
  g.instanceCount = n;
  const m = new Mesh(g, new ShaderMaterial({
    transparent: true,
    uniforms: { uTex: { value: kit.textures.making }, uGo: { value: 0 }, uIn: { value: 0 }, uNow: { value: 0 }, uPush: { value: 0 }, uGrid: { value: new Vector4(nx, ny, w, h) } },
    vertexShader: /* glsl */ `
      attribute vec2 aCell; attribute vec4 aR; uniform float uGo, uIn, uNow, uPush; uniform vec4 uGrid;
      varying vec2 vQ, vC; varying float vE, vA, vS;
      void main(){
        vec2 u = (aCell + .5) / uGrid.xy;
        vec3 home = vec3((u - .5) * uGrid.zw, 0.);
        /* Where it was falling. More of them near the middle, and none too close to the lens. */
        vec3 air = vec3((aR.x - .5) * 13., aR.y * 6.6 - 2.5, mix(-7.5, 2.4, aR.z));
        air.y += sin(uNow * .7 + aR.w * 30.) * .02;
        /* The speaker's next beat reaches it as a ring. */
        air += normalize(vec3(air.xy, .001)) * uPush * exp(-pow(length(air.xy) - uPush * 6., 2.) * .6) * .5;
        float late = length((u - .5) * vec2(1.3, 1.)) * .75 + aR.w * .25, e = clamp(uGo * 1.7 - late * .9, 0., 1.);
        e = e * e * (3. - 2. * e);
        /* In along a curve, so the whole cloud turns as it closes. */
        float a = (1. - e) * (1. - e) * e * 5.; vec3 p = mix(air, home, e);
        p.xy = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xy; p.z += sin(e * 3.1416) * (1.2 + aR.x * 1.6);
        vec2 half2 = uGrid.zw / uGrid.xy * .5; float r = .028 + .05 * aR.w * aR.w;
        vec2 size = mix(vec2(r) * smoothstep(0., 1., uIn * 1.6 - aR.x * .6), half2 * 1.08, smoothstep(.35, 1., e));
        vec4 at = modelViewMatrix * vec4(p, 1.);
        vA = smoothstep(.9, 2.2, -at.z); vE = e; vS = aR.w; vC = aCell; vQ = position.xy;
        at.xy += position.xy * size;
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: /* glsl */ `
      ${HALVES} uniform vec4 uGrid; varying vec2 vQ, vC; varying float vE, vA, vS;
      void main(){
        float sq = smoothstep(.72, 1., vE), r = length(vQ), d = mix(r, max(abs(vQ.x), abs(vQ.y)), sq);
        if (d > 1.) discard;
        float own = smoothstep(.45, .95, vE);
        vec3 whole = done(.5 - vQ * .5 * (.7 + .3 * r * r)), piece = done((vC + .5 + vQ * .54) / uGrid.xy);
        vec3 c = mix(whole * 1.1 * smoothstep(1.02, .55, r), piece, own);
        float glint = smoothstep(.34, .1, length(vQ - vec2(-.36, .42))) * 2.4 + smoothstep(.62, .96, r) * smoothstep(-.4, .9, vQ.x - vQ.y) * .9;
        c += vec3(1., .74, .44) * glint * (1. - sq) * (1. - own * .7);
        float a = mix(smoothstep(1., .88, r), 1., sq) * vA;
        gl_FragColor = vec4(c, a);
      }`,
  }));
  m.frustumCulled = false;
  m.renderOrder = 6;
  return m;
}
