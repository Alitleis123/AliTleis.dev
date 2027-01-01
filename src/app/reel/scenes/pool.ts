import { Mesh, PlaneGeometry, ShaderMaterial, Vector3, Vector4 } from "three";
import type { Kit } from "../kit";
import { VIDEO, type Cell } from "./footage";

/** How big a shot is on the water. */
export const W = 5.6, H = 3.15;
/** How far a ring has got, `a` beats after the drop landed. */
export const reach = (a: number) => 4.6 * Math.pow(Math.max(0, a), 0.72);
/** A drop on the water: where, how many beats ago, how hard, and the shot that was in it. */
export type Splash = { x: number; z: number; age: number; power: number; cell: Cell };
const MOST = 6, LONG = 2.6;

/** The rings are real waves, so the picture bends as one goes under it. This gives the slope both ways and the height. */
export const WAVES = /* glsl */ `
  uniform vec4 uRing[${MOST}]; uniform int uN;
  vec3 waves(vec2 p){
    vec3 s = vec3(0.);
    for (int i = 0; i < ${MOST}; i++) {
      if (i >= uN) break;
      vec4 r = uRing[i]; if (r.z > 2.2) continue; vec2 d = p - r.xy; float l = length(d) + 1e-4, a = r.z, up = 0., tilt = 0., turn = atan(d.y, d.x);
      /* The first wall of water, and two lower ones after it. */
      for (int j = 0; j < 3; j++) {
        float late = float(j) * .16, b = a - late; if (b <= 0.) continue;
        float f = 4.6 * pow(b, .72) * (1. - .16 * float(j)), w = .075 + .2 * b, x = (l - f) / w; if (abs(x) > 3.) continue;
        float crown = 1. + exp(-b * 5.) * (.34 * sin(turn * 6. + r.x * 20.) + .24 * sin(turn * 11. - r.y * 17.));
        float tall = r.w * (.46 * exp(-b * 7.) * crown + .085 * exp(-b * 1.5)) * smoothstep(0., .04, b) * (1. - .3 * float(j)), e = tall * exp(-x * x), k = 2.3;
        up += e * cos(x * k); tilt += e * (-2. * x * cos(x * k) - k * sin(x * k)) / w;
      }
      /* It dips where the drop went in, then a thin column comes back up. */
      float wide = a < .2 ? .16 : .085, j = r.w * (a < .2 ? -.24 * sin(a / .2 * 3.1416) : .78 * pow(max(0., sin(min(1., (a - .2) / .8) * 3.1416)), 1.4)), g = j * exp(-l * l / (wide * wide));
      up += g; tilt += g * -2. * l / (wide * wide);
      s += vec3(d / l * tilt, up);
    }
    return s;
  }`;

/** The rings that are on the water now, for a shader with WAVES in it. */
export function rings() {
  const list = Array.from({ length: MOST }, () => new Vector4()), uniforms = { uRing: { value: list }, uN: { value: 0 } };
  return { uniforms, set(all: Splash[]) { const live = all.slice(-MOST); live.forEach((s, i) => list[i].set(s.x, s.z, s.age, s.power)); uniforms.uN.value = live.length; } };
}

/**
 * Still black water, seen from close above. Wherever a drop lands, the shot that
 * was in it opens up under its ring and takes the place of the one before.
 */
