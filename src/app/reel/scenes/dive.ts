import { BackSide, BoxGeometry, CylinderGeometry, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, ShaderMaterial, TorusGeometry, Vector3, Vector4 } from "three";
import { beat, beatOf } from "../cuts";
import { hit, into, mix, out, ramp, smooth, type Kit, type Scene, type View } from "../kit";
import { layer, wall } from "./footage";
import { FIT } from "./gallop";
import { flip } from "./letters";

/** Every shot of the edit is this big, and the next one is a small copy of it somewhere inside. */
export const W = 16, H = 9;
/** How much height the camera sees when a shot covers the screen, and how far away that is. */
export const whole = (va: number) => Math.min(H, W / va) * 0.96;
export const cover = (va: number) => whole(va) / (2 * FIT);

/** The beat each raw shot is in front of you on. What he added lands two beats later. */
const ON = [9, 13, 17, 21], OVER = 26;
/** The hole in each shot that the next one is in: across and up in the picture, how big it is, and how big the next shot is. */
const HOLES = [
  { x: 0.509, y: 0.506, r: 0.085, s: 0.2 },
  { x: 0.808, y: 0.47, r: 0.05, s: 0.12 },
  { x: 0.648, y: 0.18, r: 0.036, s: 0.085 },
  { x: 0.523, y: 0.43, r: 0.3, s: 0.22 },
];
/** A phone only has room for part of a shot. This is where it looks: the eye, his face, and the two of them. */
const AIM = [0, 4.5, -0.4, 1.1];
const spot = (n: number) => new Vector3((HOLES[n].x - 0.5) * W, (HOLES[n].y - 0.5) * H, 0.004);

/* ── The way in ───────────────────────────────────────────────────── */

/** The inside of his headphones is a tunnel, and its walls are the song. The camera is `NEAR` the first shot, which is just past the end of it, on beat `OUT`. */
const SPEED = 25, MOUTH = 2.2, NEAR = 12, OUT = 12, RADIUS = 6.6, ROUND = 64, PER = 16;
export const ENTER = 8.6;
const FAR = NEAR + (OUT - ENTER) * SPEED + 10;

