import { CircleGeometry, Color, Euler, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, ShaderMaterial, Vector3, Vector4 } from "three";
import { beat, beatOf } from "../cuts";
import { fit, hit, into, lerp3, mix, ramp, rise, sign, smooth, type Kit, type View } from "../kit";
import { VIDEO } from "./footage";
import { CLIP, FIT, HELD, LAND, N, RUNS, STILL, clipUniforms, runClip, stride } from "./gallop";
import { flip } from "./letters";

/** The ring is one gallop: 24 frames, stood in a circle on a round black stage. */
const R = 36, TURN = Math.PI * 2, STEP = TURN / N, CW = (TURN * R) / (N * 1.06), CH = (CW * 9) / 16;
const FLOOR = -CH / 2 - 0.9, STAGE = 47;
/** The middle of it, out in front of the crowd. */
const MIDDLE: [number, number, number] = [0, 0, 57];
/** The phones leave people's hands from this beat on. */
export const LIFTS = 32.2;
/** This many of them end up in each place in the ring, so it takes a crowd to make it. */
const DEEP = 9, GLASS = 0.8;
/** The frames slide into one between these. */
const GATHER = [40.2, 41.05];
/** The one picture parts down the middle, both halves go in on the rider, and then the sharp one takes the whole picture back. */
const PARTS = [41.35, 42.15], JOINS = [43.95, 44.6];
/** What the two halves look at, in the middle and half as wide. */
const RIDER = [0.545, 0.79], CLOSE = 0.092;
/** On a phone one half goes over the other, and both have to clear the floor. */
const CLEAR = CH * 0.44;

/** While it is choppy the ring turns in jerks, one for each drawing. */
const jerk = (k: number) => { const n = Math.floor(k * 4 + 1e-4) / 4; return k > LAND && k < HELD ? n - 0.25 + 0.25 * smooth(ramp(k, n, n + 0.06)) : k; };
/** Which way round the ring has got to, with frame 0 nearest to you at 0. It stops with frame 1 and then frame 2 at the far side, and ends with 0 in front. */
const theta = (k: number) => Math.PI - STEP + 4 * STEP * (1 - smooth(ramp(jerk(k), LAND, 36.9))) - STEP * smooth(ramp(k, 37.3, 37.8)) - (Math.PI - 2 * STEP) * smooth(ramp(k, 38.1, GATHER[1]));
const wrap = (a: number) => ((((a + Math.PI) % TURN) + TURN) % TURN) - Math.PI;
/** When each missing frame is drawn. The first two are right in front of you, and then it races both ways round. */
const drawn = (j: number, k: number) => {
  if (j === 1) return ramp(k, 36.55, 37.25);
  if (j === 2) return ramp(k, 37.35, 38.1);
  const far = Math.min((j - 2 + N) % N, (2 - j + N) % N), from = 38.1 + (far / 12) * 0.55;
  return ramp(k, from, from + 0.42);
};

