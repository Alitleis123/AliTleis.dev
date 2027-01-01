import { ExtrudeGeometry, Group, InstancedMesh, Mesh, MeshStandardMaterial, Object3D, Path, PlaneGeometry, ShaderMaterial, Shape, SphereGeometry, CylinderGeometry, Vector2, Vector3, Vector4, Matrix4 } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { beat, beatOf } from "../cuts";
import { back, facing, find, hit, into, lerp3, mix, orbit, out, ramp, sign, smooth, type Kit, type Scene } from "../kit";
import { SWITCH, down } from "./approve";
import { ROOM, office } from "./bots";
import { BUBBLE, CHAT, message } from "./chat";
import { CLIP, FIT, clipUniforms, runClip } from "./gallop";

/* One desktop runs across both screens. The PC is 1 wide, and x and y count from its bottom left corner. */
const PC = { w: 1, h: 0.5627 }, PAD = { w: 0.539, h: 0.4042 };
const BAR = 0.024;
const HOST = new Vector4(0.31, 0.29, 0.5, 0.32);

/** How big the iPad is here, and its glass. */
const SCALE = 10.2, GLASS = { w: 0.264 * SCALE, h: 0.198 * SCALE };
/** Where it lies in the end, and how much smaller the office under it is than the real one. */
const LIES: [number, number, number] = [0, 0.075, 4.4], TINY = GLASS.w / ROOM.w;
const LIFTS = 53.7, LANDS = 54.85;

/** A screen that shows its own part of the desktop, so a window dragged between two of them is cut by the edges like a real one. */
const screen = (kit: Kit, clip: ReturnType<typeof clipUniforms>, shared: Record<string, { value: unknown }>, w: number, h: number) => new ShaderMaterial({
  uniforms: { ...clip, ...shared, uDesk: { value: kit.textures.desk }, uHost: { value: kit.textures.host }, uFrom: { value: new Vector2() }, uSize: { value: new Vector2(w, h) }, uOn: { value: 1 }, uNext: { value: 0 }, uTasks: { value: kit.textures.tasks } },
  vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: /* glsl */ `
    ${CLIP} uniform sampler2D uDesk, uHost; uniform vec2 uFrom, uSize, uCur; uniform vec4 uWin, uApp; uniform sampler2D uTasks; uniform float uNext; uniform float uOn, uGrab; varying vec2 v;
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
      if (uNext > 0.) { vec2 k = vec2(1. - (1. - v.x) * (uSize.x / uSize.y) / 1.5278, v.y); c = mix(c, texture2D(uTasks, k).rgb, uNext); }
      gl_FragColor = vec4(c * uOn, 1.);
    }`,
});

/** What is on the iPad once it is lying down: Clawtrate, and then only the message, with somewhere behind it. */
const pane = (kit: Kit) => new Mesh(new PlaneGeometry(GLASS.w, GLASS.h), new ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { uApp: { value: kit.textures.tasks }, uSay: { value: message() }, uOpen: { value: 0 }, uSaid: { value: 1 }, uFade: { value: 1 } },
  vertexShader: "varying vec2 v; varying vec3 vW; void main(){ v = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
  fragmentShader: /* glsl */ `
    uniform sampler2D uApp, uSay; uniform float uOpen, uSaid, uFade; varying vec2 v; varying vec3 vW;
    void main(){
      float wide = ${(CHAT.w / CHAT.h).toFixed(4)}, glass = ${(GLASS.w / GLASS.h).toFixed(4)};
      vec2 q = vec2(1. - (1. - v.x) * glass / wide, v.y);
      vec3 c = texture2D(uApp, q).rgb;
      /* It clears from the middle outwards, like breath off a window. */
      float r = length((v - .5) * vec2(glass, 1.)), a = smoothstep(uOpen * 1.25 - .22, uOpen * 1.25, r + (1. - step(.001, uOpen)));
      /* It starts on the one in the app and comes to the middle. */
      float size = mix(${((BUBBLE.w / CHAT.w) * (CHAT.w / CHAT.h) / (GLASS.w / GLASS.h)).toFixed(4)}, .86, uOpen);
      vec2 m = (v - mix(vec2(${(1 - (1 - BUBBLE.x / CHAT.w) * (CHAT.w / CHAT.h) / (GLASS.w / GLASS.h)).toFixed(4)}, ${(1 - BUBBLE.y / CHAT.h).toFixed(4)}), vec2(.5, .62), uOpen)) / (size * vec2(1., ${(BUBBLE.h / BUBBLE.w).toFixed(4)} * glass)) + .5;
      vec4 say = m.x > 0. && m.x < 1. && m.y > 0. && m.y < 1. ? texture2D(uSay, m) : vec4(0.);
      float on = say.a * uSaid * step(.001, uOpen);
      c = mix(c, say.rgb * .9, on); a = max(a, on);
      /* The lamp and the PC are still on the glass. */
      vec3 ray = normalize(vW - cameraPosition); float shine = smoothstep(.16, .0, abs(v.x * .8 + v.y * .45 - .92 + ray.x * .5)) * .05 + pow(1. - abs(ray.y), 5.) * .3;
      gl_FragColor = vec4(c + vec3(.4, .55, 1.) * shine, max(a, shine) * uFade);
    }`,
}));

