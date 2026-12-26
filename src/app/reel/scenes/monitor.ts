import { Group, Mesh, Object3D, PlaneGeometry, ShaderMaterial, Vector2, Vector3, Vector4 } from "three";
import { beat } from "../cuts";
import { back, facing, find, fit, hit, lerp3, mix, orbit, out, ramp, rise, smooth, type Kit, type Scene } from "../kit";
import { haze } from "../world";
import { CLIP, clipUniforms, runClip } from "./gallop";
import { PAGE } from "./summary";
import { FIT } from "./upflow";

/* One desktop runs across both screens. The PC is 1 wide, and x and y count from its bottom left corner. */
const PC = { w: 1, h: 0.5627 }, PAD = { w: 0.539, h: 0.4042 };
const BAR = 0.024;
const HOST = new Vector4(0.31, 0.29, 0.5, 0.32);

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
        c = f.y > 1. ? mix(vec3(.045, .038, .032), vec3(.3, .17, .05), uGrab) : clip(f) * 1.05;
        /* Three buttons on the title bar. */
        if (f.y > 1.) for (int i = 0; i < 3; i++) { vec2 b = p - vec2(uWin.x + uWin.z * .5 - .014 - float(i) * .019, uWin.y + uWin.w * .5 + ${(BAR / 2).toFixed(4)}); c = mix(c, vec3(.75), smoothstep(.0048 + px, .0048, length(b))); }
      }
      float m = arrow((p - uCur) / .052);
      c = mix(c, vec3(.01), smoothstep(.075, .035, m));
      c = mix(c, vec3(1.), smoothstep(.02, -.02, m));
      gl_FragColor = vec4(c * uOn, 1.);
    }`,
});

/** A PC with one screen. The iPad beside it wakes up as the second, and a window is dragged across the gap. */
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
  const from = spot(pcFace, 0.0006);
  const sheetAt = spot(padFace, 0.0012);
  sheetAt.o.position.set(sheetAt.x, sheetAt.y, sheetAt.z);
  /* An article slides in on the iPad, and the next chapter starts on that page. */
  const doc = new Mesh(new PlaneGeometry(sheetAt.w, sheetAt.h), new ShaderMaterial({
    transparent: true, uniforms: { uTex: { value: kit.textures.page }, uS: { value: 0 } },
    vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `uniform sampler2D uTex; uniform float uS; varying vec2 v;
      void main(){
        float x = v.x - (1. - uS);
        if (uS <= 0.) discard;
        if (x < 0.) { gl_FragColor = vec4(0., 0., 0., smoothstep(-.12, 0., x) * .55 * step(.001, uS)); return; }
        gl_FragColor = vec4(texture2D(uTex, vec2(x, 1. - (1. - v.y) * ${PAGE.toFixed(4)})).rgb * .8 * vec3(1., .965, .9), 1.);
      }`,
  }));
  sheetAt.o.add(doc);
  const one = kit.letters("One screen", 1), two = kit.letters("Two screens", 1), plus = kit.letters("Plus an iPad", 1);
  const glow = haze("#ffab52", 15);
  glow.position.set(0, 2.4, -6);
  group.add(one, two, plus, glow);
  const v0 = new Vector3();

  return {
    group,
    jolts: [[37, 0.9], [39, 0.4], [41, 1.1]],
    shots: [
      { k: 33, view: (u, s, tall, va) => {
        const w = from.o.getWorldScale(v0).x * from.w * 0.4, f = facing(from.o, w, (w * 9) / 16, FIT, va, 0.9);
        const r = smooth(ramp(u, 0, 0.5)), far = orbit([0, 0, 0], mix(-20, -9, u), tall ? 11 : 9.6, mix(1.9, 2.1, u));
        return { pos: lerp3(f.pos, far, r), look: lerp3(f.look, tall ? [0, 2.6, 0] : [0.35, 2.22, 0], r), roll: mix(f.roll, 0, r), fov: 0, half: mix(FIT, tall ? 0.62 : 0.36, r), shift: [0, 0.36 * r] };
      } },
      { k: 37, join: { how: "move", pre: 0.3, post: 0.7 }, view: (u, s, tall) => ({ pos: orbit([0.5, 0, 0], mix(6, 12, u), tall ? mix(9, 8.4, u) : mix(9.3, 9, u), 2.1), look: tall ? [0, 2.5, 0] : [0.45, 2.22, 0], fov: tall ? 27 : 34, roll: 0 }) },
      /* In close where the two screens meet, for the window that is on both. */
      { k: 39, join: { how: "move", pre: 0.6, post: 0.7 }, view: (u, s, tall) => (tall
        ? { pos: [mix(-0.5, 0.4, u), 3.1, 8.2], look: [0, 2.6, 0.3], fov: 22, roll: 0 }
        : { pos: [mix(0.4, 1.7, u), 2.5, 5.9], look: [mix(0.6, 1.4, u), 2.62, 0], fov: 33, roll: mix(0.02, -0.01, u) }) },
      { k: 41, join: { how: "move", pre: 0.25, post: 0.9 }, view: (u, s, tall) => ({ pos: orbit([0.5, 0, 0], mix(9, -8, u), tall ? mix(8.8, 8.2, u) : mix(9.3, 8.9, u), mix(1.8, 2.1, u)), look: tall ? [0, 2.5, 0] : [0.45, 2.22, 0], fov: tall ? 27 : 34, roll: 0 }) },
      { k: 44.1, join: { how: "move", pre: 0.8, post: 0.85 }, view: (u, s, tall, va) => { const w = sheetAt.o.getWorldScale(v0).x; return { ...facing(sheetAt.o, w * sheetAt.w, w * sheetAt.h, FIT, va, 0.94), fov: 0, half: FIT, shift: [0, 0] }; } },
    ],
    at(t, fx, now, tall) {
      const land = hit(t, 41, 6), still = 1 - ramp(t, beat(43.2), beat(44));
      pc.position.set(tall ? 0 : -1.55, tall ? 1.75 : 0.05, 0);
      pc.rotation.y = tall ? 0 : 0.07;
      pad.position.set(tall ? 0 : 2.48, (tall ? 1.72 : 2.42) + Math.sin(now * 0.9) * 0.025 * still - land * 0.07, tall ? 1.1 : 0.42);
      pad.rotation.set(tall ? -0.05 : -0.02, tall ? 0 : -0.13, 0);
      group.updateMatrixWorld(true);
      (padLook.uniforms.uFrom.value as Vector2).set(...(tall ? [(PC.w - PAD.w) / 2, -PAD.h] as const : [PC.w, 0.045] as const));

      /* The drag. It stops halfway, so one window is on two screens. */
      const a: [number, number] = tall ? [0.62, 0.29] : [0.755, 0.27];
      const half: [number, number] = tall ? [0.5, -0.012] : [1.0, 0.262];
      const b: [number, number] = tall ? [0.5, -0.214] : [PC.w + PAD.w / 2, 0.237];
      const go = smooth(ramp(t, beat(38.6), beat(39.45))), on = smooth(ramp(t, beat(40.25), beat(41)));
      const x = mix(mix(a[0], half[0], go), b[0], on) + (go === 1 && on === 0 ? Math.sin((t - beat(39.45)) * 3) * 0.006 : 0), y = mix(mix(a[1], half[1], go), b[1], on);
      const w = mix(0.4, 0.45, back(ramp(t, beat(41), beat(41.4)), 1.2));
      win.set(x, y, w, (w * 9) / 16);
      app.copy(HOST);
      grab.value = smooth(ramp(t, beat(38.25), beat(38.5))) * (1 - smooth(ramp(t, beat(41), beat(41.3))));
      /* The pointer comes for the title bar, carries the window over and goes home. */
      const hold: [number, number] = [x + 0.03, y + win.w / 2 + BAR * 0.45], come = smooth(ramp(t, beat(37.2), beat(38.2))), home = smooth(ramp(t, beat(41.5), beat(42.6)));
      cur.set(mix(mix(0.42, hold[0], come), 0.34, home), mix(mix(0.12, hold[1], come), 0.2, home));
      runClip(clip, t);
      from.o.position.set(from.x + (a[0] - 0.5) * from.w, from.y + (a[1] / PC.h - 0.5) * from.h, from.z);
      from.o.updateMatrixWorld();

      doc.material.uniforms.uS.value = smooth(ramp(t, beat(43), beat(43.55)));
      padLook.uniforms.uOn.value = t < beat(37) ? 0.012 : out(ramp(t, beat(37), beat(37) + 0.3)) * (1 + hit(t, 37, 5) * 2.2);
      const width = tall ? 3.4 : 4.4;
      fit(one, width);
      fit(two, width);
      one.position.set(tall ? 0 : -0.8, 0.05, tall ? 2 : 1.05);
      two.position.set(tall ? 0 : 0.5, 0.05, tall ? 2 : 1.05);
      rise(one, t - beat(34), beat(36.75) - beat(34), 0.03);
      fit(plus, tall ? 3.4 : 4.2);
      plus.position.set(tall ? 0 : 1.5, 0.05, tall ? 2 : 1.3);
      rise(plus, t - beat(37), beat(38.75) - beat(37), 0.03);
      rise(two, t - beat(41), beat(43.4) - beat(41), 0.03);
      fx.flash = hit(t, 37, 14) * 0.3 + hit(t, 41, 16) * 0.2;
      fx.split = hit(t, 37, 6) * 0.8 + land * 0.8;
      fx.zoom = land * 0.07;
      fx.bloom = mix(0.4, 0.32, ramp(t, beat(44), beat(44.9)));
      fx.sky = 0.75;
      fx.turn = 1.1 + (t - beat(33)) * 0.2;
      fx.rays = hit(t, 37, 1.8) * 0.4;
      fx.raysAt.set(2.5, 2.4, 0.4);
      fx.rings.push({ x: tall ? 0 : 2.4, z: 0.6, age: t - beat(37), power: 1.4 }, { x: tall ? 0 : 2.4, z: 0.6, age: t - beat(41), power: 1.1 });
      glow.material.uniforms.uP.value = 0.1;
    },
  };
}
