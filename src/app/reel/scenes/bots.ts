import {
  BoxGeometry, CapsuleGeometry, Color, Euler, ExtrudeGeometry, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, PlaneGeometry, Quaternion,
  ShaderMaterial, Shape, SphereGeometry, Vector3, type BufferGeometry, type Texture,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { hit, mix, once, ramp, smooth, type Kit } from "../kit";
import { MIRROR } from "../world";
import { paint } from "./chat";

/** Clawtrate's own five bots, by colour: Otto, Marlow, Juniper, Pip and Quill. */
const COATS = ["#3fb4f4", "#b478e6", "#9cc96a", "#c9a878", "#5c8cf0"];
/** How far apart the desks are, and how many there are each way from Otto's. */
export const DESK = { x: 4.3, z: 4.9 };
const WIDE = 4, BACK = 5, FRONT = 2;
/** The room under the glass, and how far down its floor is. */
export const ROOM = { w: 26.4, d: 19.8, h: 9 };

/** Soft plastic, lit by the laptop in front of it, one cool light overhead and whatever `uKey` is. */
const clay = (colour: string, extra: { map?: Texture; glow?: number; gloss?: number } = {}) => new ShaderMaterial({
  uniforms: {
    ...LIGHT, uC: { value: new Color(colour) }, uMap: { value: extra.map ?? null }, uGlow: { value: extra.glow ?? 0 }, uGloss: { value: extra.gloss ?? 0.25 },
  },
  vertexShader: /* glsl */ `
    attribute vec3 aRoot, aCoat; varying vec3 vN, vW, vRoot, vCoat; varying vec2 vU;
    void main(){
      vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vW = w.xyz; vU = uv; vCoat = aCoat;
      vRoot = (modelMatrix * vec4(aRoot, 1.)).xyz; vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 uC, uKeyAt; uniform sampler2D uMap; uniform float uGlow, uGloss, uSize, uWork, uAmber, uCalm, uFade; varying vec3 vN, vW, vRoot, vCoat; varying vec2 vU;
    void main(){
      vec3 n = normalize(vN), eye = normalize(cameraPosition - vW), base = uC * vCoat; float mine = step(length(vRoot.xz - uKeyAt.xz * vec2(1., 0.)), .5 * uSize);
      vec3 lamp = (vRoot + vec3(0., 1.75, -.1) * uSize - vW) / uSize; float far = length(lamp), on = uWork * mix(1., mix(.3, 1., mine), uCalm);
      /* It wraps round, the way light does on something soft. */
      float near = max(0., dot(n, lamp / far) * .7 + .3) / (1. + far * far * .9);
      vec3 c = base * (vec3(.16, 1., .78) * near * 2.1 * on + vec3(.5, .62, .8) * (.05 + .2 * max(0., n.y)) * mix(.4, 1., on));
      vec3 key = (uKeyAt - vW) / uSize; float d = length(key);
      c += base * vec3(1., .56, .2) * max(0., dot(n, key / d) * .8 + .2) * uAmber * 5. / (1. + d * d * .5);
      c += vec3(.3, .85, .8) * pow(1. - max(0., dot(n, eye)), 3.) * (.08 + .3 * max(0., n.y)) * (.35 + .65 * on);
      c += vec3(.9, 1., 1.) * pow(max(0., dot(reflect(-eye, n), normalize(vec3(-.3, .9, .5)))), 40.) * uGloss * (.3 + .7 * on);
      ${extra.map ? "vec4 t = texture2D(uMap, vU); if (t.a < .5) discard; c = t.rgb * .3;" : ""}
      c += uC * uGlow * on;
      /* The far desks go into the dark. */
      float away = length(cameraPosition - vW) / uSize;
      c = mix(vec3(.0006, .003, .003), c, exp(-max(0., away - 8.) * .15)) * uFade;
      gl_FragColor = vec4(c, 1.);
    }`,
});
const LIGHT = { uWork: { value: 1 }, uAmber: { value: 0 }, uCalm: { value: 0 }, uFade: { value: 1 }, uFloor: { value: 1 }, uSize: { value: 1 }, uKeyAt: { value: new Vector3() } };

/** A crab's claw, open at the top. */
function pincer(plain = false) {
  const s = new Shape();
  s.moveTo(0, -0.42);
  s.bezierCurveTo(0.3, -0.42, 0.5, -0.16, 0.48, 0.14);
  s.bezierCurveTo(0.47, 0.4, 0.3, 0.56, 0.16, 0.6);
  s.bezierCurveTo(0.24, 0.38, 0.14, 0.2, 0.03, 0.08);
  s.bezierCurveTo(-0.02, 0.22, -0.12, 0.42, -0.3, 0.48);
  s.bezierCurveTo(-0.46, 0.34, -0.5, 0.1, -0.44, -0.1);
  s.bezierCurveTo(-0.38, -0.3, -0.2, -0.42, 0, -0.42);
  const g = new ExtrudeGeometry(s, { depth: 0.12, curveSegments: plain ? 2 : 7, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.08, bevelOffset: -0.06, bevelSegments: plain ? 1 : 3 });
  g.translate(0, 0, -0.06);
  return g;
}

/** A smile, 2 wide. It still curves up when it is nearly shut. */
function smile(plain = false) {
  const s = new Shape();
  s.moveTo(-1, 0.3);
  s.quadraticCurveTo(0, -0.02, 1, 0.3);
  s.bezierCurveTo(0.94, -0.62, 0.5, -1, 0, -1);
  s.bezierCurveTo(-0.5, -1, -0.94, -0.62, -1, 0.3);
  const g = new ExtrudeGeometry(s, { depth: 0.6, curveSegments: plain ? 3 : 10, bevelEnabled: !plain, bevelThickness: 0.2, bevelSize: 0.06, bevelOffset: 0, bevelSegments: 2 });
  g.translate(0, 0, -0.5);
  return g;
}

/** Clawtrate's mark, for the back of a laptop. */
const mark = () => paint(512, 340, (x) => {
  x.translate(256, 170);
  x.rotate(0.55);
  x.fillStyle = "#0b2f2a";
  x.beginPath();
  x.moveTo(-8, 62);
  x.bezierCurveTo(-62, 40, -58, -34, 2, -74);
  x.bezierCurveTo(58, -38, 52, 34, 12, 60);
  x.lineTo(2, 4);
  x.closePath();
  x.fill();
  x.fillRect(-6, 40, 16, 40);
});

type Bot = { x: number; z: number; coat: number; off: number; speed: number };
export type Office = Group & { run: (k: number, t: number, now: number) => void; light: typeof LIGHT; otto: { y: number } };

/** A floor of bots at their desks. Otto is in the middle at the front, and he is the one who stops to ask. */
export const office = (kit: Kit) => once(kit, "office", () => {
  const group = new Group() as Office, bots: Bot[] = [];
  let s = 4;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let r = -FRONT; r <= (kit.small ? BACK - 2 : BACK); r++) for (let c = -WIDE; c <= WIDE; c++) {
    /* Nobody sits between Otto and you. */
    if (r < 0 && Math.abs(c) < 2) continue;
    const otto = !r && !c, marlow = !r && c === -1;
    bots.push({ x: c * DESK.x, z: -r * DESK.z, coat: otto ? 0 : marlow ? 1 : Math.floor(rnd() * 5), off: rnd() * 6.28, speed: 0.85 + rnd() * 0.3 });
  }
  const n = bots.length, one = new Matrix4(), root = new Matrix4(), at = new Vector3(), turn = new Quaternion(), size = new Vector3(), way = new Euler();
  const roots = (k: number) => new InstancedBufferAttribute(new Float32Array(Array.from({ length: n * k }, (_, i) => { const b = bots[Math.floor(i / k)]; return [b.x, 0, b.z]; }).flat()), 3);
  const coats = (k: number, own: boolean) => new InstancedBufferAttribute(new Float32Array(Array.from({ length: n * k }, (_, i) => (own ? new Color(COATS[bots[Math.floor(i / k)].coat]).toArray() : [1, 1, 1])).flat()), 3);
  const parts: InstancedMesh[] = [], mirrored: InstancedMesh[] = [];
  /** `plain` is the same thing with far fewer triangles, for the mirror in the water. Both are moved by one list. */
  const part = (g: BufferGeometry, m: ShaderMaterial, k = 1, own = false, plain?: BufferGeometry) => {
    const root = roots(k), coat = coats(k, own);
    const make = (shape: BufferGeometry, layer: number, list: InstancedMesh[]) => {
      shape.setAttribute("aRoot", root);
      shape.setAttribute("aCoat", coat);
      const mesh = new InstancedMesh(shape, m, n * k);
      mesh.frustumCulled = false;
      mesh.layers.set(layer);
      group.add(mesh);
      list.push(mesh);
      return mesh;
    };
    const mesh = make(g, 1, parts);
    if (plain) make(plain, MIRROR, mirrored).instanceMatrix = mesh.instanceMatrix;
    return mesh;
  };
  const skin = clay("#ffffff"), body = part(new SphereGeometry(1, 32, 20), skin, 1, true, new SphereGeometry(1, 16, 10)), stalk = part(new CapsuleGeometry(0.085, 0.62, 3, 9), skin, 2, true, new CapsuleGeometry(0.085, 0.62, 1, 5)), arm = part(new CapsuleGeometry(0.11, 0.42, 3, 9), skin, 2, true, new CapsuleGeometry(0.11, 0.42, 1, 5));
  const claw = part(pincer(), skin, 2, true, pincer(true)), lid = part(new SphereGeometry(0.325, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), skin, 2, true, new SphereGeometry(0.325, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2));
  const eye = part(new SphereGeometry(0.3, 20, 13), clay("#f4f7f5", { gloss: 1.2 }), 2, false, new SphereGeometry(0.3, 10, 6)), pupil = part(new SphereGeometry(0.165, 16, 11), clay("#050708", { gloss: 2 }), 2, false, new SphereGeometry(0.165, 8, 5)), mouth = part(smile(), clay("#04161c", { gloss: 0 }), 1, false, smile(true));
  const cheek = part(new SphereGeometry(1, 12, 8), clay("#ff7f92", { glow: 0.12, gloss: 0 }), 2, false, new SphereGeometry(1, 6, 4)), glint = part(new SphereGeometry(0.043, 8, 6), clay("#ffffff", { glow: 1.1 }), 2);
  const wood = clay("#1c3a37", { gloss: 0.12 }), top = part(new RoundedBoxGeometry(3, 0.14, 1.7, 1, 0.06), wood, 1, false, new BoxGeometry(3, 0.14, 1.7)), leg = part(new BoxGeometry(0.12, 0.92, 1.4), wood, 2, false, new BoxGeometry(0.12, 0.92, 1.4));
  const mint = clay("#45e6c0", { glow: 0.2, gloss: 0.5 }), base = part(new RoundedBoxGeometry(1.7, 0.07, 1.0, 1, 0.03), mint, 1, false, new BoxGeometry(1.7, 0.07, 1)), cover = part(new RoundedBoxGeometry(1.7, 1.08, 0.07, 1, 0.03), mint, 1, false, new BoxGeometry(1.7, 1.08, 0.07));
  const badge = part(new PlaneGeometry(0.92, 0.61), clay("#45e6c0", { map: mark(), glow: 0.2 }), 1, false, new PlaneGeometry(0.92, 0.61)), screen = part(new PlaneGeometry(1.56, 0.94), clay("#2fffd0", { glow: 1.5 }), 1, false, new PlaneGeometry(1.56, 0.94));

  /* For the look down through the glass: a floor and four walls. The office itself goes on for ever. */
  const inside = new Group(), plain = (w: number, h: number) => new Mesh(new PlaneGeometry(w, h), new ShaderMaterial({
    uniforms: { uFade: LIGHT.uFade, uFloor: LIGHT.uFloor, uGrid: { value: h === ROOM.d ? 1 : 0 } },
    vertexShader: "varying vec3 vL; varying vec2 v; void main(){ v = uv; vL = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: /* glsl */ `
      uniform float uFade, uFloor, uGrid; varying vec3 vL; varying vec2 v;
      void main(){
        vec3 c = vec3(.004, .02, .018);
        if (uGrid > .5) { vec2 g = (fract(vL.xy / vec2(${DESK.x}, ${DESK.z}) + .5) - .5) * vec2(${DESK.x}, ${DESK.z}); float desk = smoothstep(.5, -.2, length(max(abs(g - vec2(0., .1)) - vec2(1.4, .9), 0.))); c += vec3(.02, .2, .155) * exp(-dot(g, g) * .42) * (1. - .85 * desk); }
        else c = mix(vec3(.004, .035, .03), vec3(.09, .5, .4), pow(v.y, 5.)) ;
        gl_FragColor = vec4(c * uFade * uFloor, 1.);
      }`,
  }));
  const floor = plain(ROOM.w, ROOM.d);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.01;
  inside.add(floor);
  for (const [w, x, z, r] of [[ROOM.w, 0, -ROOM.d / 2, 0], [ROOM.w, 0, ROOM.d / 2, Math.PI], [ROOM.d, -ROOM.w / 2, 0, Math.PI / 2], [ROOM.d, ROOM.w / 2, 0, -Math.PI / 2]]) {
    const m = plain(w, ROOM.h);
    m.position.set(x, ROOM.h / 2, z);
    m.rotation.y = r;
    inside.add(m);
  }
  group.add(inside);
  group.userData.inside = inside;
  group.light = LIGHT;

  const put = (m: InstancedMesh, i: number, x: number, y: number, z: number, rx: number, ry: number, rz: number, sx: number, sy = sx, sz = sx) => {
    one.compose(at.set(x, y, z), turn.setFromEuler(way.set(rx, ry, rz)), size.set(sx, sy, sz)).premultiply(root);
    m.setMatrixAt(i, one);
  };
  group.run = (k, t, now) => {
    /* They look up while you come down through the glass. */
    const above = 1 - smooth(ramp(k, 56.1, 57));
    bots.forEach((b, i) => {
      const otto = !b.x && !b.z;
      /* He looks up at you first, and only then do his claws stop. */
      const looks = otto ? smooth(ramp(k, 60.9, 61.12)) * (1 - smooth(ramp(k, 65.5, 65.9))) : 0, stops = otto ? smooth(ramp(k, 61.3, 61.6)) * (1 - smooth(ramp(k, 65.5, 65.9))) : 0;
      const beat = now * 9 * b.speed + b.off, busy = 1 - stops, joy = otto ? Math.max(0, Math.sin(ramp(k, 65.05, 65.75) * Math.PI)) : 0, hop = Math.abs(Math.sin(beat * 0.25)), bob = (hop * 0.11 - 0.03) * busy + joy * 0.4;
      root.makeTranslation(b.x, 0, b.z);
      put(top, i, 0, 0.95, 0, 0, 0, 0, 1);
      put(leg, i * 2, -1.3, 0.46, 0, 0, 0, 0, 1);
      put(leg, i * 2 + 1, 1.3, 0.46, 0, 0, 0, 0, 1);
      const shut = otto ? smooth(ramp(k, 61.5, 62.3)) : 0, tip = mix(-0.32, 1.52, shut);
      put(base, i, 0, 1.06, 0.12, 0, 0, 0, 1);
      /* The lid is low enough to see who is behind it. */
      const tall = 0.62, lift = 0.54 * tall, hz = 0.6, hy = 1.08;
      put(cover, i, 0, hy + Math.cos(tip) * lift, hz - Math.sin(tip) * lift, -tip, 0, 0, 0.92, tall, 1);
      put(badge, i, 0, hy + Math.cos(tip) * lift + Math.sin(tip) * 0.04, hz - Math.sin(tip) * lift + Math.cos(tip) * 0.04, -tip, 0, 0, tall);
      const open = shut > 0.9 ? 0 : 1;
      put(screen, i, 0, hy + Math.cos(tip) * lift - Math.sin(tip) * 0.045, hz - Math.sin(tip) * lift - Math.cos(tip) * 0.045, tip, Math.PI, 0, 0.92 * open, tall * open, open);
      const y = 1.66 + bob, z = -1.02, breathe = Math.sin(now * 1.6 + b.off) * 0.012;
      put(body, i, 0, y, z, 0, 0, 0, 1.02 + breathe + (0.5 - hop) * 0.05 * busy, 0.86 - breathe + looks * 0.03 - (0.5 - hop) * 0.05 * busy, 0.74);
      /* Every so often one of them grins at what it is doing. */
      const grin = Math.max(joy, looks * 0.55, smooth(ramp(Math.sin(now * 0.8 * b.speed + b.off * 5), -0.2, 0.6)));
      put(mouth, i, 0, y + 0.29, z + 0.68, -0.32, 0, 0, mix(0.2, 0.27, grin), mix(0.13, 0.24, grin), 0.05);
      for (let side = -1; side <= 1; side += 2) {
        const j = i * 2 + (side + 1) / 2, sway = Math.sin(now * 1.3 + b.off + side) * 0.03;
        const ex = side * (0.47 + sway * 0.4), ey = y + 1.32 + looks * 0.1 + Math.sin(beat * 0.5 + side) * 0.012 * busy, ez = z + 0.22;
        put(stalk, j, side * 0.38, y + 0.92, z + 0.1, 0.14, 0, side * -0.17, 1, 1 + looks * 0.12, 1);
        put(eye, j, ex, ey, ez, 0, 0, 0, 1);
        /* Up over the laptop, or at you. */
        const px = mix(Math.sin(now * 0.7 * b.speed + b.off) * 0.06, 0, looks), py = mix(mix(-0.03 + Math.sin(now * 0.5 + b.off * 2) * 0.03, 0.035, looks), 0.15, above), pz = Math.sqrt(0.235 * 0.235 - px * px - py * py);
        put(pupil, j, ex + px, ey + py, ez + pz, 0, 0, 0, 1, 1, 0.72);
        put(glint, j, ex + px - 0.055, ey + py + 0.065, ez + pz + 0.095, 0, 0, 0, 1);
        put(cheek, j, side * 0.48, y + 0.34, z + 0.57, 0, side * 0.45, 0, 0.13, 0.08, 0.04);
        const blink = Math.pow(Math.max(0, Math.sin(now * 0.9 * b.speed + b.off * 3)), 60);
        put(lid, j, ex, ey, ez, mix(mix(mix(-0.82, -0.7, looks), -1.5, above), 1.1, blink * (1 - looks)), 0, side * -0.06, 1);
        const tap = Math.max(0, Math.sin(beat + (side > 0 ? Math.PI : 0))) * busy, ask = side > 0 ? smooth(ramp(k, 61.6, 62.2)) * (1 - smooth(ramp(k, 65.5, 65.9))) * (otto ? 1 : 0) : 0;
        const cy = mix(y - 0.02 + tap * 0.22 + joy * 0.6, y + 0.85, ask), cx = side * mix(1.36, 1.5, ask);
        put(arm, j, side * 1.02, mix(y - 0.08, cy, 0.42), z + 0.32, 0.2, 0, side * mix(-1.15, -0.5, Math.max(ask, joy)), 1);
        put(claw, j, cx, cy + 0.22, z + 0.5, 0.1, side > 0 ? 0 : Math.PI, mix(-0.42, -0.12, ask) + tap * 0.16 + ask * Math.sin(now * 3) * 0.08, 0.94);
      }
    });
    for (const m of parts) m.instanceMatrix.needsUpdate = true;
    /* Under the iPad they are below the water, where the mirror can't see them. */
    for (const m of mirrored) m.visible = !inside.visible;
    LIGHT.uCalm.value = smooth(ramp(k, 61, 61.7)) * (1 - smooth(ramp(k, 65, 65.4)));
    LIGHT.uWork.value = 1 + hit(t, 65, 3) * 1.2;
  };
  return group;
});
