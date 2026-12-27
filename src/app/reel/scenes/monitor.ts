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

/** The wall of iPads. There are 10,044 of them, and together they are the shape of the Clawtrate window. */
const COLS = 108, ROWS = 93, WALL = { w: 30, h: (30 * CHAT.h) / CHAT.w, y: 0.7, z: -13 };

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
 * The clip's pixels, from in between them. Each is three lights, and each light
 * is a tower, taller the brighter it is. The ones along `LANE` stay low, so
 * there is an avenue to fly down. The field follows the camera. One unit is one pixel.
 */
const LANE = Math.round(SPOT[0] * 1920);
function lamps(clip: ReturnType<typeof clipUniforms>, small: boolean) {
  const nx = small ? 40 : 64, ny = small ? 46 : 76, n = nx * ny * 3, box = new BoxGeometry(1, 1, 1), g = new InstancedBufferGeometry();
  g.index = box.index;
  for (const k of ["position", "normal"]) g.setAttribute(k, box.getAttribute(k));
  g.setAttribute("aAt", new InstancedBufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => { const p = Math.floor(i / 3); return [(p % nx) - nx / 2, Math.floor(p / nx) - ny * 0.3, i % 3]; }).flat()), 3));
  g.instanceCount = n;
  const m = new Mesh(g, new ShaderMaterial({
    uniforms: { ...clip, uFoot: { value: new Vector2() }, uUp: { value: 0 }, uFar: { value: nx * 0.5 } },
    vertexShader: /* glsl */ `
      ${FRAME} attribute vec3 aAt; uniform vec2 uFoot; uniform float uUp, uFar; varying vec3 vC, vN; varying float vH, vZ, vR;
      void main(){
        vec2 px = floor(uFoot) + aAt.xy, q = (px + .5) / vec2(1920., 1080.);
        vec3 c = clip(q); float on = aAt.z < .5 ? c.r : aAt.z < 1.5 ? c.g : c.b;
        vec2 d = (px - uFoot) / vec2(uFar, uFar * 1.6);
        float inside = step(0., q.x) * step(q.x, 1.) * step(0., q.y) * step(q.y, 1.);
        float r = fract(sin(dot(vec3(px, aAt.z), vec3(12.9898, 78.233, 37.719))) * 43758.5453), lane = smoothstep(.9, 2.6, abs(px.x + .5 - ${LANE}.));
        float fade = smoothstep(1., .35, length(d)), h = max(.001, uUp * (.3 + on * (.5 + 1.6 * r + 11. * pow(r, 5.) + 2.4 * lane * r) * mix(.12, 1., lane)) * smoothstep(1., .75, length(d)) * inside);
        vC = (aAt.z < .5 ? vec3(1., .04, .015) : aAt.z < 1.5 ? vec3(.03, 1., .1) : vec3(.03, .12, 1.)) * (on + .015) * mix(1., fade, uUp);
        vN = normal; vH = h; vZ = position.z + .5; vR = r;
        vec3 p = vec3(px.x + .2 + aAt.z * .3 + position.x * .21, px.y + .5 + position.y * .84, vZ * h);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
        if (inside < .5) gl_Position = vec4(2., 2., 2., 1.);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vC, vN; varying float vH, vZ, vR;
      void main(){
        /* Brightest at the top, and lit in floors down the sides, some of them dark. */
        float side = 1. - step(.5, vN.z), y = vZ * vH * 3.2, px = fwidth(y), f = abs(fract(y) - .5) * 2.;
        float floors = mix(smoothstep(1., .82, f) * (.25 + 1.1 * step(.35, fract(sin(floor(y) * 7.13 + vR * 91.) * 437.5))), .75, smoothstep(.3, .9, px));
        gl_FragColor = vec4(vC * mix(3.1, (.3 + 1.6 * pow(vZ, 4.)) * mix(1., floors, smoothstep(.4, 1.2, vH)), side), 1.);
      }`,
  }));
  m.frustumCulled = false;
  return m;
}

/**
 * Every install, as an iPad. They pour out of the one on the right and make a
 * wall, and then each turns over and shows its own piece of one big window.
 * `uFrom` is where that iPad is, with its width.
 */