function tunnel(kit: Kit) {
  const step = SPEED / PER, rings = Math.ceil((FAR - MOUTH) / step), n = rings * ROUND, box = new BoxGeometry(1, 1, 1), g = new InstancedBufferGeometry();
  g.index = box.index;
  for (const k of ["position", "normal"]) g.setAttribute(k, box.getAttribute(k));
  g.setAttribute("aAt", new InstancedBufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => [Math.floor(i / ROUND), i % ROUND]).flat()), 2));
  g.instanceCount = n;
  const m = new Mesh(g, new ShaderMaterial({
    uniforms: { uSong: { value: kit.textures.song }, uK: { value: 0 }, uEnd: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec2 aAt; uniform sampler2D uSong; uniform float uK; varying vec3 vN, vL; varying float vUp, vD, vZ, vHot, vBand;
      float song(float k, float b){ return texture2D(uSong, vec2((b + .5) / 32., 1. - ((k - 7.) * 16. + .5) / 128.)).r; }
      void main(){
        float z = ${MOUTH.toFixed(2)} + (aAt.x + .5) * ${step.toFixed(4)}, k = ${OUT.toFixed(2)} - (z - ${NEAR.toFixed(1)}) / ${SPEED.toFixed(1)};
        /* Low notes are on the floor and high ones meet overhead, the same on both sides. */
        float side = abs(aAt.y + .5 - ${ROUND / 2}.), band = 31. - floor(side), a = (aAt.y + .5 - ${ROUND / 2}.) / ${ROUND}. * 6.28318 + 1.5708;
        float own = song(k, band), now = song(uK, band), lvl = max(own * .85, now * .55 * exp(-abs(k - uK) * .5));
        /* It rises as the moment comes, and stands tallest as you go past it. */
        float near = exp(-max(0., k - uK) * 1.1), up = .12 + 3.6 * pow(lvl, 1.6) * (.4 + .6 * near);
        vUp = up; vBand = band / 31.; vHot = lvl; vN = normal; vZ = z;
        vec3 p = vec3(position.x * .4 * (1. - .4 * (position.y + .5)), (position.y + .5) * up, position.z * ${(step * 0.6).toFixed(4)});
        vL = vec3(position.x, (position.y + .5) * up, position.z);
        vec2 out2 = vec2(cos(a), sin(a)), along = vec2(-out2.y, out2.x);
        vec2 at = out2 * (${RADIUS.toFixed(2)} - p.y) + along * p.x;
        vec4 w = modelMatrix * vec4(at, z + p.z, 1.); vD = length(cameraPosition - w.xyz);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uEnd; varying vec3 vN, vL; varying float vUp, vD, vZ, vHot, vBand;
      void main(){
        vec3 ember = mix(vec3(.95, .035, .012), vec3(1., .3, .05), vHot), c;
        float tip = smoothstep(1.1, 0., vUp - vL.y), haze = exp(-vD * .026);
        if (vN.y > .5) { vec2 e = smoothstep(vec2(.5), vec2(.36), abs(vL.xz)); c = ember * (.01 + 3.4 * vHot * vHot * vHot) * e.x * e.y; }
        else c = ember * (tip * tip * .75 * vHot * vHot + .05 * vHot * smoothstep(0., 1.5, vL.y)) + vec3(.006, .003, .004);
        /* The shot at the end is the only white light in here. */
        c += vec3(.62, .58, .8) * (.02 + max(0., -vN.z) * .3 + step(.5, vN.y) * .06) * exp(-(vZ - ${MOUTH.toFixed(2)}) * .055) * uEnd;
        gl_FragColor = vec4(c * haze * smoothstep(.4, 3., vD), 1.);
      }`,
  }));
  m.frustumCulled = false;
  /* Nothing shows between the bars. */
  const shell = new Mesh(new CylinderGeometry(RADIUS + 0.02, RADIUS + 0.02, FAR - MOUTH + 6, 64, 1, true), new MeshBasicMaterial({ color: "#040203", side: BackSide }));
  shell.rotation.x = Math.PI / 2;
  shell.position.z = (FAR + MOUTH + 6) / 2;
  m.add(shell);
  return m;
}

/* ── The edit ─────────────────────────────────────────────────────── */

/**
 * One long way in. Down the song to the first shot, into the eye, and the next
 * shot is in there. What he added to it comes from behind you, hangs in front
 * of it and hits it, and then there is a way into that one too.
 */
export function dive(kit: Kit): Scene {
  const group = new Group(), song = tunnel(kit);
  /* The soft edge of the ear cup, which you brush past. */
  const pad = new Mesh(new TorusGeometry(RADIUS + 0.7, 2, 24, 72), new MeshStandardMaterial({ color: "#0d0a09", roughness: 0.62, metalness: 0.05 }));
  pad.position.z = FAR - 9;
  const now = wall(kit, W, H), next = wall(kit, W, H), sheets = [0, 1].map((n) => layer(kit, W, H, n));
  next.renderOrder = 2;
  const raw = kit.letters("Raw", 1);
  group.add(song, pad, now, next, ...sheets, raw);
  const cell = (i: number) => new Vector4((i % 2) / 2, i < 2 ? 0.5 : 0, 0.5, 0.5);

  /** From one shot to the one inside it. `e` is how far, and each moment is as many times closer as the last. */
  const inward = (n: number, d: number, end: number, e: number, aim = 0): [number, number, number] => {
    const at = spot(n), z = d * Math.pow(end / d, e), w = (d - z) / (d - end);
    return [mix(aim, at.x, w), at.y * w, z];
  };
  const face = (n: number, k: number, va: number, tall: boolean): View => {
    const b = ON[n], full = cover(va), p = HOLES[n], close = full * (n === 2 ? 1 : 0.92), side = n % 2 ? 1 : -1, aim = tall ? AIM[n] * smooth(ramp(k, b, b + 0.7)) : 0;
    const base = { fov: 0, half: FIT };
    /* Out of the dive, then round to one side while his layers hang there. */
    const land = out(ramp(k, b, b + 0.7), 2.2), round = smooth(ramp(k, b + 0.5, b + 1.3)) * (1 - into(ramp(k, b + 1.72, b + 2), 1.6)), deg = side * round * (tall ? 14 : 21 + 5 * ramp(k, b + 1, b + 1.9));
    const push = smooth(ramp(k, b + 2, b + 4)), d = mix(full, close, land) * (1 - 0.06 * push) * (1 + round * 0.06), a = (deg * Math.PI) / 180;
    const until = n === 3 ? OVER : ON[n + 1], from = until - (n === 3 ? 1.25 : 1.0), e = into(ramp(k, from, until), 1.9);
    if (e > 0) { const [x, y, z] = inward(n, d, full * p.s, e, aim); return { ...base, pos: [x, y, z], look: [x, y, 0], near: z * 0.05, shift: [0, 0] }; }
    return { ...base, pos: [aim + Math.sin(a) * d, 0.35 * round, Math.cos(a) * d], look: [aim, 0, round * 1.4], near: 0.3, roll: -side * round * 0.02, shift: [0, 0] };
  };
  return {
    group,
    jolts: [[9, 0.5], [15, 1.5], [19, 1.5], [23, 1.5]],
    shots: [
      { k: ENTER, view: (u, s, tall, va) => {
        const k = beatOf(beat(ENTER) + s), full = cover(va), a = NEAR + (OUT - k) * SPEED;
        const swing = (1 - ramp(k, 11, 12)) * smooth(ramp(k, ENTER, 9.4)), x = Math.sin(k * 1.9) * 1.1 * swing, y = Math.cos(k * 1.3) * 0.8 * swing;
        if (k < OUT) return { pos: [x, y, a], look: [x * 0.2, y * 0.2, a - 34], fov: 0, half: mix(tall ? 0.8 : 0.62, FIT, smooth(ramp(k, 10.2, OUT))), roll: Math.sin(k * 1.6) * 0.16 * swing, near: 0.2, shift: [0, 0] };
        const [px, py, z] = inward(0, NEAR, full * HOLES[0].s, mix(ramp(k, OUT, 13), into(ramp(k, OUT, 13), 1.6), 0.45));
        return { pos: [px, py, z], look: [px, py, 0], fov: 0, half: FIT, near: z * 0.05, shift: [0, 0] };
      } },
      ...[1, 2, 3].map((n) => ({ k: ON[n], view: (u: number, s: number, tall: boolean, va: number) => face(n, beatOf(beat(ON[n]) + s), va, tall) })),
    ],
    at(t, fx, clock, tall, va) {
      const k = beatOf(t), n = Math.max(0, ON.findLastIndex((b) => k >= b)), b = ON[n], full = cover(va);
      song.visible = pad.visible = n === 0 && k < 12.4;
      song.material.uniforms.uK.value = k;
      song.material.uniforms.uEnd.value = smooth(ramp(k, 8.9, 10.4));

      const u = now.material.uniforms, v = next.material.uniforms, landed = k >= b + 2 || n === 0;
      u.uCell.value.copy(cell(n));
      u.uDone.value = landed ? 1 : 0;
      u.uLive.value = 1;
      u.uAround.value = 1;
      const hung = n ? smooth(ramp(k, b + 0.5, b + 1.2)) * (1 - ramp(k, b + 1.85, b + 2)) : 0;
      u.uGain.value = (n ? 1 - 0.5 * hung + hit(t, b + 2, 5) * (n === 1 ? 0.6 : 0.2) : 0.35 + 0.65 * smooth(ramp(k, 9, 10.6)));

      /* The next one is already in there. It opens up as you get to it. */
      const until = n === 3 ? OVER : ON[n + 1], open = ramp(k, until - 1, until), p = HOLES[n];
      next.visible = n < 3 && open > 0;
      if (next.visible) {
        next.position.copy(spot(n));
        next.scale.setScalar(p.s);
        v.uCell.value.copy(cell(n + 1));
        v.uDone.value = 0;
        v.uLive.value = 1;
        v.uGain.value = 1;
        v.uHole.value = mix(p.r / p.s, 1.9, into(open, 2.6));
        v.uSeen.value = smooth(ramp(open, 0, 0.16));
        v.uLight.value = smooth(ramp(open, 0.1, 0.55));
      }

      /* His layers. Each comes over your shoulder, stops in front of the shot, and then both hit it at once. */
      sheets.forEach((m, j) => {
        const from = b + 0.45 + j * 0.22, come = out(ramp(k, from, from + 0.85), 2.6), go = into(ramp(k, b + 1.74, b + 2), 2.2), d = full * 0.9;
        m.visible = n > 0 && k > from && k < b + 2;
        const z = mix(d * 1.05, d * (0.17 + j * 0.2) - 0.5 * ramp(k, from, b + 1.8), come) * (1 - go) + 0.02 + j * 0.01;
        /* Nearer things look bigger, so it is made a little smaller to stay where it belongs. */
        const small = mix(Math.max(0.05, (d - z) / d), 1, 0.3 + 0.7 * go);
        m.position.set(tall ? AIM[n] * (1 - small) : 0, 0, z);
        m.scale.setScalar(small);
        m.material.uniforms.uA.value = smooth(ramp(come, 0.1, 0.7));
        m.material.uniforms.uShot.value = n;
      });
      raw.scale.setScalar(tall ? 1.05 : 1.15);
      raw.position.set(tall ? AIM[n] * smooth(ramp(k, b, b + 0.7)) : 0, tall ? 2.5 : 2.35, 0.9);
      flip(raw, n ? t - beat(b + 0.12) : -1, beat(b + 0.62) - beat(b));

      const slam = n ? hit(t, b + 2, 8) : 0;
      fx.water = 0;
      fx.sky = 0;
      fx.rain = 0;
      fx.env = 0.9;
      fx.turn = 1;
      fx.blur = n ? 0.4 : 0.55;
      fx.dark = 1 - smooth(ramp(k, ENTER, ENTER + 0.35));
      fx.bloom = n ? 0.32 : mix(0.75, 0.36, smooth(ramp(k, 11.4, 12.2)));
      fx.flash = hit(t, 9, 9) * 0.16 + slam * (n === 1 ? 0.24 : 0.12) + (n === 3 ? into(ramp(k, 25.2, OVER), 2) * 0.7 : 0);
      fx.split = hit(t, 9, 5) * 0.5 + slam * 1.1 + (n === 0 ? 0.25 * (1 - ramp(k, 11.4, 12.2)) : 0);
      fx.zoom = slam * 0.09;
      fx.rays = slam * 0.3;
      fx.raysAt.set(0, 0, 0);
    },
  };
}
