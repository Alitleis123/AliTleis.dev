import { CapsuleGeometry, Color, CylinderGeometry, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, ShaderMaterial, SphereGeometry, Vector2, Vector3 } from "three";
import { beat, beatOf, kickAt } from "../cuts";
import { fit, hit, into, lerp3, mix, out, ramp, smooth, type Kit, type Scene, type View } from "../kit";
import { haze } from "../world";
import { block } from "./chat";
import { HALVES } from "./footage";
import { CHOPPY, FIT, HELD, N, RUNS, STILL, cellOf, stride } from "./gallop";
import { flip } from "./letters";

/** The part of the crowd that makes the picture, in people. It is the shape of a frame of film. */
const COLS = 144, ROWS = 81;
/** People round it who are only there to watch: how many more on each side, above and below. */
const SIDE = 46, ABOVE = 16, BELOW = 12;
/** The stand goes up this steeply, and the camera ends up square on to it. */
const SLOPE = (50 * Math.PI) / 180, FACE = Math.PI / 2 - SLOPE;
const UP = new Vector3(0, Math.sin(SLOPE), -Math.cos(SLOPE));
/** The glass of one phone. */
const GLASS = { w: 0.8, h: 0.45 };
/** The camera leaves the phone on this beat and has everybody in sight on that one. */
const BACK = [29.7, 32.35];
/** When the line that sharpens the picture starts and ends. */
const LINE = [42.6, 43.65];

const f = (x: number) => x.toFixed(4);

