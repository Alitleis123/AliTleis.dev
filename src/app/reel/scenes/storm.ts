import { Group, Vector3 } from "three";
import { beat, beatOf } from "../cuts";
import { fit, hit, into, lerp3, mix, once, out, ramp, smooth, type Kit, type Scene, type View } from "../kit";
import { drops, type Drop } from "./drops";
import { A, B, C, D, small, type Cell } from "./footage";
import { FIT } from "./gallop";
import { flip } from "./letters";
import { FRONT, mirror } from "./mirror";
import { H, W, pool, reach, type Splash } from "./pool";

/** The rain stops on this beat, the city goes out on the next one, and then it all falls. */
export const STOPS = 7, OUT = 9;
const DARK = 9.7, FALLS = 12.35, FIRST = 13;
/** The drop on the centre line, and the water under it. */
const HERO: [number, number, number] = [0, 2.3, 4.6], BIG = 0.34, POOL: [number, number, number] = [0, 0, 4.6];

/** What lands, and when. The first two fall in front of the picture: the shot as he got it, and then the same one with his work on it. The rest fall on a picture that fills the screen. The video holds each one from a beat before, so the drop can be seen coming. */
const LANDS: { k: number; cell: Cell; x: number; z: number; flat?: boolean; soft?: boolean }[] = [
  { k: 13, cell: C, x: 0, z: 0 }, { k: 14, cell: A, x: 0, z: 0 },
  { k: 17, cell: D, x: 0.2, z: 0.1, flat: true }, { k: 18, cell: B, x: 0, z: 0.4, soft: true },
  { k: 20, cell: C, x: -0.2, z: 0.2, flat: true }, { k: 21, cell: A, x: 0, z: 0.4, soft: true },
  { k: 23, cell: D, x: 0.4, z: 0, flat: true }, { k: 24, cell: C, x: -0.4, z: -0.1, flat: true }, { k: 25, cell: A, x: 0, z: 0, flat: true },
];
/** The raw shot over the water and the finished one in it: from when, when both are in sight, when the camera goes under, and the beat the finished one fills the screen on. */
const PAIRS = [
  { from: FIRST, seen: 13.5, dive: 14.95, on: 16, raw: C, cut: A, roll: 1 },
  { from: 17.35, seen: 17.8, dive: 18.35, on: 19, raw: D, cut: B, roll: -1 },
  { from: 20.35, seen: 20.8, dive: 21.35, on: 22, raw: C, cut: A, roll: 1 },
];
/** On a phone only a part of the picture fits, so it comes up on one of the eyes. This is how far that is from the middle. */
const EYE = 0.32 * W;
/** The finished one stays a moment before the drops fall on it. */
const STAYS = 0.3;
const pairAt = (k: number) => PAIRS.findLast((p) => k >= p.from);
const over = (k: number) => { const p = pairAt(k); return !!p && k < p.on + STAYS; };
/** How far under it has gone, and when it goes through the surface. */
const dived = (k: number, p: (typeof PAIRS)[number]) => { const u = ramp(k, p.dive, p.on); return u * u * u * (u * (u * 6 - 15) + 10); };

