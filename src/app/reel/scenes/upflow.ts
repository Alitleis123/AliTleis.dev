import { Color, Group, Mesh, Object3D, PlaneGeometry, ShaderMaterial, Vector2 } from "three";
import { beat } from "../cuts";
import { back, facing, fit, hit, into, mix, orbit, ramp, rise, sign, smooth, type Kit, type Scene } from "../kit";
import { haze } from "../world";
import { CLIP, STEP, cellOf, clipUniforms, runClip } from "./gallop";

const W = 5.2, H = W * (9 / 16), MID = 2.72;
/** Two drawings from the show, a sixth of a stride apart, and the empty frame between them. */
const CARD = 3.7, PITCH = 4;
/** The lens every chapter uses where one hands its picture to the next. */
export const FIT = 0.36;

const PLAIN = "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }";

/** One drawing. `uP` runs from an empty frame, through pencil lines, to the finished picture. */
const cel = (kit: Kit, i: number) => new Mesh(new PlaneGeometry(CARD, CARD * (9 / 16)), new ShaderMaterial({
  transparent: true, side: 2,
  uniforms: { uTex: { value: kit.textures.gallop }, uAt: { value: new Vector2(...cellOf(i * 2)) }, uP: { value: 0 }, uC: { value: new Color("#ffb04a") }, uNew: { value: i % 2 } },
  vertexShader: PLAIN,
  fragmentShader: /* glsl */ `
    uniform sampler2D uTex; uniform vec2 uAt; uniform float uP, uNew; uniform vec3 uC; varying vec2 v;
    vec3 pic(vec2 q){ return texture2D(uTex, uAt + clamp(q, .002, .998) * vec2(.25, 1. / 6.)).rgb; }
    float lum(vec2 q){ return dot(pic(q), vec3(.35, .5, .15)); }
    void main(){
      vec2 e = vec2(1. / 380., 1. / 214.);
      float gx = lum(v + vec2(e.x, 0.)) - lum(v - vec2(e.x, 0.)), gy = lum(v + vec2(0., e.y)) - lum(v - vec2(0., e.y));
      float line = smoothstep(.035, .2, length(vec2(gx, gy)));
      float wob = sin(v.y * 23.) * .012 + sin(v.y * 61. + 2.) * .006;
      float drawn = smoothstep(0., .02, uP * 2.2 - v.x + wob);
      float filled = smoothstep(0., .1, uP * 2.2 - 1.12 - v.x + wob * 2.);
      vec2 b = abs(v - .5) * 2.; vec2 px = fwidth(v) * 2.;
      float rim = max(smoothstep(1. - .009 - px.x, 1. - .009, b.x), smoothstep(1. - .016 - px.y, 1. - .016, b.y));
      vec3 c = pic(v) * filled + uC * line * drawn * (1. - filled) * 1.7;
      float head = exp(-abs(uP * 2.2 - v.x + wob) * 60.) * step(.001, uP) * step(uP, .5);
      c += uC * (head * 2.5 + rim * mix(.12, 1.1, uNew));
      float a = max(max(filled, line * drawn * .9), max(rim * mix(.6, 1., uNew), max(head, .1 * uNew)));
      gl_FragColor = vec4(c, a);
    }`,
}));

