import { Color, Group, Mesh, PlaneGeometry, ShaderMaterial, Vector2 } from "three";
import { beat } from "../cuts";
import { back, hit, into, lerp3, mix, out, ramp, rise, smooth, speed, type Kit, type Scene } from "../kit";
import { haze } from "../world";

const N = 12;
const GAP = 1.05;
const W = 3.55, H = 2;
const UP = 1.95;
const place = (i: number) => -i * GAP;

/** A drawing on glass. `uP` runs from nothing, through pencil lines, to the finished frame. */
const cel = (kit: Kit, i: number) => new Mesh(new PlaneGeometry(W, H), new ShaderMaterial({
  transparent: true, side: 2,
  uniforms: { uTex: { value: kit.textures.cels }, uAt: { value: new Vector2((i % 4) / 4, 1 - (Math.floor(i / 4) + 1) / 3) }, uP: { value: i % 2 ? 0 : 1 }, uA: { value: 1 }, uC: { value: new Color("#ffb04a") }, uNew: { value: i % 2 } },
  vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: /* glsl */ `
    uniform sampler2D uTex; uniform vec2 uAt; uniform float uP, uA, uNew; uniform vec3 uC; varying vec2 v;
    vec3 pic(vec2 q){ return texture2D(uTex, uAt + clamp(q, .002, .998) * vec2(.25, 1. / 3.)).rgb; }
    float lum(vec2 q){ return dot(pic(q), vec3(.35, .5, .15)); }
    void main(){
      vec2 e = vec2(1. / 320., 1. / 180.);
      float gx = lum(v + vec2(e.x, 0.)) - lum(v - vec2(e.x, 0.)), gy = lum(v + vec2(0., e.y)) - lum(v - vec2(0., e.y));
      float line = smoothstep(.05, .3, length(vec2(gx, gy)));
      float wob = sin(v.x * 23.) * .012 + sin(v.x * 61. + 2.) * .006;
      float drawn = smoothstep(0., .02, uP * 2.2 - (1. - v.y) + wob);
      float filled = smoothstep(0., .1, uP * 2.2 - 1.12 - (1. - v.y) + wob * 2.);
      vec2 b = abs(v - .5) * 2.; vec2 px = fwidth(v) * 2.;
      float rim = max(smoothstep(1. - .012 - px.x, 1. - .012, b.x), smoothstep(1. - .02 - px.y, 1. - .02, b.y));
      vec3 c = pic(v) * filled * 1.08 + uC * line * drawn * (1. - filled) * 1.5;
      float head = exp(-abs(uP * 2.2 - (1. - v.y) + wob) * 60.) * step(.001, uP) * step(uP, .5);
      c += uC * (head * 2.5 + rim * (.22 + .5 * uNew * (1. - filled * .6)));
      float a = max(max(filled * .97, line * drawn * .9), max(rim * .8, max(head, .05)));
      gl_FragColor = vec4(c, a * uA);
    }`,
}));