function crowd(kit: Kit) {
  const n = COLS * ROWS, g = new InstancedBufferGeometry(), q = new PlaneGeometry(1, 1), at = new Float32Array(n * 2), rnd = new Float32Array(n * 4);
  g.index = q.index;
  for (const k of ["position", "uv"]) g.setAttribute(k, q.getAttribute(k));
  for (let i = 0; i < n; i++) { at[i * 2] = i % COLS; at[i * 2 + 1] = Math.floor(i / COLS); }
  for (let i = 0; i < rnd.length; i++) rnd[i] = Math.random();
  g.setAttribute("aAt", new InstancedBufferAttribute(at, 2));
  g.setAttribute("aR", new InstancedBufferAttribute(rnd, 4));
  g.instanceCount = n;
  const m = new Mesh(g, new ShaderMaterial({
    side: 2,
    uniforms: { uDesk: { value: kit.textures.desk }, uTasks: { value: kit.textures.tasks }, uSay: { value: message() }, uFrom: { value: new Vector4() }, uGo: { value: 0 }, uTurn: { value: 0 }, uShut: { value: 0 }, uNow: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec2 aAt; attribute vec4 aR; uniform vec4 uFrom; uniform float uGo, uTurn, uNow; varying vec2 vQ, vU; varying float vOn, vR, vEdge, vE;
      void main(){
        vec2 grid = vec2(${COLS}., ${ROWS}.), u = (aAt + .5) / grid, size = vec2(${WALL.w}., ${WALL.h.toFixed(4)}) / grid;
        vec3 home = vec3((u.x - .5) * ${WALL.w}., ${WALL.y} + u.y * ${WALL.h.toFixed(4)}, ${WALL.z}.);
        /* The nearest places fill first. */
        float far = length((home.xy - uFrom.xy) / vec2(22., 21.)), e = clamp((uGo * 1.9 - far * .95 - aR.x * .25) / .7, 0., 1.);
        e = e * e * (3. - 2. * e); vE = e;
        vec3 p = mix(uFrom.xyz, home, e);
        /* Out towards you first, then round and back into the wall. */
        float arc = sin(e * 3.1416);
        p += vec3((aR.y - .5) * 5., (aR.z - .3) * 4.5, 5. + aR.w * 6.) * arc;
        float turn = clamp((uTurn * 1.7 - length((u - vec2(${(BUBBLE.x / CHAT.w).toFixed(3)}, ${(1 - BUBBLE.y / CHAT.h).toFixed(3)})) * vec2(1.2, 1.)) * 1.05 - aR.x * .06) / .3, 0., 1.);
        turn = turn * turn * (3. - 2. * turn);
        vOn = turn; vEdge = sin(turn * 3.1416);
        float a = turn * 3.1416 + (1. - e) * (3. + aR.y * 6.), b = (1. - e) * (aR.z - .5) * 9.;
        vec2 s = mix(vec2(uFrom.w, uFrom.w * .75) * .5, size, smoothstep(0., .55, e));
        vec3 l = vec3(position.x * s.x, position.y * s.y, 0.);
        l = vec3(l.x * cos(a), l.y, -l.x * sin(a)); l = vec3(l.x, l.y * cos(b) - l.z * sin(b), l.y * sin(b) + l.z * cos(b));
        p.z += vEdge * .25;
        /* Its picture is the right way round on both sides. */
        vQ = vec2(turn > .5 ? 1. - uv.x : uv.x, uv.y); vU = (aAt + vQ) / grid; vR = aR.w;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p + l, 1.);
        if (e <= 0.) gl_Position = vec4(2., 2., 2., 1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uDesk, uTasks, uSay; uniform float uShut, uNow; varying vec2 vQ, vU; varying float vOn, vR, vEdge, vE;
      void main(){
        vec2 b = abs(vQ - .5) * 2., px = fwidth(vQ) * 2.; float open = 1. - uShut;
        float frame = max(smoothstep(1. - .07 * open - px.x, 1. - .07 * open + px.x * .2, b.x), smoothstep(1. - .09 * open - px.y, 1. - .09 * open + px.y * .2, b.y)) * smoothstep(0., .3, open) * smoothstep(.3, .1, max(px.x, px.y));
        vec3 own = texture2D(uDesk, vec2(.2 + vQ.x * .6, vQ.y)).rgb * (.6 + .8 * fract(vR * 7.));
        /* The window that landed on the first one is on all of them. */
        vec2 w = abs(vQ - vec2(.5, .52)) - vec2(.34, .26);
        float kind = fract(vR * 13.);
        vec3 lit = kind < .4 ? vec3(.2, .34, .5) : kind < .7 ? vec3(.75, .42, .14) : kind < .86 ? vec3(.1, .5, .42) : vec3(.62, .58, .52);
        own = mix(own, lit * (.35 + .9 * fract(vR * 29.)) * (.85 + .15 * sin(uNow * 2. + vR * 40.)), step(max(w.x, w.y), 0.));
        vec3 c = texture2D(uTasks, vU).rgb;
        vec2 p = vec2(vU.x * ${CHAT.w}., (1. - vU.y) * ${CHAT.h}.), m = (p - vec2(${BUBBLE.x}., ${BUBBLE.y})) / vec2(${BUBBLE.w}., ${BUBBLE.h}.) + .5;
        /* The message in it, drawn sharp enough to go right up to. */
        if (m.x > 0. && m.x < 1. && m.y > 0. && m.y < 1.) { vec4 s = texture2D(uSay, vec2(m.x, 1. - m.y)); c = mix(c, s.rgb * ${SEEN[2]}, s.a); }
        c = mix(own, c, step(.5, vOn));
        c = mix(c, vec3(.004), frame) + vec3(1., .72, .4) * vEdge * .35;
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  m.frustumCulled = false;
  return m;
}

/** Out from between a screen's own lights to the PC it belongs to. The iPad beside it wakes up as the second screen, and a window is dragged across the gap. Then there are 10,000 of them, and they are all one screen. */
export function monitor(kit: Kit): Scene {
  const group = new Group();
  const pc = kit.models.monitor!, pad = kit.models.ipad!;
  pc.scale.setScalar(8.4);
  pad.scale.setScalar(10.2);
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
  const from = spot(pcFace, 0.002), tablet = spot(padFace, 0.002);
  const field = lamps(clip, kit.small), wall = crowd(kit), say = new Object3D();
  /* The message in the big window. The next chapter starts on it. */
  const wide = (WALL.w * BUBBLE.w) / CHAT.w;
  say.position.set(((BUBBLE.x - CHAT.w / 2) / CHAT.w) * WALL.w, WALL.y + (0.5 - (BUBBLE.y - CHAT.h / 2) / CHAT.h) * WALL.h, WALL.z);
  say.updateMatrixWorld();
  group.add(field, wall);
  const one = kit.letters("One screen", 1), count = sign(kit, ["10,000+ installs"], ["10,000+", "installs"]), plus = kit.letters("Plus an iPad", 1);
  const glow = haze("#ffab52", 15);
  glow.position.set(0, 2.4, -6);
  group.add(one, count, plus, glow);
  const v0 = new Vector3(), q0 = new Quaternion(), ahead = new Vector3(), over = new Vector3(), away = new Vector3();

  /** Where the camera is over the pixels, in pixels, and how far it has tipped up from straight at them. */
  const flight = (k: number) => {
    const go = ramp(k, 45.1, 47.4), high = mix(24, 1.9, smooth(ramp(k, 45, 45.65)));
    return { x: LANE - 960 + Math.sin(go * 6) * 0.25, y: (SPOT[1] - 0.5) * 1080 + 25 * go, z: high * Math.pow(29, into(ramp(k, 46.85, 47.35), 2)), tip: 1.5 * smooth(ramp(k, 45.02, 45.6)) * (1 - smooth(ramp(k, 46.85, 47.33))), lean: Math.sin(ramp(k, 45.3, 47) * Math.PI * 2) * 0.16 };
  };
  const between = (k: number, half: number, up: number): View => {
    from.o.matrixWorld.decompose(over, q0, v0);
    const px = (v0.x * from.w * 0.4) / 1920, f = flight(k);
    over.add(ahead.set(f.x * px, f.y * px, f.z * px).applyQuaternion(q0));
    ahead.set(0, Math.sin(f.tip), -Math.cos(f.tip)).applyQuaternion(q0);
    away.set(Math.sin(f.lean) * 0.6, Math.cos(f.tip), Math.sin(f.tip)).applyQuaternion(q0);
    return { pos: over.toArray(), look: over.clone().addScaledVector(ahead, 40 * px).toArray(), up: away.toArray(), fov: 0, half, near: f.z * px * 0.06, shift: [0, up] };
  };
  const desk = (u: number, tall: boolean): [number, number, number] => orbit([0.5, 0, 0], mix(9, 2, u), tall ? 8.8 : 9.3, 1.9);

  return {
    group,
    jolts: [[49, 0.9], [51, 0.4], [53, 1.1]],
    shots: [
      /* Down between the lights, along the street of them, and up and out until it is a window on a PC. */
      { k: 45, view: (u, s, tall, va) => {
        const k = beatOf(beat(45) + s), r = smooth(ramp(k, 45, 45.5)) * (1 - smooth(ramp(k, 46.8, 47.3))), low = between(Math.min(k, 47.3), mix(FIT, 0.62, r), 0);
        const e = out(ramp(k, 47.25, 48.2), 2), w = from.o.getWorldScale(v0).x * from.w * 0.4;
        const first = closeUp(from.o, w, (w * 9) / 16, va, 1, [0, 0], tall ? 1.04 : 1.12);
        if (k < 45.2) { const a = smooth(ramp(k, 45, 45.2)); return { ...low, pos: lerp3(first.pos, low.pos, a), look: lerp3(first.look, low.look, a), near: Math.min(first.near!, low.near!) }; }
        if (e <= 0) return low;
        const far = orbit([0, 0, 0], mix(-20, -9, u), tall ? 11 : 9.6, mix(1.9, 2.1, u)), look: [number, number, number] = tall ? [0, 2.6, 0] : [0.35, 2.22, 0];
        /* Each moment as many times further out as the last, which is what makes it feel like one long way. */
        const start = new Vector3(...low.look).distanceTo(new Vector3(...low.pos)), end = new Vector3(...far).distanceTo(new Vector3(...look)), d = start * Math.pow(end / start, e), g = (d - start) / (end - start);
        return { pos: lerp3(low.pos, far, g), look: lerp3(low.look, look, g), fov: 0, near: Math.min(0.05, d * 0.06), half: mix(low.half!, tall ? 0.62 : 0.36, g), shift: [0, 0.36 * g] };
      } },
      { k: 49, join: { how: "move", pre: 0.3, post: 0.7 }, view: (u, s, tall) => ({ pos: orbit([0.5, 0, 0], mix(6, 12, u), tall ? mix(9, 8.4, u) : mix(9.3, 9, u), 2.1), look: tall ? [0, 2.5, 0] : [0.45, 2.22, 0], fov: tall ? 27 : 34, roll: 0 }) },
      /* In close where the two screens meet, for the window that is on both. */
      { k: 51, join: { how: "move", pre: 0.6, post: 0.7 }, view: (u, s, tall) => (tall
        ? { pos: [mix(-0.5, 0.4, u), 3.1, 8.2], look: [0, 2.6, 0.3], fov: 22, roll: 0 }
        : { pos: [mix(0.4, 1.7, u), 2.5, 5.9], look: [mix(0.6, 1.4, u), 2.62, 0], fov: 33, roll: mix(0.02, -0.01, u) }) },
      { k: 53, join: { how: "move", pre: 0.25, post: 0.5 }, view: (u, s, tall, va) => {
        const k = beatOf(beat(53) + s), r = smooth(ramp(k, 53.3, 55.1)), near = desk(ramp(k, 53, 55), tall), see = Math.max(WALL.h / 0.6, (WALL.w * (tall ? 0.8 : 1)) / va), a = mix(-0.32, 0.12, smooth(ramp(k, 53.4, 56)));
        const far = see / 0.84, wideAt: [number, number, number] = [Math.sin(a) * far, mix(3.4, 6, ramp(k, 53.6, 56)), WALL.z + Math.cos(a) * far];
        /* Back until all of them are in it, then in on the message, which is the size of the first wall of a house. */
        const f = facing(say, wide * SEEN[0], wide * SEEN[1], FIT, va, 1), close = smooth(into(ramp(k, 55.55, 57), 1.25));
        return {
          pos: lerp3(lerp3(near, wideAt, r), f.pos, close), look: lerp3(lerp3(tall ? [0, 2.5, 0] : [0.45, 2.22, 0], [0, WALL.y + WALL.h * 0.42, WALL.z], r), f.look, close),
          fov: 0, half: mix(mix(tall ? 0.6 : 0.37, 0.42, r), FIT, close), shift: [0, mix(0.36, 0.46, r) * (1 - close)], roll: Math.sin(r * Math.PI) * 0.05 * (1 - close),
        };
      } },
    ],
    at(t, fx, now, tall) {
      const land = hit(t, 53, 6);
      pc.position.set(tall ? 0 : -1.55, tall ? 1.75 : 0.05, 0);
      pc.rotation.y = tall ? 0 : 0.07;
      pad.position.set(tall ? 0 : 2.48, (tall ? 1.72 : 2.42) + Math.sin(now * 0.9) * 0.025 - land * 0.07, tall ? 1.1 : 0.42);
      pad.rotation.set(tall ? -0.05 : -0.02, tall ? 0 : -0.13, 0);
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
      const hold: [number, number] = [x + 0.03, y + win.w / 2 + BAR * 0.45], come = smooth(ramp(t, beat(49.2), beat(50.2))), home = smooth(ramp(t, beat(53.5), beat(54.6)));
      cur.set(mix(mix(0.42, hold[0], come), 0.34, home), mix(mix(0.12, hold[1], come), 0.2, home));
      runClip(clip, t);
      from.o.position.set(from.x + (a[0] - 0.5) * from.w, from.y + (a[1] / PC.h - 0.5) * from.h, from.z);
      from.o.updateMatrixWorld();

      const k = beatOf(t), f = flight(k), up = smooth(ramp(k, 45.02, 45.6)) * (1 - smooth(ramp(k, 46.85, 47.33)));
      field.visible = k < 47.35;
      from.o.matrixWorld.decompose(field.position, field.quaternion, v0);
      const px = (v0.x * from.w * 0.4) / 1920;
      /* It counts pixels from the corner of the clip. */
      field.position.add(v0.set(-960 * px, -540 * px, 0.02 * px).applyQuaternion(field.quaternion));
      field.scale.setScalar(px);
      field.material.uniforms.uFoot.value.set(f.x + 960, f.y + 540);
      field.material.uniforms.uUp.value = up;

      const w1 = wall.material.uniforms;
      tablet.o.getWorldPosition(v0);
      tablet.o.position.set(tablet.x, tablet.y, tablet.z);
      wall.visible = k > 53.2;
      w1.uFrom.value.set(v0.x, v0.y, v0.z + 0.05, tablet.o.getWorldScale(ahead).x * tablet.w);
      w1.uGo.value = ramp(k, 53.25, 55);
      w1.uTurn.value = ramp(k, 54.8, 56.1);
      w1.uShut.value = smooth(ramp(k, 55.6, 56.4));
      w1.uNow.value = now;
      /* They are in the way of the last look at it. */
      pc.visible = pad.visible = k < 56.3;
      padLook.uniforms.uOn.value = t < beat(49) ? 0.012 : out(ramp(t, beat(49), beat(49) + 0.3)) * (1 + hit(t, 49, 5) * 2.2);
      const width = tall ? 3.4 : 4.4;
      fit(one, width);
      one.position.set(tall ? 0 : -0.8, 0.05, tall ? 2 : 1.05);
      count.stand([0, 0, tall ? 6 : 5], tall ? [8.6, 6.6] : [12], tall);
      rise(one, t - beat(47.75), beat(48.95) - beat(47.75), 0.02);
      fit(plus, tall ? 3.4 : 4.2);
      plus.position.set(tall ? 0 : 1.5, 0.05, tall ? 2 : 1.3);
      rise(plus, t - beat(49), beat(50.75) - beat(49), 0.03);
      count.show(t - beat(54), beat(55.75) - beat(54), 0.02);
      fx.flash = hit(t, 49, 14) * 0.3 + hit(t, 53, 16) * 0.2;
      fx.split = hit(t, 49, 6) * 0.8 + land * 0.8;
      fx.zoom = land * 0.07;
      fx.bloom = 0.38;
      fx.sky = 0.75;
      fx.rain = k < 47.6 ? 0 : 1;
      fx.turn = 1.1 + (t - beat(45)) * 0.2;
      fx.rays = hit(t, 49, 1.8) * 0.4;
      fx.raysAt.set(2.5, 2.4, 0.4);
      fx.rings.push({ x: tall ? 0 : 2.4, z: 0.6, age: t - beat(49), power: 1.4 }, { x: tall ? 0 : 2.4, z: 0.6, age: t - beat(53), power: 1.1 });
      glow.material.uniforms.uP.value = 0.1;
    },
  };
}
