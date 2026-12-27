import { Group, Mesh, Object3D, ShaderMaterial, Vector2, Vector3, Vector4 } from "three";
import { beat, beatOf } from "../cuts";
import { back, facing, find, fit, hit, lerp3, mix, orbit, out, ramp, rise, sign, smooth, type Kit, type Scene } from "../kit";
import { haze } from "../world";
import { BUBBLE, CHAT, SEEN, message, plate } from "./chat";
import { CLIP, FIT, clipUniforms, closeUp, runClip } from "./gallop";

/* One desktop runs across both screens. The PC is 1 wide, and x and y count from its bottom left corner. */
const PC = { w: 1, h: 0.5627 }, PAD = { w: 0.539, h: 0.4042 };
const BAR = 0.024;
const HOST = new Vector4(0.31, 0.29, 0.5, 0.32);
/** The Clawtrate window, which opens on the PC at the end. */
const TASKS = { x: 0.5, y: 0.285, w: 0.68, h: (0.68 * CHAT.h) / CHAT.w };

/** A screen that shows its own part of the desktop, so a window dragged between two of them is cut by the edges like a real one. */
const screen = (kit: Kit, clip: ReturnType<typeof clipUniforms>, shared: Record<string, { value: unknown }>, w: number, h: number) => new ShaderMaterial({
  uniforms: { ...clip, ...shared, uDesk: { value: kit.textures.desk }, uHost: { value: kit.textures.host }, uTasks: { value: kit.textures.tasks }, uFrom: { value: new Vector2() }, uSize: { value: new Vector2(w, h) }, uOn: { value: 1 } },
  vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: /* glsl */ `
    ${CLIP} uniform sampler2D uDesk, uHost, uTasks; uniform vec2 uFrom, uSize, uCur; uniform vec4 uWin, uApp; uniform float uOn, uGrab, uOpen; varying vec2 v;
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
      /* Clawtrate opens over everything else. */
      if (uOpen > 0.) {
        vec4 chat = vec4(${TASKS.x}, ${TASKS.y}, vec2(${TASKS.w}, ${TASKS.h.toFixed(5)}) * (.86 + .14 * uOpen));
        d = box(p, chat);
        vec3 under = c * (1. - .7 * exp(-max(d, 0.) * 22.));
        vec2 b = (p - chat.xy) / chat.zw + .5;
        c = mix(c, d < 0. ? texture2D(uTasks, b).rgb : d < .0016 ? vec3(.09) : under, uOpen);
      }
      float m = arrow((p - uCur) / .052);
      c = mix(c, vec3(.01), smoothstep(.075, .035, m));
      c = mix(c, vec3(1.), smoothstep(.02, -.02, m));
      gl_FragColor = vec4(c * uOn, 1.);
    }`,
});