/** Held drawings hang in a row with gaps between them, and the plugin draws what is missing. */
export function upflow(kit: Kit): Scene {
  const group = new Group();
  const cels = Array.from({ length: N }, (_, i) => {
    const m = cel(kit, i);
    m.position.set(0, UP, place(i));
    m.renderOrder = N - i;
    group.add(m);
    return m;
  });
  /* 93 seconds, counted down to 33. */
  const count = new Group();
  const digits = [0, 1].map((slot) => Array.from({ length: 10 }, (_, d) => {
    const w = kit.letters(String(d), 2.3);
    w.position.x = slot * 1.08 - 2.0;
    count.add(w);
    return w;
  }));
  const unit = kit.letters("seconds", 1.15);
  unit.position.x = -0.22 + unit.width / 2;
  count.add(unit);
  const glow = haze("#ff7a2a", 16);
  glow.position.set(3, 2, -14);
  group.add(count, glow);
  /** The moment each missing drawing starts. */
  const start = (i: number) => beat(27 + (i - 1) / 2);

  return {
    group,
    shots: [
      { k: 25, view: (u) => { const r = out(u, 3); return { pos: lerp3([0.35, UP, 1.35], [-4.6, 2.35, 3.6], r), look: lerp3([0.35, UP, 0], [0.4, 1.75, -3.4], r), fov: 42, roll: mix(0.2, 0, r) }; } },
      { k: 27, view: (u, s, tall) => { const r = smooth(u); return { pos: lerp3([-4.7, 2.3, 3.4], [-5.0, 1.5, -5.6], r), look: lerp3([0.3, 1.75, -3.2], [0.2, 1.75, -7.2], r), fov: tall ? 46 : 40, roll: mix(-0.02, 0.04, r) }; } },
      { k: 33, view: (u, s, tall) => { const r = speed(u, 0.35); return { pos: lerp3([2.6, 1.0, 9.6], [-0.4, 1.4, 8.6], r), look: [tall ? 0 : 0.35, tall ? 1.9 : 1.7, 0], fov: tall ? 40 : 36, roll: mix(-0.06, 0, r) }; } },
      { k: 36, view: (u, s, tall) => { const r = into(u, 2.4); return { pos: lerp3([-0.4, 1.4, 8.6], [0.3, UP, -0.3 + GAP], r), look: lerp3([tall ? 0 : 0.35, tall ? 1.9 : 1.7, 0], [0.3, UP, -8], r), fov: tall ? 40 : 36, roll: r * 0.3 }; } },
    ],
    at(t, fx, now, tall) {
      const play = t >= beat(33);
      /* The finished row plays like a flip book, twelve drawings a second. */
      const frame = Math.floor(ramp(t, beat(33), beat(33) + 60) * 60 * 12) % N;
      cels.forEach((m, i) => {
        const u = m.material.uniforms;
        u.uP.value = i % 2 ? ramp(t, start(i), start(i) + 0.62) : 1;
        const come = i % 2 ? 1 : back(ramp(t, beat(25) + i * 0.035, beat(25) + 0.4 + i * 0.035), 0.8);
        const jolt = i % 2 ? hit(t, 27 + (i - 1) / 2, 7) * 0.12 : 0;
        if (play) {
          const slot = (i - frame + N) % N;
          m.position.set(tall ? 0 : 1.95, tall ? 2.95 : 2.25, slot * -0.42);
          m.rotation.y = tall ? 0 : -0.3;
          m.scale.setScalar(tall ? 0.95 : 1.15);
          u.uA.value = slot === 0 ? 1 : 0.5 - slot * 0.045;
          m.renderOrder = N - slot;
        } else {
          m.position.set((1 - come) * 7, UP + Math.sin(now * 0.8 + i * 0.7) * 0.02 + jolt, place(i));
          m.rotation.y = 0;
          m.scale.setScalar(1);
          u.uA.value = 1;
          m.renderOrder = N - i;
        }
      });
      const s = t - beat(33);
      const value = Math.round(mix(93, 33, smooth(ramp(s, 0.35, 1.5))));
      count.scale.setScalar(tall ? 0.74 : 1);
      count.position.set(tall ? 0.1 : -1.35, 0.05, tall ? 1.9 : 1.4);
      digits.forEach((set, slot) => set.forEach((w, d) => {
        const on = d === (slot ? value % 10 : Math.floor(value / 10));
        rise(w, on ? s : -1);
      }));
      rise(unit, s - 0.12);
      fx.flash = hit(t, 25, 13) * 0.8 + hit(t, 27, 16) * 0.2 + hit(t, 33, 15) * 0.45 + into(ramp(t, beat(36.5), beat(37)), 2) * 0.5;
      fx.split = hit(t, 25, 5) + hit(t, 33, 5) * 1.2;
      fx.zoom = hit(t, 25, 6) * 0.15 + hit(t, 33, 8) * 0.12;
      fx.sky = 0.7;
      fx.env = 1;
      fx.turn = t * 0.25;
      fx.rays = hit(t, 34.6, 2) * 0.25;
      fx.raysAt.set(-1.8, 1, 1.2);
      fx.rings.push({ x: -1.7, z: 1.2, age: s, power: 1 });
      glow.material.uniforms.uP.value = 0.16;
    },
  };
}
