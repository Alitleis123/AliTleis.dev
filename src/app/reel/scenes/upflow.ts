import { Color, Group, Mesh, Object3D, PlaneGeometry, ShaderMaterial, Vector2 } from "three";
import { beat, beatOf } from "../cuts";
import { back, facing, fit, hit, into, lerp3, mix, orbit, out, ramp, rise, sign, smooth, type Kit, type Scene } from "../kit";
import { haze } from "../world";
import { flip } from "./edits";
import { CLIP, FIT, STEP, cellOf, clipUniforms, closeUp, runClip } from "./gallop";

const W = 5.2, H = W * (9 / 16), MID = 2.72;
/** Two drawings from the show, a sixth of a stride apart, and the empty frame between them. */
const CARD = 3.7, PITCH = 4;
/** Three drawings, each held for three frames, which is how the show was made. */
const HELD = 9;

const PLAIN = "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }";

/** One drawing. `uP` runs from an empty frame, through pencil lines, to the finished picture. */
const cel = (kit: Kit, i: number) => new Mesh(new PlaneGeometry(CARD, CARD * (9 / 16)), new ShaderMaterial({
  transparent: true, side: 2,
  uniforms: { uTex: { value: kit.textures.gallop }, uAt: { value: new Vector2(...cellOf(i * 2)) }, uP: { value: 0 }, uC: { value: new Color("#ffb04a") }, uNew: { value: i % 2 }, uGain: { value: 1 } },
  vertexShader: PLAIN,
  fragmentShader: /* glsl */ `
    uniform sampler2D uTex; uniform vec2 uAt; uniform float uP, uNew, uGain; uniform vec3 uC; varying vec2 v;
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
      gl_FragColor = vec4(c * uGain, a);
    }`,
}));