/** A PC with one screen. The iPad beside it wakes up as the second, and a window is dragged across the gap. Then Clawtrate opens on the PC. */
export function monitor(kit: Kit): Scene {
  const group = new Group();
  const pc = kit.models.monitor!, pad = kit.models.ipad!;
  pc.scale.setScalar(8.4);
  pad.scale.setScalar(10.2);
  group.add(pc, pad);
  const clip = clipUniforms(kit);
  const win = new Vector4(), app = new Vector4(), cur = new Vector2(), grab = { value: 0 }, open = { value: 0 };
  const shared = { uWin: { value: win }, uApp: { value: app }, uCur: { value: cur }, uGrab: grab, uOpen: open };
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
  const from = spot(pcFace, 0.002), into = spot(pcFace, 0.003);
  /* The message in that window. The next chapter starts on it. */
  const wide = (TASKS.w * BUBBLE.w) / CHAT.w;
  into.o.position.set(into.x + (TASKS.x + ((BUBBLE.x - CHAT.w / 2) / CHAT.w) * TASKS.w - 0.5) * into.w, into.y + ((TASKS.y - ((BUBBLE.y - CHAT.h / 2) / CHAT.h) * TASKS.h) / PC.h - 0.5) * into.h, into.z);
  const say = plate(1, 1, message());
  say.scale.set(wide * into.w, ((wide * BUBBLE.h) / BUBBLE.w / PC.h) * into.h, 1);
  into.o.add(say);
  const one = kit.letters("One screen", 1), count = sign(kit, ["10,000+ installs"], ["10,000+", "installs"]), plus = kit.letters("Plus an iPad", 1);
  const glow = haze("#ffab52", 15);
  glow.position.set(0, 2.4, -6);
  group.add(one, count, plus, glow);
  const v0 = new Vector3();

  return {
    group,
    jolts: [[49, 0.9], [51, 0.4], [53, 1.1]],
    shots: [
      /* Back out of the pixels, and the clip turns out to be a window on a PC. */
      { k: 45, view: (u, s, tall, va) => {
        const k = beatOf(beat(45) + s), w = from.o.getWorldScale(v0).x * from.w * 0.4, f = closeUp(from.o, w, (w * 9) / 16, va, 1 - out(ramp(k, 45, 46.25), 2.2));
        const r = smooth(ramp(k, 45.7, 47.2)), far = orbit([0, 0, 0], mix(-20, -9, u), tall ? 11 : 9.6, mix(1.9, 2.1, u));
        return { pos: lerp3(f.pos, far, r), look: lerp3(f.look, tall ? [0, 2.6, 0] : [0.35, 2.22, 0], r), roll: mix(f.roll, 0, r), fov: 0, near: f.near, half: mix(FIT, tall ? 0.62 : 0.36, r), shift: [0, 0.36 * r] };
      } },
      { k: 49, join: { how: "move", pre: 0.3, post: 0.7 }, view: (u, s, tall) => ({ pos: orbit([0.5, 0, 0], mix(6, 12, u), tall ? mix(9, 8.4, u) : mix(9.3, 9, u), 2.1), look: tall ? [0, 2.5, 0] : [0.45, 2.22, 0], fov: tall ? 27 : 34, roll: 0 }) },
      /* In close where the two screens meet, for the window that is on both. */
      { k: 51, join: { how: "move", pre: 0.6, post: 0.7 }, view: (u, s, tall) => (tall
        ? { pos: [mix(-0.5, 0.4, u), 3.1, 8.2], look: [0, 2.6, 0.3], fov: 22, roll: 0 }
        : { pos: [mix(0.4, 1.7, u), 2.5, 5.9], look: [mix(0.6, 1.4, u), 2.62, 0], fov: 33, roll: mix(0.02, -0.01, u) }) },
      { k: 53, join: { how: "move", pre: 0.25, post: 0.9 }, view: (u, s, tall) => ({ pos: orbit([0.5, 0, 0], mix(9, -8, u), tall ? mix(8.8, 8.2, u) : mix(9.3, 8.9, u), mix(1.8, 2.1, u)), look: tall ? [0, 2.5, 0] : [0.45, 2.22, 0], fov: tall ? 27 : 34, roll: 0 }) },
      /* Into the message. */
      { k: 55.9, join: { how: "move", pre: 0.9, post: 1.05 }, view: (u, s, tall, va) => {
        const w = into.o.getWorldScale(v0).x * into.w * wide;
        return { ...facing(into.o, w * SEEN[0], w * SEEN[1], FIT, va, 1), fov: 0, half: FIT, shift: [0, 0] };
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

      open.value = out(ramp(t, beat(54.75), beat(55.2)));
      say.material.uniforms.uGain.value = SEEN[2];
      say.visible = open.value > 0.98;
      padLook.uniforms.uOn.value = t < beat(49) ? 0.012 : out(ramp(t, beat(49), beat(49) + 0.3)) * (1 + hit(t, 49, 5) * 2.2);
      const width = tall ? 3.4 : 4.4;
      fit(one, width);
      one.position.set(tall ? 0 : -0.8, 0.05, tall ? 2 : 1.05);
      count.stand([tall ? 0 : 0.5, 0, tall ? 2 : 1.3], tall ? [3.1, 2.7] : [5.6], tall);
      rise(one, t - beat(46.5), beat(48.75) - beat(46.5), 0.03);
      fit(plus, tall ? 3.4 : 4.2);
      plus.position.set(tall ? 0 : 1.5, 0.05, tall ? 2 : 1.3);
      rise(plus, t - beat(49), beat(50.75) - beat(49), 0.03);
      count.show(t - beat(53), beat(55.1) - beat(53), 0.025);
      fx.flash = hit(t, 49, 14) * 0.3 + hit(t, 53, 16) * 0.2;
      fx.split = hit(t, 49, 6) * 0.8 + land * 0.8;
      fx.zoom = land * 0.07;
      fx.bloom = 0.38;
      fx.sky = 0.75;
      fx.turn = 1.1 + (t - beat(45)) * 0.2;
      fx.rays = hit(t, 49, 1.8) * 0.4;
      fx.raysAt.set(2.5, 2.4, 0.4);
      fx.rings.push({ x: tall ? 0 : 2.4, z: 0.6, age: t - beat(49), power: 1.4 }, { x: tall ? 0 : 2.4, z: 0.6, age: t - beat(53), power: 1.1 });
      glow.material.uniforms.uP.value = 0.1;
    },
  };
}
