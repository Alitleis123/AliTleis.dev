import { Color, Group, Mesh, MeshBasicMaterial, Object3D, PlaneGeometry, Quaternion, ShaderMaterial, Vector2, Vector3, Euler, Vector4 } from "three";
import { beat, beatOf } from "../cuts";
import { back, fit, hit, into, lerp3, mix, ramp, rise, sign, smooth, type Kit, type Scene, type View } from "../kit";
import { haze } from "../world";
import { BIG, crane, flip } from "./edits";
import { CLIP, N, cellOf, clipUniforms, closeUp, runClip, stride } from "./gallop";

/** The last domino is cut five ways each way. One piece is left over, and the other 24 are the frames of one gallop. */
const ACROSS = 5, CW = BIG.w / ACROSS, CH = BIG.h / ACROSS, W = CW * 0.97, H = CH * 0.97;
const R = (N * CW * 1.045) / (Math.PI * 2), UP = CH / 2 + 0.75;
const TURN = Math.PI * 2, STEP = TURN / N;
/** The ring turns past you four frames, one for each beat or so, from one of the show's drawings to the next. */
const past = (k: number) => 4 * mix(ramp(k, 37.4, 40.9), smooth(ramp(k, 37.4, 40.9)), 0.5);
/** How far a frame is on its way from the water to its place, the outside ones first. */
const flight = (k: number, far: number) => smooth(ramp(k, 33.1 + (1 - far) * 0.4, 34.2 + (1 - far) * 0.4));
const passes = (j: number) => 37.55 + (j % 4) * 0.85;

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

