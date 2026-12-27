import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Object3D, PlaneGeometry, ShaderMaterial } from "three";
import { beat, beatOf, kickAt } from "../cuts";
import { back, facing, hit, into, letterLook, lerp3, mix, out, ramp, rise, smooth, type Kit, type Scene, type View, type Word } from "../kit";
import { REACH, shot } from "./footage";
import { CLIP, FIT, clipUniforms, runClip } from "./gallop";

const W = 8, H = 4.5, MID = 3.2;
/**
 * Where the camera goes in through each picture, from its top left, and half
 * the width and height of the way in, as shares of the picture's height. The
 * pupil, the lit iris, then the "o" in his lettering.
 */
const DOORS = [{ at: [0.508, 0.494], w: 0.146, h: 0.146 }, { at: [0.183, 0.54], w: 0.1, h: 0.1 }, { at: [0.636, 0.83], w: 0.046, h: 0.072 }];
const PICS = [{ x: 0, y: MID, z: 0, h: H }];
DOORS.forEach(({ at, h }, i) => {
  const p = PICS[i], r = h / REACH;
  PICS.push({ x: p.x + (at[0] - 0.5) * p.h * (16 / 9), y: p.y - (at[1] - 0.5) * p.h, z: p.z + p.h * r * 0.004, h: p.h * r });
});
/** The beat each picture fills the screen on, what he added to it, and where the pull back out starts. */
const LAND = [9, 13, 17, 21], ADDED = ["", "Glow", "Lettering", "Double exposure"], OUT = 24.6, FREE = 26;

/** How much height the camera sees when a picture is the one to look at, and how far it is pushed up to clear the words. */
export function frame(h: number, va: number, tall: boolean): { see: number; up: number } {
  const see = tall ? (h * (16 / 9) * 0.62) / va : Math.max(h * 0.98, Math.min(h, (h * (16 / 9)) / va)) * (va < 16 / 9 ? Math.min(1.1, 16 / 9 / va) : 1);
  return { see, up: tall ? 0.3 : h / see - 0.76 };
}

/** Straight at the pictures, `s` pictures deep. Between two of them it is a pure zoom, so nothing slides. */
function deep(s: number, va: number, tall: boolean) {
  const i = Math.min(PICS.length - 2, Math.max(0, Math.floor(s))), a = PICS[i], b = PICS[i + 1];
  const from = frame(a.h, va, tall), to = frame(b.h, va, tall), k = to.see / from.see, go = Math.pow(k, s - i);
  const still = (p: number, q: number) => (q - k * p) / (1 - k);
  const zx = still(a.x, b.x), zy = still(a.y, b.y);
  return { x: zx + (a.x - zx) * go, y: zy + (a.y - zy) * go, z: mix(a.z, b.z, Math.min(1, s - i)), see: from.see * go, up: from.up };
}
const straight = (d: ReturnType<typeof deep>): View => {
  const far = d.see / (2 * FIT);
  return { pos: [d.x, d.y, d.z + far], look: [d.x, d.y, d.z], fov: 0, half: FIT, shift: [0, d.up], near: Math.min(0.05, far * 0.3) };
};
const soft = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);
/** How deep the camera is. It goes through on the beat and hangs in between. */
const dive = (k: number) => 0.045 * ((k - LAND[0]) / 4) + 0.955 * LAND.slice(1).reduce((n, b) => n + soft(ramp(k, b - 0.95, b + 0.6)), 0);
/** Then out through all of them, faster and faster, and clear of the first one on the beat. */
const depth = (k: number) => (k < OUT ? dive(k) : dive(OUT) * (1 - into(ramp(k, OUT, FREE), 1.7)));

/** Letters that stand up out of a picture and fold back into it. */
export function flip(word: Word, s: number, end: number) {
  word.visible = s > 0 && s < end + 0.25;
  word.children.forEach((m, i) => {
    const up = back(ramp(s - i * 0.022, 0, 0.36), 1.2) * (1 - into(ramp(s - end - i * 0.012, 0, 0.18), 2));
    m.rotation.x = (1 - up) * -1.57;
    m.visible = up > 0.02;
  });
}

