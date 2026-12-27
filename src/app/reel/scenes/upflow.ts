import { Color, Group, Mesh, Object3D, PlaneGeometry, Quaternion, ShaderMaterial, Vector2, Vector3, Euler, Vector4 } from "three";
import { beat, beatOf } from "../cuts";
import { back, fit, hit, into, lerp3, mix, out, ramp, rise, sign, smooth, type Kit, type Scene, type View } from "../kit";
import { haze } from "../world";
import { BIG, crane, flip } from "./edits";
import { CLIP, N, cellOf, clipUniforms, closeUp, runClip, stride } from "./gallop";

/** The last domino is cut five ways each way. One piece is left over, and the other 24 are the frames of one gallop. */
const ACROSS = 5, CW = BIG.w / ACROSS, CH = BIG.h / ACROSS, W = CW * 0.97, H = CH * 0.97;
const R = (N * CW * 1.045) / (Math.PI * 2), UP = CH / 2 + 0.42;
const TURN = Math.PI * 2;

const PLAIN = "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }";

/** One frame. First a piece of the last picture, then the drawing the show held there, then its own. */
const card = (kit: Kit, cut: Vector4) => new Mesh(new PlaneGeometry(CW, CH), new ShaderMaterial({
  transparent: true, side: 2,
  uniforms: {
    uCuts: { value: kit.textures.cuts }, uCut: { value: cut }, uTex: { value: kit.textures.gallop },
    uOld: { value: new Vector2() }, uA: { value: new Vector2() }, uB: { value: new Vector2() }, uMix: { value: 0 },
    /** 0 is the piece and 1 is the frame. */
    uTurned: { value: 0 },
    /** How much of the held drawing is left, and how far the new one has got: an empty frame, pencil lines, then colour. */
    uHeld: { value: 1 }, uP: { value: 0 }, uC: { value: new Color("#ffb04a") }, uGain: { value: 1 }, uGap: { value: 0 },
  },
  vertexShader: PLAIN,
  fragmentShader: /* glsl */ `
    uniform sampler2D uCuts, uTex; uniform vec4 uCut; uniform vec2 uOld, uA, uB; uniform float uMix, uTurned, uHeld, uP, uGain, uGap; uniform vec3 uC; varying vec2 v;
    const vec2 S = vec2(.25, 1. / 6.);
    vec3 at(vec2 c, vec2 q){ return texture2D(uTex, c + clamp(q, .003, .997) * S).rgb; }
    vec3 pic(vec2 q){ return mix(at(uA, q), at(uB, q), uMix); }
    float lum(vec2 q){ return dot(at(uA, q), vec3(.35, .5, .15)); }
    void main(){
      vec2 b = abs(v - .5) * 2., px = fwidth(v) * 2.;
      /* The cut between two pieces. */
      float edge = max(smoothstep(1. - uGap * .03 - px.x, 1. - uGap * .03, b.x), smoothstep(1. - uGap * .03 - px.y, 1. - uGap * .03, b.y));
      vec2 q = gl_FrontFacing ? v : vec2(1. - v.x, v.y);
      if (uTurned < .5) { gl_FragColor = vec4(texture2D(uCuts, uCut.xy + v * uCut.zw).rgb * uGain, 1. - edge * step(.001, uGap)); return; }
      vec3 c; float a = 1.;
      if (uP >= 1.) c = pic(q);
      else {
        vec2 e = vec2(1. / 300., 1. / 170.);
        float gx = lum(q + vec2(e.x, 0.)) - lum(q - vec2(e.x, 0.)), gy = lum(q + vec2(0., e.y)) - lum(q - vec2(0., e.y));
        float line = smoothstep(.035, .2, length(vec2(gx, gy))), wob = sin(q.y * 23.) * .012 + sin(q.y * 61. + 2.) * .006;
        float drawn = smoothstep(0., .02, uP * 2.2 - q.x + wob), filled = smoothstep(0., .1, uP * 2.2 - 1.12 - q.x + wob * 2.);
        float head = exp(-abs(uP * 2.2 - q.x + wob) * 50.) * step(.001, uP) * step(uP, .5);
        vec2 in1 = b / (1. - uGap * .03);
        float rim = max(smoothstep(1. - .02 - px.x, 1. - .02, in1.x), smoothstep(1. - .034 - px.y, 1. - .034, in1.y));
        c = pic(q) * filled + uC * (line * drawn * (1. - filled) * 1.8 + head * 2.6 + rim * (1. - filled) * 1.5);
        a = max(max(filled, line * drawn * .9), max(rim, max(head, .08)));
        c = mix(c, at(uOld, q), uHeld); a = mix(a, 1., uHeld);
      }
      gl_FragColor = vec4(c * uGain, a * (1. - edge));
    }`,
}));