/** What one frame of the ring shows. The stage uses it too, for the reflections. */
const FRAMES = /* glsl */ `
  uniform sampler2D uTex, uInk; uniform float uPhase, uMix, uHole, uRuns, uP[${N}]; uniform vec3 uC;
  vec2 cell(float i){ i = mod(floor(i + .5), 24.); return vec2(mod(i, 4.) * .25, 1. - (floor(i / 4.) + 1.) / 6.); }
  vec3 at(sampler2D s, float i, vec2 q, float lod){ vec2 u = cell(i) + clamp(q, .004, .996) * vec2(.25, 1. / 6.); return lod < 0. ? texture2D(s, u).rgb : textureLod(s, u, lod).rgb; }
  vec4 frame(float j, vec2 q, float lod, vec2 wide){
    float own = mod(j + uPhase, 24.), held = floor(own / 4. + .01) * 4.;
    if (uRuns > .5) return vec4(mix(at(uTex, own, q, lod), at(uTex, own + 1., q, lod), uMix), 1.);
    vec3 old = at(uTex, held, q, lod);
    if (mod(j + .1, 4.) < 1. || uHole <= 0.) return vec4(old, 1.);
    /* A gap: a gold edge round nothing. Then the outline, from the horse's nose back, and then the colour. */
    float p = uP[int(j + .5)], head = p * 2.3 - q.x, line = at(uInk, own, q, lod).r;
    vec2 b = 1. - abs(q - .5) * 2., w = max(vec2(.018, .032), wide * 1.6);
    float rim = max(smoothstep(w.x, w.x * .6, b.x), smoothstep(w.y, w.y * .6, b.y)), ink = line * smoothstep(0., .03, head), full = smoothstep(0., .16, head - 1.12 + sin(q.y * 23.) * .015);
    float pen = exp(-abs(head) * 60.) * step(.001, p) * smoothstep(0., .3, b.y) * step(head, 1.);
    vec3 c = uC * (rim * 1.5 + ink * 3.4 + pen * 1.6) * (1. - full) + at(uTex, own, q, lod) * full * (1. + .7 * exp(-abs(head - 1.2) * 14.));
    float a = max(full, max(.5, max(rim, ink)));
    return vec4(mix(old, c, uHole), mix(1., a, uHole));
  }`;

/**
 * Phones leave people's hands, still playing the edit, and the whole field of
 * them turns and closes up into one ring of 24 frames. Only every fourth one is
 * a drawing the show has. The rest go empty, and Upflow2x draws them in until
 * the horse runs all the way round. Then they slide into one frame, and that one
 * parts into what went in and what came out.
 */
