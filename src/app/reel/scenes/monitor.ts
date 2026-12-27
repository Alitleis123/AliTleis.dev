import { BoxGeometry, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Object3D, PlaneGeometry, Quaternion, ShaderMaterial, Vector2, Vector3, Vector4 } from "three";
import { beat, beatOf } from "../cuts";
import { back, facing, find, fit, hit, into, lerp3, mix, orbit, out, ramp, rise, sign, smooth, type Kit, type Scene, type View } from "../kit";
import { haze } from "../world";
import { BUBBLE, CHAT, SEEN, message } from "./chat";
import { CLIP, FIT, FRAME, SPOT, clipUniforms, closeUp, runClip } from "./gallop";

/* One desktop runs across both screens. The PC is 1 wide, and x and y count from its bottom left corner. */
const PC = { w: 1, h: 0.5627 }, PAD = { w: 0.539, h: 0.4042 };
const BAR = 0.024;
const HOST = new Vector4(0.31, 0.29, 0.5, 0.32);

/** How big the iPad is here, and how far apart they are when there are more of them. */
const SCALE = 10.2, BODY = { w: 0.282 * SCALE, h: 0.2158 * SCALE }, APART = { x: BODY.w * 1.045, y: BODY.h * 1.05 };
/** There are 10,137 of them, and together they are the shape of the Clawtrate window. The first is in the middle of the bottom row. */
const COLS = 109, ROWS = 93, WALL = { w: COLS * APART.x, h: ROWS * APART.y };
/** The camera goes back from `CLOSE` to far enough to see them all, each moment as many times further as the last. */
const CLOSE = 6.4, BACK = [53.35, 55.15];
const grown = (k: number, end: number) => CLOSE * Math.pow(end / CLOSE, smooth(ramp(k, BACK[0], BACK[1])));

/** A screen that shows its own part of the desktop, so a window dragged between two of them is cut by the edges like a real one. */
const screen = (kit: Kit, clip: ReturnType<typeof clipUniforms>, shared: Record<string, { value: unknown }>, w: number, h: number) => new ShaderMaterial({
  uniforms: { ...clip, ...shared, uDesk: { value: kit.textures.desk }, uHost: { value: kit.textures.host }, uFrom: { value: new Vector2() }, uSize: { value: new Vector2(w, h) }, uOn: { value: 1 } },
  vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: /* glsl */ `
    ${CLIP} uniform sampler2D uDesk, uHost; uniform vec2 uFrom, uSize, uCur; uniform vec4 uWin, uApp; uniform float uOn, uGrab; varying vec2 v;
    float box(vec2 p, vec4 w){ vec2 d = abs(p - w.xy) - w.zw * .5; return max(d.x, d.y); }
    /* The pointer, tip at 0, 0. */
    float arrow(vec2 p){
      vec2 a[7] = vec2[7](vec2(0.), vec2(0., -.72), vec2(.165, -.565), vec2(.27, -.81), vec2(.375, -.765), vec2(.27, -.525), vec2(.5, -.5));
      float d = dot(p, p), s = 1.;
      for (int i = 0, j = 6; i < 7; j = i, i++) {
        vec2 e = a[j] - a[i], w = p - a[i], b = w - e * clamp(dot(w, e) / dot(e, e), 0., 1.);
        d = min(d, dot(b, b));
        bvec3 c = bvec3(p.y >= a[i].y, p.y < a[j].y, e.x * w.y > e.y * w.x);
        if (all(c) || all(not(c))) s = -s;
      }
      return s * sqrt(d);
    }
    void main(){
      vec2 p = uFrom + v * uSize;
      vec2 q = vec2(.5 + (v.x - .5) * uSize.x / uSize.y * .5625, v.y);
      vec3 c = texture2D(uDesk, q).rgb * .5;
      float px = fwidth(p.x);
      float d = box(p, uApp);
      c *= 1. - .6 * exp(-max(d, 0.) * 45.);
      vec2 a = (p - uApp.xy) / uApp.zw + .5;
      if (d < 0.) c = texture2D(uHost, a).rgb * .85;
      vec4 whole = vec4(uWin.x, uWin.y + ${(BAR / 2).toFixed(4)}, uWin.z, uWin.w + ${BAR.toFixed(4)});
      d = box(p, whole);
      c *= 1. - (.6 + .2 * uGrab) * exp(-max(d, 0.) * mix(45., 22., uGrab));
      vec3 edge = mix(vec3(.16, .14, .12), vec3(1., .62, .2), uGrab);
      if (d < .0022 + .0016 * uGrab) c = edge * (1. + uGrab);
      if (d < 0.) {
        vec2 f = (p - uWin.xy) / uWin.zw + .5;
        c = f.y > 1. ? mix(vec3(.045, .038, .032), vec3(.3, .17, .05), uGrab) : pixels(f) * 1.05;
        /* Three buttons on the title bar. */
        if (f.y > 1.) for (int i = 0; i < 3; i++) { vec2 b = p - vec2(uWin.x + uWin.z * .5 - .014 - float(i) * .019, uWin.y + uWin.w * .5 + ${(BAR / 2).toFixed(4)}); c = mix(c, vec3(.75), smoothstep(.0048 + px, .0048, length(b))); }
      }
      float m = arrow((p - uCur) / .052);
      c = mix(c, vec3(.01), smoothstep(.075, .035, m));
      c = mix(c, vec3(1.), smoothstep(.02, -.02, m));
      gl_FragColor = vec4(c * uOn, 1.);
    }`,
});