/** How an edit is made. Each picture is inside the last one, and a line turns the raw footage into the finished shot. Then out through all of it, to watch it play. */
export function edits(kit: Kit): Scene {
  const group = new Group();
  const pics = PICS.map((p, i) => {
    const m = shot(kit, i, p.h);
    m.position.set(p.x, p.y, p.z);
    /* Painted one over another, because they are closer together than depth can tell apart. */
    m.material.depthTest = false;
    m.renderOrder = 2 + i;
    group.add(m);
    return m;
  });
  /* The pictures are see-through at their edges, which puts them after anything solid. The letters have to come later still. */
  const look = letterLook().map((m) => { m.transparent = true; return m; });
  const names = PICS.map((p, i) => (i ? [kit.letters("Raw", 1, look), kit.letters(ADDED[i], 1, look)] : []).map((w) => {
    const size = p.h * 0.145;
    w.scale.setScalar(size);
    w.position.set(p.x - p.h * 0.8 + (w.width * size) / 2, p.y + p.h * 0.17, p.z + p.h * 0.05);
    w.children.forEach((m) => { m.renderOrder = 8; });
    group.add(w);
    return w;
  }));
  const back1 = new Mesh(new BoxGeometry(W + 0.1, H + 0.1, 0.16), new MeshStandardMaterial({ color: "#0b0b0c", metalness: 0.8, roughness: 0.35 }));
  back1.position.set(0, MID, -0.1);
  /* The last shot is the one the plugin works on next. */
  const clip = clipUniforms(kit);
  const horse = new Mesh(new PlaneGeometry(W, H), new ShaderMaterial({
    uniforms: clip,
    vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `${CLIP} varying vec2 v; void main(){ gl_FragColor = vec4(clip(v), 1.); }`,
  }));
  horse.position.set(0, MID, 0.01);
  const at = new Object3D();
  at.position.copy(horse.position);
  at.updateMatrixWorld();
  const views = kit.letters("2.2M views", 1);
  group.add(back1, horse, views);

  return {
    group,
    jolts: [[9, 0.5], [15, 0.35], [19, 0.35], [23, 0.35], [FREE, 1.1], [27.5, 0.7]],
    shots: [
      { k: 9, view: (u, s, tall, va) => straight(deep(Math.max(0, depth(beatOf(beat(9) + s))), va, tall)) },
      { k: FREE, view: (u, s, tall, va) => {
        const k = beatOf(beat(FREE) + s), near = straight(deep(0, va, tall)), w = out(ramp(k, FREE, 27.6), 3.2);
        const wide: View = { pos: lerp3([-2.1, 1.35, tall ? 19 : 13.6], [1.7, 1.7, tall ? 17.6 : 12.4], ramp(k, FREE, 32.2)), look: [0, 2.8, 0], fov: 0, half: tall ? 0.42 : 0.37 * Math.max(1, Math.pow(1.6 / va, 0.8)), shift: [0, 0.3] };
        /* In on the last shot, until it is all there is. The next chapter starts on the same picture. */
        const f = facing(at, W, H, FIT, va, 0.94), close = into(ramp(k, 31.6, 33), 2.2), up = mix(near.shift![1], wide.shift![1], w);
        return { pos: lerp3(lerp3(near.pos, wide.pos, w), f.pos, close), look: lerp3(lerp3(near.look, wide.look, w), f.look, close), fov: 0, half: mix(mix(FIT, wide.half!, w), FIT, close), shift: [0, up * (1 - close)] };
      } },
    ],
    at(t, fx, now, tall) {
      const k = beatOf(t), s = depth(Math.min(k, FREE)), last = PICS.length - 1;
      pics.forEach((m, i) => {
        const u = m.material.uniforms, b = LAND[i];
        /* The next picture waits in the middle of this one before the camera goes in. */
        m.visible = i ? k > b - 1.25 && k < FREE && s < i + 1.02 : k < 32;
        m.material.depthTest = k >= FREE;
        u.uA.value = i ? ramp(k, b - 1.25, b - 0.95) : 1;
        u.uLine.value = i ? smooth(ramp(k, b + 1.5, b + 2.15)) : 1;
        u.uLive.value = (i ? k < b + 3.1 : k < 12.6 || k >= FREE) ? 1 : 0;
        if (i) {
          const d = DOORS[i - 1], open = ramp(s, i - 0.7, i);
          u.uHole.value.set(REACH * mix(d.w / d.h, 1.2, open), REACH * mix(1, 1.2, open));
          names[i][0].visible = names[i][1].visible = false;
          flip(names[i][0], t - beat(b + 0.35), beat(b + 1.5) - beat(b + 0.35));
          flip(names[i][1], t - beat(b + 1.95), i === last ? 1e9 : beat(b + 3.15) - beat(b + 1.95));
          names[i].forEach((w) => {
            w.visible &&= k < FREE;
            const p = PICS[i];
            w.position.x = p.x - p.h * (tall ? 0.44 : 0.7) + (w.width * w.scale.x) / 2;
          });
        }
        u.uRest.value = i ? 1 : k < FREE ? 1 : 0;
        u.uGain.value = i || k < FREE ? 1 : 1 + kickAt(t) * 0.16;
      });
      horse.visible = k >= 32;
      runClip(clip, t);
      const wide = tall ? 5.4 : 6.4;
      views.scale.setScalar((wide * views.size) / views.width);
      views.position.set(0, 0.05, tall ? 3 : 2.1);
      rise(views, t - beat(27.5), beat(31.6) - beat(27.5), 0.04);
      const line = Math.max(...LAND.slice(1).map((b) => hit(t, b + 2.1, 9))), cut = k >= FREE && k < 33 ? hit(t, Math.floor(k + 1e-3), 9) : 0;
      fx.flash = line * 0.1 + cut * 0.1 + hit(t, 27.5, 14) * 0.12;
      fx.split = hit(t, 9, 6) * 0.5 + line * 0.8 + cut * 0.9 + hit(t, FREE, 5) * 1.1;
      fx.zoom = cut * 0.035;
      fx.rain = k < FREE ? 0 : 1;
      fx.sky = k < FREE ? 0.5 : 0.75;
      fx.bloom = 0.36;
      fx.env = 1;
      fx.turn = t * 0.2;
      fx.rays = hit(t, 27.5, 1.6) * 0.45;
      fx.raysAt.set(0, 1, 0);
      fx.rings.push({ x: 0, z: 2.2, age: t - beat(27.5), power: 1.3 }, { x: 0, z: 0.4, age: t - beat(26), power: 0.8 });
    },
  };
}
