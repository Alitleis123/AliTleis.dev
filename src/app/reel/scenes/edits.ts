import { Group, Vector3 } from "three";
import { beat, beatOf, kickAt } from "../cuts";
import { centre, back, hit, into, lerp3, mix, orbit, out, ramp, rise, smooth, type Kit, type Scene, type View, type Word } from "../kit";
import { haze } from "../world";
import { layer, slab } from "./footage";
import { FIT } from "./gallop";

/** One picture stands in the river, and turns round to show the next. */
export const W = 8, H = 4.5;
/** The beat each shot is facing you on, and what he added to it. */
const UP = [9, 13, 17, 21], ADDED = ["", "Glow", "Lettering", "Double exposure"];
/** How much height the camera sees when that picture is all there is. */
export const whole = (va: number) => Math.min(H, W / va) * 0.96;

/** Then it falls over, and there is a bigger one behind it, and behind that, each a third as big again. */
const RUN = 26, GROW = 1.32, STEP = 0.8, LAND = 32.9;
const HIGH = Array.from({ length: 7 }, (_, i) => H * Math.pow(GROW, i));
const THICK = (i: number) => HIGH[i] * 0.055;
/** Where each one's back edge is, which is what it tips over. */
const FOOT = HIGH.map((_, i) => -THICK(0) / 2 - HIGH.slice(0, i).reduce((n, h, j) => n + h * STEP + THICK(j + 1), 0));
const TURN = Math.PI / 2;

/** The last of them, once it is flat on the water. The next chapter cuts it up. */
export const BIG = { w: HIGH[6] * (16 / 9), h: HIGH[6] };
/** How far to stand from a picture so it is whole, with room round it. */
const stand = (h: number, va: number, tall: boolean) => Math.max(h / 0.6, (h * (16 / 9) * (tall ? 0.86 : 1.12)) / va) / 0.8;
/** Straight down on that last picture. Counted from its middle. */
export const crane = (va: number, tall: boolean): View => ({ pos: [0, stand(BIG.h, va, tall), 0], look: [0, 0, 0], up: [0, 0, -1], fov: 0, half: 0.4, shift: [0, 0.2] });

/** Letters that stand up out of a picture and fold back into it. */
export function flip(word: Word, s: number, end: number) {
  word.visible = s > 0 && s < end + 0.25;
  word.children.forEach((m, i) => {
    const up = back(ramp(s - i * 0.022, 0, 0.36), 1.2) * (1 - into(ramp(s - end - i * 0.012, 0, 0.18), 2));
    m.rotation.x = (1 - up) * -1.57;
    m.visible = up > 0.02;
  });
}

/** How far over each one is. It leans on the next until that one goes too, and the last has nothing behind it. */
function lean(i: number, k: number): number {
  const from = i ? RUN + i - 1 : RUN - 0.85, x = ramp(k, from, i ? from + 1 : RUN);
  if (i === 6) return TURN * into(ramp(k, 31.6, LAND), 2.1);
  const free = Math.asin(STEP) * (i ? x * (0.2 + 0.8 * x * x) : into(x, 2.2));
  if (k < (i ? from + 1 : RUN)) return free;
  /* It never waits there long. Its foot slides out and it goes flat. */
  const next = lean(i + 1, k), slide = into(ramp(k, (i ? from + 1 : RUN) + 0.05, (i ? from + 1 : RUN) + 0.55), 1.5);
  return Math.min(TURN - 0.085, Math.max(next + Math.asin(Math.min(1, STEP * Math.cos(next))), mix(Math.asin(STEP), TURN, slide)));
}