/** The last domino splits into frames, and they stand up in a ring as you fall into the middle of it. Every drawing is held for four of them. The plugin draws the other 18, they stack up into one like a flip book, and the horse runs. Then it doubles in size. */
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
  flat.position.set(0, UP, -R + 0.03);
  /* An edge for it, so it stands apart from the ones that go in behind it. */
  const rim = new Mesh(new PlaneGeometry(W + 0.16, H + 0.16), new MeshBasicMaterial({ color: "#050505" }));
  rim.position.z = -0.015;
  flat.add(rim);

  /* The pieces in order round the middle, so none has to cross another to get to its place. Place 0 is straight ahead. */
  const pieces = Array.from({ length: ACROSS * ACROSS }, (_, i) => ({ c: i % ACROSS, r: Math.floor(i / ACROSS) })).map((p) => ({ ...p, x: (p.c - 2) * CW, z: (2 - p.r) * CH }));
  const spare = pieces.find((p) => p.c === 2 && p.r === 2)!;
  const round = pieces.filter((p) => p !== spare).sort((a, b) => ((Math.atan2(a.x, -a.z) + TURN + 0.13) % TURN) - ((Math.atan2(b.x, -b.z) + TURN + 0.13) % TURN));
  const cards = [...round, spare].map((p, j) => {
    const m = card(kit, new Vector4((2 + p.c / ACROSS) / 3, (p.r / ACROSS) * 0.5, 1 / ACROSS / 3, 0.5 / ACROSS));
    group.add(m);
    return { m, p, j, a: (j / N) * TURN, far: Math.min(1, Math.hypot(p.x, p.z) / Math.hypot(CW * 2, CH * 2)) };
  });
  const choppy = kit.letters("Choppy", 1), smoothly = kit.letters("Smooth", 1), slow = kit.letters("93 seconds", 1), fast = kit.letters("33 seconds", 1);
  const fills = sign(kit, ["Fills the gaps"], ["Fills", "the gaps"]);
  const at = new Object3D(), glow = haze("#ff9a3a", 60);
  at.position.set(0, UP, -R);
  at.updateMatrixWorld();
  glow.position.set(0, 4, -R - 12);
  group.add(flat, choppy, smoothly, slow, fast, fills, glow);
  const spin = new Quaternion(), face = new Quaternion(), euler = new Euler(0, 0, 0, "YXZ"), AXIS = new Vector3(1, 0, 0);

  /* How far from the frames to stand, so one of them is what you look at. */
  const near = (tall: boolean, va: number) => Math.max(CH / 0.5, (CW * (tall ? 0.9 : 1.9)) / va) / 0.84;
  const inside = (tall: boolean, va: number, by: number): View => {
    const d = near(tall, va) * by;
    return { pos: [0, UP + 0.2, -R + d], look: [0, UP, -R], up: [0, 1, 0], fov: 0, half: 0.42, shift: [0, 0.2] };
  };
  /* Up and back from the picture until the whole ring is in sight, standing up out of the water. Then down over its near side to the middle of it. */
  const fall = (k: number, tall: boolean, va: number): View => {
    const c = crane(va, tall), i = inside(tall, va, 1.12), back = smooth(ramp(k, 33.1, 34.25)), dive = smooth(ramp(k, 34.2, 35.7)), half = tall ? 0.54 : 0.42;
    const far = Math.max(68, (R * 2.5) / (2 * half * va)), over: [number, number, number] = [0, far * 0.72, far * 0.8], y = mix(c.pos[1], over[1], back);
    return { pos: [0, y * Math.pow(i.pos[1] / y, dive), mix(over[2] * back, i.pos[2], dive)], look: lerp3([0, 0, 0], i.look, dive), up: [0, back + 0.001, -(1 - back)], fov: 0, half: mix(mix(c.half!, half, back), i.half!, dive), shift: [0, 0.2] };
  };

  return {
    group,
    jolts: [[33, 0.6], [35.4, 0.5], [37, 0.5], [41, 1]],
    shots: [
      { k: 33, view: (u, s, tall, va) => fall(beatOf(beat(33) + s), tall, va) },
      { k: 35.7, view: (u, s, tall, va) => inside(tall, va, mix(1.12, 1, smooth(u))) },
      /* In on the one that is left until it is all there is, then into its pixels. The next chapter comes back out of them. */
      { k: 42.6, join: { how: "move", pre: 0.3, post: 0.6 }, view: (u, s, tall, va) => {
        const k = beatOf(beat(42.6) + s), e = into(ramp(k, 43.95, 45), 2.1);
        return { ...closeUp(at, W, H, va, e, [0, 0], tall ? 1.04 : 1.32), shift: [0, (tall ? 0.24 : 0.17) * (1 - smooth(ramp(k, 43.95, 44.6)))] };
      } },
    ],
    at(t, fx, now, tall) {
      const k = beatOf(t), phase = Math.floor(stride(k) * N + 1e-3), part = Math.min(1, Math.max(0, stride(k) * N - phase));
      runClip(clip, t);
      flat.visible = k >= 40.95;
      /* Once they are all drawn they slide round into one place, faster and faster, and that one plays. */
      const slid = Math.PI * into(ramp(k, 40.95, 42.2), 1.6);
      cards.forEach(({ m, p, j, far }) => {
        const u = m.material.uniforms, last = j === N;
        /* Off the water from the outside in, over once in the air, and up on its edge in the ring. */
        const e = flight(k, far), lift = Math.sin(e * Math.PI) * (5 + (j % 3) * 2);
        let a = ((((j - past(k)) * STEP + Math.PI) % TURN) + TURN) % TURN - Math.PI;
        if (last) {
          m.position.set(p.x, 0.08 - into(ramp(k, 33.3, 34.2), 2) * 3, p.z);
          m.rotation.set(-Math.PI / 2, 0, 0);
          m.visible = k < 34.2;
        } else {
          const come = Math.abs(a) - slid, settle = back(ramp(k, 34.2 + (1 - far) * 0.6, 34.9 + (1 - far) * 0.6), 1.6);
          if (slid) a = Math.sign(a) * Math.max(0, come);
          /* The ones on their way in go behind the one that plays. */
          const r = R + (slid ? 0.25 : 0);
          m.position.set(mix(p.x, Math.sin(a) * r, e), mix(0.08, UP, e) + lift + (e === 1 ? (settle - 1) * 0.3 : 0), mix(p.z, -Math.cos(a) * r, e));
          euler.set(-Math.PI / 2 * (1 - e), -a * e, 0);
          face.setFromEuler(euler);
          m.quaternion.copy(face).multiply(spin.setFromAxisAngle(AXIS, TURN * e));
          m.visible = !flat.visible || (j !== 4 && come > 0);
        }
        u.uGap.value = ramp(k, 33, 33.12);
        u.uTurned.value = e > 0.36 && !last ? 1 : 0;
        const own = (j + phase + (k < 40.95 ? 0 : N - 4)) % N, held = Math.floor(own / 4) * 4, fresh = k < 41 && j % 4 !== 0;
        u.uOld.value.set(...cellOf(held));
        u.uA.value.set(...cellOf(fresh || k >= 37 ? own : held));
        u.uB.value.set(...cellOf((own + 1) % N));
        u.uMix.value = k >= 40.95 ? part : 0;
        /* The held ones empty out, and each is drawn as it comes round to you. */
        const c = passes(j);
        u.uHeld.value = fresh ? 1 - ramp(k, 37, 37.35) : 0;
        u.uP.value = fresh ? 0.999 * ramp(k, c - 0.7, c + 0.12) : 1;
        if (fresh && u.uP.value >= 0.999) u.uP.value = 1;
        u.uGain.value = 1 + (fresh ? hit(t, c + 0.12, 6) * 0.6 : 0);
      });
      const u = flat.material.uniforms, s = W / 5.2;
      u.uLow.value = k < 44 ? smooth(ramp(t, beat(42.7), beat(43))) : 0;
      u.uWipe.value = smooth(ramp(t, beat(43.25), beat(44)));
      /* Under the frame you are looking at, and in the middle. */
      const front = -R + near(tall, 1.8) * (tall ? 0.2 : 0.14), wide = CW * (tall ? 0.62 : 0.52);
      [choppy, smoothly].forEach((w) => { fit(w, wide * 0.74); w.position.set(0, 0.05, front); });
      rise(choppy, t - beat(35.3), beat(36.8) - beat(35.3));
      rise(smoothly, t - beat(41.1), beat(42.25) - beat(41.1), 0.02);
      fills.stand([0, 0, front], tall ? [wide * 0.6, wide * 0.95] : [wide], tall);
      fills.show(t - beat(38), beat(40.5) - beat(38));
      /* How long the render took before and after. The line does the work in between. */
      [slow, fast].forEach((w) => { fit(w, (tall ? 1.15 : 2.5) * s); w.position.set(0, UP - 1.22 * s, -R + 0.3 * s); });
      flip(slow, t - beat(42.8), beat(43.4) - beat(42.8));
      flip(fast, t - beat(43.65), beat(44.1) - beat(43.65));
      fx.flash = hit(t, 41, 14) * 0.2;
      fx.split = hit(t, 33, 6) * 0.5 + hit(t, 41, 4) * 0.6;
      fx.blur = 0.4;
      fx.rain = k > 42.7 ? 0 : 1;
      fx.sky = 0.75;
      fx.bloom = 0.4;
      fx.turn = t * 0.2;
      fx.rings.push({ x: 0, z: 0, age: t - beat(33.05), power: 3 }, { x: 0, z: 0, age: t - beat(33.3), power: 3 }, { x: 0, z: -R + 5, age: t - beat(41), power: 1.6 });
      glow.material.uniforms.uP.value = 0.045;
    },
  };
}