/** The wall behind the desk, with the light from the back of the PC on it. */
const wall = () => new Mesh(new PlaneGeometry(70, 34), new ShaderMaterial({
  uniforms: { uAt: { value: new Vector2() }, uP: { value: 1 } },
  vertexShader: "varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
  fragmentShader: /* glsl */ `
    uniform vec2 uAt; uniform float uP; varying vec3 vW;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
    void main(){
      vec2 d = (vW.xy - uAt) / vec2(1.25, 1.); float r = length(max(abs(d) - vec2(1.5, .7), 0.));
      float rough = .86 + .14 * n(vW.xy * 9.) + .1 * (n(vW.xy * 31.) - .5);
      vec3 c = (mix(vec3(.16, .24, 1.), vec3(.30, .10, .74), smoothstep(0., 5., r)) * exp(-r * .52) * .62 + vec3(.004, .005, .011)) * rough * uP;
      gl_FragColor = vec4(c, 1.);
    }`,
}));

/** The rest of what is on it: a keyboard, a mouse and his headphones. */
function things(kit: Kit) {
  const group = new Group(), dark = new MeshStandardMaterial({ color: "#141519", roughness: 0.5, metalness: 0.35 }), cap = new MeshStandardMaterial({ color: "#1d1e24", roughness: 0.62, metalness: 0.05 });
  const board = new Group(), plate = new Mesh(new RoundedBoxGeometry(3.3, 0.12, 1.16, 3, 0.05), dark), one = new Matrix4();
  plate.position.y = 0.08;
  const rows = [14, 14, 13, 12, 9], caps: [number, number, number][] = [];
  rows.forEach((n, r) => { const w = 3.12 / n; for (let i = 0; i < n; i++) if (r < 4) caps.push([-1.56 + w * (i + 0.5), 0.42 - r * 0.21, w]); });
  [[-1.42, 0.26], [-1.14, 0.26], [-0.86, 0.26], [0.05, 1.5], [0.98, 0.26], [1.26, 0.26], [1.46, 0.18]].forEach(([x, w]) => caps.push([x, -0.42, w]));
  const keys = new InstancedMesh(new RoundedBoxGeometry(1, 0.1, 0.175, 2, 0.03), cap, caps.length);
  caps.forEach(([x, z, w], i) => keys.setMatrixAt(i, one.makeScale(w - 0.035, 1, 1).setPosition(x, 0.18, z)));
  board.add(plate, keys);
  const mouse = new Mesh(new SphereGeometry(0.5, 32, 20), dark);
  mouse.scale.set(0.46, 0.34, 0.74);
  mouse.position.y = 0.04;
  const phones = kit.models.headphones!.clone();
  phones.visible = true;
  phones.scale.setScalar(9.5);
  phones.rotation.set(-1.42, 0, 0.42);
  group.add(board, mouse, phones);
  return Object.assign(group, { board, mouse, phones });
}

/** The edges of the iPad, for when there is nothing in the middle of it. */
function edges() {
  const s = new Shape(), W = 1.44, H = 1.1, r = 0.13, w = GLASS.w / 2, h = GLASS.h / 2, hole = new Path();
  s.moveTo(-W + r, -H).lineTo(W - r, -H).quadraticCurveTo(W, -H, W, -H + r).lineTo(W, H - r).quadraticCurveTo(W, H, W - r, H).lineTo(-W + r, H).quadraticCurveTo(-W, H, -W, H - r).lineTo(-W, -H + r).quadraticCurveTo(-W, -H, -W + r, -H);
  hole.moveTo(-w, -h).lineTo(-w, h).lineTo(w, h).lineTo(w, -h).lineTo(-w, -h);
  s.holes.push(hole);
  const g = new ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelOffset: -0.012, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, -0.035);
  return new Mesh(g, [new MeshStandardMaterial({ color: "#050506", roughness: 0.25, metalness: 0.2 }), new MeshStandardMaterial({ color: "#9a9ba2", roughness: 0.3, metalness: 1 })]);
}