/** Where the camera is from the moment the rain stops until the edit fills the screen. It never stops looking at one thing. */
export function follow(k: number, tall: boolean, va: number): View {
  const near = smooth(ramp(k, 6.7, OUT)), away = smooth(ramp(k, OUT, FALLS + 0.2)), wide = tall ? 1.55 : 1;
  const d = mix(mix(3.1, 1.36, near), 2.35, away) * wide, pitch = mix(mix(-7, 0, near), 5, away) * (Math.PI / 180), az = mix(mix(7, 0, near), -19, away) * (Math.PI / 180);
  const cp = Math.cos(pitch), sp = Math.sin(pitch), sa = Math.sin(az), ca = Math.cos(az);
  const first: View = { pos: [HERO[0] + sa * cp * d, HERO[1] + sp * d, HERO[2] + ca * cp * d], look: HERO, up: [-sa * sp, cp, -ca * sp], fov: 0, half: 0.42, near: 0.03, shift: [0, 0.2] };
  if (k < FALLS) return first;

  const p = pairAt(k), z = POOL[2] - FRONT, half = tall ? 0.52 : 0.42, last = p ?? PAIRS[0], until = PAIRS[PAIRS.indexOf(last) + 1]?.from ?? 26;
  const full = ((Math.min(H, W / va) * 0.97) / (2 * FIT)) * (1 - 0.07 * smooth(ramp(k, last.on, until)));
  /* Straight down on a picture that lies on the water. */
  const x = tall && p === PAIRS[0] ? EYE * (1 - smooth(ramp(k, 16.7, 17.2))) : 0;
  if (p && !over(k)) return { pos: [POOL[0] + x, full, POOL[2]], look: [POOL[0] + x, POOL[1], POOL[2]], up: [0, 0, -1], fov: 0, half: FIT, near: 0.03, shift: [0, 0] };
  /* Both pictures have to fit, and the words that go with them. */
  const back = Math.max((H * (tall ? 3.5 : 2.3)) / (2 * half), (W * (tall ? 1.05 : 2)) / (2 * half * va)) * mix(1.05, 0.98, ramp(k, last.from, last.dive)), high = tall ? 0.95 : 0.8;
  const both: View = { pos: [0, high, z + back], look: [0, 0.12, z], up: [0, 1, 0], fov: 0, half, near: 0.03, shift: [0, 0.16] };
  const blend = (a: View, b: View, e: number, up: [number, number, number]): View => ({ pos: lerp3(a.pos, b.pos, e), look: lerp3(a.look, b.look, e), up, fov: 0, half: mix(a.half!, b.half!, e), near: 0.03, shift: [0, mix(a.shift![1], b.shift![1], e)] });
  if (!p || p === PAIRS[0] && k < p.seen) return blend(first, both, smooth(ramp(k, FALLS, PAIRS[0].seen)), lerp3(first.up!, [0, 1, 0], smooth(ramp(k, FALLS, PAIRS[0].seen))));
  const fills = (y: number): View => ({ pos: [y < 0 ? -x : 0, y, z + full], look: [y < 0 ? -x : 0, y, z], fov: 0, half: FIT, shift: [0, 0] });
  if (k < p.dive) return blend(fills(H / 2), both, out(ramp(k, p.from, p.seen), 2.6), [0, 1, 0]);
  /* It rolls half way round as it goes through, so what was upside down in the water is the right way up. */
  const e = dived(k, p), turn = Math.PI * smooth(ramp(e, 0, 0.94)) * p.roll;
  return blend(both, fills(-H / 2), e, [Math.sin(turn), Math.cos(turn), 0]);
}

