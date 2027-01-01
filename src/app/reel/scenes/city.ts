import { AdditiveBlending, BoxGeometry, CanvasTexture, Color, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, SphereGeometry, Vector3 } from "three";
import { beat, beatOf } from "../cuts";
import { back, centre, find, fit, hit, into, lerp3, mix, out, ramp, rise, sign, smooth, tally, type Kit, type Scene, type View, type Word } from "../kit";
import { haze } from "../world";
import { LIT, REST, SIZE, above } from "./approve";
import { paint } from "./chat";

/** One window for each engineer. */
const PEOPLE = 4500;
const COL = 0.17, ROW = 0.24;

/** The board the city grows out of. The Approve key sits in the middle of the fourth row, where the space between G and H would be. */
const HOME = { row: 3, z: -4 }, KEY = { x: 2.35, z: 1.6, w: 2.2, d: 1.46, h: 0.98 };
const ROWS = ["", "", " ZXCVB NM,./ ", " ASDFG HJKL;'", " QWERT YUIOP[", "\\12345 67890-", "", "", "", ""];
const STAGGER = [0.5, 0.25, 0.9, 0, -0.35, -0.8, -0.8, -0.8, -0.8, -0.8];
/** A search used to take this many beats to reach everyone, and now takes 70% less. */
const SLOW = 10 / 3, FAST = 1;

/** More searches, after the first fast one. */
const MORE = [91, 93];
/** How near the last sign stands. */
const FRONT = 4.2;

/**
 * "Answers in 70% less time", on one line, or two on a phone. The first half stands in the middle by itself while you
 * wait, then moves over for the rest. The number runs up to 70 at the speed of the search that is going out.
 */
function saving(kit: Kit) {
  const group = new Group(), ask = kit.letters("Answers in", 1), rest = kit.letters("% less time", 1);
  const places = [0, 1].map(() => Array.from("0123456789", (d) => { const w = kit.letters(d, 1); group.add(w); return w; }));
  const wide = Math.max(...places[0].map((w) => w.width)) * 0.98, half = wide * 2 + rest.width, space = 0.24, whole = ask.width + space + half;
  group.add(ask, rest);
  const spots: [Word, number][] = [...places.flatMap((place, i) => place.map((w): [Word, number] => [w, wide * (i + 0.5) - half / 2])), [rest, wide * 2 + rest.width / 2 - half / 2]];
  let deep = 1.35;
  return Object.assign(group, {
    stand([x, y, z]: [number, number, number], tall: boolean, over: number) {
      const size = tall ? 8.4 / half : 11.6 / whole, top = tall ? size * 0.72 : size;
      for (const [w, at] of spots) { w.scale.setScalar(size); w.position.set(x + (at + (tall ? 0 : (ask.width + space) / 2)) * size, y + 0.05, z); }
      ask.scale.setScalar(top);
      ask.position.set(x - (tall ? 0 : ((half + space) / 2) * size * over), y + 0.05 + (tall ? size * 1.12 : 0), z);
      deep = 1.35 + (tall ? (size * 1.12) / top : 0);
    },
    show(asked: number, s: number, far: number, pop: number) {
      const n = Math.round(70 * out(far, 1.4));
      rise(ask, asked, 99, 0.03, deep);
      rise(rest, s - 0.06, 99, 0.02);
      places.forEach((place, i) => place.forEach((w, d) => {
        rise(w, s - i * 0.02, 99);
        w.visible &&= d === (i ? n % 10 : Math.floor(n / 10)) && (i > 0 || n > 9);
        w.scale.multiplyScalar(pop);
      }));
    },
  });
}

function random(seed: number) {
  let s = seed;
  return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
}

const FOG = /* glsl */ `
  uniform float uSky, uClear; varying float vD; varying float vH;
  vec3 air(vec3 c){ float f = 1. - exp(-pow(vD * .034 * uClear, 1.6)); f *= 1. - smoothstep(3., 13., vH) * .45; return mix(c, vec3(.02, .0105, .005) * uSky, clamp(f, 0., 1.)); }
`;

