import { Group } from "three";
import { beat, beatOf, kickAt } from "../cuts";
import { back, hit, into, lerp3, mix, orbit, out, ramp, rise, smooth, type Kit, type Scene, type View, type Word } from "../kit";
import { layer, slab } from "./footage";
import { FIT } from "./gallop";

/** Four shots stand in the river, one behind another. */
export const W = 8, H = 4.5;
const GAP = 7.5;
/** The beat each one is up on, what he added to it, and the beat it hits the water. */
const UP = [9, 13, 17, 21], ADDED = ["", "Glow", "Lettering", "Double exposure"], DOWN = [13, 17, 21, 26];

/** Then six more, each almost half as big again as the last, and each knocks the next one over. */
const RUN = 26, FIRST = 1.3, GROW = 1.45, STEP = 0.62;
const HIGH = Array.from({ length: 6 }, (_, i) => FIRST * Math.pow(GROW, i));
const FOOT = HIGH.map((_, i) => -3 * GAP - 5.6 - HIGH.slice(0, i).reduce((n, h) => n + h * STEP, 0));
const TURN = Math.PI / 2;

/** The last of them, once it is flat on the water. The next chapter cuts it up. */
export const BIG = { w: HIGH[5] * (16 / 9), h: HIGH[5] };
/** Looking down on it, from just off straight above. Counted from its middle. */
export function crane(k: number, tall: boolean): View {
  const y = (tall ? 27 : 15.4) + (k - 33) * 2.2, lean = 0.32;
  return { pos: [0, y * Math.cos(lean), y * Math.sin(lean)], look: [0, 0, 0], fov: 0, half: tall ? 0.52 : 0.4, shift: [0, 0.16] };
}

/** How much height the camera sees when a picture is all there is, and how far it is pushed up to clear the words. */
export function frame(h: number, va: number, tall: boolean): { see: number; up: number } {
  const see = tall ? (h * (16 / 9) * 0.62) / va : Math.max(h * 0.98, Math.min(h, (h * (16 / 9)) / va)) * (va < 16 / 9 ? Math.min(1.1, 16 / 9 / va) : 1);
  return { see, up: tall ? 0.3 : h / see - 0.76 };
}

/** Letters that stand up out of a picture and fold back into it. */
export function flip(word: Word, s: number, end: number) {
  word.visible = s > 0 && s < end + 0.25;
  word.children.forEach((m, i) => {
    const up = back(ramp(s - i * 0.022, 0, 0.36), 1.2) * (1 - into(ramp(s - end - i * 0.012, 0, 0.18), 2));
    m.rotation.x = (1 - up) * -1.57;
    m.visible = up > 0.02;
  });
}

/** How far over each domino is. One leans on the next until that one goes too. */
function lean(i: number, k: number): number {
  const free = 0.67 * into(ramp(k, RUN + i + 0.5, RUN + i + 1), 1.8);
  if (i === 5) return k < RUN + 6 ? free : mix(0.67, TURN, into(ramp(k, RUN + 6, RUN + 6.65), 1.5));
  if (k < RUN + i + 1) return free;
  const next = lean(i + 1, k);
  return Math.min(TURN, next + Math.asin(Math.min(1, STEP * Math.cos(next))));
}