export function pool(kit: Kit, at: [number, number, number]) {
  const small = kit.small, g = new PlaneGeometry(W * 2.6, H * 3, small ? 240 : 340, small ? 150 : 220), xz = g.getAttribute("position");
  /* Most of the points are near the middle, where the splashes are. */
  for (let i = 0; i < xz.count; i++) { const near = (x: number, most: number) => Math.sign(x) * Math.pow(Math.abs(x) / most, 1.7) * most; xz.setXY(i, near(xz.getX(i), W * 1.3), near(xz.getY(i), H * 1.5)); }
  g.rotateX(-Math.PI / 2);
  const rings = Array.from({ length: MOST }, () => new Vector4()), cells = Array.from({ length: MOST + 1 }, () => new Vector4());
  const mesh = new Mesh(g, new ShaderMaterial({
    uniforms: { uTex: { value: kit.textures.making }, uRing: { value: rings }, uCell: { value: cells }, uN: { value: 0 }, uT: { value: 0 }, uAt: { value: new Vector3(...at) }, uFlat: { value: 0 }, uGain: { value: 1 } },
    vertexShader: /* glsl */ `
      ${WAVES} varying vec2 vP; varying vec3 vW;
      void main(){ vP = position.xz; vec4 w = modelMatrix * vec4(position.x, waves(vP).z, position.z, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      ${VIDEO} ${WAVES} uniform vec4 uCell[${MOST + 1}]; uniform float uT, uFlat, uGain; varying vec2 vP; varying vec3 vW;
      vec3 under(int i, vec2 q){
        vec4 c = uCell[i]; if (c.z <= 0.) return vec3(0.);
        vec2 past = max(abs(q - .5) - .5, 0.); float far = max(past.x, past.y);
        if (far <= 0.) return shot(c, q);
        /* Read in a few places, so it is a soft light and not the last row of the picture pulled out long. */
        vec3 s = vec3(0.); vec2 e = clamp(q, .12, .88);
        for (int j = 0; j < 9; j++) s += shot(c, e + (vec2(mod(float(j), 3.), floor(float(j) / 3.)) - 1.) * (.09 + far * .2)) / 9.;
        return mix(shot(c, clamp(q, .004, .996)), s, smoothstep(0., .02, far));
      }
      void main(){
        vec3 s = waves(vP);
        /* It is never quite still. */
        s.xy += vec2(sin(vP.x * 3.1 + vP.y * 2.3 + uT * 1.3) + sin(vP.x * 7.3 - vP.y * 5.1 - uT * 1.9) * .5, sin(vP.y * 4.3 - vP.x * 1.7 + uT * 1.1) + sin(vP.y * 8.1 + vP.x * 6.3 + uT * 2.3) * .5) * .011 * (1. - uFlat);
        vec2 lean = s.xy / (1. + length(s.xy)), q = vec2(vP.x / ${W.toFixed(2)} + .5, .5 - vP.y / ${H.toFixed(2)}) + vec2(lean.x * .045, -lean.y * .08);
        vec3 c = under(0, q), line = vec3(0.);
        for (int i = 0; i < ${MOST}; i++) {
          if (i >= uN) break;
          vec4 r = uRing[i]; vec2 d = vP - r.xy; float l = length(d), f = 4.6 * pow(max(r.z, 0.), .72), turn = atan(d.y, d.x);
          float x = l + (sin(turn * 5. + r.x * 9.) + sin(turn * 11. - r.z * 3.)) * .012 * min(1., f) - f, on = smoothstep(.035, -.035, x);
          if (on > 0. || x < .3) { vec3 here = under(i + 1, q); c = mix(c, here, on); line += (here * .9 + .1 * vec3(1., .75, .45)) * (exp(-abs(x) * 16.) * exp(-r.z * 2.6) + exp(-l * 4.) * exp(-r.z * 9.)) * r.w; }
        }
        /* The picture ends in a soft wet edge, and past it there is only its light on the water. */
        vec2 past = (abs(q - .5) - .5) * vec2(1.778, 1.); float edge = max(past.x, past.y);
        float over = smoothstep(.012, -.03, edge) + .26 * exp(-length(max(past, 0.)) * 4.5) * smoothstep(-.03, .012, edge);
        c = (c * (1. + clamp(s.z * 4., -.45, 1.1)) + line * 1.1) * uGain * mix(over, 1., uFlat);
        vec3 n = normalize(vec3(-s.x, 1., -s.y)), v = normalize(cameraPosition - vW), r = reflect(-v, n);
        float f = .025 + .975 * pow(1. - max(0., dot(n, v)), 5.);
        /* Two long lights, low down on either side, that only a slope can catch. */
        vec3 lamp = vec3(1., .68, .36) * pow(max(0., dot(r, normalize(vec3(-.86, .34, -.32)))), 26.) * 5. + vec3(.6, .74, 1.) * pow(max(0., dot(r, normalize(vec3(.88, .4, -.2)))), 34.) * 4.;
        c += lamp * (.09 + f) * smoothstep(.03, .25, length(s.xy)) * exp(-dot(vP, vP) * .06);
        /* It runs out in the dark. */
        c *= 1. - smoothstep(.72, 1., max(abs(vP.x) / ${(W * 1.3).toFixed(2)}, abs(vP.y) / ${(H * 1.5).toFixed(2)}));
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  mesh.position.set(...at);
  mesh.frustumCulled = false;
  return Object.assign(mesh, {
    /** `all` is every drop so far, oldest first. The newest one whose ring has gone right across is what the rest open over. */
    set(all: Splash[], t: number, flat: number, gain: number) {
      const under = all.findLastIndex((s) => s.age >= LONG), live = all.slice(under + 1).slice(-MOST), u = mesh.material.uniforms;
      cells[0].set(...(under >= 0 ? all[under].cell : ([0, 0, 0, 0] as Cell)));
      live.forEach((s, i) => { rings[i].set(s.x, s.z, s.age, s.power); cells[i + 1].set(...s.cell); });
      u.uN.value = live.length;
      u.uT.value = t;
      u.uFlat.value = flat;
      u.uGain.value = gain;
    },
  });
}