export function ring(kit: Kit, up: Vector3) {
  const group = new Group();
  group.position.set(...MIDDLE);
  const shared = {
    uTex: { value: kit.textures.gallop }, uInk: { value: kit.textures.ink }, uPhase: { value: 0 }, uMix: { value: 0 }, uHole: { value: 0 }, uRuns: { value: 0 },
    uP: { value: Array.from({ length: N }, () => 0) }, uC: { value: new Color("#ffb04a") }, uGain: { value: 1 },
  };

  const plane = new PlaneGeometry(CW, CH), which = new InstancedBufferAttribute(new Float32Array(N), 1);
  plane.setAttribute("aJ", which);
  const cards = new InstancedMesh(plane, new ShaderMaterial({
    transparent: true, side: 2, depthWrite: false,
    uniforms: shared,
    vertexShader: "attribute float aJ; varying vec2 v; varying float vJ; void main(){ v = uv; vJ = aJ; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }",
    fragmentShader: /* glsl */ `
      ${FRAMES} uniform float uGain; varying vec2 v; varying float vJ;
      void main(){
        vec2 q = gl_FrontFacing ? v : vec2(1. - v.x, v.y), b = abs(q - .5) * 2., px = fwidth(q) * 2.;
        vec4 c = frame(vJ, q, -1., px);
        /* The thin dark edge of a frame. */
        float edge = max(smoothstep(.985 - px.x, .985, b.x), smoothstep(.973 - px.y, .973, b.y)) * step(.99, c.a) * (uRuns < .5 && uHole > 0. && mod(vJ + .1, 4.) >= 1. ? 0. : 1.);
        gl_FragColor = vec4(c.rgb * uGain * (1. - edge * .92), c.a);
      }`,
  }), N);
  cards.frustumCulled = false;
  cards.renderOrder = 2;

  /* The phones on their way. One side of each is the edit, and the other is the frame it is going to be. */
  const pane = new PlaneGeometry(CW, CH), shows = new InstancedBufferAttribute(new Float32Array(N * DEEP * 3), 3);
  pane.setAttribute("aS", shows);
  const swarm = new InstancedMesh(pane, new ShaderMaterial({
    side: 2, uniforms: { ...shared, uVid: { value: kit.textures.making } },
    vertexShader: "attribute vec3 aS; varying vec2 v; varying vec3 vS; void main(){ v = uv; vS = aS; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }",
    fragmentShader: /* glsl */ `
      ${VIDEO.replace(/uTex/g, "uVid")} ${FRAMES} uniform float uGain; varying vec2 v; varying vec3 vS;
      void main(){
        vec2 q = gl_FrontFacing ? v : vec2(1. - v.x, v.y), b = abs(q - .5) * 2., px = fwidth(q) * 2.;
        vec3 c = gl_FrontFacing && vS.y < .5 ? done(q) : frame(vS.x, q, -1., px).rgb;
        float edge = max(smoothstep(.985 - px.x, .985, b.x), smoothstep(.973 - px.y, .973, b.y));
        gl_FragColor = vec4(c * uGain * vS.z * (1. - edge * .92), 1.);
      }`,
  }), N * DEEP);
  swarm.frustumCulled = false;

  const stage = new Mesh(new CircleGeometry(STAGE, 128), new ShaderMaterial({
    transparent: true,
    uniforms: { ...shared, uOn: { value: 0 }, uShow: { value: 0 }, uTheta: { value: 0 }, uSlid: { value: 0 }, uFront: { value: 0 }, uGlow: { value: new Color() }, uMiddle: { value: new Vector3(...MIDDLE) } },
    vertexShader: "uniform vec3 uMiddle; varying vec3 vP, vE; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz - uMiddle; vE = cameraPosition - uMiddle; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: /* glsl */ `
      ${FRAMES} uniform float uOn, uShow, uTheta, uSlid, uFront, uGain; uniform vec3 uGlow; varying vec3 vP, vE;
      const float PI = 3.14159265;
      vec4 seen(vec3 r, float t, float inside){
        float y = ${FLOOR.toFixed(4)} + r.y * t; vec2 h = vP.xz + r.xz * t;
        if (t <= 0. || abs(y) > ${(CH / 2).toFixed(4)}) return vec4(0.);
        float a = atan(h.x, h.y), j = 0., loc = (a - uFront) / ${STEP.toFixed(6)};
        if (uSlid <= 0. || abs(loc) > .48) {
          if (uSlid > 0. && abs(a) + uSlid > PI) return vec4(0.);
          float f = (a + sign(a) * uSlid - uTheta) / ${STEP.toFixed(6)};
          j = floor(f + .5); loc = f - j; j = mod(j + 48., 24.);
        }
        float u = loc * ${((STEP * R) / CW).toFixed(5)};
        if (abs(u) > .5) return vec4(0.);
        vec4 c = frame(j, vec2(.5 + (inside > .5 ? -u : u), y / ${CH.toFixed(4)} + .5), 1.6 + t * .06, vec2(.02, .03));
        return vec4(c.rgb, c.a) * exp(-r.y * t * .22);
      }
      void main(){
        vec3 ray = normalize(vP - vE); float d = length(vP.xz);
        /* Polished, but people have walked on it. */
        vec2 n = vec2(sin(vP.x * 1.9 + sin(vP.z * 1.3) * 1.7), sin(vP.z * 2.1 + sin(vP.x * 1.1) * 1.9)) * .006;
        vec3 r = normalize(vec3(ray.x + n.x, -ray.y, ray.z + n.y));
        float a = dot(r.xz, r.xz), b = dot(vP.xz, r.xz), q = b * b - a * (d * d - ${(R * R).toFixed(1)});
        vec3 c = vec3(.0012, .0016, .003);
        if (q > 0.) {
          float s = sqrt(q); vec4 one = seen(r, (-b - s) / a, 0.), two = seen(r, (-b + s) / a, 1.);
          c += (one.rgb + two.rgb * (1. - one.a)) * uShow * uGain * mix(.3, .85, pow(1. - abs(ray.y), 2.5));
        }
        /* The light that spreads out on it, and the lip. */
        float w = fwidth(d);
        c += uGlow * (exp(-abs(d - ${R.toFixed(1)}) * .22) * .034 + .0035) * uShow;
        c += vec3(.5, .62, .8) * smoothstep(.22 + w, .1, abs(d - ${(STAGE - 0.4).toFixed(1)})) * .12 * uShow;
        gl_FragColor = vec4(c, uOn * smoothstep(${STAGE.toFixed(1)}, ${(STAGE - 0.1).toFixed(1)} - w, d));
      }`,
  }));
  stage.rotation.x = -Math.PI / 2;
  stage.position.y = FLOOR;
  stage.renderOrder = 1;

  /* Frame 0, once the rest slide in behind it. It is made of two halves. One is the footage as it was, and the other is the plugin's own 2x picture. */
  const clip = clipUniforms(kit), front = new Group();
  const half = (soft: boolean) => {
    const m = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({
      uniforms: { ...clip, uSource: { value: kit.textures.source }, uSoft: { value: 0 }, uWin: { value: new Vector4() }, uGain: shared.uGain },
      vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: /* glsl */ `
        ${CLIP} uniform sampler2D uSource; uniform float uGain, uSoft; uniform vec4 uWin; varying vec2 v;
        void main(){ vec2 q = uWin.xy + (v - .5) * 2. * uWin.zw; gl_FragColor = vec4((uSoft > .5 ? texture2D(uSource, q).rgb : clip(q)) * uGain, 1.); }`,
    }));
    const rim = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ color: "#040405" }));
    front.add(m, rim);
    return { soft, m, rim };
  };
  const halves = [half(true), half(false)];
  const choppy = kit.letters("Choppy", 1), smoothly = kit.letters("Smooth", 1), blurry = kit.letters("Blurry", 1), sharp = kit.letters("Sharp", 1), fills = sign(kit, ["Fills the gaps"]), stand = new Group();
  stand.position.y = FLOOR;
  stand.add(choppy, smoothly, fills);
  group.add(swarm, stage, cards, front, stand, blurry, sharp);

  /** How far to stand from one frame. */
  const near = (tall: boolean, va: number) => Math.max(CH / 0.5, (CW * (tall ? 0.96 : 1.8)) / va) / 0.84;

  type Key = { k: number; look: [number, number, number]; el: number; az: number; d: number };
  const far = (tall: boolean, va: number) => (2 * R + CW) / (2 * (tall ? 0.52 : 0.42) * va * (tall ? 1.08 : 0.76));
  /** The camera from the moment the phones leave. `from` is where it was over the crowd. */
  const view = (k: number, tall: boolean, va: number, from: Key): View => {
    const wide = tall ? 0.52 : 0.42, D = far(tall, va), c = MIDDLE, over: [number, number, number] = [0, 0.2, c[2] - R], end: [number, number, number] = [0, 0, c[2] + R], two: [number, number, number] = [0, tall ? CLEAR : 0, c[2] + R], n = near(tall, va), pair = Math.max((tall ? CW * 0.66 / 0.94 : (CW * 1.03) / 0.8) / va, CH * (tall ? 2.25 : 1.2)) / (2 * wide), full = (Math.min(CH, CW / va) * 0.9) / (2 * FIT);
    const keys: Key[] = [
      from,
      /* In among them while they fly, and back out as they close up. */
      { k: 33.75, look: [0, 4, c[2] * 0.62], el: tall ? 46 : 37, az: -9, d: D * 0.94 },
      { k: LAND, look: c, el: tall ? 42 : 28, az: -13, d: D * 1.1 },
      { k: HELD, look: c, el: tall ? 30 : 13.5, az: 3, d: D * 0.97 },
      { k: 37, look: over, el: 1.5, az: 0, d: n * 1.12 },
      { k: 38.15, look: over, el: 1.5, az: 0, d: n * 0.98 },
      { k: 39.2, look: c, el: tall ? 38 : 24, az: -12, d: D * 1.06 },
      { k: 40.3, look: c, el: tall ? 32 : 17, az: 9, d: D * 0.95 },
      { k: 41.5, look: two, el: 2, az: -5, d: pair * 1.06 },
      { k: 44.5, look: two, el: 1, az: 3, d: pair * 0.97 },
      { k: 46, look: end, el: 0, az: 0, d: full },
    ];
    const i = Math.min(keys.length - 2, Math.max(0, keys.findLastIndex((x) => k >= x.k))), a = keys[i], b = keys[i + 1], u = ramp(k, a.k, b.k), e = i === keys.length - 2 ? into(u, 1.8) : smooth(u);
    const el = (mix(a.el, b.el, e) * Math.PI) / 180, az = (mix(a.az, b.az, e) * Math.PI) / 180, d = b.k === 41.5 ? mix(a.d, b.d, e) : a.d * Math.pow(b.d / a.d, e), look = lerp3(a.look, b.look, e), in1 = i === keys.length - 2 ? e : 0;
    return { pos: [look[0] + Math.sin(az) * Math.cos(el) * d, look[1] + Math.sin(el) * d, look[2] + Math.cos(az) * Math.cos(el) * d], look, fov: 0, half: mix(wide, FIT, in1), near: Math.max(0.05, d * 0.03), shift: [0, (0.2 + 0.08 * smooth(ramp(k, 35.9, 36.8)) * (1 - smooth(ramp(k, 38.2, 39)))) * (1 - in1) * (1 - 0.35 * smooth(ramp(k, 40.6, 41.5)))] };
  };

  const one = new Matrix4(), p = new Vector3(), q = new Quaternion(), s = new Vector3(), turn = new Quaternion(), e3 = new Euler(), eye = new Vector3(), lean = Math.atan2(-up.z, up.y), slope = Math.atan2(up.y, -up.z);
  let seed = 23;
  const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  /** Who in the crowd each one belongs to, how far it is round from where it is going, and how it gets there. */
  const from = Array.from({ length: N * DEEP }, (_, i) => {
    const j = i % N, row = Math.floor(i / N), rr = 4 + row * 6.3 + r() * 4, round = 1.5 + row * 0.13;
    return { j, row, rr, round, off: (r() - 0.5) * STEP * 1.1, swing: r(), bulge: r() };
  });
  /** The field of phones, from the crowd to the ring. It starts as flat as the stand is, and tips until it lies level. */
  const fly = (k: number, th: number) => {
    swarm.visible = k < LAND;
    if (!swarm.visible) return;
    let n = 0;
    for (const f of from) {
      const a = wrap(th + f.j * STEP), leaves = LIFTS + (f.rr / 150) * 1.7, lands = LAND - 0.02 - 0.62 * (Math.abs(a) / Math.PI) - (f.row ? 0 : 0.16) - f.swing * 0.06, u = ramp(k, leaves, lands);
      if (u <= 0 || (u >= 1 && f.row)) continue;
      const e = smooth(Math.pow(u, 1.15)), b = Math.sin(Math.PI * e), way = a + (f.round + f.off) * (1 - e), tip = slope * (1 - e), rad = mix(f.rr, R, e), wide = mix(1.25, 1, e), deep = mix(0.72, 1, e);
      /* Out over the seats, and some of them come closer than others. */
      p.set(Math.sin(way) * rad * wide, -Math.sin(tip) * Math.cos(way) * rad * deep + b * (4 + 15 * f.bulge), Math.cos(tip) * Math.cos(way) * rad * deep - MIDDLE[2] * (1 - e) + 1 - e + b * 16 * f.bulge);
      if (f.row) p.multiplyScalar(1 + 0.0015 * f.row * e);
      const over = smooth(ramp(e, 0.6, 0.97)) * Math.PI;
      q.setFromEuler(e3.set(-lean, 0, 0)).slerp(turn.setFromEuler(e3.set(0, Math.abs(a) > Math.PI / 2 ? a - Math.sign(a) * Math.PI : a, 0)), smooth(e));
      q.multiply(turn.setFromEuler(e3.set(Math.sin(u * 7 + f.swing * 6) * 0.35 * b, over + Math.sin(u * 5 + f.bulge * 6) * 0.4 * b, (f.swing - 0.5) * 0.7 * b)));
      /* They come up big early, so you can see what is on them all the way. */
      s.setScalar(mix(GLASS / CW, mix(0.72, 1, e), 1 - Math.pow(1 - u, 3.5)));
      swarm.setMatrixAt(n, one.compose(p, q, s));
      shows.setXYZ(n++, f.j, over > 3.1 ? 1 : 0, 1 + 1.6 * Math.exp(-ramp(k, leaves, leaves + 0.5) * 5) + 0.9 * Math.exp(-(k - lands) * 6) * (u >= 1 ? 1 : 0));
    }
    swarm.count = n;
    swarm.instanceMatrix.needsUpdate = shows.needsUpdate = true;
  };
  /** Both halves of the picture: where they are, how big, and what part of it each one shows. */
  const part = (k: number, tall: boolean) => {
    const e = smooth(ramp(k, PARTS[0], PARTS[1])), j = smooth(ramp(k, JOINS[0], JOINS[1])), zoom = CLOSE * mix(1.22, 0.92, ramp(k, PARTS[0], JOINS[0]));
    halves.forEach(({ soft, m, rim }) => {
      const side = soft ? -1 : 1, x0 = tall ? 0 : side * CW * 0.25, y0 = tall ? -side * CH * 0.25 : 0, w0 = tall ? CW : CW / 2, h0 = tall ? CH / 2 : CH;
      const w1 = tall ? CW * 0.66 : CW * 0.5, h1 = tall ? CH * 0.86 : CH, x1 = tall ? 0 : side * CW * 0.265, y1 = tall ? CLEAR - side * CH * 0.455 : 0, hu = zoom * (w1 / CW) * 2, hv = zoom * (h1 / CH) * 2;
      let x = mix(x0, x1, e), y = mix(y0, y1, e), w = mix(w0, w1, e), h = mix(h0, h1, e);
      const win = [mix(0.5 + x0 / CW, RIDER[0], e), mix(0.5 + y0 / CH, Math.min(RIDER[1], 0.995 - hv), e), (w0 / CW / 2) * Math.pow(hu / (w0 / CW / 2), e), (h0 / CH / 2) * Math.pow(hv / (h0 / CH / 2), e)];
      if (!soft && j > 0) {
        /* The sharp one opens over the other. */
        x = mix(x, 0, j); y = mix(y, 0, j); w = mix(w, CW, j); h = mix(h, CH, j);
        win[0] = mix(win[0], 0.5, j); win[1] = mix(win[1], 0.5, j); win[2] *= Math.pow(0.5 / win[2], j); win[3] *= Math.pow(0.5 / win[3], j);
      }
      m.visible = rim.visible = !soft || j < 1;
      m.position.set(x, y, soft ? 0 : 0.04);
      m.scale.set(w, h, 1);
      rim.position.set(x, y, soft ? -0.02 : j > 0 ? 0.03 : -0.02);
      rim.scale.set(w + 0.16, h + 0.16, 1);
      m.material.uniforms.uWin.value.set(...(win as [number, number, number, number]));
      m.material.uniforms.uSoft.value = soft && k >= STILL ? 1 : 0;
    });
  };
  const set = (t: number, tall: boolean, va: number, pos: [number, number, number], light: Color) => {
    const k = beatOf(t), th = theta(k), run = stride(k) * N, slid = Math.PI * into(ramp(k, GATHER[0], GATHER[1]), 1.5), gathers = k >= GATHER[0];
    group.visible = k > LIFTS;
    if (!group.visible) return;
    shared.uPhase.value = Math.floor(run + 1e-3);
    shared.uMix.value = Math.max(0, run - Math.floor(run + 1e-3));
    shared.uRuns.value = k >= RUNS ? 1 : 0;
    shared.uHole.value = k >= RUNS ? 0 : smooth(ramp(k, HELD, HELD + 0.3));
    shared.uGain.value = 1 + hit(t, RUNS, 5) * 0.8 + hit(t, LAND, 6) * 0.7;
    shared.uP.value.forEach((_, j, all) => { all[j] = drawn(j, k); });

    fly(k, th);
    eye.set(...pos).sub(group.position);
    const list = Array.from({ length: N }, (_, j) => {
      const a0 = wrap(th + j * STEP), left = Math.abs(a0) - slid, a = gathers ? Math.sign(a0) * Math.max(0, left) : a0, r = R - 0.75 * ramp(k, GATHER[0], GATHER[0] + 0.25);
      p.set(Math.sin(a) * r, 0, Math.cos(a) * r);
      /* Both sides show the picture the right way round, so none has to turn more than a quarter. */
      q.setFromEuler(e3.set(0, Math.abs(a) > Math.PI / 2 ? a - Math.sign(a) * Math.PI : a, 0));
      return { j, m: one.clone().compose(p, q, s.setScalar(1)), far: p.distanceTo(eye), seen: k >= LAND && (!gathers || (j !== 0 && left > 0)) };
    }).filter((x) => x.seen).sort((x, y) => y.far - x.far);
    list.forEach((x, i) => { cards.setMatrixAt(i, x.m); which.setX(i, x.j); });
    cards.count = list.length;
    cards.visible = list.length > 0;
    cards.instanceMatrix.needsUpdate = which.needsUpdate = true;

    const a0 = wrap(th), a = Math.sign(a0) * Math.max(0, Math.abs(a0) - slid), u = stage.material.uniforms;
    front.visible = gathers;
    front.position.set(Math.sin(a) * R, 0, Math.cos(a) * R);
    front.rotation.y = a;
    runClip(clip, t);
    part(k, tall);
    u.uOn.value = smooth(ramp(k, LAND - 0.35, LAND - 0.05));
    u.uShow.value = smooth(ramp(k, LAND - 0.15, LAND + 0.35)) * (1 - smooth(ramp(k, PARTS[0], PARTS[0] + 0.4)));
    u.uGlow.value.copy(light);
    u.uTheta.value = th;
    u.uSlid.value = gathers ? Math.max(1e-4, slid) : 0;
    u.uFront.value = a;

    /* In the middle of the ring, and turned to you. */
    const face = Math.atan2(eye.x, eye.z);
    for (const w of [choppy, smoothly]) { fit(w, tall ? 44 : 27); w.rotation.y = face; w.position.set(0, 0.05, 0); }
    rise(choppy, t - beat(LAND + 0.05), beat(HELD) - beat(LAND + 0.05), 0.03);
    rise(smoothly, t - beat(RUNS + 0.1), beat(GATHER[0]) - beat(RUNS + 0.1), 0.03);
    const n = near(tall, va);
    fills.stand([0, 0, -R + n * 0.11], [CW * (tall ? 0.74 : 0.52)], tall);
    fills.show(t - beat(36.85), beat(38.1) - beat(36.85), 0.02);
    /* One word on each half. */
    for (const w of [blurry, sharp]) { const { m } = halves[w === blurry ? 0 : 1]; fit(w, CW * (tall ? 0.26 : 0.2)); w.position.set(m.position.x, m.position.y - m.scale.y * (tall ? 0.36 : 0.3), R + 0.3); }
    flip(blurry, t - beat(41.8), beat(43.75) - beat(41.8));
    flip(sharp, t - beat(42.1), beat(45) - beat(42.1));
  };
  return { group, view, set };
}
