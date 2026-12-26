import { Color, Group, Mesh, PlaneGeometry, ShaderMaterial, Vector4 } from "three";
import { beat } from "../cuts";
import { back, hit, into, lerp3, mix, ramp, rise, smooth, speed, type Kit, type Scene } from "../kit";
import { haze } from "../world";
import { sheet } from "./screens";

const W = 3.3, H = W * 2.5;
/** Three passages on the page, as top and height in page fractions. They are what the summary cites. */
const LINES: [number, number][] = [[0.223, 0.105], [0.6, 0.066], [0.777, 0.083]];

/** A very long page, then the short version of it. */
export function summary(kit: Kit): Scene {
  const group = new Group();
  const page = new Mesh(new PlaneGeometry(W, H, 1, 160), new ShaderMaterial({
    side: 2,
    uniforms: { uTex: { value: kit.textures.page }, uFold: { value: 0 }, uMark: { value: 0 }, uC: { value: new Color("#ffae3d") }, uLines: { value: LINES.map(([y, h]) => new Vector4(y, h, 0, 0)) } },
    vertexShader: /* glsl */ `
      uniform float uFold; varying vec2 v; varying float vShade;
      void main(){
        v = uv; float H = ${H.toFixed(3)}, n = 12.;
        /* Folds like a concertina and drops into the water. */
        float a = uFold * 1.46, y = uv.y * n, f = fract(y), z = abs(f - .5) * 2.;
        vec3 p = position; float up = (floor(y) + f) / n * H * cos(a);
        p.y = up - H * .5; p.z = (z - .5) * H / n * sin(a) * .9 + sin(uv.y * 2.6) * .28 * (1. - uFold);
        vShade = mix(1., mix(.45, 1.05, step(.5, f)), smoothstep(0., .25, uFold));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex; uniform float uMark; uniform vec3 uC; uniform vec4 uLines[3]; varying vec2 v; varying float vShade;
      void main(){
        vec3 c = texture2D(uTex, v).rgb * .8 * vec3(1., .965, .9);
        float y = 1. - v.y;
        for (int i = 0; i < 3; i++) {
          float on = clamp(uMark * 3. - float(i), 0., 1.);
          float row = (y - uLines[i].x) / uLines[i].y;
          float in1 = step(0., row) * step(row, 1.) * step(.045, v.x) * step(v.x, .955);
          float sweep = step(v.x, on * 1.05);
          c = mix(c, c * uC * 1.25, in1 * sweep * .95);
        }
        gl_FragColor = vec4(c * vShade * (gl_FrontFacing ? 1. : .5), 1.);
      }`,
  }));
  const card = new Mesh(new PlaneGeometry(2.35, 2.35 * (1283 / 640)), sheet(kit.textures.panel, 1.25));
  const short = kit.letters("tl;dr", 3);
  const glow = haze("#ffd9a0", 14);
  glow.position.set(0, 3, -5);
  group.add(page, card, short, glow);

  return {
    group,
    shots: [
      { k: 49, view: (u, s, tall) => { const r = speed(u, 0.35); return { pos: lerp3([0.5, 7.4, 2.7], [1.5, 1.2, 5.4], r), look: lerp3([-0.1, 7.0, 0], [0, 3.4, 0], r), fov: tall ? 40 : 44, roll: mix(0.14, 0, r) }; } },
      { k: 51, view: (u, s, tall) => { const r = speed(u, 0.4); return { pos: lerp3([-2.6, 1.0, 8.9], [-1.0, 1.7, 9.6], r), look: [tall ? 0.6 : 0.9, 3.75, 0], fov: tall ? 48 : 46, roll: mix(-0.05, 0, r) }; } },
      { k: 53, view: (u, s, tall) => { const r = speed(u, 0.4); return { pos: lerp3([2.4, 1.1, 8.6], [0.6, 1.8, 8.6], r), look: [tall ? 0 : 0.25, tall ? 2.3 : 2.1, 0], fov: tall ? 38 : 36, roll: mix(0.05, 0, r) }; } },
    ],
    at(t, fx, now, tall) {
      const fold = smooth(ramp(t, beat(52.55), beat(53.25)));
      page.material.uniforms.uFold.value = fold;
      page.material.uniforms.uMark.value = ramp(t, beat(51), beat(52.5));
      page.visible = fold < 1;
      page.position.set(0, H / 2 + 0.12, 0);
      page.rotation.y = -0.16;
      const s = t - beat(53);
      const up = back(ramp(s, -0.05, 0.6), 1);
      card.visible = s > -0.05;
      card.position.set(tall ? 0 : 2.55, mix(-2.6, tall ? 2.75 : 2.62, up) + Math.sin(now * 0.9) * 0.02, 0.6);
      card.rotation.y = tall ? 0 : -0.24;
      short.scale.setScalar(tall ? 2 : 3);
      short.position.set(tall ? 0 : -1.75, 0.05, tall ? 1.7 : 0.2);
      rise(short, s - 0.1, beat(57) - beat(53) - 0.4);
      fx.flash = hit(t, 49, 12) * 0.9 + hit(t, 51, 16) * 0.25 + hit(t, 53, 14) * 0.4;
      fx.split = hit(t, 49, 5) + hit(t, 53, 5);
      fx.zoom = hit(t, 53, 7) * 0.12;
      fx.dark = into(ramp(t, beat(56.4), beat(57)), 2);
      fx.sky = 0.7;
      fx.bloom = 0.32;
      fx.env = 0.95;
      fx.turn = 0.6 + (t - beat(49)) * 0.2;
      fx.rays = hit(t, 53.6, 1.8) * 0.5;
      fx.raysAt.set(-1.7, 1.5, -0.9);
      fx.rings.push({ x: 0, z: 0, age: t - beat(53), power: 1.3 });
      glow.material.uniforms.uP.value = 0.07;
    },
  };
}
