import { Group, Vector3 } from "three";
import { beat, beatOf } from "../cuts";
import { hit, into, mix, once, out, ramp, smooth, type Kit, type Scene, type View } from "../kit";
import { drops, type Drop } from "./drops";
import { A, B, C, D, small, type Cell } from "./footage";
import { FIT } from "./gallop";
import { flip } from "./letters";
import { H, W, pool, type Splash } from "./pool";

/** The rain stops on this beat, the city goes out on the next one, and then it all falls. */
export const STOPS = 7, OUT = 9;
const DARK = 9.7, FALLS = 12.35, FIRST = 13;
/** The drop on the centre line, and the water under it. */
const HERO: [number, number, number] = [0, 2.3, 4.6], BIG = 0.34, POOL: [number, number, number] = [0, 0, 4.6];

/** What lands, and when. The first three shots land raw, and the next drop is the same shot with his work on it. Then it is all his. The video holds each one from a beat before, so the drop can be seen coming. */
const LANDS: { k: number; cell: Cell; x: number; z: number; raw?: boolean }[] = [
  { k: 13, cell: C, x: 0, z: 0.15, raw: true }, { k: 14, cell: A, x: 0, z: 0.2 },
  { k: 16, cell: D, x: -0.3, z: 0.1, raw: true }, { k: 17, cell: B, x: 0, z: 0.1 },
  { k: 19, cell: C, x: 0.3, z: -0.1, raw: true }, { k: 20, cell: A, x: 0, z: 0.45 },
  { k: 22, cell: B, x: -0.2, z: 0.5 }, { k: 23, cell: D, x: 0.4, z: 0 }, { k: 24, cell: C, x: -0.4, z: -0.1 }, { k: 25, cell: A, x: 0, z: 0 },
];