/** How an edit is made. A raw shot stands there, stops, and what he added to it flies in and hits it. Then the finished ones go down like dominoes. */
export function edits(kit: Kit): Scene {
  const group = new Group();
  const shots = UP.map((_, i) => {
    const m = slab(kit, W, H, "making-stills", [(i % 2) / 2, i < 2 ? 0.5 : 0, 0.5, 0.5]);
    group.add(m);
    return m;
  });
  const sheets = [0, 1].map((n) => { const m = layer(kit, W, H, n); group.add(m); return m; });
  const run = HIGH.map((h, i) => {
    const m = slab(kit, h * (16 / 9), h, "cuts", [(i % 3) / 3, i < 3 ? 0.5 : 0, 1 / 3, 0.5], h * 0.05);
    m.position.z = FOOT[i];
    group.add(m);
    return m;
  });
  const names = UP.map((_, i) => (i ? [kit.letters("Raw", 1), kit.letters(ADDED[i], 1)] : []).map((w) => { group.add(w); return w; }));
  const views = kit.letters("2.2M views", 1);
  group.add(views);
  const end = FOOT[5] - HIGH[5] / 2;

  /* Round the shot that is up, and on over it when it falls. */
  const walk = (k: number, va: number, tall: boolean): View => {
    const f = frame(H, va, tall), n = Math.max(0, UP.findLastIndex((b) => k >= b - 0.5));
    const z = n ? mix(-GAP * (n - 1), -GAP * n, smooth(ramp(k, UP[n] - 0.5, UP[n] + 0.55))) : 0;
    const far = (tall ? (W * 0.74) / va : Math.max(H / 0.74, (W * 1.06) / va)) / 0.8;
    const side = n % 2 ? 1 : -1, stop = n ? smooth(ramp(k, UP[n] + 0.65, UP[n] + 1.45)) * (1 - out(ramp(k, UP[n] + 1.92, UP[n] + 2.7), 2.4)) : 0;
    const drift = n ? ramp(k, UP[n] + 0.6, UP[n] + 2) * 9 : 0;
    const deg = side * (stop * ((tall ? 22 : 30) + drift) - 5 * smooth(ramp(k, UP[n] + 2, UP[n] + 3.6)) * (n ? 1 : -1));
    const open: View = { pos: orbit([0, 0, z], deg, far * (1 + stop * 0.3), mix(1.9, 2.7, stop)), look: [0, mix(2.25, 2.05, stop), z + stop * 1.2], fov: 0, half: 0.4, roll: -side * stop * 0.05, shift: [0, 0.27] };
    /* The first one fills the screen until it turns out to be standing there. */
    const r = smooth(ramp(k, 9.35, 11.2));
    if (r >= 1) return open;
    return { pos: lerp3([0, H / 2, f.see / (2 * FIT)], open.pos, r), look: lerp3([0, H / 2, 0], open.look, r), fov: 0, half: mix(FIT, 0.4, r), shift: [0, mix(f.up, 0.27, r)] };
  };
  /* Back and up with them, as far again each time as they grow. */
  const chase = (k: number, va: number, tall: boolean): View => {
    const u = Math.max(0, k - RUN), i = Math.min(5, Math.floor(u)), j = Math.max(0, i - 1 + out(ramp(u - i, 0, 0.9), 2.6));
    const a = Math.min(4, Math.floor(j)), h = FIRST * Math.pow(GROW, j), z = mix(FOOT[a], FOOT[a + 1], j - a);
    const far = tall ? (h * 1.45) / va : h * Math.max(2.35, 3.5 / va), deg = mix(-26, 22, smooth(ramp(k, RUN, 32)));
    return { pos: orbit([0, 0, z], deg, far, h * 0.95), look: [0, h * 0.42, z], fov: 0, half: 0.4, roll: mix(0.05, -0.03, ramp(k, RUN, 32)), shift: [0, 0.24] };
  };
  return {
    group,
    jolts: [[13, 1.1], [15, 1], [17, 1.1], [19, 1], [21, 1.1], [23, 1], [26, 1.2], [27, 0.4], [28, 0.5], [29, 0.7], [30, 0.9], [31, 1.2], [32.65, 2]],
    shots: [
      { k: 9, view: (u, s, tall, va) => walk(beatOf(beat(9) + s), va, tall) },
      { k: RUN, join: { how: "move", pre: 0.45, post: 0.6 }, view: (u, s, tall, va) => {
        const k = beatOf(beat(RUN) + s), a = chase(k, va, tall), c = crane(k, tall), r = smooth(ramp(k, 31.9, 32.95));
        if (r <= 0) return a;
        return { pos: lerp3(a.pos, [c.pos[0], c.pos[1], c.pos[2] + end], r), look: lerp3(a.look, [0, 0, end], r), fov: 0, half: mix(a.half!, c.half!, r), roll: a.roll! * (1 - r), shift: [0, mix(a.shift![1], c.shift![1], r)] };
      } },
    ],
    at(t, fx, now, tall) {
      const k = beatOf(t), n = Math.max(0, UP.findLastIndex((b) => k >= b));
      shots.forEach((m, i) => {
        const over = into(ramp(k, DOWN[i] - 0.62, DOWN[i]), 2.1), u = m.face.uniforms, b = UP[i];
        m.visible = k > b - 1.2 && k < DOWN[i] + 1.4;
        m.position.set(0, -1.1 * into(ramp(k, DOWN[i] + 0.15, DOWN[i] + 1.3), 1.6), -GAP * i);
        m.rotation.x = over * TURN;
        u.uDone.value = i && k < b + 2 ? 0 : 1;
        u.uLive.value = i ? (k < b + (i === 3 ? 4.6 : 3.7) ? 1 : 0) : k < 12.8 ? 1 : 0;
        /* It steps back while his layers hang in front of it. */
        u.uGain.value = i ? 1 + hit(t, b + 2, 5) * 0.8 - 0.62 * smooth(ramp(k, b + 0.7, b + 1.2)) * (1 - ramp(k, b + 1.85, b + 2)) : 1;
        if (!i) return;
        const [raw, name] = names[i], z = -GAP * i + 1.5, x = (w: Word, size: number) => { w.scale.setScalar(size); return tall ? 0 : -3.6 + (w.width * size) / 2; };
        raw.position.set(x(raw, tall ? 1.3 : 1.15), 0.05, z);
        name.position.set(x(name, tall ? Math.min(1.3, 5.6 / name.width) : 1.15), 0.05, z);
        rise(raw, t - beat(b + 0.05), beat(b + 0.85) - beat(b + 0.05), 0.03);
        rise(name, t - beat(b + 2), beat(DOWN[i] - 0.7) - beat(b + 2), 0.022);
      });
      /* His layers. In past the lens one after the other, a moment to look at them, then both home at once. */
      sheets.forEach((m, j) => {
        const b = UP[n], come = out(ramp(k, b + 0.75 + j * 0.2, b + 1.35 + j * 0.2), 3), go = into(ramp(k, b + 1.74, b + 2), 2.6), side = n % 2 ? 1 : -1;
        m.visible = n > 0 && k > b + 0.75 + j * 0.2 && k < b + 2;
        m.position.set(side * (1 - come) * -8, H / 2 + (1 - come) * 1.4, -GAP * n + mix(13, 1.3 + j * 1.7 + ramp(k, b + 1.3, b + 1.8) * 0.25 * (j + 1), come) * (1 - go) + 0.02 + j * 0.004);
        m.rotation.y = side * (1 - come) * -1;
        m.material.uniforms.uA.value = come;
        m.material.uniforms.uShot.value = n;
      });
      run.forEach((m, i) => {
        const u = m.face.uniforms, on = RUN + i;
        m.visible = k > (i ? 25.2 : 25);
        m.rotation.x = -lean(i, k);
        /* Only the last one is left when the next chapter starts. */
        m.position.y = 0.02 + (k > on + 1 ? 0.012 * i : 0) - (i < 5 ? 0.9 * into(ramp(k, 32.4, 32.9), 1.6) : 0);
        u.uLive.value = k >= on && k < on + 0.97 ? 1 : 0;
        /* Each one lights when it is hit. */
        u.uGain.value = k < on ? 0.07 : i < 5 && k > on + 2 ? mix(1, 0.7, ramp(k, on + 2, on + 3)) : 1 + hit(t, on, 7) * 0.9 + (k < on + 1 ? kickAt(t) * 0.1 : 0);
      });
      const wide = tall ? 3.7 : 6.8;
      views.scale.setScalar((wide * views.size) / views.width);
      /* Over the ones that are down, and clear of the words along the bottom. */
      views.position.set(tall ? 0.8 + 1.5 * ramp(k, 30.2, 31.8) : 0, tall ? 0.9 : 1.5, FOOT[1] - 0.2);
      rise(views, t - beat(30), beat(32.2) - beat(30), 0.03);
      const slam = n ? hit(t, UP[n] + 2, 9) : 0, cut = k >= RUN && k < 32 ? hit(t, Math.floor(k + 1e-3), 9) : 0, fall = n ? hit(t, UP[n], 7) : 0;
      const still = n ? ramp(k, UP[n] + 0.7, UP[n] + 0.8) * (1 - ramp(k, UP[n] + 1.95, UP[n] + 2)) : 0;
      fx.flash = slam * 0.3 + cut * 0.09 + hit(t, 32.65, 10) * 0.2;
      fx.split = hit(t, 9, 6) * 0.5 + slam * 1.2 + fall * 0.6 + cut * 0.8 + hit(t, 32.65, 5) * 1.3;
      fx.zoom = slam * 0.1 + cut * 0.03 + hit(t, 32.65, 7) * 0.1;
      /* The rain hangs while the shot is stopped. */
      fx.rain = k < 9.4 ? 0 : mix(1, 0.01, still);
      fx.swell = mix(1, 0.4, still);
      fx.sky = mix(0.75, 0.45, still);
      fx.bloom = 0.36;
      fx.env = 1;
      fx.turn = t * 0.2;
      fx.rays = slam * 0.3;
      fx.raysAt.set(0, 2.2, -GAP * n);
      const last = Math.min(3, Math.max(0, DOWN.findLastIndex((b) => k >= b))), hitAt = Math.min(5, Math.max(0, Math.floor(k - RUN)));
      if (k < 27) fx.rings.push({ x: 0, z: -GAP * last + 3.4, age: k < 13 ? -1 : t - beat(DOWN[last]), power: 2.6 }, { x: 0, z: -GAP * n + 0.5, age: n ? t - beat(UP[n] + 2) : -1, power: 1.4 });
      else fx.rings.push({ x: 0, z: FOOT[hitAt], age: t - beat(RUN + hitAt), power: 0.8 + hitAt * 0.4 }, { x: 0, z: end, age: t - beat(32.65), power: 4 }, { x: 0, z: end, age: t - beat(32.65) - 0.25, power: 3 }, { x: 0, z: FOOT[0], age: t - beat(30), power: 1 });
    },
  };
}