/** The key turns out to be one of many. They grow into towers, dark until people start searching. */
export function city(kit: Kit): Scene {
  const group = new Group();
  const rnd = random(77);
  const masts: [number, number, number][] = [];
  const blocks: { x: number; z: number; w: number; d: number; h: number; key: [number, number, number, number] }[] = [];
  const streets: typeof blocks = [];
  for (let gz = 0; gz < 10; gz++) for (let gx = -6; gx <= 6; gx++) {
    /* Where it is on the board, and how long after the first one it starts to grow. */
    const kx = gx * KEY.x + STAGGER[gz], kz = HOME.z - (gz - HOME.row) * KEY.z;
    const key: [number, number, number, number] = [kx, kz, Math.min(1, Math.hypot(kx, kz - HOME.z) / 16), gz * 13 + gx + 6];
    if (gx === 0) {
      /* The middle of the board sinks to make the avenue. */
      if (gz !== HOME.row) streets.push({ x: 0, z: kz, w: KEY.w, d: KEY.d, h: 0, key });
      continue;
    }
    const x = gx * 2.35 + (rnd() - 0.5) * 0.5 - Math.sign(gx) * 0.35, z = 1.5 - gz * 2.6 + (rnd() - 0.5) * 0.5;
    const core = Math.exp(-(x * x * 0.8 + (z + 11) * (z + 11)) / 46);
    const h = 0.8 + rnd() * (gz ? 1.7 : 0.8) + core * (3 + rnd() * 6.4) + gz * 0.2;
    const w = COL * Math.round((1.3 + rnd() * 0.65) / COL), d = COL * Math.round((1.3 + rnd() * 0.7) / COL);
    const top = ROW * Math.round(h / ROW);
    blocks.push({ x, z, w, d, h: top, key });
    /* Tall ones step in near the top, and the tallest carry a mast. */
    if (h > 3.6 && rnd() > 0.35) blocks.push({ x, z, w: w - COL * 2, d: d - COL * 2, h: ROW * Math.round((h * 1.2) / ROW), key: [key[0], key[1], key[2], -1] });
    if (h > 5.4) masts.push([x, h * 1.2, z]);
  }
  const shell = new InstancedBufferGeometry();
  const cube = new BoxGeometry(1, 1, 1);
  shell.index = cube.index;
  for (const k of ["position", "normal"]) shell.setAttribute(k, cube.getAttribute(k));
  const all = [...blocks, ...streets];
  shell.setAttribute("aAt", new InstancedBufferAttribute(new Float32Array(all.flatMap((b) => [b.x, b.z])), 2));
  shell.setAttribute("aSize", new InstancedBufferAttribute(new Float32Array(all.flatMap((b) => [b.w, b.h, b.d])), 3));
  shell.setAttribute("aKey", new InstancedBufferAttribute(new Float32Array(all.flatMap((b) => b.key)), 4));
  shell.instanceCount = all.length;
  /* What is printed on each key. */
  const print = paint(13 * 96, 10 * 64, (x, font) => {
    x.fillStyle = "#000";
    x.fillRect(0, 0, 13 * 96, 640);
    x.fillStyle = "#fff";
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.font = font(500, 34);
    ROWS.forEach((row, r) => [...row].forEach((ch, c) => x.fillText(ch, c * 96 + 48, r * 64 + 33)));
  }) as CanvasTexture;
  const time = {
    uSky: { value: 1 }, uLit: { value: 0 }, uNow: { value: 0 }, uClear: { value: 1 }, uDim: { value: 1 }, uGain: { value: 2.6 }, uWave: { value: 99 },
    uUp: { value: 0 }, uBoard: { value: 0 }, uPrint: { value: print }, uKeyAt: { value: new Vector3() }, uKeyLit: { value: 1 },
  };
  const towers = new Mesh(shell, new ShaderMaterial({
    uniforms: { ...time, uTone: { value: new Color("#050404") } },
    vertexShader: /* glsl */ `
      attribute vec2 aAt; attribute vec3 aSize; attribute vec4 aKey; uniform float uUp, uBoard;
      varying vec3 vN, vP, vL, vS; varying float vD, vH, vG, vCell;
      void main(){
        /* Keys come up out of the water one ring at a time, then the same rings turn into towers. */
        float on = clamp(uBoard * 1.5 - aKey.z * 1.4, 0., 1.), g = clamp((uUp * 1.7 - aKey.z * 1.1) / .6, 0., 1.);
        on = 1. - pow(1. - on, 3.);
        float x = g - 1., tall = 1. + 1.9 * x * x * x + .9 * x * x, wide = g * g * (3. - 2. * g);
        vec3 key = vec3(${KEY.w}, ${KEY.h}, ${KEY.d}) * (aKey.w < 0. ? .6 : 1.);
        vG = wide; vCell = aKey.w;
        vS = vec3(mix(key.x, aSize.x, wide), max(.01, mix(key.y, aSize.y, tall)), mix(key.z, aSize.z, wide));
        vL = position * vS;
        vec2 at = mix(aKey.xy, aAt, wide);
        vec4 w = modelMatrix * vec4(vL.x + at.x, vL.y + vS.y * .5 - (1. - on) * 1.1 - (aSize.y < .01 ? wide * .3 : 0.), vL.z + at.y, 1.);
        vP = w.xyz; vH = w.y; vN = normal; vD = length(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTone, uKeyAt; uniform float uLit, uKeyLit; uniform sampler2D uPrint; varying vec3 vN, vP, vL, vS; varying float vG, vCell; ${FOG}
      void main(){
        vec2 q = abs(vN.x) > .5 ? vec2(vL.z + vS.z * .5, vL.y + vS.y * .5) : vec2(vL.x + vS.x * .5, vL.y + vS.y * .5);
        vec2 g = q / vec2(${COL}, ${ROW}), f = abs(fract(g) - .5), fw = fwidth(g);
        float glass = smoothstep(.36 + fw.x, .36 - fw.x, f.x) * smoothstep(.37 + fw.y, .37 - fw.y, f.y) * step(abs(vN.y), .5);
        glass *= smoothstep(1.2, .5, max(fw.x, fw.y)) * smoothstep(.2, .7, vG);
        vec3 eye = normalize(cameraPosition - vP);
        float grazing = pow(1. - abs(dot(eye, vN)), 3.);
        float side = max(0., dot(vN, normalize(vec3(-.8, .25, .3))));
        vec3 c = uTone * (.7 + side * 1.6);
        c += vec3(.95, .5, .18) * side * .012 * smoothstep(0., 8., vP.y);
        c = mix(c, vec3(.0045, .0045, .006) + vec3(.9, .5, .22) * grazing * .06, glass * .9);
        if (vN.y > .5) c = vec3(.006, .004, .003);
        if (vG < 1.) {
          /* A key. The cap is dished and has a word or a letter on it, and the light comes from the one that was pressed. */
          vec3 k = vec3(.0065, .006, .0065), way = uKeyAt - vP; float far = length(way);
          vec2 e = abs(vL.xz) - vS.xz * .5 + vec2(.2, .16);
          float dish = smoothstep(.02, -.02, length(max(e, 0.)) - .07), rim = smoothstep(.05, 0., abs(length(max(e, 0.)) - .07));
          float lamp = uKeyLit * 1.5 / (1. + far * far * .3);
          if (vN.y > .5) {
            k = mix(k * 1.4, k * 2.3, dish) + vec3(1., .5, .16) * (rim * .05 + .012) * lamp;
            vec2 u = vec2(vL.x / vS.x + .5, .5 - vL.z / vS.z), cell = vec2(mod(vCell, 13.), 9. - floor(vCell / 13.));
            if (vCell >= 0.) k += texture2D(uPrint, (cell + u) / vec2(13., 10.)).r * vec3(1., .62, .28) * (.1 + lamp * .55);
          } else k += vec3(1., .5, .16) * max(0., dot(vN, way / far)) * lamp * .3;
          c = mix(k, c, smoothstep(.1, .8, vG));
        }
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
  const when = used.map((s) => [order(s), rnd()]), turns = when.map((o) => o[0]).sort((a, b) => a - b);
  /** How many windows are on. The counter shows this, so it only moves when one lights. */
  const awake = (lit: number) => { let lo = 0, hi = turns.length; while (lo < hi) { const m = (lo + hi) >> 1; if (turns[m] < lit * 1.12) lo = m + 1; else hi = m; } return lo; };
  /* The beat the last one comes on. */
  const FULL = 77 + 3.4 * Math.pow((turns[turns.length - 1] / 1.12 - 0.44) / 0.56, 1 / 0.85);
  const lamp = new InstancedBufferGeometry();
  const pane = new PlaneGeometry(COL * 0.7, ROW * 0.72);
  lamp.index = pane.index;
  lamp.setAttribute("position", pane.getAttribute("position"));
  lamp.setAttribute("aAt", new InstancedBufferAttribute(new Float32Array(used.flatMap((s) => [s[0] + s[3] * 0.006, s[1], s[2] + s[4] * 0.006])), 3));
  lamp.setAttribute("aN", new InstancedBufferAttribute(new Float32Array(used.flatMap((s) => [s[3], s[4]])), 2));
  lamp.setAttribute("aO", new InstancedBufferAttribute(new Float32Array(when.flat()), 2));
  lamp.instanceCount = used.length;
  const windows = new Mesh(lamp, new ShaderMaterial({
    uniforms: time,
    vertexShader: /* glsl */ `
      attribute vec3 aAt; attribute vec2 aN, aO; uniform float uLit, uDim, uWave, uGain; varying float vOn, vS, vD, vH; varying vec2 vQ;
      void main(){
        vec3 side = vec3(aN.y, 0., -aN.x), p = aAt + side * position.x + vec3(0., position.y, 0.);
        vec4 w = modelMatrix * vec4(p, 1.); vD = length(cameraPosition - w.xyz); vH = w.y; vQ = position.xy; vS = aO.y;
        float a = (uLit * 1.12 - aO.x) * 16.;
        vOn = clamp(a, 0., 1.) * (1. + 2.2 * exp(-max(a, 0.) * .55)) * (.35 + .65 * step(.3, fract(a * 1.7 + aO.y) + step(2., a)));
        /* A search goes out from the water, and each window it reaches has its answer. */
        float past = uWave - length(aAt.xz * vec2(1., 1.1) - vec2(0., 3.)) - aAt.y * .25;
        vOn *= mix(uDim, 1., smoothstep(0., .8, past)) + uGain * exp(-past * past * (past > 0. ? .16 : 2.5)) * step(uDim, .999);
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
  /* Each window that lights sends a spark to the number. */
  const sparks = new Mesh(lamp, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { ...time, uTo: { value: new Vector3() }, uWide: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute vec3 aAt; attribute vec2 aO; uniform float uLit, uWide; uniform vec3 uTo; varying float vA; varying vec2 vQ;
      vec3 way(float p){
        p = clamp(p, 0., 1.); float e = p * p * (3. - 2. * p);
        vec3 to = uTo + vec3((fract(aO.y * 7.) - .5) * uWide, (fract(aO.y * 31.) - .5) * uWide * .24, 0.);
        return mix(aAt, to, e) + vec3(0., sin(p * 3.1416) * (.25 + .5 * fract(aO.y * 53.)), 0.);
      }
      void main(){
        float p = (uLit * 1.12 - aO.x) / .085;
        vec4 a = projectionMatrix * modelViewMatrix * vec4(way(p), 1.), b = projectionMatrix * modelViewMatrix * vec4(way(p - .16), 1.);
        vec2 q = vec2(position.x / ${(COL * 0.7).toFixed(4)}, position.y / ${(ROW * 0.72).toFixed(4)}) + .5, d = a.xy / a.w - b.xy / b.w;
        float aspect = projectionMatrix[1][1] / projectionMatrix[0][0]; d.x *= aspect;
        vec2 n = normalize(vec2(-d.y, d.x) + 1e-5); n.x /= aspect;
        gl_Position = mix(b, a, q.x); gl_Position.xy += n * (q.y - .5) * .0085 * clamp(aspect * .7, .4, 1.) * gl_Position.w;
        vQ = q; vA = smoothstep(0., .15, p) * smoothstep(1., .85, p) * clamp(aspect * .7, .5, 1.);
        if (p <= 0. || p >= 1. || a.w < .3 || b.w < .3) gl_Position = vec4(2., 2., 2., 1.);
      }`,
    fragmentShader: "varying float vA; varying vec2 vQ; void main(){ float y = abs(vQ.y - .5) * 2.; gl_FragColor = vec4(vec3(1., .66, .3) * 1.7 * vA * pow(vQ.x, 2.) * (1. - y * y), 1.); }",
  }));
  sparks.frustumCulled = false;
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
  /* The key from the chapter before, still lit. */
  const approve = kit.models.key!.clone(), ink = (find(approve, "cap_top") as Mesh).material as MeshStandardMaterial;
  approve.scale.setScalar(SIZE);
  approve.rotation.set(0, 0, 0);
  approve.visible = true;
  const built = sign(kit, ["AI search for"]), who = kit.letters("engineers", 1), number = tally(kit);
  const answers = saving(kit);
  const glow = haze("#ff8f2c", 46);
  glow.position.set(0, 3, -27);
  group.add(towers, windows, sparks, approve, built, who, number, answers, glow);

  /* Down between the towers while they are still going up, and along the avenue. */
  const drop = (k: number, tall: boolean): View => {
    const a = above(Math.min(k, 72), [0, 0, HOME.z], tall), d = smooth(ramp(k, 70.9, 73)), l = smooth(ramp(k, 71.2, 73.1));
    return { pos: lerp3(a.pos, [0, 0.62, 6.5], d), look: lerp3(a.look, [0.1, 1.7, -5], l), fov: 0, half: mix(a.half!, 0.6, d), roll: Math.sin(d * Math.PI) * -0.1, shift: [0, mix(a.shift![1], 0.1, d)] };
  };
  const wide = (k: number, tall: boolean): View => {
    const r = smooth(ramp(k, 79, 85)) * 0.8 + ramp(k, 79, 85) * 0.2;
    return { pos: lerp3([-3.2, tall ? 4.6 : 3.2, tall ? 23 : 17], [3.4, tall ? 5.4 : 4.4, tall ? 22 : 15.8], r), look: [0, tall ? 3.8 : 3.2, -6], fov: tall ? 42 : 38, roll: 0, shift: [0, tall ? 0.29 : 0.37] };
  };
  const rush = (k: number, tall: boolean): View => { const r = out(ramp(k, 77, 80), 2.1), w = wide(k, tall); return { pos: lerp3([0.4, 0.8, 5], w.pos, r), look: lerp3([0, 3.4, -9], w.look, r), fov: mix(54, w.fov, r), roll: mix(-0.06, 0, r), shift: w.shift }; };
  const high = (k: number, tall: boolean): View => { const u = ramp(k, 85, 96); return { pos: lerp3([tall ? 1.5 : 3.8, tall ? 9.5 : 8.6, tall ? 24 : 17.5], [tall ? -1 : -2.6, tall ? 8 : 6.6, tall ? 23 : 16.6], smooth(u) * 0.7 + u * 0.3), look: [0, tall ? 2.6 : 2.2, -5], fov: tall ? 42 : 38, roll: 0, shift: [0, tall ? 0.32 : 0.39] }; };
  /** Along the avenue, `u` from one end to the other. */
  const along = (u: number) => mix(u, into(u, 1.8), 0.75);
  return {
    group,
    jolts: [[71, 0.8], [73, 0.7], [77, 1], [FULL, 0.7], [89, 0.9]],
    shots: [
      { k: 69, view: (u, s, tall) => drop(69 + 4 * u, tall) },
      { k: 73, view: (u) => { const r = along(u); return { pos: lerp3([0, 0.62, 6.5], [0.05, 0.85, -7], r), look: lerp3([0.1, 1.7, -5], [0, 2.5, -20], r), fov: 0, half: 0.6, roll: Math.sin(u * 5) * 0.1, shift: [0, 0.1] }; } },
      { k: 77, join: { how: "move", pre: 0.3, post: 0.4 }, view: (u, s, tall) => rush(77 + 8 * u, tall) },
      /* Higher, to watch a search reach everyone. */
      { k: 85, join: { how: "move", pre: 0.6, post: 1.6 }, view: (u, s, tall) => high(85 + 11 * u, tall) },
      /* All the way back out. The dot on the i closes around it. */
      { k: 96, join: { how: "move", pre: 0.9, post: 1.2 }, view: (u, s, tall) => { const r = Math.max(0, s); return { pos: [0, 4.2 + r * 1.6, (tall ? 23 : 17) + r * 9 + r * r * 15], look: [0, 3.4, -4], fov: 0, half: tall ? 0.62 : 0.4, shift: [0, 0.3 * (1 - smooth(ramp(r, 0, 0.9)))] }; } },
    ],
    at(t, fx, now, tall) {
      const k = beatOf(t), grow = smooth(ramp(k, 70.7, 73.2)), night = smooth(ramp(k, 69.5, 72.5));
      time.uBoard.value = ramp(k, 68.95, 70.6);
      time.uUp.value = grow;
      const sink = into(ramp(k, 71.2, 72.4), 1.6);
      approve.position.set(0, REST - sink * 1.5, HOME.z);
      approve.visible = k < 72.5;
      ink.emissiveIntensity = LIT * (1 - sink) + hit(t, 71, 5) * 1.5;
      time.uKeyAt.value.set(0, 1.5, HOME.z);
      time.uKeyLit.value = (1 - sink) * (1 + hit(t, 71, 4) * 2.5);
      const lit = 0.44 * ramp(t, beat(72.3), beat(76.7)) + 0.56 * Math.pow(ramp(k, 77, 80.4), 0.85);
      time.uLit.value = lit;
      time.uNow.value = now;
      /* The old wait, then the new one. */
      const slow = ramp(k, 85.4, 85.4 + SLOW), fast = ramp(k, 89, 89 + FAST);
      /* Once it is fast, they keep coming, and each one is fainter than the last. */
      const more = MORE.findLast((b) => k >= b), again = more ? ramp(k, more, more + FAST) : 1;
      time.uDim.value = k < 88.9 ? mix(1, 0.2, smooth(ramp(k, 84.8, 85.3))) : k < 90.4 ? 0.2 : again < 1 ? 0.998 : 1;
      time.uWave.value = (k < 88.9 ? slow : more ? again : fast) * 34 - 1;
      time.uGain.value = more ? 1.5 - 0.5 * MORE.indexOf(more) : 2.6;
      poles.visible = k > 72.6;
      poles.position.y = -1.5 * (1 - out(ramp(k, 72.6, 73.4)));
      bulbs.visible = stems.visible = k > 72.4;
      bulbs.position.y = stems.position.y = -0.8 * (1 - out(ramp(k, 72.4, 73.2)));
      for (let i = 0; i < posts; i++) {
        const a = t - beat(72.4) - Math.floor(i / 2) * 0.13;
        bulbs.setColorAt(i, bulb.setRGB(6, 3, 0.95).multiplyScalar(a < 0 ? 0 : 0.8 + 2 * Math.exp(-a * 5)));
      }
      bulbs.instanceColor!.needsUpdate = true;
      time.uSky.value = 0.5 + lit * 0.9;
      time.uClear.value = 1 - smooth(ramp(k, 95.6, 97)) * 0.7;
      /* The number goes up as the windows come on. It rides down the avenue ahead of you, then stands in front of all of them. */
      const n = awake(lit), done = ramp(k, FULL, FULL + 0.45), wide = k > 76.95;
      number.visible = who.visible = false;
      built.show(-1);
      number.set(n, done);
      if (!wide) {
        const come = back(ramp(k, 73.15, 73.95), 1.1) * (1 - into(ramp(k, 76.4, 76.9), 2)), size = (tall ? 1.35 : 1.75) / number.width;
        number.position.set(0.03, -1.4 + 2.35 * come, mix(6.5, -7, along(ramp(k, 73, 77))) - (tall ? 3.6 : 3.4));
        number.scale.setScalar(size * (1 + 0.04 * Math.exp(-((k * 4) % 1) * 5)));
        who.scale.setScalar((tall ? 0.8 : 0.95) / who.width);
        who.position.set(0.03, number.position.y - 0.36, number.position.z);
        who.children.forEach((m) => { m.position.y = 0; m.rotation.set(0, 0, 0); });
        number.visible = who.visible = k > 73.15 && k < 76.9;
      } else {
        const from = tall ? 78.1 : 77.5, s = t - beat(from), end = beat(84.4) - beat(from), z = tall ? 10 : 4.7, size = (tall ? 5.4 : 4.8) / number.width, foot = tall ? 1.62 : 1.3;
        const up = back(s / 0.55, 1.1) * (1 - into((s - end) / 0.28, 2)), pop = 1 + 0.09 * hit(t, FULL, 5);
        const x = centre(rush(k, tall), z);
        number.visible = s > 0 && s < end + 0.3;
        number.scale.setScalar(size * pop);
        number.position.set(x, foot - (1 - up) * 3.4, z);
        fit(who, tall ? 4.8 : 4);
        who.position.set(x, 0.05, z);
        rise(who, s - 0.1, end, 0.03);
        built.stand([x, foot + size * 0.8, z], [tall ? 4.6 : 3.4], tall);
        built.show(s - 0.25, end, 0.03);
      }
      sparks.material.uniforms.uTo.value.set(wide ? number.position.x : 0, wide ? (tall ? 2.4 : 1.8) : 1.15, wide ? (tall ? 10 : 4.7) : number.position.z);
      sparks.material.uniforms.uWide.value = wide ? (tall ? 5 : 4.4) : 1.5;
      sparks.visible = k > 72.3 && k < FULL + 0.8;
      answers.stand([centre(high(k, tall), tall ? 10 : FRONT) * (1 - smooth(ramp(k, 95.1, 97.2))), 0, tall ? 10 : FRONT], tall, smooth(ramp(k, 88.82, 89.4)));
      answers.show(t - beat(85.3), t - beat(89), fast, 1 + 0.07 * hit(t, 89 + FAST, 6));
      red.color.setRGB(2.5 + 2.5 * Math.sin(now * 2.2), 0.4, 0.15);
      fx.rain = mix(1.1, 0.8, night);
      fx.sky = mix(0.72, 0.16, night);
      fx.env = mix(1.1, 0.8, night);
      fx.swell = mix(1, 0.7, night);
      fx.bloom = mix(0.36, 0.75, night);
      fx.flash = hit(t, 77, 13) * 0.5 + hit(t, FULL, 12) * 0.3 + hit(t, 89, 13) * 0.25;
      fx.split = hit(t, 71, 5) * 0.6 + hit(t, 77, 4) * 1.3 + hit(t, 89, 5) * 0.7;
      fx.zoom = hit(t, 77, 6) * 0.18 + hit(t, 89, 7) * 0.08;
      fx.rays = hit(t, FULL, 1.4) * 0.5 + hit(t, 89.2, 1.4) * 0.35;
      fx.raysAt.set(0, 1.4, 6);
      fx.turn = mix(1.76, 0.4, night);
      fx.rings.push({ x: 0, z: HOME.z, age: t - beat(71), power: 2 }, { x: 0, z: 4, age: t - beat(77), power: 1.5 }, { x: 0, z: 5.4, age: t - beat(FULL), power: 1.8 }, { x: 0, z: 4, age: t - beat(89), power: 1.6 });
      glow.material.uniforms.uP.value = 0.02 + 0.1 * lit;
    },
  };
}