/** A clip that stutters. The plugin draws what is missing, the same clip runs smooth, and then it doubles in size. */
export function upflow(kit: Kit): Scene {
  const group = new Group();
  const clip = clipUniforms(kit);
  const flat = new Mesh(new PlaneGeometry(W, H), new ShaderMaterial({
    side: 2, uniforms: { ...clip, uLow: { value: 0 }, uWipe: { value: 0 }, uC: { value: new Color("#ffb04a") } },
    vertexShader: PLAIN,
    fragmentShader: /* glsl */ `
      ${CLIP} uniform float uLow, uWipe; uniform vec3 uC; varying vec2 v;
      void main(){
        vec2 n = vec2(144., 81.), q = v * n;
        /* Too few pixels, until the line has passed. */
        vec3 c = mix(clip(v), clip((floor(q) + .5) / n), uLow * step(uWipe, v.x));
        c += uC * (exp(-abs(v.x - uWipe) * 260.) * 3.2 + exp(-abs(v.x - uWipe) * 34.) * .35) * step(.001, uWipe) * step(uWipe, .999);
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  const cels = Array.from({ length: 3 }, (_, i) => { const m = cel(kit, i); m.renderOrder = i ? 1 : 2; group.add(m); return m; });
  const choppy = kit.letters("Choppy", 1), smoothly = kit.letters("Smooth", 1), sharp = kit.letters("4K", 1);
  const fills = sign(kit, ["Fills the gap"]);
  const at = new Object3D(), glow = haze("#ff9a3a", 15);
  glow.position.set(0, 2.4, -7);
  group.add(flat, choppy, smoothly, sharp, fills, glow);

  /** The same slow walk past the clip, once in steps and once smooth. */
  const walk = (u: number, tall: boolean) => ({ pos: orbit([0, 0, 0], mix(-24, 20, u), mix(8.6, 8, u), mix(0.75, 1.3, u)), look: [0, tall ? 2.1 : 2.3, 0] as [number, number, number], fov: tall ? 38 : 35, roll: mix(-0.05, 0.03, u) });

  return {
    group,
    held: (t) => (t >= beat(21) && t < beat(25) ? { from: beat(21), step: (beat(1) - beat(0)) * STEP } : undefined),
    jolts: [[27.5, 0.6], [29, 1.3]],
    shots: [
      { k: 21, join: { how: "seam", pre: 0.5, post: 1, roll: -2, zoom: 1.1 }, view: (u, s, tall) => walk(u, tall) },
      { k: 25, join: { how: "move", pre: 0.1, post: 0.9 }, view: (u, s, tall) => ({ pos: [0.25 - u * 0.5, tall ? 2.6 : 1.75, (tall ? 9.6 : 10) - u * 0.35], look: [0, tall ? 3.3 : 2.05, 0], fov: tall ? 38 : 36, roll: 0 }) },
      { k: 29, join: { how: "move", pre: 0.45, post: 0.5, arc: [0, 0.2, 2] }, view: (u, s, tall) => walk(mix(0.08, 0.92, u), tall) },
      /* In on the clip until it is all there is. The next chapter starts on the same picture. */
      { k: 31, join: { how: "move", pre: 0.4, post: 0.6 }, view: (u, s, tall, va) => ({ ...facing(at, W, tall ? 99 : H, FIT, va, tall ? 1.04 : 1.22, [0, tall ? -0.9 : -0.16]), fov: 0, half: FIT, shift: [0, 0] }) },
      { k: 32.35, join: { how: "move", pre: 0.25, post: 0.6 }, view: (u, s, tall, va) => ({ ...facing(at, W, H, FIT, va, 0.9), fov: 0, half: FIT, shift: [0, 0] }) },
    ],
    at(t, fx, now, tall) {
      const spread = back(ramp(t, beat(24.98), beat(25.7)), 0.9), shut = into(ramp(t, beat(28.5), beat(29)), 2.2);
      const apart = spread * (1 - shut);
      runClip(clip, t);
      at.position.set(0, MID, 0);
      at.updateMatrixWorld();
      flat.position.set(0, MID, 0);
      flat.visible = t < beat(25) || t >= beat(29);
      cels.forEach((m, i) => {
        const u = m.material.uniforms, drawn = i === 1;
        m.visible = !flat.visible && (i === 0 || apart > 0.02);
        u.uP.value = drawn ? ramp(t, beat(26.2), beat(27.5)) : 1;
        /* Side by side, or one above the other on a phone. */
        m.position.set(tall ? 0 : (i - 1) * PITCH * apart, mix(MID, tall ? 4.6 + (1 - i) * 2.24 : 2.3, apart) + (drawn ? hit(t, 27.5, 7) * 0.12 : 0), i * -0.03 + (drawn ? 0.02 : 0));
        m.scale.setScalar(mix(W / CARD, 1, apart));
      });
      const u = flat.material.uniforms;
      u.uLow.value = smooth(ramp(t, beat(30.55), beat(31.05)));
      u.uWipe.value = smooth(ramp(t, beat(31.35), beat(32.3)));
      fit(choppy, tall ? 3.3 : 4.3);
      fit(smoothly, tall ? 3.3 : 4.3);
      choppy.position.set(0, 0.05, 1.3);
      smoothly.position.set(0, 0.05, 1.3);
      rise(choppy, t - beat(21.75), beat(24.6) - beat(21.75));
      rise(smoothly, t - beat(29.1), beat(30.45) - beat(29.1), 0.035);
      fills.stand([0, 0, 1.3], [tall ? 3.7 : 6], tall);
      fills.show(t - beat(26), beat(28.45) - beat(26));
      /* Stands up as the line goes by. */
      const up = back(ramp(t, beat(31.5), beat(32.05)), 1.6) * (1 - ramp(t, beat(32.35), beat(32.6)));
      fit(sharp, 1.5);
      sharp.visible = up > 0.01;
      sharp.position.set(-1.7, 1.46, 0.35);
      sharp.rotation.x = (up - 1) * 1.5;
      fx.flash = hit(t, 21, 16) * 0.25 + hit(t, 29, 14) * 0.4 + hit(t, 27.5, 12) * 0.16;
      fx.split = hit(t, 25, 5) * 0.5 + hit(t, 29, 5) * 1.2;
      fx.zoom = hit(t, 29, 8) * 0.16;
      fx.sky = 0.72;
      fx.bloom = 0.4;
      fx.turn = t * 0.25;
      fx.rays = hit(t, 29.2, 1.8) * 0.4;
      fx.raysAt.set(0, 1, 2);
      fx.rings.push({ x: 0, z: 2, age: t - beat(21.75), power: 0.8 }, { x: 0, z: 1.5, age: t - beat(27.5), power: 0.9 }, { x: 0, z: 2, age: t - beat(29), power: 1.4 });
      glow.material.uniforms.uP.value = 0.1;
    },
  };
}