/**
 * The clip's pixels, from just over them. Each is a dark tower with its three
 * lights on the roof, and its windows are lit in the colour it has in the
 * picture. The ones along `LANE` stay low, so there is a street to follow. The
 * field moves with the camera. One unit is one pixel.
 */
const LANE = Math.round(SPOT[0] * 1920);
function lamps(clip: ReturnType<typeof clipUniforms>, small: boolean) {
  const nx = small ? 54 : 92, ny = small ? 84 : 128, n = nx * ny, box = new BoxGeometry(1, 1, 1), g = new InstancedBufferGeometry();
  g.index = box.index;
  for (const k of ["position", "normal"]) g.setAttribute(k, box.getAttribute(k));
  g.setAttribute("aAt", new InstancedBufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => [(i % nx) - nx / 2, Math.floor(i / nx) - ny * 0.16]).flat()), 2));
  g.instanceCount = n;
  const m = new Mesh(g, new ShaderMaterial({
    uniforms: { ...clip, uFoot: { value: new Vector2() }, uUp: { value: 0 }, uFar: { value: new Vector2(nx * 0.5, ny * 0.82) } },
    vertexShader: /* glsl */ `
      ${FRAME} attribute vec2 aAt; uniform vec2 uFoot, uFar; uniform float uUp; varying vec3 vC, vN, vL; varying float vH, vFar, vFade; varying vec2 vR;
      void main(){
        vec2 px = floor(uFoot) + aAt, q = (px + .5) / vec2(1920., 1080.);
        vec2 d = (px - uFoot) / uFar;
        float inside = step(0., q.x) * step(q.x, 1.) * step(0., q.y) * step(q.y, 1.);
        float r = fract(sin(dot(px, vec2(12.9898, 78.233))) * 43758.5453), s = fract(sin(dot(px, vec2(39.346, 11.135))) * 24634.6345), off = abs(px.x - ${LANE}.);
        float side = smoothstep(.5, 5., off), h = max(.002, uUp * (.14 + .22 * s * step(.5, off) + (1.2 + 2.2 * s + 6.5 * r * r * r) * side) * inside);
        vC = clip(q); vH = h; vR = vec2(r, s); vL = vec3(position.xy, (position.z + .5) * h); vN = normal; vFar = length(px - uFoot);
        vFade = mix(1., smoothstep(1., .25, length(d)), uUp);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(px + .5 + position.xy * .84, vL.z, 1.);
        if (inside < .5) gl_Position = vec4(2., 2., 2., 1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uUp; varying vec3 vC, vN, vL; varying float vH, vFar, vFade; varying vec2 vR;
      float rnd(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){
        float lum = dot(vC, vec3(.3, .55, .15)), haze = exp(-vFar * .045);
        /* The picture's own light, turned down to a cold night. */
        vec3 lit = mix(vC, lum * vec3(.42, .86, 1.3), .7), c;
        if (vN.z > .5) {
          /* Three lights on the roof. Flat they are the whole pixel, and up here they are lamps on black. */
          vec2 e = vL.xy * .84; vec3 x = abs(e.x - vec3(-.3, 0., .3)); float wide = mix(.12, .035, uUp), tall = mix(.42, .2, uUp), aa = fwidth(e.x) + .012;
          vec3 on = smoothstep(wide + aa, wide - aa, x) * smoothstep(tall + aa, tall - aa, abs(e.y)) * vC;
          c = (on.r * vec3(1., .13, .05) + on.g * vec3(.12, 1., .3) + on.b * vec3(.12, .3, 1.)) * mix(1.5, .7, uUp);
          c = mix(c, lit * .06, uUp * smoothstep(4., 12., vFar)) + lit * .02 * uUp;
        } else {
          float along = (abs(vN.x) > .5 ? vL.y : vL.x) + .5; vec2 at = vec2(along * 5., vL.z * 5.5), id = floor(at), f = abs(fract(at) - .5), aa = fwidth(at);
          float lamp = step(.42, rnd(id + floor(vR * 97.) + vN.xy * 7.)) * (.25 + .75 * rnd(id.yx + vR * 31.));
          float glass = smoothstep(.3 + aa.x, .3 - aa.x, f.x) * smoothstep(.27 + aa.y, .27 - aa.y, f.y) * step(.6, at.x + .6) * step(at.y, vH * 5.5 - .35);
          /* Too small to see one by one, they are a glow on the wall. */
          c = lit * mix(glass * lamp * 1.15, .15, smoothstep(.35, 1.1, max(aa.x, aa.y))) + lit * .035 * exp(-vL.z * 1.4);
        }
        gl_FragColor = vec4(c * vFade * mix(1., haze, uUp), 1.);
      }`,
  }));
  m.frustumCulled = false;
  m.layers.set(1);
  return m;
}