/** How an edit is made. A raw shot stands there, stops, and what he added to it slides in and hits it. Then the finished ones go down like dominoes. */
export function edits(kit: Kit): Scene {
  const group = new Group();
  const cell = (i: number): [number, number, number, number] => [(i % 2) / 2, i < 2 ? 0.5 : 0, 0.5, 0.5];
  const run = HIGH.map((h, i) => {
    const pivot = new Group(), m = slab(kit, h * (16 / 9), h, i ? "cuts" : "making-stills", i ? [((i - 1) % 3) / 3, i < 4 ? 0.5 : 0, 1 / 3, 0.5] : cell(0), THICK(i));
    m.position.z = THICK(i) / 2;
    pivot.position.z = FOOT[i];
    pivot.add(m);
    group.add(pivot);
    return { pivot, m };
  });
  const sheets = [0, 1].map((n) => { const m = layer(kit, W, H, n); group.add(m); return m; });
  const names = UP.map((_, i) => (i ? [kit.letters("Raw", 1), kit.letters(ADDED[i], 1)] : []).map((w) => { group.add(w); return w; }));
  const views = kit.letters("2.2M views", 1), glow = haze("#ff9a3a", 16);
  group.add(views, glow);
  const at = new Vector3(), eye = new Vector3(), top = new Vector3(), X = new Vector3(1, 0, 0);

  /* Straight at the picture. It leans round to one side while his layers hang in front of it, and comes back when they hit. */
  const face = (k: number, va: number, tall: boolean): View => {
    const n = Math.max(0, UP.findLastIndex((b) => k >= b)), far = stand(H, va, tall), side = n % 2 ? 1 : -1;
    const round = n ? smooth(ramp(k, UP[n] + 0.55, UP[n] + 1.35)) * (1 - out(ramp(k, UP[n] + 1.94, UP[n] + 2.6), 2.4)) : 0, drift = n ? ramp(k, UP[n] + 0.6, UP[n] + 2) * 4 : 0;
    const open: View = { pos: orbit([0, 0, 0], side * round * (21 + drift), far * (1 + round * 0.1), mix(2.1, 2.7, round)), look: [0, 2.15, round * 0.7], fov: 0, half: 0.4, shift: [0, 0.22] };
    /* The first one fills the screen until it turns out to be standing there. */
    const r = smooth(ramp(k, 9.35, 11.4));
    return r >= 1 ? open : { ...open, pos: lerp3([0, H / 2, THICK(0) / 2 + whole(va) / (2 * FIT)], open.pos, r), look: lerp3([0, H / 2, 0], open.look, r), half: mix(FIT, 0.4, r), shift: [0, 0.22 * r] };
  };
  /* Back from them at one steady pace, as they get bigger. Then with the last one as it goes over, so that it stays still and the world turns. */
  const chase = (k: number, va: number, tall: boolean): View => {
    const x = ramp(k, RUN - 0.7, 31.5), j = 6 * mix(x, smooth(x), 0.45), a = Math.min(5, Math.floor(j)), h = H * Math.pow(GROW, j), z = mix(FOOT[a], FOOT[a + 1], j - a);
    const far = stand(h, va, tall) * (1 + 0.1 * smooth(ramp(k, 25.3, 26.3)) * (1 - smooth(ramp(k, 30.4, 32)))), deg = mix(0, 31, smooth(ramp(k, 25.3, 26.8))) * Math.cos(ramp(k, 27, 31.4) * Math.PI * 0.5);
    const free: View = { pos: orbit([0, 0, z], deg, far, h * mix(0.47, 0.78, smooth(ramp(k, 25.6, 27.2)) * (1 - smooth(ramp(k, 30.4, 32))))), look: [0, h * mix(0.48, 0.56, smooth(ramp(k, 25.3, 26.3)) * (1 - smooth(ramp(k, 30.4, 32)))), z], fov: 0, half: 0.4, near: 0.4, shift: [0, 0.22] };
    const w = smooth(ramp(k, 30.6, 32));
    if (!w) return free;
    const turn = -lean(6, k);
    at.set(0, BIG.h / 2, THICK(6)).applyAxisAngle(X, turn).z += FOOT[6];
    top.set(0, 1, 0).applyAxisAngle(X, turn);
    eye.set(0, 0, 1).applyAxisAngle(X, turn).multiplyScalar(stand(BIG.h, va, tall)).add(at);
    return { ...free, pos: lerp3(free.pos, eye.toArray(), w), look: lerp3(free.look, at.toArray(), w), up: lerp3([0, 1, 0], top.toArray(), w), shift: [0, mix(0.22, 0.2, w)] };
  };
  return {
    group,
    jolts: [[13, 0.7], [15, 1], [17, 0.7], [19, 1], [21, 0.7], [23, 1], [26, 0.9], [27, 0.5], [28, 0.6], [29, 0.7], [30, 0.8], [31, 1], [LAND, 2]],
    shots: [
      { k: 9, view: (u, s, tall, va) => face(beatOf(beat(9) + s), va, tall) },
      { k: RUN - 0.7, view: (u, s, tall, va) => {
        const k = beatOf(beat(RUN - 0.7) + s), a = face(24.9, va, tall), b = chase(k, va, tall), r = smooth(ramp(k, RUN - 0.7, RUN + 0.3));
        return r >= 1 ? b : { ...b, pos: lerp3(a.pos, b.pos, r), look: lerp3(a.look, b.look, r) };
      } },
    ],
    at(t, fx, now, tall, va) {
      const k = beatOf(t), n = Math.max(0, UP.findLastIndex((b) => k >= b));
      /* Half a turn for each shot, fast in and landing on the beat. The side you can't see already has the next one on it. */
      const near = UP.findIndex((b) => k < b), to = near < 0 ? 3 : near;
      const turn = to && near >= 0 ? to - 1 + into(ramp(k, UP[to] - 0.62, UP[to]), 2.2) : 3, over = n ? Math.exp(-(t - beat(UP[n])) * 7) * Math.sin((t - beat(UP[n])) * 16) * 0.09 : 0;
      const one = run[0].m, front = near < 0 ? 3 : turn - (to - 1) > 0.5 ? to : to - 1, hung = n ? smooth(ramp(k, UP[n] + 0.6, UP[n] + 1.1)) * (1 - ramp(k, UP[n] + 1.86, UP[n] + 2)) : 0;
      one.rotation.y = (turn * Math.PI + over) % (Math.PI * 2);
      [one.face, one.back].forEach((m, side) => {
        /* Which shot this side has now. The other side has the one before or after it. */
        const i = front % 2 === side ? front : turn - (to - 1) > 0.5 || near < 0 ? Math.max(0, front - 1) : Math.min(3, front + 1), u = m.uniforms, b = UP[i];
        u.uCell.value.set(...cell(i));
        u.uDone.value = i && k < b + 2 ? 0 : 1;
        u.uLive.value = i ? (k > b - 0.8 && k < b + (i === 3 ? 4.6 : 3.7) ? 1 : 0) : k < 12.8 ? 1 : 0;
        u.uGain.value = i === front && n && i === n ? 1 + hit(t, b + 2, 5) * 0.7 - 0.45 * hung : 1;
      });
      names.forEach(([raw, name], i) => {
        if (!raw) return;
        const b = UP[i], z = tall ? 5.2 : 2.1, big = tall ? 1.2 : 0.95;
        [raw, name].forEach((w) => { w.scale.setScalar(tall ? Math.min(big, 4.3 / w.width) : big); w.position.set(centre(face(Math.min(k, 24.9), va, tall), z), 0.05, z); });
        rise(raw, t - beat(b), beat(b + 0.95) - beat(b), 0.03);
        rise(name, t - beat(b + 2), beat((UP[i + 1] ?? 25.6) - 0.8) - beat(b + 2), 0.022);
      });
      /* His layers. Each slides in from nearer you and stops in front of the picture, and then both go home at once. */
      sheets.forEach((m, j) => {
        const b = UP[n], come = out(ramp(k, b + 0.7 + j * 0.25, b + 1.5 + j * 0.2), 3), go = into(ramp(k, b + 1.72, b + 2), 2.4);
        m.visible = n > 0 && k > b + 0.7 + j * 0.25 && k < b + 2;
        m.position.set(0, H / 2, THICK(0) / 2 + 0.02 + j * 0.006 + mix(3.4 + j, 0.9 + j * 0.95, come) * (1 - go));
        m.material.uniforms.uA.value = smooth(come);
        m.material.uniforms.uShot.value = n;
      });
      run.forEach(({ pivot, m }, i) => {
        pivot.rotation.x = -lean(i, k);
        pivot.visible = !i || k > 24.8;
        /* Once it is down it goes dark and under, so there is only ever one to look at. */
        const on = RUN + i - 1 + (i ? 0.03 : 0), gone = i < 6 ? smooth(ramp(k, on + 0.97, on + 1.4)) : 0;
        pivot.position.y = 0.03 - (i < 6 ? HIGH[i] * 0.42 * into(ramp(k, on + 1.1, on + 1.75), 1.6) : 0);
        pivot.visible &&= i === 6 || k < on + 1.8;
        if (!i) { if (gone) m.face.uniforms.uGain.value = m.back.uniforms.uGain.value = 1 - 0.85 * gone; return; }
        m.face.uniforms.uLive.value = k >= on && k < on + 0.94 ? 1 : 0;
        /* Each one lights when it is hit. */
        m.face.uniforms.uGain.value = k < on ? 0.11 : (1 + hit(t, on, 7) * 0.7 + (k < on + 1 ? kickAt(t) * 0.08 : 0)) * (1 - 0.85 * gone);
        m.back.uniforms.uGain.value = 0;
      });
      const wide = BIG.h * (tall ? 1.1 : 0.85);
      views.scale.setScalar((wide * views.size) / views.width);
      views.position.set(0, 0.2, FOOT[6] + BIG.h * 0.24);
      rise(views, t - beat(30.8), beat(32.3) - beat(30.8), 0.014);
      glow.visible = k < RUN;
      glow.position.set(0, 2.4, -5);
      glow.material.uniforms.uP.value = 0.12;
      const slam = n ? hit(t, UP[n] + 2, 9) : 0, cut = k >= RUN && k < 32 ? hit(t, Math.floor(k + 1e-3), 9) : 0, spun = n ? hit(t, UP[n], 7) : 0;
      fx.flash = slam * 0.24 + cut * 0.06 + hit(t, LAND, 10) * 0.16;
      fx.split = hit(t, 9, 6) * 0.4 + slam * 0.9 + spun * 0.3 + cut * 0.4 + hit(t, LAND, 5) * 0.9;
      fx.zoom = slam * 0.05 + hit(t, LAND, 7) * 0.05;
      fx.blur = 0.4;
      /* The rain hangs while the shot is stopped. */
      fx.rain = k < 9.6 ? 0 : mix(1, 0.01, hung);
      fx.swell = mix(1, 0.4, hung);
      fx.sky = mix(0.6, 0.38, hung);
      fx.bloom = 0.36;
      fx.env = 1;
      fx.turn = t * 0.2;
      fx.rays = slam * 0.25;
      fx.raysAt.set(0, 2.2, 0);
      const hitAt = Math.min(6, Math.max(1, Math.floor(k - RUN + 1)));
      if (k < RUN - 0.2) fx.rings.push({ x: 0, z: 0, age: n ? t - beat(UP[n] - 0.3) : -1, power: 1.6 }, { x: 0, z: 0.6, age: n ? t - beat(UP[n] + 2) : -1, power: 1.8 });
      else fx.rings.push({ x: 0, z: FOOT[hitAt] + 1, age: t - beat(RUN + hitAt - 1), power: 0.8 + hitAt * 0.3 }, ...[0, 0.18, 0.4].map((d) => ({ x: 0, z: FOOT[6] - BIG.h / 2, age: t - beat(LAND) - d, power: 4 })));
    },
  };
}