/** All the drops there are, hanging, falling and splashing. The part before this one needs them too, for the moment they stop. */
export const storm = (kit: Kit) => once(kit, "storm", () => {
  const all = drops(kit, kit.small ? 360 : 640), eye = new Vector3();
  let s = 5;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  type Hang = { x: number; y: number; z: number; r: number; cell: Cell; far: number; late: number };
  /* Every small picture but the three that turn plain red. */
  const cloud: Hang[] = [], BEST = Array.from({ length: 32 }, (_, i) => i).filter((i) => i < 26 || i > 28);
  const free = (x: number, y: number, z: number, size: number) => {
    const dx = x - HERO[0], dy = y - HERO[1], dz = z - HERO[2];
    /* Nothing hangs in front of the big one, or where the camera goes. */
    if (dz > -0.3 && Math.hypot(dx + dz * 0.17, dy) < 0.62 + size) return false;
    if (Math.hypot(dx, dy, dz) < 0.6 + size) return false;
    return cloud.every((c) => Math.hypot(c.x - x, c.y - y, c.z - z) > (c.r + size) * 1.25);
  };
  const want = kit.small ? 110 : 210;
  for (let i = 0; cloud.length < want && i < 6000; i++) {
    const x = (r() - 0.5) * 11, y = 0.35 + r() * 5, z = -4 + r() * 10.2, size = 0.045 + 0.2 * Math.pow(r(), 2);
    if (free(x, y, z, size)) cloud.push({ x, y, z, r: size, cell: small(BEST[Math.floor(r() * BEST.length)]), far: Math.hypot(x - HERO[0], y - HERO[1], z - HERO[2]), late: r() });
  }
  /** Still ringing from the last thing that happened to it. */
  const ring = (k: number, since: number, power: number) => (k < since ? 0 : power * Math.exp(-(k - since) * 3.2) * Math.cos((k - since) * 13));
  const both = (d: Drop, dark: number) => { all.put(d); if (dark > 0 && d.y > 0) all.put({ ...d, y: -d.y, gain: (d.gain ?? 1) * dark, twin: true }); };

  const run = (k: number, clock: number, tall: boolean, va: number) => {
    const v = follow(k, tall, va), u = all.material.uniforms, came = ramp(k, STOPS - 0.2, STOPS + 0.45), above = 5 * Math.pow(1 - came, 2.2), smear = 1 + 2.6 * Math.pow(1 - came, 1.5);
    eye.set(...v.pos);
    u.uFocus.value = eye.distanceTo(new Vector3(...v.look));
    u.uSoft.value = mix(0.06, 0.012, smooth(ramp(k, FALLS, FIRST)));
    u.uAmber.value = mix(1, 0.1, ramp(k, OUT, OUT + 0.6));
    u.uLit.value = mix(0.8, 0.55, ramp(k, FIRST, 14));
    const dark = 0.4 * smooth(ramp(k, 10.6, 11.4)), seen = ramp(k, STOPS - 0.2, STOPS - 0.05);
    /** On 9 the shots come on, from the big one outwards. */
    const on = (far: number) => ramp(k, OUT + far * 0.13, OUT + far * 0.13 + 0.12), spark = (far: number) => 1 + 0.5 * Math.exp(-Math.max(0, k - OUT - far * 0.13) * 5) * (k >= OUT + far * 0.13 ? 1 : 0);
    if (k < FIRST) {
      const f = ramp(k, FALLS, FIRST), pulse = k < OUT || k > FALLS ? 0 : ring(k - Math.floor(k), 0, 0.05);
      both({ x: HERO[0], y: HERO[1] * (1 - f * f) + above, z: HERO[2], r: BIG, cell: k < 12.2 ? A : C, shot: on(0), gain: spark(0), seen, long: Math.max(smear, 1 + 0.35 * f) + ring(k, STOPS + 0.4, 0.14) + pulse + ring(k, FALLS, 0.05) }, dark);
    }
    if (k < FIRST + 0.4) for (const c of cloud) {
      const f = Math.max(0, k - FALLS - c.late * 0.18), y = c.y + above * (0.7 + c.late * 0.6) - 9.5 * f * f;
      if (y < 0) continue;
      both({ x: c.x, y: y + Math.sin(clock * 0.7 + c.late * 40) * 0.012, z: c.z, r: c.r, cell: c.cell, shot: on(c.far), gain: mix(0.92, 0.7, on(c.far)) * spark(c.far), seen, long: Math.max(smear, 1 + Math.min(1.3, f * 3)) + ring(k, STOPS + 0.4, 0.1) }, dark);
    }
    const splashes: Splash[] = [], flat: Splash[] = PAIRS.filter((p) => k >= p.on).map((p) => ({ x: 0, z: 0, age: 99, power: 0, cell: p.cut }));
    LANDS.forEach((l, i) => {
      /* His own shots get the room. The water gets out of the way sooner, and quieter. */
      const quick = !!l.flat, age = (k - l.k) * (quick ? 2.1 : 1), power = quick ? 0.4 : l.soft ? 0.5 : mix(1, 0.3, smooth(ramp(age, 0.3, 0.8))), x = POOL[0] + l.x, z = POOL[2] + l.z, first = i === 0;
      /* What came up from under the water has taken its place. */
      if (quick && PAIRS.some((p) => p.on > l.k && k >= p.on)) return;
      if (age >= 0) (quick ? flat : splashes).push({ x: l.x, z: l.z, age, power, cell: l.cell });
      /* The next one waits over the water with its shot in it, and lets go in time to land on the beat. */
      const from = l.k - (quick || l.soft ? 0.42 : 0.85);
      if (!first && k > from && age < 0) {
        const f = ramp(k, l.k - 0.42, l.k), top = quick ? 0.9 : tall ? 2.1 : 1.8, grow = out(ramp(k, from, from + 0.3), 2.4);
        both({ x, y: top * (1 - f * f), z, r: (quick ? 0.13 : 0.24) * grow, cell: l.cell, long: 1 + 0.4 * f + ring(k, from, 0.12), gain: 1.05 }, 0.5);
      }
      if (age <= 0 || age > 1.7) return;
      /* What it throws up. */
      let q = 91 + i * 7;
      const p = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
      const n = (kit.small ? 16 : 30) / (quick ? 2 : 1);
      for (let j = 0; j < n; j++) {
        const turn = ((j + p() * 0.7) / n) * Math.PI * 2, away = (0.55 + p() * 0.95) * power, up = (1.5 + p() * 1.7) * power, start = 0.12 + p() * 0.06, y = up * age - 2.1 * age * age, size = 0.014 + 0.036 * Math.pow(p(), 2);
        if (y <= 0) continue;
        const px = x + Math.cos(turn) * (start + away * age), pz = z + Math.sin(turn) * (start + away * age), [cx, cy, cw, ch] = l.cell;
        both({ x: px, y, z: pz, r: size * (1 - 0.35 * ramp(age, 0.9, 1.6)), cell: [cx + cw * (0.2 + 0.4 * p()), cy + ch * (0.2 + 0.4 * p()), cw * 0.2, ch * 0.2], gain: 1.5 }, 0.4);
      }
      /* The bead that leaves the top of the column. */
      const b = age - 0.45, y = 0.72 * power + 0.9 * b - 1.5 * b * b;
      if (b > 0 && y > 0) both({ x, y, z, r: 0.085 * power * smooth(ramp(b, 0, 0.12)), cell: l.cell, long: 1 + ring(b, 0, 0.25), gain: 1.2 }, 0.4);
    });
    /* Air that goes down with the camera, and comes back up past it. */
    const p = pairAt(k), b = p ? k - mix(p.dive, p.on, 0.36) : -1;
    if (p && b > 0 && b < 0.45) {
      let q = 17 + PAIRS.indexOf(p) * 5;
      const r = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
      for (let j = 0; j < (kit.small ? 26 : 54); j++) {
        const x = (r() - 0.5) * 4.4, y = -0.1 - r() * 2.6 + b * (1.4 + r() * 1.6), z = eye.z - 0.5 - r() * 3, size = (0.016 + 0.07 * Math.pow(r(), 3)) * smooth(ramp(b, 0, 0.1)) * (1 - smooth(ramp(b, 0.2, 0.45)));
        if (y < -0.03 && size > 0.002) all.put({ x: x + Math.sin(k * 9 + j) * 0.03, y, z, r: size, cell: p.cut, gain: 1.3 });
      }
    }
    all.flush(eye);
    return { splashes, flat, eye };
  };
  return { mesh: all, run };
});