function people(kit: Kit) {
  const g = new InstancedBufferGeometry(), q = new PlaneGeometry(1, 1), at: number[] = [], rnd: number[] = [];
  g.index = q.index;
  for (const k of ["position", "uv"]) g.setAttribute(k, q.getAttribute(k));
  let s = 11;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const x0 = COLS / 2 + SIDE, lo = -BELOW, hi = ROWS + ABOVE;
  for (let y = lo; y < hi; y++) for (let x = -x0; x < x0; x++) {
    const cx = x + 0.5, cy = y - (ROWS - 1) / 2, inside = Math.abs(cx) < COLS / 2 && y >= 0 && y < ROWS;
    if (kit.small && !inside && r() < 0.4) continue;
    at.push(cx, cy, inside ? 1 : 0);
    rnd.push(r(), r(), r(), r());
  }
  g.setAttribute("aAt", new InstancedBufferAttribute(new Float32Array(at), 3));
  g.setAttribute("aR", new InstancedBufferAttribute(new Float32Array(rnd), 4));
  g.instanceCount = at.length / 3;
  const m = new Mesh(g, new ShaderMaterial({
    side: 2,
    uniforms: {
      uTex: { value: kit.textures.making }, uCuts: { value: kit.textures.cuts }, uClip: { value: kit.textures.gallop }, uStill: { value: kit.textures.drawing }, uLines: { value: kit.textures.ink },
      uA: { value: new Vector2() }, uB: { value: new Vector2() }, uMix: { value: 0 }, uHold: { value: 0 },
      uWave: { value: -99 }, uTilt: { value: 0 }, uKick: { value: 0 }, uT: { value: 0 }, uRelief: { value: 0 },
      uLine: { value: -1 }, uDraw: { value: 0 }, uFirst: { value: 1 }, uInk: { value: 0 }, uC: { value: new Color("#ffb04a") },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aAt; attribute vec4 aR;
      uniform sampler2D uClip; uniform vec2 uA; uniform float uWave, uTilt, uKick, uT, uRelief, uLine, uFirst;
      varying vec2 vL, vQ, vG; varying float vOn, vEdge, vD, vIn, vPast; varying vec4 vR;
      void main(){
        /* It goes out from the middle of the crowd. Now and then somebody is late. */
        float w = clamp((uWave - length(aAt.xy * vec2(1., 1.25)) - aR.x * 7.) / 11., 0., 1.) * aAt.z; w = w * w * (3. - 2. * w);
        float bored = step(.9975, aR.z) * smoothstep(.55, .75, sin(uT * .9 + aR.y * 40.)) * step(uLine, -.5); w *= 1. - bored;
        vOn = w; vEdge = sin(w * 3.1416); vR = aR; vG = aAt.xy; vIn = aAt.z;
        vPast = uLine - (aAt.x / ${COLS}. + .5);
        /* A person holding up a phone, or the card on the back of it. */
        float shut = smoothstep(.02, .08, vPast), s = mix(.93, 1.004, shut);
        vec2 l = w > .5 ? position.xy * s : vec2(position.x * 1.04, mix(-1.05, .34, position.y + .5));
        vL = l; vQ = w > .5 ? vec2(uv.x, uv.y) : uv;
        float a = w > .5 ? (w - 1.) * 3.1416 : w * 3.1416, loose = 1. - w;
        float yaw = (aR.y - .5) * .5 * loose, turn = (aR.z - .5) * .22 * loose;
        l = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * l;
        vec3 p = vec3(l.x * cos(yaw), l.y * cos(a), l.y * sin(a) + l.x * sin(yaw));
        p.xy += (vec2(aR.w, aR.x) - .5) * vec2(.16, .2) * loose;
        p.y += (uKick * .1 * (.4 + aR.y) + sin(uT * 1.7 + aR.x * 40.) * .02) * loose;
        /* The bright parts of the picture lean out of the wall a little. */
        if (w > .5) { vec3 c = texture2D(uClip, uA + clamp(aAt.xy / vec2(${COLS}., ${ROWS}.) + .5, .01, .99) * vec2(.25, 1. / 6.)).rgb; p.z += dot(c, vec3(.4, .4, .2)) * uRelief * (1. - shut); }
        vec3 up = vec3(0., cos(uTilt), -sin(uTilt)), out3 = vec3(0., sin(uTilt), cos(uTilt));
        /* The sides of the stand curve round towards you. */
        float over = max(0., abs(aAt.x) - ${COLS / 2}.), bend = over / 58., x = sign(aAt.x) * (min(abs(aAt.x), ${COLS / 2}.) + sin(bend) * 58. + step(.5, over) * 2.);
        vec3 foot = vec3(x, 0., (1. - cos(bend)) * 58.) + aAt.y * vec3(${f(UP.x)}, ${f(UP.y)}, ${f(UP.z)});
        vec4 at = modelMatrix * vec4(foot + vec3(p.x, 0., 0.) + up * p.y + out3 * p.z, 1.);
        vD = length(cameraPosition - at.xyz);
        gl_Position = projectionMatrix * viewMatrix * at;
        if (uFirst > .5 && abs(aAt.x - .5) < .1 && abs(aAt.y) < .1) gl_Position = vec4(2., 2., 2., 1.);
      }`,
    fragmentShader: /* glsl */ `
      ${HALVES} uniform sampler2D uCuts, uClip, uStill, uLines; uniform vec2 uA, uB; uniform vec3 uC; uniform float uMix, uHold, uLine, uDraw, uInk;
      varying vec2 vL, vQ, vG; varying float vOn, vEdge, vD, vIn, vPast; varying vec4 vR;
      float box(vec2 p, vec2 h, float r){ vec2 d = abs(p) - h + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
      float limb(vec2 p, vec2 a, vec2 b){ vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0., 1.)); }
      vec3 frame(vec2 q){ q = clamp(q, .002, .998); vec2 s = q * vec2(.25, 1. / 6.); return uHold > .5 ? texture2D(uStill, q).rgb : mix(texture2D(uClip, uA + s).rgb, texture2D(uClip, uB + s).rgb, uMix); }
      void main(){
        float px = fwidth(vL.y); vec3 c; float a = 1.;
        if (vOn > .5) {
          vec2 grid = vec2(${COLS}., ${ROWS}.), cell = vG + grid * .5 - .5, q = (cell + .5) / grid;
          /* One card is one pixel, until the line has gone past. Then it is more and more of them. */
          float n = vPast > 0. ? pow(2., floor(vPast * 34. + 1.)) : 1.;
          vec2 fine = n > 32. ? (cell + vQ) / grid : (cell + (floor(vQ * n) + .5) / n) / grid;
          c = frame(fine);
          float rim = smoothstep(.0, -.05 - px, box(vL, vec2(.465), .05)), plain = smoothstep(.02, .08, vPast);
          c *= mix(.45 + .55 * rim, 1., plain);
          c *= mix(.86 + .28 * vR.w, 1., plain);
          if (uInk > 0.) {
            /* The two drawings the show has go down to their outlines, and the one between them is drawn: line first, then colour. */
            vec2 z = (cell + vQ) / grid; vec3 ink = texture2D(uLines, z).rgb;
            float head = uDraw * 2.4 - z.x, drawn = smoothstep(0., .03, head), full = smoothstep(0., .14, uDraw * 2.4 - 1.25 - q.x - vR.x * .06);
            vec3 page = c * .06 + vec3(.42, .66, 1.) * (ink.r * .55 + ink.b * .3) * (1. - drawn * .5) + uC * (ink.g * drawn * 2.8 + exp(-abs(head) * 70.) * smoothstep(1.05, .7, length((z - vec2(.57, .5)) / vec2(.4, .55))) * 1.2);
            c = mix(c, mix(page, c, full), uInk);
          }
          /* The line itself. */
          c += uC * exp(-abs(vPast) * 160.) * 2.2 * step(-.5, uLine) * step(uLine, 1.2);
        } else {
          float phone = box(vL, vec2(.43, .255), .045), glass = box(vL, vec2(${f(GLASS.w / 2)}, ${f(GLASS.h / 2)}), .02), far = smoothstep(.02, .075, px), held = step(vR.w, .74);
          vec2 s = vL / vec2(${GLASS.w}, ${GLASS.h}) + .5;
          /* From far away a phone is one patch of light. */
          vec3 on = done(mix(s, .5 + (vR.xy - .5) * .7, step(.3, far))), spill = mix(done(vec2(.5, .45)), vec3(.45, .55, .7), .5);
          if (vR.w > .6) on = texture2D(uCuts, (vec2(floor(vR.x * 3.), floor(vR.y * 2.)) + clamp(s, .02, .98)) / vec2(3., 2.)).rgb;
          on = mix(on, vec3(dot(on, vec3(.33))) * vec3(.8, .95, 1.2), .3 + .3 * far);
          float head = length((vL - vec2(0., -.5)) * vec2(1.08, .92)) - .145, torso = box(vL - vec2(0., -1.06), vec2(.36, .3), .2);
          float arms = held > .5 ? min(limb(vL, vec2(-.32, -.92), vec2(-.41, -.2)), limb(vL, vec2(.32, -.92), vec2(.41, -.2))) - .05 : 1.;
          float who = min(min(head, torso), arms);
          if (held < .5) phone = 1.;
          vec3 body = vec3(.0012, .0016, .0026) + spill * smoothstep(-.03, 0., who) * (who == head ? smoothstep(-.08, .1, vL.y + .5) : .22) * .2;
          c = phone <= 0. ? (glass < 0. ? on : vec3(.002) + spill * .06) : body;
          if (far < 1.) { if (phone > 0. && who > 0.) discard; }
          /* Too small to have edges, so it is a soft light on a dark crowd. */
          vec2 g = vL / vec2(.36, .24);
          float group = .5 + .5 * sin(vG.x * .19 + sin(vG.y * .13) * 2.1) * sin(vG.y * .23 + sin(vG.x * .07) * 1.7), front = exp(-(vG.y + ${(ROWS / 2 + BELOW).toFixed(1)}) * .022);
          vec2 h = (vL - vec2(0., -.48)) / vec2(.2, .17);
          vec3 lot = vec3(.0012, .0016, .0026) + vec3(.02, .034, .07) * exp(-dot(h, h)) * front * (.4 + vR.z);
          lot += on * held * exp(-dot(g, g)) * (.1 + .5 * group * group + 1.5 * pow(vR.y, 9.));
          /* It goes dark before it runs out. */
          c = mix(c, lot * smoothstep(0., 16., ${(COLS / 2 + SIDE).toFixed(1)} - abs(vG.x)), far);
        }
        c += vec3(.75, .85, 1.) * vEdge * .3;
        /* The air in a big dark place. */
        c = mix(vec3(.004, .007, .014), c, exp(-max(0., vD - 60.) * .0022));
        gl_FragColor = vec4(c, a);
      }`,
  }));
  m.frustumCulled = false;
  return m;
}

/** The phone it turns out to be on, and whoever is holding it. */
function holder(kit: Kit) {
  const group = new Group(), skin = new MeshStandardMaterial({ color: "#3a2419", roughness: 0.55, metalness: 0 }), cloth = new MeshStandardMaterial({ color: "#08090c", roughness: 0.95, metalness: 0 });
  const body = block(0.88, 0.53, 0.07, 0.03, "#17181b");
  body.position.z = -0.026;
  const glass = new Mesh(new PlaneGeometry(GLASS.w, GLASS.h), new ShaderMaterial({
    uniforms: { uTex: { value: kit.textures.making }, uShine: { value: 0 } },
    vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: /* glsl */ `
      ${HALVES} uniform float uShine; varying vec2 v;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){
        vec3 c = done(v);
        /* Scratches and a thumb print, which only show once you can see that it is glass. */
        float s = 0.; for (int i = 0; i < 6; i++) { float n = float(i), a = h(vec2(n, 3.)) * 3.14; vec2 p = v - vec2(h(vec2(n, 1.)), h(vec2(n, 2.))); float d = abs(dot(p, vec2(sin(a), cos(a) * .56))), l = length(p); s += smoothstep(.0014, 0., d) * smoothstep(.22, .05, l); }
        float smear = smoothstep(.15, 0., length((v - vec2(.86, .24)) * vec2(1.78, 1.))) * (.5 + .5 * sin(length((v - vec2(.88, .22)) * vec2(1.78, 1.)) * 420.));
        c += (vec3(.5, .6, .75) * s * .35 + smear * .05 + smoothstep(.35, .0, abs(v.x * 1.2 + v.y * .5 - 1.02)) * .025) * uShine;
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  glass.position.z = 0.004;
  group.add(body, glass);
  const thumbs: Group[] = [];
  const up = new Vector3(0, 1, 0), q = new Quaternion();
  const bone = (a: Vector3, b: Vector3, r: number, m = skin) => { const d = b.clone().sub(a), c = new Mesh(new CapsuleGeometry(r, d.length(), 8, 18), m); c.position.copy(a).add(b).multiplyScalar(0.5); c.quaternion.copy(q.setFromUnitVectors(up, d.normalize())); return c; };
  for (const s of [-1, 1]) {
    const thumb = new Group(), v = (x: number, y: number, z: number) => new Vector3(x * s, y, z);
    thumb.add(bone(v(0.52, -0.21, 0.02), v(0.44, -0.12, 0.052), 0.047), bone(v(0.44, -0.12, 0.052), v(0.365, -0.055, 0.046), 0.041));
    const nail = new Mesh(new SphereGeometry(1, 16, 10), new MeshStandardMaterial({ color: "#a37a66", roughness: 0.3 }));
    nail.scale.set(0.026, 0.034, 0.012);
    nail.position.copy(v(0.352, -0.042, 0.083));
    nail.rotation.z = s * 0.86;
    thumb.add(nail);
    thumbs.push(thumb);
    group.add(thumb);
    for (let i = 0; i < 4; i++) group.add(bone(v(0.55, -0.2 + i * 0.105, -0.05), v(0.462, -0.185 + i * 0.1, -0.012), 0.036));
    group.add(bone(v(0.54, -0.2, -0.02), v(0.52, -0.3, 0.06), 0.075), bone(v(0.52, -0.34, 0.07), v(0.4, -0.86, 0.5), 0.082, cloth), bone(v(0.4, -0.86, 0.5), v(0.3, -0.92, 0.62), 0.12, cloth));
  }
  const head = new Mesh(new SphereGeometry(0.19, 28, 20), new MeshStandardMaterial({ color: "#0b0807", roughness: 0.9 })), back = new Mesh(new CylinderGeometry(0.2, 0.34, 0.7, 24), cloth);
  head.scale.set(0.9, 1.12, 1);
  head.position.set(0, -0.62, 0.62);
  back.position.set(0, -1.2, 0.66);
  back.scale.z = 0.6;
  group.add(head, back);
  return Object.assign(group, { glass, thumbs });
}

/**
 * The edit is on somebody's phone, and that is one phone in a crowd. Then the
 * crowd is a screen. The horse on it stutters, because the show only drew it so
 * many times. The drawing that is missing gets made in between the two it has,
 * and the horse runs. Then a line goes over it and every card is many pixels.
 */
export function crowd(kit: Kit): Scene {
  const group = new Group(), all = people(kit), hand = holder(kit);
  group.add(all, hand);
  /* The light from the stage, down in front of them. */
  const stage = [["#3a62b8", 210, 0, -38, 44, 0.34], ["#8fb0ff", 90, 0, -36, 48, 0.2]].map(([c, size, x, y, z, p]) => { const m = haze(c as string, size as number); m.position.set(x as number, y as number, z as number); m.scale.y = 0.36; m.renderOrder = 6; m.userData.p = p; m.rotation.x = -FACE; group.add(m); return m; });
  const board = new Group();
  board.rotation.x = -FACE;
  const [views, choppy, smoothly, slow, fast] = ["2.2M views", "Choppy", "Smooth", "93 seconds", "33 seconds"].map((s) => { const w = kit.letters(s, 1); board.add(w); return w; });
  group.add(board);

  const dir = new Vector3(), eye = new Vector3(), look = new Vector3();
  const whole = (tall: boolean, va: number) => Math.max((ROWS * 1.0) / 0.64, (COLS * (tall ? 0.74 : 1.12)) / va) / (2 * (tall ? 0.52 : 0.42));
  const near = (va: number) => (Math.min(GLASS.h, GLASS.w / va) * 0.93) / (2 * FIT);
  const shot = (k: number, tall: boolean, va: number): View => {
    const end = whole(tall, va), e = smooth(ramp(k, BACK[0], BACK[1])), go = mix(e, Math.pow(e, 1.7), 0.7);
    /* Each cut comes in a little on the beat, while that is all there is to see. */
    const cut = k < 30 ? 1 - 0.07 * (1 - out(k - Math.floor(k), 3)) : 1;
    let d = near(va) * cut * Math.pow(end / near(va), go) * (1 + 0.05 * ramp(k, 32.3, 36));
    /* Down over the crowd for the picture, round to one side while it is in pieces, and back. */
    const lift = mix(0.02, FACE, smooth(ramp(go, 0.08, 0.95))), swing = smooth(ramp(k, HELD, HELD + 0.8)) * (1 - into(ramp(k, RUNS - 0.7, RUNS - 0.02), 1.8));
    const az = (-9 * swing + 14 * swing * ramp(k, HELD + 0.4, RUNS - 0.6) + 3 * Math.sin((k - 32) * 0.5) * (1 - swing) * ramp(k, 32.4, 33.5) * (1 - ramp(k, 42.3, 43.2))) * (Math.PI / 180);
    d *= 1 - 0.2 * swing;
    const close = smooth(ramp(k, 43.7, 45)), cover = (Math.min(ROWS, COLS / va) * 0.9) / (2 * FIT);
    d *= Math.pow(cover / d, close);
    dir.set(0, Math.sin(lift), Math.cos(lift)).multiplyScalar(Math.cos(az)).add(eye.set(Math.sin(az), 0, 0)).normalize();
    look.set(0.5 * (1 - smooth(ramp(go, 0.4, 0.8))), 0, 0);
    eye.copy(dir).multiplyScalar(d).add(look);
    return { pos: eye.toArray(), look: look.toArray(), up: lerp3([0, 1, 0], UP.toArray(), smooth(ramp(k, 32, 33))), fov: 0, half: mix(mix(FIT, tall ? 0.52 : 0.42, smooth(ramp(go, 0, 0.3))), FIT, close), near: Math.max(0.02, d * 0.04), shift: [0, 0.2 * smooth(ramp(go, 0.1, 0.7)) * (1 - close)] };
  };
  return {
    group,
    jolts: [[26, 0.8], [27, 0.6], [28, 0.7], [29, 0.7], [30, 0.5], [CHOPPY, 0.9], [RUNS, 1.1]],
    shots: [{ k: 26, view: (u, s, tall, va) => shot(beatOf(beat(26) + s), tall, va) }],
    at(t, fx, now, tall) {
      const k = beatOf(t), lift = mix(0.02, FACE, smooth(ramp(k, 31, BACK[1])));
      hand.visible = k < 32.6;
      hand.position.set(0.5, 0, 0);
      /* The thumbs come in from the edges on 30. Until then nothing says it is a phone. */
      const hold = out(ramp(k, 29.75, 30.25), 2.4);
      hand.thumbs.forEach((m, i) => m.position.set((i ? 1 : -1) * 0.24 * (1 - hold), -0.1 * (1 - hold), 0.02 * (1 - hold)));
      hand.rotation.z = Math.sin(now * 0.8) * 0.006;
      hand.glass.material.uniforms.uShine.value = smooth(ramp(k, 29.7, 30.6));

      const at = (((stride(k) % 1) + 1) % 1) * N, i = Math.floor(at + 1e-4), u = all.material.uniforms, ink = k >= HELD + 0.35 && k < RUNS ? 2 : i;
      u.uA.value.set(...cellOf(ink % N));
      u.uB.value.set(...cellOf((ink + 1) % N));
      u.uMix.value = k < RUNS ? 0 : at - i;
      u.uHold.value = k > STILL ? 1 : 0;
      u.uT.value = now;
      u.uTilt.value = lift;
      u.uFirst.value = k < 32.6 ? 1 : 0;
      u.uKick.value = kickAt(t);
      u.uWave.value = ramp(k, CHOPPY - 0.12, CHOPPY + 1.15) * 128 - 4;
      u.uRelief.value = 2.6 * (1 - ramp(k, 42.2, 42.8));
      u.uLine.value = k < LINE[0] ? -1 : mix(-0.03, 1.3, ramp(k, LINE[0], LINE[1]));
      u.uInk.value = k < RUNS ? smooth(ramp(k, HELD, HELD + 0.35)) : 0;
      u.uDraw.value = ramp(k, HELD + 0.6, RUNS - 0.1);

      /* Everything that is said stands along the bottom of the picture. */
      const z = 12, foot = -ROWS * 0.5 + (tall ? 3 : 4), big = COLS * (tall ? 0.5 : 0.5);
      for (const w of [views, choppy, smoothly, slow, fast]) { fit(w, w === views ? big * 1.12 : w === slow || w === fast ? big * 0.92 : big * 0.62); w.position.set(0, foot, z); }
      flip(views, t - beat(31.95), beat(CHOPPY - 0.1) - beat(31.95));
      flip(choppy, t - beat(CHOPPY + 0.9), beat(HELD - 0.1) - beat(CHOPPY + 0.9));
      flip(smoothly, t - beat(RUNS + 0.1), beat(41.7) - beat(RUNS + 0.1));
      flip(slow, t - beat(42.1), beat(42.95) - beat(42.1));
      flip(fast, t - beat(43.15), beat(44.25) - beat(43.15));

      stage.forEach((m) => { m.material.uniforms.uP.value = (m.userData.p as number) * smooth(ramp(k, 31, 32.2)) * (1 - smooth(ramp(k, 43.8, 44.5))) * (0.85 + 0.25 * kickAt(t)); });
      const cut = k < 31.5 ? hit(t, Math.floor(k + 1e-3), 9) : 0;
      fx.water = 0;
      fx.sky = 0;
      fx.rain = 0;
      fx.env = 0.55;
      fx.turn = 2.4;
      fx.blur = mix(0.4, 0.22, ramp(k, 30, 31));
      fx.bloom = mix(0.34, 0.5, ramp(k, 31, 32)) - 0.16 * ramp(k, 33, 34);
      fx.flash = cut * 0.14 + hit(t, 26, 5) * 0.4 + hit(t, RUNS, 9) * 0.14;
      fx.split = cut * 0.7 + hit(t, CHOPPY, 5) * 0.5 + hit(t, RUNS, 5) * 0.8;
      fx.zoom = cut * 0.05;
    },
  };
}