/** Where the camera is from the moment the rain stops until the edit fills the screen. It never stops looking at one thing. */
export function follow(k: number, tall: boolean, va: number): View {
  const near = smooth(ramp(k, 6.7, OUT)), away = smooth(ramp(k, OUT, FALLS + 0.2)), down = smooth(ramp(k, FALLS, FIRST + 0.55)), over = smooth(ramp(k, FIRST + 0.2, 16)), square = smooth(ramp(k, 20.8, 23.2));
  const wide = tall ? 1.55 : 1, full = ((Math.min(H, W / va) * 0.97) / (2 * FIT)) * mix(1.14, 1, smooth(ramp(k, 23, 25.9)));
  let d = mix(mix(3.1, 1.36, near), 2.35, away) * wide;
  d = mix(d, mix(4.8, 5.4, over) * (tall ? 1.5 : 1), down);
  d *= Math.pow(full / d, square);
  const pitch = mix(mix(mix(mix(-7, 0, near), 5, away), mix(31, 55, over), down), 90, square) * (Math.PI / 180);
  const az = mix(mix(mix(7, 0, near), -19, away), -8 + 15 * smooth(ramp(k, 14, 23.5)), down) * (1 - square) * (Math.PI / 180);
  const at = [HERO[0], mix(HERO[1], POOL[1], into(ramp(k, FALLS, FIRST + 0.1), 1.7)), HERO[2]];
  const cp = Math.cos(pitch), sp = Math.sin(pitch), sa = Math.sin(az), ca = Math.cos(az);
  return { pos: [at[0] + sa * cp * d, at[1] + sp * d, at[2] + ca * cp * d], look: at as [number, number, number], up: [-sa * sp, cp, -ca * sp], fov: 0, half: mix(0.42, FIT, square), near: 0.03, shift: [0, (0.2 + 0.08 * over) * (1 - square)] };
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
    const splashes: Splash[] = [];
    LANDS.forEach((l, i) => {
      /* His own shots get the room. The water gets out of the way sooner, and quieter. */
      const quick = l.k > 21, age = (k - l.k) * (quick ? 2.1 : 1), power = i < 2 ? 1 : quick ? 0.4 : 0.7, x = POOL[0] + l.x, z = POOL[2] + l.z, first = i === 0;
      if (age >= 0) splashes.push({ x: l.x, z: l.z, age, power, cell: l.cell });
      /* The next one waits over the water with its shot in it, and lets go in time to land on the beat. */
      const from = l.k - (l.k > 22 ? 0.42 : 0.85);
      if (!first && k > from && age < 0) {
        const f = ramp(k, l.k - 0.42, l.k), top = l.k > 22 ? 0.9 : (tall ? 2.1 : 1.7) + Math.max(0, l.z) * 1.3, grow = out(ramp(k, from, from + 0.3), 2.4);
        both({ x, y: top * (1 - f * f), z, r: (l.k > 22 ? 0.13 : 0.22) * grow, cell: l.cell, long: 1 + 0.4 * f + ring(k, from, 0.12), gain: 1.05 }, 0.5);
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
    all.flush(eye);
    return { splashes, eye };
  };
  return { mesh: all, run };
});

/**
 * The rain has stopped in mid air, and every drop has a shot from his edits in
 * it. They fall. Where one lands, its shot opens across the water, plain at
 * first, and the next drop is the finished one.
 */
export function rain(kit: Kit): Scene {
  const group = new Group(), wet = storm(kit), water = pool(kit, POOL), phones = kit.models.headphones!;
  const raw = kit.letters("Raw", 1), cut = kit.letters("Edited", 1), board = new Group();
  group.add(water, board);
  board.add(raw, cut);
  /* They stand at the near edge of the picture, leaning back to face the camera. */
  board.position.set(POOL[0], 0.02, POOL[2] + H / 2 + 0.2);
  return {
    group,
    jolts: [[OUT, 0.6], ...LANDS.map((l): [number, number] => [l.k, l.raw ? 0.45 : 0.8])],
    shots: [{ k: OUT, view: (u, s, tall, va) => follow(beatOf(beat(OUT) + s), tall, va) }],
    at(t, fx, clock, tall, va) {
      const k = beatOf(t), dim = 1 - smooth(ramp(k, OUT, DARK)), square = smooth(ramp(k, 22.6, 23.6));
      /* The headphones are still behind it when the lights go out. */
      if (phones.parent !== group) group.add(phones);
      if (wet.mesh.parent !== group) group.add(wet.mesh);
      phones.visible = k < DARK;
      phones.position.y = 2.55;
      phones.rotation.y = 0;
      const { splashes } = wet.run(k, clock, tall, va);
      water.visible = k >= DARK;
      /* The doorway is nearly all light. */
      const door = smooth(ramp(k, 15.8, 16.1)) * (1 - smooth(ramp(k, 18.9, 19.3)));
      water.set(splashes, clock, square, 1 - 0.3 * door);
      board.rotation.x = -0.6;
      for (const w of [raw, cut]) w.scale.setScalar(tall ? 0.5 : 0.42);
      const n = LANDS.findLastIndex((l) => k >= l.k), l = LANDS[n], next = LANDS[n + 1];
      raw.visible = cut.visible = false;
      if (l && k < 22) flip(l.raw ? raw : cut, t - beat(l.k + 0.12), beat(next.k - 0.18) - beat(l.k + 0.12));

      const last = splashes.at(-1), done = LANDS.reduce((x, l) => (l.raw ? x : x + hit(t, l.k, 7)), 0);
      fx.water = k < DARK ? 1 : 0;
      fx.sky = 0.85 * dim;
      fx.env = 1.05 * dim + 0.02;
      fx.turn = 2.2 + (beat(OUT) - beat(3)) * 0.16;
      fx.rain = k < FALLS ? 0.012 : k < FIRST + 0.3 ? mix(0.02, 1.2, smooth(ramp(k, FALLS, FALLS + 0.3))) : 1.2 * (1 - smooth(ramp(k, FIRST + 0.3, FIRST + 0.7)));
      fx.blur = 0.35;
      fx.bloom = 0.4 - 0.24 * door;
      fx.flash = hit(t, OUT, 7) * 0.1 + done * 0.04 + into(ramp(k, 25.5, 26), 2) * 0.35;
      fx.split = hit(t, OUT, 5) * 0.8 + done * 0.5;
      fx.zoom = hit(t, OUT, 9) * 0.08 + done * 0.03;
      if (last) fx.raysAt.set(POOL[0] + last.x, 0, POOL[2] + last.z);
    },
  };
}