/**
 * The rain has stopped in mid air, and every drop has a shot from his edits in
 * it. They fall. The first one opens on the water as the footage he started
 * with, and the next one turns its reflection into what he made of it. Then the
 * camera goes through the surface, and the world is the other way up.
 */
export function rain(kit: Kit): Scene {
  const group = new Group(), wet = storm(kit), water = pool(kit, POOL), glass = mirror(kit, POOL), phones = kit.models.headphones!;
  const raw = kit.letters("Raw", 1), cut = kit.letters("Edited", 1);
  group.add(water, glass, raw, cut);
  return {
    group,
    jolts: [[OUT, 0.6], ...LANDS.map((l): [number, number] => [l.k, l.flat ? 0.5 : l.soft ? 0.2 : 0.8]), ...PAIRS.map((p): [number, number] => [p.on, 0.9])],
    shots: [{ k: OUT, view: (u, s, tall, va) => follow(beatOf(beat(OUT) + s), tall, va) }],
    at(t, fx, clock, tall, va) {
      const k = beatOf(t), dim = 1 - smooth(ramp(k, OUT, DARK));
      /* The headphones are still behind it when the lights go out. */
      if (phones.parent !== group) group.add(phones);
      if (wet.mesh.parent !== group) group.add(wet.mesh);
      phones.visible = k < DARK;
      phones.position.y = 2.55;
      phones.rotation.y = 0;
      const { splashes, flat, eye } = wet.run(k, clock, tall, va), p = pairAt(k) ?? PAIRS[0], one = p === PAIRS[0], deep = dived(k, p);
      glass.visible = k >= DARK && (k < FIRST || over(k));
      water.visible = k >= DARK && !glass.visible;
      water.set(flat, clock, 1, 1);
      /* Which way round it is can only change while the surface goes by. */
      glass.set(splashes, clock, eye.y, { up: p.raw, down: p.cut, was: one ? p.raw : p.cut, open: one ? reach(k - FIRST) * 1.5 : 99, turned: one ? reach(k - 14) * 2.6 : 0, swap: smooth(ramp(deep, 0.2, 0.36)), lap: one ? 0.0042 : 0.007 }, 1);

      /* One word for each side of the water. On a wide screen they stand beside the picture, and on a phone above it and below it. */
      const z = POOL[2] - FRONT, { pos } = follow(k, tall, va), back = pos[2] - z;
      for (const [w, side, at] of [[raw, -1, 0.3], [cut, 1, tall ? back - (pos[1] * back) / (H + 1.15 + pos[1]) : back * 0.56]] as const) {
        const near = (back - at) / back;
        w.position.set(tall ? 0 : side * (W / 2 + 1.5) * near, tall && side < 0 ? H + 0.3 : 0.03, z + at);
        fit(w, (w.width / w.size) * (tall ? 0.95 : 0.82) * near);
      }
      flip(raw, t - beat(13.4), beat(14.85) - beat(13.4));
      flip(cut, t - beat(14.2), beat(14.85) - beat(14.2));

      const under = PAIRS.reduce((x, p) => x + hit(t, mix(p.dive, p.on, 0.36), 9), 0), on = PAIRS.reduce((x, p) => x + hit(t, p.on, 7), 0), done = LANDS.reduce((x, l) => x + hit(t, l.k, 7), 0);
      fx.water = k < DARK ? 1 : 0;
      fx.sky = 0.85 * dim;
      fx.env = 1.05 * dim + 0.02 + (k > FIRST ? 0.3 : 0);
      fx.turn = 2.2 + (beat(OUT) - beat(3)) * 0.16;
      fx.rain = k < FALLS ? 0.012 : k < FIRST + 0.3 ? mix(0.02, 1.2, smooth(ramp(k, FALLS, FALLS + 0.3))) : 1.2 * (1 - smooth(ramp(k, FIRST + 0.3, FIRST + 0.7)));
      /* The same picture is on the water one moment and standing up the next. The camera jumps between the two, and that must not smear. */
      const jumped = PAIRS.some((p) => [p.from, p.on + STAYS].some((x) => k >= x && k < x + 0.06));
      fx.blur = jumped ? 0 : deep > 0 && deep < 1 ? 0.7 : 0.35;
      fx.bloom = 0.36;
      fx.flash = hit(t, OUT, 7) * 0.1 + done * 0.03 + under * 0.1 + on * 0.1 + into(ramp(k, 25.5, 26), 2) * 0.35;
      fx.split = hit(t, OUT, 5) * 0.8 + done * 0.3 + on * 0.8;
      fx.zoom = hit(t, OUT, 9) * 0.08 + on * 0.05;
    },
  };
}