/** A clip pulled apart into its frames. Most are the same drawing again. The plugin draws what is missing, the clip runs smooth, and then it doubles in size. */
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
        vec3 c = uLow > 0. ? mix(clip(v), clip((floor(q) + .5) / n), uLow * step(uWipe, v.x)) : pixels(v);
        c += uC * (exp(-abs(v.x - uWipe) * 260.) * 3.2 + exp(-abs(v.x - uWipe) * 34.) * .35) * step(.001, uWipe) * step(uWipe, .999);
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  const cels = Array.from({ length: 3 }, (_, i) => { const m = cel(kit, i); m.renderOrder = i ? 1 : 2; group.add(m); return m; });
  /* The deck. The first drawing goes to the left of the gap and the second to the right. */
  const deck = Array.from({ length: HELD }, (_, i) => {
    const m = cel(kit, 0);
    m.material.uniforms.uAt.value.set(...cellOf(Math.floor(i / 3) * 4));
    m.material.uniforms.uP.value = 1;
    group.add(m);
    return m;
  });
  const choppy = kit.letters("Choppy", 1), smoothly = kit.letters("Smooth", 1), slow = kit.letters("93 seconds", 1), fast = kit.letters("33 seconds", 1);
  const fills = sign(kit, ["Fills the gap"]);
  const at = new Object3D(), glow = haze("#ff9a3a", 15);
  at.position.set(0, MID, 0);
  at.updateMatrixWorld();
  glow.position.set(0, 2.4, -7);
  group.add(flat, choppy, smoothly, slow, fast, fills, glow);

  return {
    group,
    jolts: [[33, 0.5], [37, 0.5], [39.5, 0.6], [41, 1.3]],
    shots: [
      /* Off the edit's last picture, and round to the side to see that it is a stack of them. */
      { k: 33, view: (u, s, tall, va) => {
        const f = facing(at, W, H, FIT, va, 0.94), r = out(ramp(u, 0.02, 0.42), 2.6), g = smooth(ramp(u, 0.1, 1));
        return { pos: lerp3(f.pos, orbit([0, 0, 0], mix(44, 31, g), tall ? 15 : 11.2, mix(3.6, 3.1, g)), r), look: lerp3(f.look, [0, tall ? 2.4 : 2.3, 0], r), fov: 0, half: mix(FIT, tall ? 0.52 : 0.4, r), roll: Math.sin(r * Math.PI) * 0.06, shift: [0, 0.34 * r] };
      } },
      { k: 37, join: { how: "move", pre: 0.35, post: 0.9 }, view: (u, s, tall) => ({ pos: [0.25 - u * 0.5, tall ? 2.6 : 1.75, (tall ? 9.6 : 10) - u * 0.35], look: [0, tall ? 3.3 : 2.05, 0], fov: tall ? 38 : 36, roll: 0 }) },
      { k: 41, join: { how: "move", pre: 0.45, post: 0.5, arc: [0, 0.2, 2] }, view: (u, s, tall) => ({ pos: orbit([0, 0, 0], mix(-22, 16, u), mix(8.6, 8, u), mix(0.75, 1.3, u)), look: [0, tall ? 2.1 : 2.3, 0], fov: tall ? 38 : 35, roll: mix(-0.05, 0.03, u) }) },
      /* In on the clip until it is all there is, then into its pixels. The next chapter comes back out of them. */
      { k: 42.5, join: { how: "move", pre: 0.4, post: 0.6 }, view: (u, s, tall, va) => {
        const k = beatOf(beat(42.5) + s), e = into(ramp(k, 44.05, 45), 2.4);
        return { ...closeUp(at, W, H, va, e, [0, tall ? -0.3 : -0.16], tall ? 1.04 : 1.12), shift: [0, 0] };
      } },
    ],
    at(t, fx, now, tall) {
      const k = beatOf(t), spread = back(ramp(t, beat(36.98), beat(37.7)), 0.9), shut = into(ramp(t, beat(40.5), beat(41)), 2.2);
      const apart = spread * (1 - shut);
      runClip(clip, t);
      flat.position.set(0, MID, 0);
      flat.visible = t < beat(33.05) || t >= beat(41);
      cels.forEach((m, i) => {
        const u = m.material.uniforms, drawn = i === 1;
        m.visible = !flat.visible && k >= 36.98 && (i === 0 ? k >= 37.65 : apart > 0.02 && (drawn || k >= 37.65));
        u.uP.value = drawn ? ramp(t, beat(38.2), beat(39.5)) : 1;
        /* Side by side, or one above the other on a phone. */
        m.position.set(tall ? 0 : (i - 1) * PITCH * apart, mix(MID, tall ? 4.6 + (1 - i) * 2.24 : 2.3, apart) + (drawn ? hit(t, 39.5, 7) * 0.12 : 0), i * -0.03 + (drawn ? 0.02 : 0));
        m.scale.setScalar(mix(W / CARD, 1, apart));
      });
      /* The deck opens from the one picture, a light runs through it a frame at a time, and it closes into the two drawings that matter. */
      const fan = back(ramp(t, beat(33.1), beat(34.1)), 0.8), lit = Math.floor((k - 34) / STEP + 1e-4), gather = smooth(ramp(t, beat(36.9), beat(37.65)));
      deck.forEach((m, i) => {
        const g = Math.floor(i / 3), n = i - 4, side = g === 0 ? -1 : 1, on = k < 34 ? 1 : i === ((lit % HELD) + HELD) % HELD ? 1.25 : 0.3;
        m.visible = !flat.visible && k < 37.65 && (g < 2 || k < 37.3);
        m.renderOrder = 10 - i;
        const x = n * (tall ? 0.12 : 0.62) + (g - 1) * (tall ? 0.08 : 0.42), z = n * (tall ? -0.72 : -0.9) - (g - 1) * 0.4;
        m.position.set(mix(x * fan, tall ? 0 : side * PITCH, gather), mix(mix(MID, 2.42 + (tall ? 0.5 : 0), fan), tall ? 4.6 - side * 2.24 : 2.3, gather), mix(z * fan - i * 0.002, i * -0.004, gather));
        m.scale.setScalar(mix(mix(W / CARD, tall ? 0.82 : 0.9, fan), 1, gather) * (g === 2 ? 1 - ramp(gather, 0, 0.8) : 1) + 1e-4);
        m.material.uniforms.uGain.value = mix(on, 1, gather);
      });
      const u = flat.material.uniforms;
      u.uLow.value = k < 44 ? smooth(ramp(t, beat(42.45), beat(42.9))) : 0;
      u.uWipe.value = smooth(ramp(t, beat(43.1), beat(43.95)));
      fit(choppy, tall ? 3.0 : 4.3);
      fit(smoothly, tall ? 3.3 : 4.3);
      choppy.position.set(tall ? 3.3 : 2.2, 0.05, tall ? 4.6 : 2.9);
      choppy.rotation.y = 0.62;
      smoothly.position.set(0, 0.05, 1.3);
      rise(choppy, t - beat(34.25), beat(36.6) - beat(34.25));
      rise(smoothly, t - beat(41.1), beat(42.25) - beat(41.1), 0.03);
      fills.stand([0, 0, 1.3], [tall ? 3.7 : 6], tall);
      fills.show(t - beat(38), beat(40.45) - beat(38));
      /* How long the render took before and after. The line does the work in between. */
      [slow, fast].forEach((w) => { fit(w, tall ? 1.15 : 2.1); w.position.set(tall ? 0 : -1.25, tall ? 3.25 : 3.3, 0.3); });
      flip(slow, t - beat(42.5), beat(43.3) - beat(42.5));
      flip(fast, t - beat(43.55), beat(44.3) - beat(43.55));
      fx.flash = hit(t, 41, 14) * 0.4 + hit(t, 39.5, 12) * 0.16;
      fx.split = hit(t, 33, 6) * 0.6 + hit(t, 37, 5) * 0.5 + hit(t, 41, 5) * 1.2;
      fx.zoom = hit(t, 41, 8) * 0.16;
      fx.rain = k > 42.7 ? 0 : 1;
      fx.sky = 0.72;
      fx.bloom = 0.4;
      fx.turn = t * 0.25;
      fx.rays = hit(t, 41.2, 1.8) * 0.4;
      fx.raysAt.set(0, 1, 2);
      fx.rings.push({ x: 0, z: 2, age: t - beat(34.25), power: 0.8 }, { x: 0, z: 1.5, age: t - beat(39.5), power: 0.9 }, { x: 0, z: 2, age: t - beat(41), power: 1.4 });
      glow.material.uniforms.uP.value = 0.1;
    },
  };
}