/** The picture is a window on a PC, and the PC is on a desk. An iPad next to it wakes up as the second screen and a window is dragged across the gap. Then it lies down, and its glass is a skylight. */
export function monitor(kit: Kit): Scene {
  const group = new Group(), pc = kit.models.monitor!, pad = kit.models.ipad!, room = wall(), stuff = things(kit), frame = edges(), top = pane(kit), under = new Group(), bots = office(kit);
  pc.scale.setScalar(8.4);
  pad.scale.setScalar(SCALE);
  room.position.set(0, 9, -5.2);
  const metal = new MeshStandardMaterial({ color: "#2a2b30", roughness: 0.35, metalness: 0.9 }), stand = new Group();
  const foot = new Mesh(new CylinderGeometry(0.72, 0.76, 0.07, 48), metal), pole = new Mesh(new CylinderGeometry(0.075, 0.075, 2.3, 20), metal), plate = new Mesh(new RoundedBoxGeometry(0.9, 0.9, 0.06, 2, 0.02), metal);
  foot.position.y = 0.04;
  pole.position.y = 1.15;
  plate.position.set(0, 2.3, 0.1);
  stand.add(foot, pole, plate);
  const riser = new Mesh(new RoundedBoxGeometry(3, 1.1, 1.6, 3, 0.05), new MeshStandardMaterial({ color: "#1a110c", roughness: 0.6 }));
  riser.position.y = 0.55;
  under.scale.setScalar(TINY);
  under.position.set(LIES[0], LIES[1] - ROOM.h * TINY, LIES[2]);
  group.add(pc, pad, room, stuff, stand, riser, frame, top, under);
  frame.rotation.x = top.rotation.x = -Math.PI / 2;
  frame.position.set(...LIES);
  top.position.set(LIES[0], LIES[1] + 0.012, LIES[2]);
  top.renderOrder = 4;

  const clip = clipUniforms(kit);
  const win = new Vector4(), app = new Vector4(), cur = new Vector2(), grab = { value: 0 };
  const shared = { uWin: { value: win }, uApp: { value: app }, uCur: { value: cur }, uGrab: grab };
  const pcFace = find(pc, "screen") as Mesh, padFace = find(pad, "screen") as Mesh;
  const pcLook = screen(kit, clip, shared, PC.w, PC.h), padLook = screen(kit, clip, shared, PAD.w, PAD.h);
  pcFace.material = pcLook;
  padFace.material = padLook;
  pcFace.geometry.computeBoundingBox();
  const b = pcFace.geometry.boundingBox!, full = { w: b.max.x - b.min.x, h: b.max.y - b.min.y, x: (b.min.x + b.max.x) / 2, y: (b.min.y + b.max.y) / 2, z: b.max.z + 0.002 }, from = new Object3D();
  pcFace.add(from);
  const count = sign(kit, ["10,000+ installs"], ["10,000+", "installs"]);
  group.add(count);
  const big = new Vector3();
  /** The iPad on its stand. */
  const first = (tall: boolean): [number, number, number] => (tall ? [0, 1.42, 2.3] : [2.52, 2.42, 0.42]);

  /** Up off its stand, over on its back, and down in front of you. */
  const flight = (k: number, tall: boolean): [number, number, number] => {
    const go = ramp(k, LIFTS, LANDS), fly = smooth(go), home = first(tall);
    return [mix(home[0], LIES[0], fly), mix(home[1], LIES[1], into(go, 2.2)) + Math.sin(fly * Math.PI) * 0.75, mix(home[2], LIES[2], fly)];
  };

  return {
    group,
    jolts: [[49, 0.5], [51, 0.3], [53, 0.6], [LANDS, 0.8]],
    shots: [
      /* Straight back from the picture, each moment as many times further as the last. */
      { k: 46, view: (u, s, tall, va) => {
        const k = beatOf(beat(46) + s), w = full.w * from.getWorldScale(big).x * 0.4, near = facing(from, w, (w * 9) / 16, FIT, va, 0.9), e = out(ramp(k, 46, 48.4), 2.2);
        const far = orbit([0, 0, 0], mix(-13, -6, smooth(ramp(k, 46.4, 49.1))), tall ? 12.5 : 9.7, tall ? 3.4 : 2.7), look: [number, number, number] = tall ? [0, 2.6, 0.6] : [0.15, 2.05, 0];
        const a = near.pos[2] - near.look[2], z = Math.hypot(far[0], far[2]), d = a * Math.pow(z / a, e), g = (d - a) / (z - a);
        return { pos: lerp3(near.pos, far, g), look: lerp3(near.look, look, g), fov: 0, near: 0.05, half: mix(FIT, tall ? 0.62 : 0.4, g), shift: [0, 0.2 * g] };
      } },
      { k: 49.1, join: { how: "move", pre: 0.05, post: 0.9 }, view: (u, s, tall) => ({ pos: orbit([0, 0, 0], mix(-6, 5, smooth(u)), tall ? 12 : mix(9.7, 9.1, u), tall ? 3.4 : 2.7), look: tall ? [0, 2.6, 0.6] : [0.15, 2.05, 0], fov: 0, half: tall ? 0.62 : 0.4, shift: [0, 0.2] }) },
      /* In close where the two screens meet, for the window that is on both. */
      { k: 51, join: { how: "move", pre: 0.6, post: 0.9 }, view: (u, s, tall) => {
        if (tall) return { pos: [mix(-0.4, 0.4, u), 3.1, 9.2], look: [0, 2.5, 0.8], fov: 24 };
        const k = beatOf(beat(51) + s), x = mix(mix(0.85, 0.95, u), 2.0, smooth(ramp(k, 52.1, 53.1)));
        return { pos: [x - 0.1, 2.5, 6.5], look: [x, 2.35, 0], fov: 33 };
      } },
      { k: 53, join: { how: "move", pre: 0.45, post: 0.8 }, view: (u, s, tall) => ({ pos: orbit([0, 0, 0], tall ? 0 : mix(7, 2, smooth(u)), tall ? 12.4 : 10.2, tall ? 3.6 : 3), look: tall ? [0, 1.9, 0.8] : [0.1, 1.3, 0], fov: 0, half: tall ? 0.62 : 0.4, shift: [0, 0.2] }) },
      /* Up over the iPad as it lies down, and through it. The next chapter goes on from inside. */
      { k: 54.2, join: { how: "move", pre: 0.35, post: 1 }, view: (u, s, tall, va) => {
        const k = beatOf(beat(54.2) + s), v = down(k, tall, va), put = (p: [number, number, number]): [number, number, number] => [LIES[0] + p[0] * TINY, LIES[1] + (p[1] - ROOM.h) * TINY, LIES[2] + p[2] * TINY];
        /* It keeps its eye on the iPad until that has landed. */
        return { ...v, pos: put(v.pos), look: lerp3(flight(k, tall), put(v.look), smooth(ramp(k, 54.5, LANDS + 0.2))), near: 0.02 };
      } },
    ],
    at(t, fx, now, tall) {
      const k = beatOf(t), land = hit(t, 53, 6), home = first(tall), go1 = ramp(k, LIFTS, LANDS), fly = smooth(go1), lying = k >= LANDS;
      pc.position.set(tall ? 0 : -1.55, tall ? 1.1 : 0, 0);
      pc.rotation.y = tall ? 0 : 0.07;
      riser.visible = tall;
      (room.material.uniforms.uAt.value as Vector2).set(pc.position.x, pc.position.y + 2.5);
      room.material.uniforms.uP.value = smooth(ramp(k, 46.2, 47.6)) * (1 + 0.12 * land);
      stuff.board.position.set(tall ? -0.2 : -1.5, 0, tall ? 4.4 : 2.35);
      stuff.board.visible = stuff.mouse.visible = !tall;
      stuff.mouse.position.set(0.95, 0.04, 2.4);
      stuff.phones.position.set(tall ? -2.6 : 3.7, 0.62, tall ? 1.4 : 2.3);
      pad.position.set(...flight(k, tall));
      pad.position.z -= land * 0.03 * (1 - fly);
      pad.rotation.set(mix(-0.06, -Math.PI / 2, smooth(ramp(go1, 0.08, 1))), (tall ? 0 : -0.16) * (1 - fly), Math.sin(go1 * Math.PI) * -0.1);
      pad.visible = !lying;
      frame.visible = top.visible = under.visible = lying;
      stand.position.set(home[0], 0, home[2] - 0.22);
      stand.scale.y = tall ? 0.6 : 1;
      stand.rotation.y = tall ? 0 : -0.16;
      if (lying) {
        if (bots.parent !== under) under.add(bots);
        /* The next chapter moves them, and it may have played already. */
        bots.position.set(0, 0, 0);
        bots.visible = true;
        bots.userData.inside.visible = true;
        bots.light.uSize.value = TINY;
        bots.light.uAmber.value = 0;
        bots.light.uFloor.value = mix(1, 0.1, smooth(ramp(k, 55.5, SWITCH)));
        bots.light.uFade.value = smooth(ramp(k, LANDS + 0.1, LANDS + 0.6));
        bots.run(k, t, now);
        const u = top.material.uniforms;
        u.uOpen.value = smooth(ramp(k, LANDS + 0.15, LANDS + 0.85));
        u.uSaid.value = 1 - smooth(ramp(k, 55.75, 56.05));
        u.uFade.value = 1 - smooth(ramp(k, 55.9, SWITCH - 0.05));
        fx.hole.set(LIES[0], LIES[2], 1.4, 1.06);
      }
      group.updateMatrixWorld(true);
      (padLook.uniforms.uFrom.value as Vector2).set(...(tall ? [(PC.w - PAD.w) / 2, -PAD.h] as const : [PC.w, 0.045] as const));

      /* The drag. It stops halfway, so one window is on two screens. */
      const a: [number, number] = tall ? [0.62, 0.29] : [0.755, 0.27];
      const half: [number, number] = tall ? [0.5, -0.012] : [1.0, 0.262];
      const c: [number, number] = tall ? [0.5, -0.214] : [PC.w + PAD.w / 2, 0.237];
      const go = smooth(ramp(t, beat(50.4), beat(51.35))), on = smooth(ramp(t, beat(52.3), beat(53)));
      const x = mix(mix(a[0], half[0], go), c[0], on) + (go === 1 && on === 0 ? Math.sin((t - beat(51.45)) * 3) * 0.006 : 0), y = mix(mix(a[1], half[1], go), c[1], on);
      const w = mix(0.4, 0.45, back(ramp(t, beat(53), beat(53.4)), 1.2));
      win.set(x, y, w, (w * 9) / 16);
      app.copy(HOST);
      grab.value = smooth(ramp(t, beat(50.1), beat(50.35))) * (1 - smooth(ramp(t, beat(53), beat(53.3))));
      /* The pointer comes for the title bar, carries the window over and goes home. */
      const hold: [number, number] = [x + 0.03, y + win.w / 2 + BAR * 0.45], come = smooth(ramp(t, beat(49.2), beat(50.1))), away1 = smooth(ramp(t, beat(53.2), beat(53.9)));
      cur.set(mix(mix(0.42, hold[0], come), PC.w + PAD.w * 0.8, away1), mix(mix(0.12, hold[1], come), 0.1, away1));
      runClip(clip, t);
      from.position.set(full.x + (a[0] - 0.5) * full.w, full.y + (a[1] / PC.h - 0.5) * full.h, full.z);
      from.updateMatrixWorld();
      padLook.uniforms.uOn.value = t < beat(49) ? 0.012 : out(ramp(t, beat(49), beat(49) + 0.3)) * (1 + hit(t, 49, 5) * 1.4);
      /* Clawtrate opens on it on the way down. */
      padLook.uniforms.uNext.value = smooth(ramp(k, 53.7, 54.15));

      count.stand([tall ? 0 : 0.1, 0, tall ? 6 : 3.4], tall ? [2.5, 2] : [4.4], tall);
      count.show(t - beat(52.75), beat(53.95) - beat(52.75), 0.018);
      fx.wood = 1;
      fx.gloss = 0.9;
      fx.swell = 0.12;
      fx.rain = 0;
      fx.sky = 0;
      fx.env = 0.62;
      fx.turn = 1.1;
      fx.blur = 0.3;
      fx.bloom = mix(0.36, 0.42, ramp(k, 46, 48));
      fx.flash = hit(t, 49, 14) * 0.1 + hit(t, 53, 16) * 0.08;
      fx.split = hit(t, 49, 6) * 0.3 + land * 0.3;
    },
  };
}
