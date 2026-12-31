import { CircleGeometry, Color, Euler, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, ShaderMaterial, Vector3 } from "three";
import { beat, beatOf } from "../cuts";
import { back, fit, hit, into, lerp3, mix, ramp, rise, sign, smooth, type Kit, type View } from "../kit";
import { VIDEO } from "./footage";
import { CLIP, FIT, HELD, LAND, N, RUNS, STILL, clipUniforms, runClip, stride } from "./gallop";
import { flip } from "./letters";

/** The ring is one gallop: 24 frames, stood in a circle on a round black stage. */
const R = 36, TURN = Math.PI * 2, STEP = TURN / N, CW = (TURN * R) / (N * 1.06), CH = (CW * 9) / 16;
const FLOOR = -CH / 2 - 0.9, STAGE = 47;
/** The middle of it, out in front of the crowd. */
const MIDDLE: [number, number, number] = [0, 0, 57];
/** Phones in the crowd start to grow on this beat. */
export const GROW = 32.75;
/** They grow into a wall this many screens high, as wide as the ring is round. */
const HIGH = 15, PITCH = CH * 1.07, HALF = Math.PI * R;
/** The straight part of the stand, and how far its ends curve round. */
const FLAT = 72, BEND = 58;
/** The frames slide into one between these. */
const GATHER = [40.8, 41.85];
/** The picture is cut into this many tiles, and they turn over to their sharp side between these. */
const TX = 32, TY = 18, TURNS = [43, 44.6];
/** The rider, in the middle of the close look at the picture. */
const RIDER = [CW * 0.095, CH * 0.24];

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

