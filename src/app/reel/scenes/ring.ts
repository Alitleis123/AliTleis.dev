import { CircleGeometry, Color, Euler, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, ShaderMaterial, Vector3 } from "three";
import { beat, beatOf } from "../cuts";
import { back, fit, hit, into, lerp3, mix, out, ramp, rise, sign, smooth, type Kit, type View } from "../kit";
import { VIDEO } from "./footage";
import { CLIP, FIT, HELD, LAND, N, RUNS, STILL, clipUniforms, runClip, stride } from "./gallop";
import { flip } from "./letters";

/** The ring is one gallop: 24 frames, stood in a circle on a round black stage. */
const R = 36, TURN = Math.PI * 2, STEP = TURN / N, CW = (TURN * R) / (N * 1.06), CH = (CW * 9) / 16;
const FLOOR = -CH / 2 - 0.9, STAGE = 47;
/** The middle of it, out in front of the crowd. */
const MIDDLE: [number, number, number] = [0, 0, 57];
/** The first phone leaves the crowd on this beat. */
export const LIFTS = 31.6;
/** They leave as this many ribbons, which wind out of the middle of the crowd and close up end to end. */
const ARMS = 1, EACH = N / ARMS;
/** How many places a ribbon goes through before it gets to the ring, and how much bigger each phone is than the one after it. */
const LEAD = 26, GROWS = 0.104;
/** It stops growing bit by bit over the last few places, so it runs into the ring without a corner. */
const EASES = 6, sized = (w: number) => Math.exp(GROWS * (w >= 0 ? 0 : w > -EASES ? (-w * w) / (2 * EASES) : w + EASES / 2));
/** The frames slide into one between these. */
const GATHER = [40.8, 41.85];
/** The line that sharpens the picture comes to the middle of the close look between the first two, waits there, and goes on between the last two. */
const LINE = [42.95, 43.35, 44.05, 44.45];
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
 * The phones come out of the crowd in one long ribbon, like film off a reel. It
 * winds round and closes up into a ring of 24 frames. Only every fourth one is
 * a drawing the show has. The rest go empty, and Upflow2x draws them in until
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

  /* The ribbon. Each frame of it is the edit until it gets to the ring, and then it is the frame it is going to be. */
  const pane = new PlaneGeometry(CW, CH), shows = new InstancedBufferAttribute(new Float32Array(N * 2), 2);
  pane.setAttribute("aS", shows);
  const film = new InstancedMesh(pane, new ShaderMaterial({
    side: 2, uniforms: { ...shared, uVid: { value: kit.textures.making } },
    vertexShader: "attribute vec2 aS; varying vec2 v, vS; void main(){ v = uv; vS = aS; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }",
    fragmentShader: /* glsl */ `
      ${VIDEO.replace(/uTex/g, "uVid")} ${FRAMES} uniform float uGain; varying vec2 v, vS;
      void main(){
        vec2 q = gl_FrontFacing ? v : vec2(1. - v.x, v.y), b = abs(q - .5) * 2., px = fwidth(q) * 2.;
        /* It changes along a line with a light on it, like film going past a gate. */
        float way = vS.y + .5 - v.x;
        vec3 c = mix(done(q), frame(vS.x, q, -1., px).rgb, smoothstep(-.06, .06, way)) + uC * exp(-abs(way) * 9.) * 1.1;
        float edge = max(smoothstep(.985 - px.x, .985, b.x), smoothstep(.973 - px.y, .973, b.y));
        gl_FragColor = vec4(c * uGain * (1. - edge * .92), 1.);
      }`,
  }), N);
  film.frustumCulled = false;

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

  /* Frame 0, once the rest slide in behind it. The line leaves the plugin's own 2x picture behind it. */
  const clip = clipUniforms(kit), front = new Group();
  const flat = new Mesh(new PlaneGeometry(CW, CH), new ShaderMaterial({
    uniforms: { ...clip, uSoft: { value: kit.textures.source }, uStopped: { value: 0 }, uLine: { value: 0 }, uC: shared.uC, uGain: shared.uGain },
    vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: /* glsl */ `
      ${CLIP} uniform sampler2D uSoft; uniform float uGain, uStopped, uLine; uniform vec3 uC; varying vec2 v;
      void main(){
        vec3 c = uStopped > .5 && v.x > uLine ? texture2D(uSoft, v).rgb : clip(v);
        float d = abs(v.x - uLine);
        c += uC * (exp(-d * 1300.) * 2.6 + exp(-d * 160.) * .12) * step(.001, uLine) * step(uLine, .999);
        gl_FragColor = vec4(c * uGain, 1.);
      }`,
  }));
  const rim = new Mesh(new PlaneGeometry(CW + 0.18, CH + 0.18), new MeshBasicMaterial({ color: "#040405" }));
  rim.position.z = -0.02;
  front.add(flat, rim);
  const choppy = kit.letters("Choppy", 1), smoothly = kit.letters("Smooth", 1), blurry = kit.letters("Blurry", 1), sharp = kit.letters("Sharp", 1), fills = sign(kit, ["Fills the gaps"]), stand = new Group();
  stand.position.y = FLOOR;
  stand.add(choppy, smoothly, fills);
  group.add(film, stage, cards, front, stand, blurry, sharp);

  /** How far to stand from one frame. */
  const near = (tall: boolean, va: number) => Math.max(CH / 0.5, (CW * (tall ? 0.96 : 1.8)) / va) / 0.84;

  type Key = { k: number; look: [number, number, number]; el: number; az: number; d: number };
  const far = (tall: boolean, va: number) => (2 * R + CW) / (2 * (tall ? 0.52 : 0.42) * va * (tall ? 1.08 : 0.76));
  /** The camera from the moment the phones leave. `from` is where it was over the crowd, and `goes` is how fast it was turning and backing off. */
  const view = (k: number, tall: boolean, va: number, from: Key, goes: { az: number; d: number }): View => {
    const wide = tall ? 0.52 : 0.42, D = far(tall, va), c = MIDDLE, over: [number, number, number] = [0, 0.2, c[2] - R], end: [number, number, number] = [0, 0, c[2] + R], n = near(tall, va), rider: [number, number, number] = [RIDER[0], RIDER[1], c[2] + R], close = (tall ? CW * 0.4 : CW * 0.46) / va / (2 * wide), full = (Math.min(CH, CW / va) * 0.9) / (2 * FIT);
    const keys: Key[] = [
      from,
      { k: LAND - 0.65, look: c, el: tall ? 42 : 28, az: -13, d: D * 1.1 },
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
    /* One line from the crowd to the ring, with no stop on the way. */
    const line = (f: (x: Key) => number, v = 0) => {
      const [p, q, r] = [f(keys[0]), f(keys[1]), f(keys[2])], m = (q - p) / (keys[1].k - keys[0].k), o = (r - q) / (keys[2].k - keys[1].k), mid = m * o > 0 ? (2 * m * o) / (m + o) : 0, n = b.k - a.k, u2 = u * u, u3 = u2 * u;
      return (2 * u3 - 3 * u2 + 1) * f(a) + (u3 - 2 * u2 + u) * n * (i ? mid : v) + (3 * u2 - 2 * u3) * f(b) + (u3 - u2) * n * (i ? 0 : mid);
    };
    const el = ((i < 2 ? line((x) => x.el) : mix(a.el, b.el, e)) * Math.PI) / 180, az = ((i < 2 ? line((x) => x.az, goes.az) : mix(a.az, b.az, e)) * Math.PI) / 180;
    const d = i < 2 ? Math.exp(line((x) => Math.log(x.d), goes.d)) : b.k === 42.75 ? mix(a.d, b.d, e) : a.d * Math.pow(b.d / a.d, e), look = lerp3(a.look, b.look, e), in1 = i === keys.length - 2 ? e : 0;
    return { pos: [look[0] + Math.sin(az) * Math.cos(el) * d, look[1] + Math.sin(el) * d, look[2] + Math.cos(az) * Math.cos(el) * d], look, up: lerp3(up.toArray(), [0, 1, 0], smooth(ramp(k, from.k, LAND - 0.65))), fov: 0, half: mix(wide, FIT, in1), near: Math.max(0.05, d * 0.03), shift: [0, (0.2 + 0.08 * smooth(ramp(k, 35.9, 36.8)) * (1 - smooth(ramp(k, 38.2, 39)))) * (1 - in1) * (1 - 0.7 * smooth(ramp(k, 41.6, 42.6)))] };
  };

  const one = new Matrix4(), p = new Vector3(), q = new Quaternion(), s = new Vector3(), e3 = new Euler(), eye = new Vector3();
  const slope = Math.atan2(up.y, -up.z), X = new Vector3(), Y = new Vector3(), Z = new Vector3(), away = new Vector3(), over = new Vector3();
  /**
   * The way a ribbon goes. `w` counts places: 0 is where it joins the ring, and before that it winds out of the
   * crowd. Every place is the same turn further round and a little bigger, so it never kinks. It starts flat on
   * the crowd and tips over until it is level.
   */
  const rail = (w: number, a0: number, to: Vector3) => {
    const a = a0 - w * STEP, r = R * sized(w), e = smooth(ramp(w, -LEAD, 0)), tip = slope * (1 - e);
    return to.set(Math.sin(a) * r, -Math.sin(tip) * Math.cos(a) * r + 6 * Math.sin(Math.PI * e), Math.cos(tip) * Math.cos(a) * r - (MIDDLE[2] - 1) * (1 - e));
  };
  const wind = (k: number, th: number) => {
    film.visible = k < LAND;
    if (!film.visible) return;
    const u = ramp(k, LIFTS, LAND), head = mix(-LEAD, EACH, mix(out(u, 1.5), smooth(u), 0.6));
    let n = 0;
    for (let arm = 0; arm < ARMS; arm++) for (let i = 0; i < EACH; i++) {
      const w = head - i, a0 = th + arm * EACH * STEP, a = a0 - w * STEP, e = smooth(ramp(w, -LEAD, 0)), tip = slope * (1 - e);
      if (w <= -LEAD) break;
      rail(w, a0, p);
      rail(w - 0.02, a0, X).sub(p).normalize();
      /* It lies flat at first, and stands up on its edge on the way to the ring. */
      over.set(0, Math.cos(tip), Math.sin(tip));
      away.set(Math.sin(a), -Math.sin(tip) * Math.cos(a), Math.cos(tip) * Math.cos(a));
      const stands = (Math.PI / 2) * smooth(ramp(w, -13, -0.5));
      Z.copy(over).multiplyScalar(Math.cos(stands)).addScaledVector(away, Math.sin(stands));
      Z.addScaledVector(X, -Z.dot(X)).normalize();
      Y.crossVectors(Z, X);
      one.makeBasis(X, Y, Z).scale(s.setScalar(sized(w) * smooth(ramp(w, -LEAD, -LEAD + 2)))).setPosition(p);
      film.setMatrixAt(n, one);
      shows.setXY(n++, ((arm - 1) * EACH + i + N * 2) % N, w);
    }
    film.count = n;
    film.instanceMatrix.needsUpdate = shows.needsUpdate = true;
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

    wind(k, th);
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
    const middle = 0.5 + RIDER[0] / CW, look = tall ? 0.5 : 0.34;
    flat.material.uniforms.uStopped.value = k >= STILL ? 1 : 0;
    flat.material.uniforms.uLine.value = k < LINE[0] ? 0 : k < LINE[2] ? mix(middle - look, middle, back(ramp(k, LINE[0], LINE[1]), 0.6)) : mix(middle, middle + look, into(ramp(k, LINE[2], LINE[3]), 1.6)) + (k >= LINE[3] ? 1 : 0);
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
    /* One word on each side of the line, and in the middle when it is the only one. */
    const beside = CW * (tall ? 0.098 : 0.085);
    for (const w of [blurry, sharp]) { fit(w, CW * (tall ? 0.145 : 0.115)); w.position.set(RIDER[0], RIDER[1] - CH * (tall ? 0.25 : 0.09), R + 0.4); }
    blurry.position.x += beside * smooth(ramp(k, LINE[0], LINE[1]));
    sharp.position.x -= beside * (1 - smooth(ramp(k, LINE[2] + 0.1, LINE[3] + 0.1)));
    flip(blurry, t - beat(42.35), beat(LINE[2]) - beat(42.35));
    flip(sharp, t - beat(LINE[1] - 0.1), beat(45.1) - beat(LINE[1] - 0.1));
  };
  return { group, view, set };
}
