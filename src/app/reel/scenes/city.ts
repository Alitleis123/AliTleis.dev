import { BoxGeometry, Color, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial, SphereGeometry } from "three";
import { beat } from "../cuts";
import { hit, into, lerp3, mix, out, ramp, sign, smooth, type Kit, type Scene } from "../kit";
import { haze } from "../world";

/** One window for each engineer. */
const PEOPLE = 4500;
const COL = 0.17, ROW = 0.24;

function random(seed: number) {
  let s = seed;
  return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
}

const FOG = /* glsl */ `
  uniform float uSky; varying float vD; varying float vH;
  vec3 air(vec3 c){ float f = 1. - exp(-pow(vD * .034, 1.6)); f *= 1. - smoothstep(3., 13., vH) * .45; return mix(c, vec3(.02, .0105, .005) * uSky, clamp(f, 0., 1.)); }
`;

/** Towers on the far bank, dark until people start searching. */
export function city(kit: Kit): Scene {
  const group = new Group();
  const rnd = random(77);
  const masts: [number, number, number][] = [];
  const blocks: { x: number; z: number; w: number; d: number; h: number }[] = [];
  for (let gz = 0; gz < 10; gz++) for (let gx = -6; gx <= 6; gx++) {
    if (gx === 0) continue;
    const x = gx * 2.35 + (rnd() - 0.5) * 0.5 - Math.sign(gx) * 0.35, z = 1.5 - gz * 2.6 + (rnd() - 0.5) * 0.5;
    const core = Math.exp(-(x * x * 0.8 + (z + 11) * (z + 11)) / 46);
    const h = 0.8 + rnd() * (gz ? 1.7 : 0.8) + core * (3 + rnd() * 6.4) + gz * 0.2;
    const w = COL * Math.round((1.3 + rnd() * 0.65) / COL), d = COL * Math.round((1.3 + rnd() * 0.7) / COL);
    const top = ROW * Math.round(h / ROW);
    blocks.push({ x, z, w, d, h: top });
    /* Tall ones step in near the top, and the tallest carry a mast. */
    if (h > 3.6 && rnd() > 0.35) blocks.push({ x, z, w: w - COL * 2, d: d - COL * 2, h: ROW * Math.round((h * 1.2) / ROW) });
    if (h > 5.4) masts.push([x, h * 1.2, z]);
  }
  const shell = new InstancedBufferGeometry();
  const cube = new BoxGeometry(1, 1, 1);
  shell.index = cube.index;
  for (const k of ["position", "normal"]) shell.setAttribute(k, cube.getAttribute(k));
  shell.setAttribute("aAt", new InstancedBufferAttribute(new Float32Array(blocks.flatMap((b) => [b.x, b.h / 2, b.z])), 3));
  shell.setAttribute("aSize", new InstancedBufferAttribute(new Float32Array(blocks.flatMap((b) => [b.w, b.h, b.d])), 3));
  shell.instanceCount = blocks.length;
  const time = { uSky: { value: 1 }, uLit: { value: 0 }, uNow: { value: 0 } };
  const towers = new Mesh(shell, new ShaderMaterial({
    uniforms: { ...time, uTone: { value: new Color("#050404") } },
    vertexShader: /* glsl */ `
      attribute vec3 aAt, aSize; varying vec3 vN, vP, vL, vS; varying float vD, vH;
      void main(){ vS = aSize; vL = position * aSize; vec4 w = modelMatrix * vec4(vL + aAt, 1.); vP = w.xyz; vH = w.y; vN = normal; vD = length(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTone; uniform float uLit; varying vec3 vN, vP, vL, vS; ${FOG}
      void main(){
        vec2 q = abs(vN.x) > .5 ? vec2(vL.z + vS.z * .5, vL.y + vS.y * .5) : vec2(vL.x + vS.x * .5, vL.y + vS.y * .5);
        vec2 g = q / vec2(${COL}, ${ROW}), f = abs(fract(g) - .5), fw = fwidth(g);
        float glass = smoothstep(.36 + fw.x, .36 - fw.x, f.x) * smoothstep(.37 + fw.y, .37 - fw.y, f.y) * step(abs(vN.y), .5);
        glass *= smoothstep(1.2, .5, max(fw.x, fw.y));
        vec3 eye = normalize(cameraPosition - vP);
        float grazing = pow(1. - abs(dot(eye, vN)), 3.);
        float side = max(0., dot(vN, normalize(vec3(-.8, .25, .3))));
        vec3 c = uTone * (.7 + side * 1.6);
        c += vec3(.95, .5, .18) * side * .012 * smoothstep(0., 8., vP.y);
        c = mix(c, vec3(.0045, .0045, .006) + vec3(.9, .5, .22) * grazing * .06, glass * .9);
        if (vN.y > .5) c = vec3(.006, .004, .003);
        /* The streets glow once the windows are on. */
        c += vec3(1., .52, .18) * exp(-vP.y * 2.6) * (.003 + .07 * uLit) * step(abs(vN.y), .5);
        gl_FragColor = vec4(air(c), 1.);
      }`,
  }));
  towers.frustumCulled = false;

  /* Every window there could be, then the ones that get used. */
  const slots: number[][] = [];
  blocks.forEach((b) => {
    for (const [nx, nz] of [[0, 1], [b.x < 0 ? 1 : -1, 0]]) {
      const wide = nx ? b.d : b.w, cols = Math.round(wide / COL), rows = Math.round(b.h / ROW);
      for (let r = 1; r < rows - 1; r++) {
        /* Whole floors tend to work late together. */
        const floor = rnd() * 0.55;
        for (let c = 0; c < cols; c++) {
        const s = (c + 0.5) * COL - wide / 2;
        slots.push([b.x + (nx ? (nx * b.w) / 2 : s), (r + 0.5) * ROW, b.z + (nz ? (nz * b.d) / 2 : s), nx, nz, rnd() * 0.8 + floor]);
        }
      }
    }
  });
  /* Nobody works behind another building. Each window used can be seen from the avenue or from the last shot. */
  const seen = (s: number[], cx: number, cy: number, cz: number) => {
    const ox = s[0] + s[3] * 0.02, oz = s[2] + s[4] * 0.02, dx = cx - ox, dy = cy - s[1], dz = cz - oz;
    if (s[3] * dx + s[4] * dz <= 0) return false;
    return !blocks.some((b) => {
      const ax = (b.x - b.w / 2 - ox) / dx, bx = (b.x + b.w / 2 - ox) / dx, az = (b.z - b.d / 2 - oz) / dz, bz = (b.z + b.d / 2 - oz) / dz;
      const near = Math.max(Math.min(ax, bx), Math.min(az, bz), 0), far = Math.min(Math.max(ax, bx), Math.max(az, bz), 1);
      return near < far && s[1] + dy * (dy > 0 ? near : far) < b.h;
    });
  };
  const front = slots.map((s) => ({ s, k: s[5] + (seen(s, 0, 3.6, 17) ? 0 : seen(s, 0, 0.7, s[2] + 5) ? 0.25 : 9) }));
  front.sort((a, b) => a.k - b.k);
  const used = front.slice(0, PEOPLE).map((x) => x.s);
  /* The ones along the avenue come on as the camera passes, and the rest follow outwards. */
  const order = (s: number[]) => Math.abs(s[0]) < 2.2 && s[3]
    ? 0.02 + 0.4 * ramp(-s[2], -2, 20) + rnd() * 0.03
    : 0.46 + 0.5 * Math.min(1, Math.hypot(s[0], (s[2] + 9) * 0.7, s[1] * 0.5) / 17) + rnd() * 0.04;
  const lamp = new InstancedBufferGeometry();
  const pane = new PlaneGeometry(COL * 0.7, ROW * 0.72);
  lamp.index = pane.index;
  lamp.setAttribute("position", pane.getAttribute("position"));
  lamp.setAttribute("aAt", new InstancedBufferAttribute(new Float32Array(used.flatMap((s) => [s[0] + s[3] * 0.006, s[1], s[2] + s[4] * 0.006])), 3));
  lamp.setAttribute("aN", new InstancedBufferAttribute(new Float32Array(used.flatMap((s) => [s[3], s[4]])), 2));
  lamp.setAttribute("aO", new InstancedBufferAttribute(new Float32Array(used.flatMap((s) => [order(s), rnd()])), 2));
  lamp.instanceCount = used.length;
  const windows = new Mesh(lamp, new ShaderMaterial({
    uniforms: time,
    vertexShader: /* glsl */ `
      attribute vec3 aAt; attribute vec2 aN, aO; uniform float uLit, uNow; varying float vOn, vS, vD, vH; varying vec2 vQ;
      void main(){
        vec3 side = vec3(aN.y, 0., -aN.x), p = aAt + side * position.x + vec3(0., position.y, 0.);
        vec4 w = modelMatrix * vec4(p, 1.); vD = length(cameraPosition - w.xyz); vH = w.y; vQ = position.xy; vS = aO.y;
        float a = (uLit * 1.12 - aO.x) * 16.;
        vOn = clamp(a, 0., 1.) * (1. + 2.2 * exp(-max(a, 0.) * .55)) * (.35 + .65 * step(.3, fract(a * 1.7 + aO.y) + step(2., a)));
        gl_Position = projectionMatrix * viewMatrix * w;
        if (vOn <= 0.) gl_Position = vec4(2., 2., 2., 1.);
      }`,
    fragmentShader: /* glsl */ `
      varying float vOn, vS; varying vec2 vQ; ${FOG}
      void main(){
        vec3 warm = mix(vec3(1., .5, .16), vec3(1., .82, .58), fract(vS * 7.3));
        float blind = mix(1., .4, step(.62, fract(vS * 13.7)) * smoothstep(-.004, .004, vQ.y - .02));
        /* Close up there is somebody at the desk, and a lamp on the ceiling. */
        vec2 q = vQ - vec2((fract(vS * 5.9) - .5) * .05, -.035);
        float who = min(length(q * vec2(1., .82)) - .0165, length((q + vec2(0., .052)) * vec2(.72, 1.)) - .026);
        float edge = fwidth(vQ.y) + .0008;
        blind *= mix(1., .1, smoothstep(edge, -edge, who) * step(.4, fract(vS * 17.3)));
        blind *= .62 + .75 * smoothstep(-.07, .09, vQ.y);
        blind *= 1. - .85 * smoothstep(edge, 0., abs(vQ.x + .024) - .0012) * step(.5, fract(vS * 23.1));
        gl_FragColor = vec4(air(warm * (.6 + pow(fract(vS * 3.1), 2.) * 2.) * blind * vOn), 1.);
      }`,
  }));
  windows.frustumCulled = false;
  /* Red lamps on the masts, for the planes. */
  const poles = new Group();
  const red = new MeshBasicMaterial({ color: new Color(5, 0.45, 0.2) }), iron = new MeshBasicMaterial({ color: "#070505" });
  for (const [x, y, z] of masts) {
    const pole = new Mesh(new BoxGeometry(0.035, 1.5, 0.035), iron), tip = new Mesh(new BoxGeometry(0.07, 0.07, 0.07), red);
    pole.position.set(x, y + 0.6, z);
    tip.position.set(x, y + 1.35, z);
    poles.add(pole, tip);
  }
  group.add(poles);
  /* Lamps down both sides of the water. */
  const posts = 2 * 15;
  const bulbs = new InstancedMesh(new SphereGeometry(0.035, 10, 8), new MeshBasicMaterial({ color: "#ffffff" }), posts);
  const stems = new InstancedMesh(new BoxGeometry(0.018, 0.62, 0.018), iron, posts);
  const spot = new Matrix4(), bulb = new Color();
  for (let i = 0; i < posts; i++) {
    const x = i % 2 ? 1.02 : -1.02, z = 3.2 - Math.floor(i / 2) * 1.7;
    bulbs.setMatrixAt(i, spot.makeTranslation(x, 0.63, z));
    stems.setMatrixAt(i, spot.makeTranslation(x, 0.31, z));
    bulbs.setColorAt(i, bulb.set(0));
  }
  bulbs.frustumCulled = stems.frustumCulled = false;
  group.add(bulbs, stems);
  const count = sign(kit, ["AI search for", "4,500+ engineers"], ["AI search for", "4,500+", "engineers"]);
  const glow = haze("#ff8f2c", 46);
  glow.position.set(0, 3, -27);
  group.add(towers, windows, count, glow);

  return {
    group,
    jolts: [[73, 1]],
    shots: [
      { k: 69, join: { how: "seam", pre: 0.95, post: 0.9, push: 9, rise: -5 }, view: (u) => { const r = mix(u, into(u, 1.8), 0.6); return { pos: lerp3([0, 0.55, 6.5], [0.05, 0.85, -7], r), look: lerp3([0.2, 1.9, -4], [0, 2.5, -20], r), fov: 60, roll: Math.sin(u * 5) * 0.1, shift: [0, 0] }; } },
      { k: 73, join: { how: "move", pre: 0.3, post: 0.4 }, view: (u, s, tall) => { const r = out(u, 2.1); return { pos: lerp3([0.4, 0.8, 5], [-3.2, tall ? 4.6 : 3.2, tall ? 23 : 17], r), look: lerp3([0, 3.4, -9], [0, tall ? 3.8 : 3.2, -6], r), fov: mix(54, tall ? 42 : 38, r), roll: mix(-0.06, 0, r) }; } },
      { k: 77, view: (u, s, tall) => { const r = smooth(u) * 0.8 + u * 0.2; return { pos: lerp3([-3.2, tall ? 4.6 : 3.2, tall ? 23 : 17], [3.6, tall ? 5.4 : 4.4, tall ? 22 : 15.8], r), look: [0, tall ? 3.8 : 3.2, -6], fov: tall ? 42 : 38, roll: 0 }; } },
    ],
    at(t, fx, now, tall) {
      const lit = 0.44 * ramp(t, beat(69), beat(72.7)) + 0.56 * Math.pow(ramp(t, beat(73) - 0.05, beat(76.2)), 0.85);
      time.uLit.value = lit;
      time.uNow.value = now;
      for (let i = 0; i < posts; i++) {
        const a = t - beat(69) - 0.1 - Math.floor(i / 2) * 0.12;
        bulbs.setColorAt(i, bulb.setRGB(6, 3, 0.95).multiplyScalar(a < 0 ? 0 : 0.8 + 2 * Math.exp(-a * 5)));
      }
      bulbs.instanceColor!.needsUpdate = true;
      time.uSky.value = 0.5 + lit * 0.9;
      count.stand([tall ? 0 : -0.2, 0, tall ? 10 : 7.6], tall ? [5, 5.4, 6.2] : [3.5, 7], tall);
      count.show(t - beat(74.2), 1e9, 0.035);
      red.color.setRGB(2.5 + 2.5 * Math.sin(now * 2.2), 0.4, 0.15);
      fx.rain = 0.8;
      fx.sky = 0.16;
      fx.env = 0.8;
      fx.swell = 0.7;
      fx.bloom = 0.75;
      fx.flash = hit(t, 73, 13) * 0.5;
      fx.dark = (1 - ramp(t, beat(69), beat(69.6))) * 0.8 ;
      fx.split = hit(t, 73, 4) * 1.3;
      fx.zoom = hit(t, 73, 6) * 0.18;
      fx.rays = hit(t, 74.8, 1.2) * 0.45;
      fx.raysAt.set(0, 1.4, 6);
      fx.turn = 0.4;
      fx.rings.push({ x: 0, z: 4, age: t - beat(73), power: 1.5 });
      glow.material.uniforms.uP.value = 0.02 + 0.1 * lit;
    },
  };
}