/**
 * Every install, as an iPad. Each one slides out from behind the one nearer the
 * first, ring after ring, as fast as the camera can see them. Then each turns
 * over and shows its own piece of one big window.
 */
function crowd(kit: Kit, clip: ReturnType<typeof clipUniforms>) {
  const n = COLS * ROWS, g = new InstancedBufferGeometry(), q = new PlaneGeometry(1, 1), at = new Float32Array(n * 3), rnd = new Float32Array(n * 4);
  g.index = q.index;
  for (const k of ["position", "uv"]) g.setAttribute(k, q.getAttribute(k));
  /* The beat the camera is far enough back for each ring to be most of the way to the edge of the screen. */
  const when = (r: number) => { let a = BACK[0], b = BACK[1]; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (grown(m, 430) < CLOSE + (r - 0.6) * 6.6) a = m; else b = m; } return a; };
  const rings = Array.from({ length: 60 }, (_, r) => when(r));
  for (let i = 0; i < n; i++) {
    const x = (i % COLS) - (COLS - 1) / 2, y = Math.floor(i / COLS), r = Math.max(Math.abs(x), y * 0.585);
    at.set([x, y, x || y ? mix(rings[Math.floor(r)], rings[Math.min(59, Math.floor(r) + 1)], r % 1) : BACK[1] - 0.6], i * 3);
  }
  for (let i = 0; i < rnd.length; i++) rnd[i] = Math.random();
  g.setAttribute("aAt", new InstancedBufferAttribute(at, 3));
  g.setAttribute("aR", new InstancedBufferAttribute(rnd, 4));
  g.instanceCount = n;
  const f = (x: number) => x.toFixed(4);
  const m = new Mesh(g, new ShaderMaterial({
    side: 2,
    uniforms: { uClip: clip.uTex, uDesk: { value: kit.textures.desk }, uHost: { value: kit.textures.host }, uTasks: { value: kit.textures.tasks }, uSay: { value: message() }, uK: { value: 0 }, uTurn: { value: 0 }, uShut: { value: 0 }, uPhase: { value: 0 }, uRest: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute vec3 aAt; attribute vec4 aR; uniform float uK, uTurn, uShut; varying vec2 vQ, vU, vB; varying float vOn, vEdge, vE; varying vec4 vR;
      void main(){
        vec2 grid = vec2(${COLS}., ${ROWS}.), cell = vec2(${f(APART.x)}, ${f(APART.y)}), u = (aAt.xy + vec2(${(COLS - 1) / 2}., 0.) + .5) / grid;
        float e = clamp((uK - aAt.z - aR.x * .05) / .3, 0., 1.); e = 1. - pow(1. - e, 3.); vE = e;
        /* It comes from whichever side the first one is on. */
        vec2 from = abs(aAt.x) >= aAt.y * .585 ? vec2(sign(aAt.x), 0.) : vec2(0., 1.);
        vec3 p = vec3(aAt.xy * cell - from * cell * (1. - e), -(1. - e) * .2);
        float turn = clamp((uTurn * 1.75 - length((u - vec2(${f(BUBBLE.x / CHAT.w)}, ${f(1 - BUBBLE.y / CHAT.h)})) * vec2(1.25, .9)) * 1.1 - aR.y * .05) / .34, 0., 1.);
        turn = turn * turn * (3. - 2. * turn);
        vOn = turn; vEdge = sin(turn * 3.1416);
        /* As they close up into one screen the gaps between them go. */
        vec2 size = mix(vec2(${f(BODY.w)}, ${f(BODY.h)}), cell * 1.002, uShut);
        float a = turn * 3.1416; vec3 l = vec3(position.x * size.x * cos(a), position.y * size.y, -position.x * size.x * sin(a));
        /* Its picture is the right way round on both sides. */
        vQ = vec2(turn > .5 ? 1. - uv.x : uv.x, uv.y); vU = (aAt.xy + vec2(${(COLS - 1) / 2}., 0.) + vQ) / grid; vR = aR; vB = (vQ - .5) * vec2(${f(BODY.w / BODY.h)}, 1.);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p + l, 1.);
        if (e <= 0.) gl_Position = vec4(2., 2., 2., 1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uClip, uDesk, uHost, uTasks, uSay; uniform float uShut, uPhase, uRest; varying vec2 vQ, vU, vB; varying float vOn, vEdge, vE; varying vec4 vR;
      float box(vec2 p, vec2 h, float r){ vec2 d = abs(p) - h + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
      void main(){
        float px = fwidth(vB.y), open = 1. - uShut; vec2 half2 = vec2(${f(BODY.w / BODY.h / 2)}, .5);
        float body = box(vB, half2, .075 * open);
        if (body > px * .5 && uShut < .99) discard;
        float glass = box(vB, half2 * vec2(.936, .918), .03);
        /* What somebody has open on it: his clip, the app itself or nothing. */
        vec2 s = (vQ - .5) / vec2(.936, .918) + .5; float kind = fract(vR.w * 13.);
        vec3 own = texture2D(uDesk, vec2(.14 + s.x * .72, s.y)).rgb * .62;
        vec2 w = (s - vec2(.5 + (vR.z - .5) * .1, .53)) / vec2(.84, .63) + .5, in1 = step(0., w) * step(w, vec2(1.));
        if (in1.x * in1.y > 0.) {
          float n = mod(floor(uPhase + vR.y * 24.), 24.); vec2 at = vec2(mod(n, 4.) * .25, 1. - (floor(n / 4.) + 1.) / 6.);
          if (kind < .5) own = texture2D(uClip, at + clamp(w, .01, .99) * vec2(.25, 1. / 6.)).rgb;
          else if (kind < .75) own = texture2D(uHost, w).rgb * .95;
        }
        own *= .55 + .6 * fract(vR.w * 29.);
        vec3 c = texture2D(uTasks, vU).rgb;
        vec2 p = vec2(vU.x * ${CHAT.w}., (1. - vU.y) * ${CHAT.h}.), m = (p - vec2(${BUBBLE.x}., ${BUBBLE.y})) / vec2(${BUBBLE.w}., ${BUBBLE.h}.) + .5;
        c *= uRest;
        /* The message in it, drawn sharp enough to go right up to. */
        if (m.x > 0. && m.x < 1. && m.y > 0. && m.y < 1.) { vec4 t = texture2D(uSay, vec2(m.x, 1. - m.y)); c = mix(c, t.rgb * ${SEEN[2]}, t.a); }
        c = mix(own, c, step(.5, vOn));
        /* Black round the screen, and light along its metal edge. */
        float bezel = smoothstep(-px, px, glass) * open, metal = smoothstep(-.022 - px, -.022, body) * open * smoothstep(.12, .04, px);
        c = mix(c, vec3(.003), bezel) + vec3(1., .74, .46) * metal * (.10 + .5 * max(0., dot(vB, vec2(-.5, .86)) / (length(vB) + .001)));
        c += vec3(1., .72, .42) * vEdge * .16;
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  m.frustumCulled = false;
  return m;
}

/** Over a screen's own lights and straight back out to the PC it belongs to. The iPad beside it wakes up as the second screen, and a window is dragged across the gap. Then there are 10,000 of them, and they are all one screen. */
export function monitor(kit: Kit): Scene {
  const group = new Group();
  const pc = kit.models.monitor!, pad = kit.models.ipad!;
  pc.scale.setScalar(8.4);
  pad.scale.setScalar(SCALE);
  group.add(pc, pad);
  const clip = clipUniforms(kit);
  const win = new Vector4(), app = new Vector4(), cur = new Vector2(), grab = { value: 0 };
  const shared = { uWin: { value: win }, uApp: { value: app }, uCur: { value: cur }, uGrab: grab };
  const pcFace = find(pc, "screen") as Mesh, padFace = find(pad, "screen") as Mesh;
  const pcLook = screen(kit, clip, shared, PC.w, PC.h), padLook = screen(kit, clip, shared, PAD.w, PAD.h);
  pcFace.material = pcLook;
  padFace.material = padLook;

  /** A spot on a screen, in that screen's own axes. */
  const spot = (face: Mesh, z: number) => {
    face.geometry.computeBoundingBox();
    const b = face.geometry.boundingBox!, o = new Object3D();
    face.add(o);
    return { o, w: b.max.x - b.min.x, h: b.max.y - b.min.y, x: (b.min.x + b.max.x) / 2, y: (b.min.y + b.max.y) / 2, z: b.max.z + z };
  };
  const from = spot(pcFace, 0.002);
  const field = lamps(clip, kit.small), wall = crowd(kit, clip), say = new Object3D();
  group.add(field, wall, say);
  const count = sign(kit, ["10,000+ installs"], ["10,000+", "installs"]), plus = kit.letters("Plus an iPad", 1);
  const glow = haze("#ffab52", 15);
  glow.position.set(0, 2.4, -6);
  group.add(count, plus, glow);
  /* The message in the big window. The next chapter starts on it. */
  const wide = (WALL.w * BUBBLE.w) / CHAT.w;
  const v0 = new Vector3(), q0 = new Quaternion(), ahead = new Vector3(), over = new Vector3(), away = new Vector3();

  /** Where the camera is over the pixels, in pixels, and how far it has tipped up from straight at them. */
  const flight = (k: number) => {
    const down = smooth(ramp(k, 45, 45.95)), up = into(ramp(k, 47.05, 47.95), 1.8);
    return { x: LANE + 0.5 - 960, y: (SPOT[1] - 0.5) * 1080 + 34 * mix(ramp(k, 45.3, 47.7), smooth(ramp(k, 45.3, 47.7)), 0.6), z: mix(24, 1.9, down) * Math.pow(18, up), tip: 1.46 * smooth(ramp(k, 45.1, 45.95)) * (1 - smooth(ramp(k, 47, 47.8))), lean: Math.sin(ramp(k, 45.6, 47.6) * Math.PI * 2) * 0.05 };
  };
  const between = (k: number, half: number, up: number): View => {
    from.o.matrixWorld.decompose(over, q0, v0);
    const px = (v0.x * from.w * 0.4) / 1920, f = flight(k);
    over.add(ahead.set(f.x * px, f.y * px, f.z * px).applyQuaternion(q0));
    ahead.set(0, Math.sin(f.tip), -Math.cos(f.tip)).applyQuaternion(q0);
    away.set(Math.sin(f.lean) * 0.6, Math.cos(f.tip), Math.sin(f.tip)).applyQuaternion(q0);
    return { pos: over.toArray(), look: over.clone().addScaledVector(ahead, 40 * px).toArray(), up: away.toArray(), fov: 0, half, near: f.z * px * 0.1, shift: [0, up] };
  };
  /** The middle of the two of them, and of the wall. */
  const MID = 0, first = (tall: boolean): [number, number, number] => (tall ? [0, 1.72, 1.1] : [2.48, 2.42, 0.42]);
  const all = (tall: boolean, va: number) => Math.max(WALL.h / 0.62, (WALL.w * (tall ? 1.04 : 1.1)) / va) / 0.84;

  return {
    group,
    jolts: [[49, 0.6], [51, 0.3], [53, 0.8]],
    shots: [
      /* Down to the lights, low over them, and straight back out until they are a window on a PC. */
      { k: 45, view: (u, s, tall, va) => {
        const k = beatOf(beat(45) + s), r = smooth(ramp(k, 45, 45.8)) * (1 - smooth(ramp(k, 47, 47.8))), low = between(Math.min(k, 47.95), mix(FIT, 0.52, r), 0.16 * r);
        if (k < 45.25) { const w = from.o.getWorldScale(v0).x * from.w * 0.4, a = smooth(ramp(k, 45, 45.25)), f = closeUp(from.o, w, (w * 9) / 16, va, 1, [0, 0], tall ? 1.04 : 1.32); return { ...low, pos: lerp3(f.pos, low.pos, a), look: lerp3(f.look, low.look, a), near: Math.min(f.near!, low.near!) }; }
        const e = smooth(ramp(k, 47.6, 49.05));
        if (e <= 0) return low;
        const far = orbit([MID, 0, 0], mix(-11, -5, u), tall ? 11 : 8.9, mix(2.1, 2.25, u)), look: [number, number, number] = tall ? [0, 2.75, 0] : [MID, 2.42, 0];
        /* Each moment as many times further out as the last, which is what makes it feel like one long way. */
        const start = new Vector3(...low.look).distanceTo(new Vector3(...low.pos)), end = new Vector3(...far).distanceTo(new Vector3(...look)), d = start * Math.pow(end / start, e), g = (d - start) / (end - start);
        return { pos: lerp3(low.pos, far, g), look: lerp3(low.look, look, g), up: lerp3(low.up!, [0, 1, 0], g), fov: 0, near: Math.min(0.05, d * 0.06), half: mix(low.half!, tall ? 0.62 : 0.4, g), shift: [0, 0.2 * g] };
      } },
      { k: 49.1, join: { how: "move", pre: 0.05, post: 0.9 }, view: (u, s, tall) => ({ pos: orbit([MID, 0, 0], mix(-5, 5, smooth(u)), tall ? mix(11, 10.4, u) : mix(8.9, 8.4, u), 2.25), look: tall ? [0, 2.75, 0] : [MID, 2.42, 0], fov: 0, half: tall ? 0.62 : 0.4, shift: [0, 0.2] }) },
      /* In close where the two screens meet, for the window that is on both. */
      { k: 51, join: { how: "move", pre: 0.6, post: 0.9 }, view: (u, s, tall) => {
        if (tall) return { pos: [mix(-0.3, 0.3, u), 3.1, 8.2], look: [0, 2.6, 0.3], fov: 22 };
        const k = beatOf(beat(51) + s), x = mix(mix(0.85, 0.95, u), 2.3, smooth(ramp(k, 52.1, 53.1)));
        return { pos: [x - 0.1, 2.5, 6.5], look: [x, 2.5, 0], fov: 33 };
      } },
      /* Square on to the iPad and straight back, for as long as there are more of them. Then in on the message in the window they make. */
      { k: 53, join: { how: "move", pre: 0.45, post: 0.6 }, view: (u, s, tall, va) => {
        const k = beatOf(beat(53) + s), [x, y, z] = first(tall), end = all(tall, va), d = grown(k, end) * (1 + 0.03 * ramp(k, 55.2, 56.4)), g = (d - CLOSE) / (end - CLOSE);
        const f = facing(say, wide * SEEN[0], wide * SEEN[1], FIT, va, 1), close = smooth(ramp(k, 55.95, 57)), mid = y + (Math.min(ROWS, 1 + Math.max(0, (d - CLOSE) / 6.6) / 0.585) - 1) * APART.y / 2;
        const pos: [number, number, number] = [x, mid, z + d], near = f.pos[2] - z, back = d * Math.pow(near / d, close), w = (d - back) / (d - near);
        return { pos: [mix(pos[0], f.pos[0], w), mix(pos[1], f.pos[1], w), z + back], look: [mix(pos[0], f.pos[0], w), mix(pos[1], f.pos[1], w), z], fov: 0, near: Math.max(0.05, back * 0.02), half: mix(mix(tall ? 0.52 : 0.4, 0.42, Math.min(1, g * 8)), FIT, close), shift: [0, 0.2 * (1 - close)] };
      } },
    ],
    at(t, fx, now, tall, va) {
      const land = hit(t, 53, 6), k = beatOf(t), level = 1 - smooth(ramp(k, 52.6, 53.4)), home = first(tall);
      /* It goes under when there is only the iPad to look at. */
      pc.position.set(tall ? 0 : -1.55, (tall ? 1.75 : 0.05) - 7 * into(ramp(k, 53.1, 53.75), 2), 0);
      pc.rotation.y = tall ? 0 : 0.07;
      pad.position.set(home[0], home[1] + (Math.sin(now * 0.9) * 0.025 - land * 0.05) * level, home[2]);
      pad.rotation.set((tall ? -0.05 : -0.02) * level, (tall ? 0 : -0.13) * level, 0);
      wall.position.set(home[0], home[1], home[2] - 0.05);
      say.position.set(home[0] + (BUBBLE.x / CHAT.w - 0.5) * WALL.w, home[1] - APART.y / 2 + (1 - BUBBLE.y / CHAT.h) * WALL.h, home[2]);
      group.updateMatrixWorld(true);
      (padLook.uniforms.uFrom.value as Vector2).set(...(tall ? [(PC.w - PAD.w) / 2, -PAD.h] as const : [PC.w, 0.045] as const));

      /* The drag. It stops halfway, so one window is on two screens. */
      const a: [number, number] = tall ? [0.62, 0.29] : [0.755, 0.27];
      const half: [number, number] = tall ? [0.5, -0.012] : [1.0, 0.262];
      const b: [number, number] = tall ? [0.5, -0.214] : [PC.w + PAD.w / 2, 0.237];
      const go = smooth(ramp(t, beat(50.6), beat(51.45))), on = smooth(ramp(t, beat(52.25), beat(53)));
      const x = mix(mix(a[0], half[0], go), b[0], on) + (go === 1 && on === 0 ? Math.sin((t - beat(51.45)) * 3) * 0.006 : 0), y = mix(mix(a[1], half[1], go), b[1], on);
      const w = mix(0.4, 0.45, back(ramp(t, beat(53), beat(53.4)), 1.2));
      win.set(x, y, w, (w * 9) / 16);
      app.copy(HOST);
      grab.value = smooth(ramp(t, beat(50.25), beat(50.5))) * (1 - smooth(ramp(t, beat(53), beat(53.3))));
      /* The pointer comes for the title bar, carries the window over and goes home. */
      const hold: [number, number] = [x + 0.03, y + win.w / 2 + BAR * 0.45], come = smooth(ramp(t, beat(49.2), beat(50.2))), away1 = smooth(ramp(t, beat(53.2), beat(53.9)));
      cur.set(mix(mix(0.42, hold[0], come), PC.w + PAD.w * 0.8, away1), mix(mix(0.12, hold[1], come), 0.1, away1));
      runClip(clip, t);
      from.o.position.set(from.x + (a[0] - 0.5) * from.w, from.y + (a[1] / PC.h - 0.5) * from.h, from.z);
      from.o.updateMatrixWorld();

      const f = flight(k), up = smooth(ramp(k, 45.05, 45.8)) * (1 - smooth(ramp(k, 47.1, 47.85)));
      field.visible = k < 47.95;
      from.o.matrixWorld.decompose(field.position, field.quaternion, v0);
      const px = (v0.x * from.w * 0.4) / 1920;
      /* It counts pixels from the corner of the clip. */
      field.position.add(v0.set(-960 * px, -540 * px, 0.02 * px).applyQuaternion(field.quaternion));
      field.scale.setScalar(px);
      field.material.uniforms.uFoot.value.set(f.x + 960, f.y + 540);
      field.material.uniforms.uUp.value = up;
      /* The screen itself is the ground between them. */
      pcLook.uniforms.uOn.value = 1 - 0.985 * smooth(ramp(up, 0, 0.35));

      const w1 = wall.material.uniforms;
      wall.visible = k > BACK[0] - 0.1;
      w1.uK.value = k;
      w1.uTurn.value = ramp(k, 54.95, 56.4);
      w1.uShut.value = smooth(ramp(k, 55.9, 56.6));
      w1.uRest.value = mix(1, 0.75, smooth(ramp(k, 56.2, 57)));
      w1.uPhase.value = (k - 53) * 16;
      pc.visible = k < 53.8;
      pad.visible = k < 55.2;
      padLook.uniforms.uOn.value = t < beat(49) ? 0.012 : out(ramp(t, beat(49), beat(49) + 0.3)) * (1 + hit(t, 49, 5) * 1.4);
      fit(plus, tall ? 3.4 : 4.4);
      plus.position.set(tall ? 0 : MID, tall ? 0.05 : 0.36, tall ? 2 : 1.1);
      rise(plus, t - beat(49.1), beat(50.45) - beat(49.1), 0.03);
      const deep = all(tall, va) * (tall ? 0.24 : 0.1), size = WALL.w * (tall ? 0.5 : 0.66);
      count.stand([home[0], 0, deep], tall ? [size, size * 0.78] : [size], tall);
      count.show(t - beat(54.8), beat(tall ? 55.8 : 55.95) - beat(54.8), 0.02);
      fx.flash = hit(t, 49, 14) * 0.16 + hit(t, 53, 16) * 0.12;
      fx.split = hit(t, 49, 6) * 0.4 + land * 0.4;
      fx.blur = mix(0.3, 0.14, ramp(k, 53.3, 53.6) * (1 - ramp(k, 55.2, 56)));
      fx.bloom = 0.38;
      fx.sky = 0.75;
      fx.rain = k < 48.2 ? 0 : 1;
      fx.turn = 1.1 + (t - beat(45)) * 0.2;
      fx.rays = hit(t, 49, 1.8) * 0.4;
      fx.raysAt.set(2.5, 2.4, 0.4);
      fx.rings.push({ x: tall ? 0 : 2.4, z: 0.6, age: t - beat(49), power: 1.4 }, { x: tall ? 0 : 2.4, z: 0.6, age: t - beat(53), power: 1.1 });
      glow.material.uniforms.uP.value = 0.1;
    },
  };
}