/** Where the wall of screens is `s` along it from the middle, and which way it faces. `c` is how far it has curled, from the stand to the ring. */
function curl(s: number, c: number) {
  const a = Math.abs(s), k1 = Math.max(1e-6, c / R), k2 = mix(1 / BEND, 1 / R, c), m = Math.min(a, FLAT), h0 = k1 * m, h = h0 + k2 * (a - m);
  const x = Math.sin(h0) / k1 + (Math.sin(h) - Math.sin(h0)) / k2, z = (1 - Math.cos(h0)) / k1 + (Math.cos(h0) - Math.cos(h)) / k2;
  return { x: Math.sign(s) * x, z, turn: -Math.sign(s) * h };
}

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
 * Phones in the crowd grow into a wall of screens. The wall curls round until its
 * ends meet, and its rows drop into one ring of 24 frames. Only every fourth one
 * is a drawing the show has. The rest go empty, and Upflow2x draws them in until
 * the horse runs all the way round. Then they slide into one frame, and that one
 * gets sharp.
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

  /* The wall it starts as. Every screen shows the edit, then the frame it is going to be. */
  const pane = new PlaneGeometry(CW, CH), shows = new InstancedBufferAttribute(new Float32Array(N * HIGH * 3), 3);
  pane.setAttribute("aS", shows);
  const wall = new InstancedMesh(pane, new ShaderMaterial({
    side: 2, uniforms: { ...shared, uVid: { value: kit.textures.making }, uCuts: { value: kit.textures.cuts } },
    vertexShader: "attribute vec3 aS; varying vec2 v; varying vec3 vS; void main(){ v = uv; vS = aS; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }",
    fragmentShader: /* glsl */ `
      ${VIDEO.replace(/uTex/g, "uVid")} ${FRAMES} uniform sampler2D uCuts; uniform float uGain; varying vec2 v; varying vec3 vS;
      void main(){
        vec2 q = gl_FrontFacing ? v : vec2(1. - v.x, v.y), b = abs(q - .5) * 2., px = fwidth(q) * 2.;
        vec3 c = vS.y < 0. ? done(q) : texture2D(uCuts, (vec2(mod(vS.y, 3.), floor(vS.y / 3.)) + clamp(q, .01, .99)) / vec2(3., 2.)).rgb;
        c *= .62; if (vS.z > 0.) c = mix(c, frame(vS.x, q, -1., px).rgb, vS.z);
        float edge = max(smoothstep(.985 - px.x, .985, b.x), smoothstep(.973 - px.y, .973, b.y));
        gl_FragColor = vec4(c * uGain * (1. - edge * .92), 1.);
      }`,
  }), N * HIGH);
  wall.frustumCulled = false;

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

  /* Frame 0, once the rest slide in behind it. It turns over to its sharp side one tile at a time. */
  const clip = clipUniforms(kit), front = new Group(), turns = { ...clip, uSoft: { value: kit.textures.source }, uWave: { value: 0 }, uStopped: { value: 0 }, uC: shared.uC, uGain: shared.uGain };
  const TILE = /* glsl */ `
    uniform float uWave;
    float turned(vec2 id){ float n = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453); return clamp((uWave * 1.3 - clamp(((id.x + .5) / ${TX.toFixed(1)} - .34) / .5, 0., 1.) - n * .1) / .2, 0., 1.); }`;
  const flat = new Mesh(new PlaneGeometry(CW, CH), new ShaderMaterial({
    uniforms: turns,
    vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: /* glsl */ `
      ${CLIP} ${TILE} uniform sampler2D uSoft; uniform float uGain, uStopped; uniform vec3 uC; varying vec2 v;
      void main(){
        float p = turned(floor(v * vec2(${TX}., ${TY}.)));
        vec3 c = p >= 1. || uStopped < .5 ? clip(v) : p <= 0. ? texture2D(uSoft, v).rgb : uC * .004;
        gl_FragColor = vec4(c * uGain, 1.);
      }`,
  }));
  const tile = new PlaneGeometry(CW / TX, CH / TY);
  tile.setAttribute("aId", new InstancedBufferAttribute(new Float32Array(Array.from({ length: TX * TY }, (_, i) => [i % TX, Math.floor(i / TX)]).flat()), 2));
  const tiles = new InstancedMesh(tile, new ShaderMaterial({
    side: 2, uniforms: turns,
    vertexShader: /* glsl */ `
      ${TILE} attribute vec2 aId; varying vec2 v, vId; varying float vP;
      void main(){
        float p = turned(aId), e = p * p * (3. - 2. * p), a = e * 3.14159265, up = sin(a);
        v = uv; vId = aId; vP = p;
        vec3 at = vec3(((aId + .5) / vec2(${TX}., ${TY}.) - .5) * vec2(${CW.toFixed(5)}, ${CH.toFixed(5)}), .02 + up * .3);
        gl_Position = p <= 0. || p >= 1. ? vec4(2., 2., 2., 1.) : projectionMatrix * modelViewMatrix * vec4(at + vec3(position.x * cos(a), position.y, -position.x * sin(a)), 1.);
      }`,
    fragmentShader: /* glsl */ `
      ${CLIP} uniform sampler2D uSoft; uniform float uGain; uniform vec3 uC; varying vec2 v, vId; varying float vP;
      void main(){
        bool back = vP > .5; vec2 q = (vId + vec2(back ? 1. - v.x : v.x, v.y)) / vec2(${TX}., ${TY}.), b = 1. - abs(v - .5) * 2.;
        vec3 c = back ? clip(q) : texture2D(uSoft, q).rgb; float up = sin(vP * 3.14159265);
        /* It catches the light as it goes over. */
        c = c * (1. - up * .35) + uC * up * (.07 + .9 * smoothstep(.16, 0., min(b.x, b.y)));
        gl_FragColor = vec4(c * uGain, 1.);
      }`,
  }), TX * TY);
  tiles.frustumCulled = false;
  for (let i = 0; i < TX * TY; i++) tiles.setMatrixAt(i, new Matrix4());
  const rim = new Mesh(new PlaneGeometry(CW + 0.18, CH + 0.18), new MeshBasicMaterial({ color: "#040405" }));
  rim.position.z = -0.02;
  front.add(flat, tiles, rim);
  const choppy = kit.letters("Choppy", 1), smoothly = kit.letters("Smooth", 1), blurry = kit.letters("Blurry", 1), sharp = kit.letters("Sharp", 1), fills = sign(kit, ["Fills the gaps"]), stand = new Group();
  stand.position.y = FLOOR;
  stand.add(choppy, smoothly, fills);
  group.add(wall, stage, cards, front, stand, blurry, sharp);

  /** How far to stand from one frame. */
  const near = (tall: boolean, va: number) => Math.max(CH / 0.5, (CW * (tall ? 0.96 : 1.8)) / va) / 0.84;

  type Key = { k: number; look: [number, number, number]; el: number; az: number; d: number };
  const far = (tall: boolean, va: number) => (2 * R + CW) / (2 * (tall ? 0.52 : 0.42) * va * (tall ? 1.08 : 0.76));
  /** The camera from the moment the phones leave. `from` is where it was over the crowd. */
  const view = (k: number, tall: boolean, va: number, from: Key): View => {
    const wide = tall ? 0.52 : 0.42, D = far(tall, va), c = MIDDLE, over: [number, number, number] = [0, 0.2, c[2] - R], end: [number, number, number] = [0, 0, c[2] + R], n = near(tall, va), rider: [number, number, number] = [RIDER[0], RIDER[1], c[2] + R], close = (tall ? CW * 0.5 : CW * 0.46) / va / (2 * wide), full = (Math.min(CH, CW / va) * 0.9) / (2 * FIT);
    const keys: Key[] = [
      from,
      { k: LAND, look: c, el: tall ? 42 : 28, az: -13, d: D * 1.1 },
      { k: HELD, look: c, el: tall ? 30 : 13.5, az: 3, d: D * 0.97 },
      { k: 37, look: over, el: 1.5, az: 0, d: n * 1.12 },
      { k: 38.15, look: over, el: 1.5, az: 0, d: n * 0.98 },
      { k: 39.2, look: c, el: tall ? 38 : 24, az: -12, d: D * 1.06 },
      { k: 41, look: c, el: tall ? 28 : 13, az: 15, d: D * 0.93 },
      { k: 42.75, look: rider, el: 2, az: -6, d: close * 1.04 },
      { k: 44.7, look: rider, el: 1, az: 5, d: close },
      { k: 46, look: end, el: 0, az: 0, d: full },
    ];
    const i = Math.min(keys.length - 2, Math.max(0, keys.findLastIndex((x) => k >= x.k))), a = keys[i], b = keys[i + 1], u = ramp(k, a.k, b.k), e = i === keys.length - 2 ? into(u, 1.8) : smooth(u);
    const el = (mix(a.el, b.el, e) * Math.PI) / 180, az = (mix(a.az, b.az, e) * Math.PI) / 180, d = b.k === 42.75 ? mix(a.d, b.d, e) : a.d * Math.pow(b.d / a.d, e), look = lerp3(a.look, b.look, e), in1 = i === keys.length - 2 ? e : 0;
    return { pos: [look[0] + Math.sin(az) * Math.cos(el) * d, look[1] + Math.sin(el) * d, look[2] + Math.cos(az) * Math.cos(el) * d], look, fov: 0, half: mix(wide, FIT, in1), near: Math.max(0.05, d * 0.03), shift: [0, (0.2 + 0.08 * smooth(ramp(k, 35.9, 36.8)) * (1 - smooth(ramp(k, 38.2, 39)))) * (1 - in1) * (1 - 0.7 * smooth(ramp(k, 41.6, 42.6)))] };
  };

  const one = new Matrix4(), p = new Vector3(), q = new Quaternion(), s = new Vector3(), turn = new Quaternion(), e3 = new Euler(), eye = new Vector3(), lift = new Vector3(), Y = new Vector3(0, 1, 0), lean = Math.atan2(-up.z, up.y);
  /** The wall, from the crowd to the ring. Its middle column is the far side of the ring. */
  const grow = (k: number, th: number) => {
    wall.visible = k < LAND;
    if (!wall.visible) return;
    const c = smooth(ramp(k, 33.3, LAND - 0.05)), e = smooth(ramp(k, 33.3, 34.5)), foot = mix(-((HIGH - 1) / 2) * PITCH, 0, e);
    lift.copy(up).lerp(Y, e).normalize();
    let n = 0;
    for (let j = 0; j < N; j++) {
      const along = -R * wrap(th + j * STEP - Math.PI), side = Math.abs(along) / HALF, at = curl(along, c);
      for (let i = 0; i < HIGH; i++) {
        const row = i - (HIGH - 1) / 2, away = Math.hypot(along, row * PITCH) / HALF;
        /* The one you were watching grows first. */
        const g = ramp(k, GROW + away * 0.55, GROW + away * 0.55 + 0.5), from = 33.82 + i * 0.026 - side * 0.12, drop = into(ramp(k, from, from + 0.46), 1.7);
        if (g <= 0 || (i > 0 && drop >= 1)) continue;
        p.set(at.x - MIDDLE[0], 0, at.z + mix(1, MIDDLE[2] - R, e) - MIDDLE[2]).addScaledVector(lift, foot + i * PITCH * (1 - drop));
        q.setFromEuler(e3.set(0, at.turn, 0)).multiply(turn.setFromEuler(e3.set(-lean * (1 - e), 0, 0)));
        s.setScalar(mix(0.8 / CW, 1, back(g, 1.1)));
        wall.setMatrixAt(n, one.compose(p, q, s));
        const cut = Math.floor((k - GROW - 0.35) * 3 - away * 1.2);
        shows.setXYZ(n++, j, cut < 0 ? -1 : cut % 6, smooth(ramp(k, 33.8 + side * 0.3, 34.1 + side * 0.3)));
      }
    }
    wall.count = n;
    wall.instanceMatrix.needsUpdate = shows.needsUpdate = true;
  };
  const set = (t: number, tall: boolean, va: number, pos: [number, number, number], light: Color) => {
    const k = beatOf(t), th = theta(k), run = stride(k) * N, slid = Math.PI * into(ramp(k, GATHER[0], GATHER[1]), 1.5), gathers = k >= GATHER[0];
    group.visible = k > GROW;
    if (!group.visible) return;
    shared.uPhase.value = Math.floor(run + 1e-3);
    shared.uMix.value = Math.max(0, run - Math.floor(run + 1e-3));
    shared.uRuns.value = k >= RUNS ? 1 : 0;
    shared.uHole.value = k >= RUNS ? 0 : smooth(ramp(k, HELD, HELD + 0.3));
    shared.uGain.value = 1 + hit(t, RUNS, 5) * 0.8 + hit(t, LAND, 6) * 0.7;
    shared.uP.value.forEach((_, j, all) => { all[j] = drawn(j, k); });

    grow(k, th);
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
    turns.uStopped.value = k >= STILL ? 1 : 0;
    turns.uWave.value = ramp(k, TURNS[0], TURNS[1]);
    tiles.visible = k > TURNS[0] && k < TURNS[1];
    u.uOn.value = smooth(ramp(k, LAND - 0.35, LAND - 0.05));
    u.uShow.value = smooth(ramp(k, LAND - 0.15, LAND + 0.35));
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
    for (const w of [blurry, sharp]) { fit(w, CW * (tall ? 0.26 : 0.11)); w.position.set(RIDER[0], RIDER[1] - CH * (tall ? 0.32 : 0.088), R + 0.4); }
    flip(blurry, t - beat(42.35), beat(43.2) - beat(42.35));
    flip(sharp, t - beat(44), beat(45.05) - beat(44));
  };
  return { group, view, set };
}
