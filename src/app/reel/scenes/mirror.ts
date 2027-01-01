import { Group, Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3, Vector4 } from "three";
import type { Kit } from "../kit";
import { VIDEO, type Cell } from "./footage";
import { H, W, WAVES, rings, type Splash } from "./pool";

/** How far in front of the picture the drops land. */
export const FRONT = 1.1;
const NEAR = 20, SIDE = 11, BEHIND = 3;

/** What stands on the water, what is under it, and how far each has opened from where the drop landed. */
export type Shown = { up: Cell; down: Cell; was: Cell; open: number; turned: number; swap: number; lap: number };

/**
 * A raw shot stands on still black water, and the finished one is what the
 * water shows. It is a real picture down there too, so the camera can go
 * through the surface and find it the right way up.
 */
export function mirror(kit: Kit, at: [number, number, number]) {
  const group = new Group(), ring = rings(), shared = { uTex: { value: kit.textures.making }, uOpen: { value: 0 }, uGain: { value: 1 } };
  group.position.set(at[0], 0, at[2] - FRONT);

  const screen = (under: boolean) => {
    const m = new Mesh(new PlaneGeometry(W, H), new ShaderMaterial({
      side: 2, uniforms: { ...shared, uCell: { value: new Vector4() }, uSwap: { value: 0 } },
      vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: /* glsl */ `
        ${VIDEO} uniform vec4 uCell; uniform float uOpen, uGain, uSwap; varying vec2 v;
        void main(){
          /* It opens in a circle, and the water cuts the circle in half. */
          vec2 p = vec2((v.x - .5) * ${W.toFixed(2)}, v.y * ${H.toFixed(2)}); float x = length(p) - uOpen + sin(atan(p.y, p.x) * 9.) * .02;
          if (x > 0.) discard;
          vec3 c = shot(uCell, v); if (uSwap > 0.) c = mix(c, shot(uCell, vec2(1. - v.x, v.y)), uSwap);
          c += (c + vec3(.5, .4, .28)) * exp(x * 14.) * step(uOpen, 6.4) * 1.2;
          gl_FragColor = vec4(c * uGain, 1.);
        }`,
    }));
    m.position.y = under ? -H / 2 : H / 2;
    m.scale.y = under ? -1 : 1;
    group.add(m);
    return m;
  };
  const up = screen(false), down = screen(true);

  /* Fine around the splash, and long enough to go on behind the camera. */
  const g = new PlaneGeometry(2, 2, kit.small ? 220 : 320, kit.small ? 160 : 260), xz = g.getAttribute("position");
  const near = (x: number, most: number) => Math.sign(x) * Math.pow(Math.abs(x), 1.8) * most;
  for (let i = 0; i < xz.count; i++) { const y = xz.getY(i); xz.setXY(i, near(xz.getX(i), SIDE), near(y, y > 0 ? BEHIND + FRONT : NEAR - FRONT) - FRONT); }
  g.rotateX(-Math.PI / 2);
  const water = new Mesh(g, new ShaderMaterial({
    side: 2,
    uniforms: { ...shared, ...ring.uniforms, uUp: { value: new Vector4() }, uDown: { value: new Vector4() }, uWas: { value: new Vector4() }, uTurned: { value: 0 }, uLap: { value: 0 }, uT: { value: 0 }, uAt: { value: new Vector3() }, uWide: { value: new Vector2(SIDE, NEAR) } },
    vertexShader: /* glsl */ `
      ${WAVES} varying vec3 vL, vW;
      void main(){ vL = position; vec2 p = position.xz - vec2(0., ${FRONT.toFixed(2)}); vec4 w = modelMatrix * vec4(position.x, waves(p).z, position.z, 1.); vW = w.xyz; vL.y = w.y; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      ${VIDEO} ${WAVES} uniform vec4 uUp, uDown, uWas; uniform vec3 uAt; uniform vec2 uWide; uniform float uOpen, uTurned, uT, uGain, uLap; varying vec3 vL, vW;
      vec3 picture(vec4 c, vec2 q){
        vec2 past = max(abs(q - .5) - .5, 0.); float far = length(past * vec2(${(W / H).toFixed(4)}, 1.));
        if (far <= 0.) return shot(c, q);
        /* Only its light, off the ends of it. */
        return (shot(c, vec2(.2, .4)) + shot(c, vec2(.5, .6)) + shot(c, vec2(.8, .4))) * .02 * exp(-far * 5.);
      }
      void main(){
        vec2 p = vL.xz - vec2(0., ${FRONT.toFixed(2)}); vec3 s = waves(p), eye = cameraPosition - uAt, v = normalize(eye - vL); float side = eye.y > 0. ? 1. : -1., d = length(eye - vL);
        /* Never quite still, and calmer far away, where a small slope moves the picture a long way. */
        vec2 lap = vec2(sin(p.x * 2.1 + p.y * 1.3 + uT * 1.1) + sin(p.x * 5.3 - p.y * 3.1 - uT * 1.7) * .5, sin(p.y * 3.3 - p.x * .9 + uT * 1.3) + sin(p.y * 7.1 + p.x * 2.3 + uT * 2.1) * .5) * uLap;
        /* The picture in it has to stay a picture, so only the front of a ring really bends it. */
        vec2 tilt = s.xy / (1. + length(s.xy) * 3.) * .09 * (1. + 4. * smoothstep(.08, .5, length(s.xy))) + lap;
        vec3 n = normalize(vec3(-tilt.x, 1., -tilt.y)) * side, r = reflect(-v, n);
        r.y = side * max(abs(r.y), .002);
        vec3 c = vec3(0.);
        if (r.z < -1e-3 && vL.z > 0.) {
          vec3 hit = vL + r * (-vL.z / r.z); vec2 q = vec2(hit.x / ${W.toFixed(2)} + .5, abs(hit.y) / ${H.toFixed(2)});
          float l = length(vec2(hit.x, hit.y)) - uOpen, on = q.x > 0. && q.x < 1. && q.y < 1. ? smoothstep(.03, -.03, l) : smoothstep(2., -2., l);
          vec4 cell = side > 0. ? uWas : uUp; c = picture(cell, q);
          if (side > 0. && uTurned > 0.) {
            /* The second drop's ring takes the finished shot across the water with it. */
            float x = length(p) * mix(1., .72, step(0., p.y)) + sin(atan(p.y, p.x) * 7.) * .05 - uTurned, over = smoothstep(.1, -.1, x);
            c = mix(c, picture(uDown, q), over); c += (c + vec3(.6, .5, .35)) * exp(-abs(x) * 5.) * .8 * smoothstep(9., 5., uTurned);
          }
          c *= on;
        }
        c *= 1. + clamp(s.z * 3., -.4, .9);
        vec3 lamp = vec3(1., .68, .36) * pow(max(0., dot(r, normalize(vec3(-.86, .34 * side, -.32)))), 26.) * 5. + vec3(.6, .74, 1.) * pow(max(0., dot(r, normalize(vec3(.88, .4 * side, -.2)))), 34.) * 4.;
        c += lamp * .16 * smoothstep(.03, .25, length(s.xy)) * exp(-dot(p, p) * .06);
        c *= .94 * uGain * (1. - smoothstep(.7, 1., max(abs(vL.x) / uWide.x, vL.z / uWide.y)));
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  water.frustumCulled = false;
  water.renderOrder = -1;
  group.add(water);
  water.material.uniforms.uAt.value.copy(group.position);

  return Object.assign(group, {
    set(all: Splash[], t: number, eyeY: number, shown: Shown, gain: number) {
      const u = water.material.uniforms;
      ring.set(all);
      shared.uOpen.value = shown.open;
      shared.uGain.value = gain;
      up.material.uniforms.uCell.value.set(...shown.up);
      down.material.uniforms.uCell.value.set(...shown.down);
      down.material.uniforms.uSwap.value = shown.swap;
      u.uUp.value.set(...shown.up);
      u.uDown.value.set(...shown.down);
      u.uWas.value.set(...shown.was);
      u.uTurned.value = shown.turned;
      u.uLap.value = shown.lap;
      u.uT.value = t;
      /* From above, the water itself shows what is under it. */
      down.visible = eyeY < 0.02;
      up.visible = eyeY > -0.02;
    },
  });
}