/** The last domino splits into frames, and they stand up in a ring. Every drawing is held for four of them. The plugin draws the other 18, and the horse runs all the way round. Then it doubles in size. */
export function upflow(kit: Kit): Scene {
  const group = new Group();
  const clip = clipUniforms(kit);
  const flat = new Mesh(new PlaneGeometry(W, H), new ShaderMaterial({
    uniforms: { ...clip, uLow: { value: 0 }, uWipe: { value: 0 }, uC: { value: new Color("#ffb04a") } },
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
  flat.position.set(0, UP, -R + 0.012);

  /* The pieces in order round the middle, so none has to cross another to get to its place. Place 0 is straight ahead. */
  const pieces = Array.from({ length: ACROSS * ACROSS }, (_, i) => ({ c: i % ACROSS, r: Math.floor(i / ACROSS) })).map((p) => ({ ...p, x: (p.c - 2) * CW, z: (2 - p.r) * CH }));
  const spare = pieces.find((p) => p.c === 2 && p.r === 2)!;
  const round = pieces.filter((p) => p !== spare).sort((a, b) => ((Math.atan2(a.x, -a.z) + TURN + 0.13) % TURN) - ((Math.atan2(b.x, -b.z) + TURN + 0.13) % TURN));
  const cards = [...round, spare].map((p, j) => {
    const m = card(kit, new Vector4((2 + p.c / ACROSS) / 3, (p.r / ACROSS) * 0.5, 1 / ACROSS / 3, 0.5 / ACROSS));
    group.add(m);
    return { m, p, j, a: (j / N) * TURN, far: Math.hypot(p.x, p.z) / 7 };
  });
  const choppy = kit.letters("Choppy", 1), smoothly = kit.letters("Smooth", 1), slow = kit.letters("93 seconds", 1), fast = kit.letters("33 seconds", 1);
  const fills = sign(kit, ["Fills the gaps"], ["Fills", "the gaps"]);
  const at = new Object3D(), glow = haze("#ff9a3a", 26);
  at.position.set(0, UP, -R);
  at.updateMatrixWorld();
  glow.position.set(0, 2.4, -R - 9);
  group.add(flat, choppy, smoothly, slow, fast, fills, glow);
  const spin = new Quaternion(), face = new Quaternion(), euler = new Euler(0, 0, 0, "YXZ"), AXIS = new Vector3(1, 0, 0);

  /* Up as they fly out, and down to the edge of the ring to look in at it. */
  const over = (k: number, tall: boolean): View => {
    const c = crane(k, tall), r = smooth(ramp(k, 33.5, 35.5)), rise = Math.sin(ramp(k, 33, 35.3) * Math.PI) * (tall ? 9 : 11), a = mix(0, 0.62, r) + ramp(k, 35, 37) * 0.22;
    const low: [number, number, number] = [Math.sin(a) * (R + (tall ? 15 : 8.6)), tall ? 8.6 : 5.2, Math.cos(a) * (R + (tall ? 15 : 8.6))];
    const pos = lerp3(c.pos, low, r);
    return { pos: [pos[0], pos[1] + rise, pos[2]], look: [0, mix(0, 0.9, r), mix(0, -1, r)], fov: 0, half: mix(c.half!, tall ? 0.5 : 0.4, r), shift: [0, mix(0.16, 0.3, r)], roll: Math.sin(r * Math.PI) * 0.1 };
  };
  /* In the middle of it. `yaw` is where it looks, from straight ahead. */
  const inside = (yaw: number, z: number, y: number, tall: boolean): View => ({
    pos: [0, y, z], look: [Math.sin(yaw) * 9, mix(y, UP, 0.8), z - Math.cos(yaw) * 9], fov: 0, half: tall ? 0.5 : 0.42, shift: [0, tall ? 0.24 : 0.27],
  });

  return {
    group,
    jolts: [[33, 0.6], [37, 0.5], [41, 1.6]],
    shots: [
      { k: 33, view: (u, s, tall) => over(beatOf(beat(33) + s), tall) },
      /* Over the near side and down into the middle, to watch the missing ones get drawn. */
      { k: 37, join: { how: "move", pre: 0.5, post: 1.1, arc: [0, 1.6, 0] }, view: (u, s, tall) => inside(mix(-0.34, 0.2, smooth(u)), mix(-2.6, -4.2, smooth(u)) + (tall ? 2.6 : 0), 1.7, tall) },
      /* Then all the way round, once. */
      { k: 41, join: { how: "move", pre: 0.1, post: 0.25 }, view: (u, s, tall) => { const k = beatOf(beat(41) + s); return { ...inside(TURN * (out(ramp(k, 40.95, 41.95), 2.4) - 1) + 0.2 * (1 - ramp(k, 41, 41.6)), mix(-1.6, -4.4, smooth(ramp(k, 41, 42.4))) + (tall ? 2.6 : 0), 1.6, tall), roll: Math.sin(ramp(k, 41, 41.9) * Math.PI) * 0.07 }; } },
      /* In on the frame ahead until it is all there is, then into its pixels. The next chapter comes back out of them. */
      { k: 42.65, join: { how: "move", pre: 0.35, post: 0.5 }, view: (u, s, tall, va) => {
        const k = beatOf(beat(42.65) + s), e = into(ramp(k, 44.05, 45), 2.4);
        return { ...closeUp(at, W, H, va, e, [0, tall ? -0.17 : -0.09], tall ? 1.04 : 1.12), shift: [0, 0] };
      } },
    ],
    at(t, fx, now, tall) {
      const k = beatOf(t), phase = Math.floor(stride(k) * N + 1e-3), part = Math.min(1, Math.max(0, stride(k) * N - phase));
      runClip(clip, t);
      flat.visible = k >= 42.4;
      cards.forEach(({ m, p, j, a, far }) => {
        const u = m.material.uniforms, last = j === N;
        /* Off the water from the outside in, over once in the air, and up on its edge in the ring. */
        const e = smooth(ramp(k, 33.05 + (1 - far) * 0.5, 34.35 + (1 - far) * 0.5)), lift = Math.sin(e * Math.PI) * (3.4 + (j % 3) * 1.1);
        if (last) {
          m.position.set(p.x, 0.05 - into(ramp(k, 33.3, 34.6), 2) * 1.5, p.z);
          m.rotation.set(-Math.PI / 2, 0, 0);
          m.visible = k < 34.6;
        } else {
          const settle = back(ramp(k, 34.1 + (1 - far) * 0.5, 34.7 + (1 - far) * 0.5), 1.6);
          m.position.set(mix(p.x, Math.sin(a) * R, e), mix(0.05, UP, e) + lift + (e === 1 ? (settle - 1) * 0.1 : 0), mix(p.z, -Math.cos(a) * R, e));
          euler.set(-Math.PI / 2 * (1 - e), -a * e + (a > Math.PI ? TURN * e : 0), 0);
          face.setFromEuler(euler);
          m.quaternion.copy(face).multiply(spin.setFromAxisAngle(AXIS, TURN * e));
          m.visible = !(flat.visible && j === 0);
        }
        u.uGap.value = ramp(k, 33, 33.12);
        u.uTurned.value = e > 0.36 && !last ? 1 : 0;
        const own = (j + phase) % N, held = Math.floor(own / 4) * 4, fresh = k < 41 && j % 4 !== 0;
        u.uOld.value.set(...cellOf(held));
        u.uA.value.set(...cellOf(fresh || k >= 37 ? own : held));
        u.uB.value.set(...cellOf((own + 1) % N));
        u.uMix.value = k >= 40.8 ? part : 0;
        /* The held ones empty out, and get drawn from straight ahead round to the far side. */
        const away = Math.min(j, N - j) / (N / 2);
        u.uHeld.value = fresh ? 1 - ramp(k, 37 + away * 0.3, 37.35 + away * 0.3) : 0;
        u.uP.value = fresh ? 0.999 * ramp(k, 37.7 + away * 1.5, 39.1 + away * 1.5) : 1;
        if (fresh && u.uP.value >= 0.999) u.uP.value = 1;
        u.uGain.value = 1 + hit(t, 41, 4) * 0.9 + (fresh ? hit(t, 39.1 + away * 1.5, 6) * 0.8 : 0) - (k > 42.5 ? 0.45 * ramp(k, 42.5, 42.9) : 0);
      });
      const u = flat.material.uniforms, s = W / 5.2;
      u.uLow.value = k < 44 ? smooth(ramp(t, beat(42.7), beat(43))) : 0;
      u.uWipe.value = smooth(ramp(t, beat(43.25), beat(44)));
      fit(choppy, tall ? 7.4 : 7.6);
      choppy.position.set(tall ? 0 : 0.6, 0.05, 1.5);
      choppy.rotation.y = 0.7;
      rise(choppy, t - beat(34.9), beat(36.7) - beat(34.9));
      fit(smoothly, tall ? 2.9 : 4.2);
      smoothly.position.set(0, 0.05, -R + 1.9);
      rise(smoothly, t - beat(41.2), beat(42.5) - beat(41.2), 0.02);
      fills.stand([0, 0, -R + 2.7], tall ? [1.6, 2.5] : [3.9], tall);
      fills.show(t - beat(38), beat(40.2) - beat(38));
      /* How long the render took before and after. The line does the work in between. */
      [slow, fast].forEach((w) => { fit(w, (tall ? 1.15 : 2.1) * s); w.position.set(tall ? 0 : -1.25 * s, UP + (tall ? 0.53 : 0.58) * s, -R + 0.3 * s); });
      flip(slow, t - beat(42.8), beat(43.4) - beat(42.8));
      flip(fast, t - beat(43.65), beat(44.35) - beat(43.65));
      fx.flash = hit(t, 41, 14) * 0.45;
      fx.split = hit(t, 33, 6) * 0.8 + hit(t, 37, 5) * 0.5 + hit(t, 41, 4) * 1.4;
      fx.zoom = hit(t, 41, 8) * 0.16;
      fx.rain = k > 42.7 ? 0 : 1;
      fx.sky = 0.75;
      fx.bloom = 0.4;
      fx.turn = t * 0.2;
      fx.rings.push({ x: 0, z: 0, age: t - beat(33.05), power: 3 }, { x: 0, z: 0, age: t - beat(34.6), power: 3 }, { x: 0, z: -4, age: t - beat(41), power: 3 });
      glow.material.uniforms.uP.value = 0.1;
    },
  };
}
