import { Group, Vector3, type Vector2 } from "three";
import { beat, beatOf } from "../cuts";
import { back, hit, into, mix, once, out, ramp, smooth, type Kit, type Scene, type View } from "../kit";
import { haze } from "../world";
import { drops } from "./drops";
import { PLAYING, POSTS, post, type Cell } from "./footage";
import { FIT } from "./gallop";
import { hold } from "./hold";
import { FRONT, SCREEN, TILE, TILES, iphone, opened, tileAt } from "./iphone";

/** The rain stops on this beat, the city goes out on the next one, and then the big drop falls. */
export const STOPS = 7, OUT = 9;
const DARK = 9.7, FALLS = 12.35, LANDS = 13;
/** The drop on the centre line. */
const HERO: [number, number, number] = [0, 2.3, 4.6], BIG = 0.34;

/** The phone comes up out of the water where the big drop went in. This is where its middle ends up, and how tall it is. */
const PHONE: [number, number, number] = [0, 1.55, 4.6], TALL = 2.5, UPRIGHT = 14.3;
/** The posts land on the profile between these. */
const POSTED = [14, 15];
/** Two of them get opened. Each is touched, fills the screen on a beat, and lets go again. The second one never does, because the crowd takes it from there. */
const VISITS = [{ post: 0, touch: 16, full: 17, leave: 21.35, home: 22.5 }, { post: 1, touch: 23, full: 24, leave: 99, home: 100 }];
/** While the profile is up and nothing is happening to it, the phone can be picked up. */
const FREE = [[14.95, VISITS[0].touch], [22.3, VISITS[1].touch]];
export const loose = (k: number) => FREE.some(([a, b]) => k >= a && k <= b + 0.02);
const visit = (k: number) => VISITS.findLast((v) => k >= v.touch - 0.01);
/** How far open it is, from a post on the profile to the whole screen. */
const open = (k: number) => { const v = visit(k); if (!v) return 0; const u = ramp(k, v.touch + 0.1, v.full); return smooth(Math.pow(u, 1.25)) * (1 - smooth(ramp(k, v.leave, v.home - 0.1))); };
/** The edit on its side, as big as the phone can show it. */
const EDIT = { w: (SCREEN.w * TALL * 16) / 9, h: SCREEN.w * TALL };
/** Whether the edit can fill the screen. On anything narrower than a laptop that would cut its sides off, so there all of its width shows, with the phone round it. */
export const fills = (va: number) => smooth(ramp(va, 1.34, 1.55));
/** How far off to stand for that. The crowd starts from the same place. */
export const filled = (w: number, h: number, va: number) => mix((w / va) * 1.02, Math.min(h, w / va) * 0.985, fills(va)) / (2 * FIT);

/** Where the camera is round the phone: how far to the side and how high in degrees, how far off, and how high up it looks. */
type Key = { k: number; az: number; el: number; d: number; y: number; half: number; shift: number; stop?: boolean };
const keys = (tall: boolean, va: number): Key[] => {
  const half = tall ? 0.52 : 0.42, full = filled(EDIT.w, EDIT.h, va), y = PHONE[1];
  const see = (k: number, az: number, el: number, d: number, at: number): Key => ({ k, az, el, d, y: at, half, shift: 0.2 }), fill = (k: number): Key => ({ k, az: 0, el: 0, d: full, y, half: FIT, shift: 0, stop: true });
  return [
    { ...see(FALLS, -19, 5, 2.35 * (tall ? 1.55 : 1), HERO[1]), half: 0.42 }, see(13.3, -27, 7, tall ? 4.9 : 4.7, 1.2), see(14.3, -23, 2, tall ? 4.7 : 4.5, 1.5), see(15.4, 14, -4, tall ? 3.9 : 3.5, 1.56), see(16.1, 17, -2, tall ? 3.7 : 3.2, 1.5),
    fill(17), fill(VISITS[0].leave), see(22.5, -15, 2, tall ? 3.8 : 3.35, 1.52), see(23.1, -17, 1, tall ? 3.6 : 3.15, 1.5), fill(24), fill(40),
  ];
};
/** One smooth line through all of them. It only comes to rest where the edit fills the screen. */
function glide(list: Key[], k: number) {
  const i = Math.min(list.length - 2, Math.max(0, list.findLastIndex((x) => k >= x.k))), a = list[i], b = list[i + 1], n = b.k - a.k, u = ramp(k, a.k, b.k);
  const at = (f: (x: Key) => number) => {
    const slope = (j: number) => { const p = list[j - 1], q = list[j], r = list[j + 1]; return !p || !r || q.stop ? 0 : (f(r) - f(p)) / (r.k - p.k); };
    const u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * f(a) + (u3 - 2 * u2 + u) * n * slope(i) + (3 * u2 - 2 * u3) * f(b) + (u3 - u2) * n * slope(i + 1);
  };
  return { az: at((x) => x.az), el: at((x) => x.el), d: Math.exp(at((x) => Math.log(x.d))), y: at((x) => x.y), half: at((x) => x.half), shift: at((x) => x.shift) };
}

/** Where the camera is from the moment the rain stops until the crowd takes over. It never stops looking at one thing. */
export function follow(k: number, tall: boolean, va: number): View {
  if (k >= FALLS) {
    const g = glide(keys(tall, va), k), az = (g.az * Math.PI) / 180, el = (g.el * Math.PI) / 180, z = PHONE[2] + FRONT * TALL * smooth(ramp(k, FALLS, 14));
    return { pos: [Math.sin(az) * Math.cos(el) * g.d, g.y + Math.sin(el) * g.d, z + Math.cos(az) * Math.cos(el) * g.d], look: [0, g.y, z], fov: 0, half: g.half, near: 0.03, shift: [0, g.shift] };
  }
  const near = smooth(ramp(k, 6.7, OUT)), away = smooth(ramp(k, OUT, FALLS)), wide = tall ? 1.55 : 1;
  const d = mix(mix(3.1, 1.36, near), 2.35, away) * wide, pitch = mix(mix(-7, 0, near), 5, away) * (Math.PI / 180), az = mix(mix(7, 0, near), -19, away) * (Math.PI / 180);
  const cp = Math.cos(pitch), sp = Math.sin(pitch), sa = Math.sin(az), ca = Math.cos(az);
  return { pos: [HERO[0] + sa * cp * d, HERO[1] + sp * d, HERO[2] + ca * cp * d], look: HERO, up: [-sa * sp, cp, -ca * sp], fov: 0, half: 0.42, near: 0.03, shift: [0, 0.2] };
}

/** All the drops there are, each with one of his posts in it. The part before this one needs them too, for the moment they stop. */
export const storm = (kit: Kit) => once(kit, "storm", () => {
  const all = drops(kit, kit.small ? 240 : 420), eye = new Vector3(), to = new Vector3(), way = new Vector3();
  let s = 5;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  /** Where it hangs, when it gets to the phone, and where on the screen. The first few have a place of their own on the profile. */
  type Hang = { x: number; y: number; z: number; r: number; cell: Cell; far: number; late: number; lands: number; u: number; v: number; turn: number };
  const cloud: Hang[] = [];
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
    if (!free(x, y, z, size)) continue;
    const n = cloud.length;
    cloud.push({ x, y, z, r: size, cell: post(n % POSTS), far: Math.hypot(x - HERO[0], y - HERO[1], z - HERO[2]), late: r(), lands: n < TILES ? mix(POSTED[0], POSTED[1], n / (TILES - 1)) : z < 1.5 && r() < 0.4 ? 99 : 13.75 + r() * 1.5, u: (r() - 0.5) * 0.8, v: -0.42 + r() * 0.5, turn: (r() < 0.5 ? -1 : 1) * (0.5 + r()) });
  }
  /** Still ringing from the last thing that happened to it. */
  const ring = (k: number, since: number, power: number) => (k < since ? 0 : power * Math.exp(-(k - since) * 3.2) * Math.cos((k - since) * 13));

  /** `spot` turns a place on the phone into one in the world. */
  const run = (k: number, clock: number, tall: boolean, va: number, spot?: (p: Vector3) => Vector3) => {
    const v = follow(k, tall, va), u = all.material.uniforms, came = ramp(k, STOPS - 0.2, STOPS + 0.45), above = 5 * Math.pow(1 - came, 2.2), smear = 1 + 2.6 * Math.pow(1 - came, 1.5);
    eye.set(...v.pos);
    u.uFocus.value = eye.distanceTo(way.set(...v.look));
    u.uSoft.value = mix(mix(0.06, 0.02, smooth(ramp(k, FALLS, LANDS))), 0.16, smooth(ramp(k, 14, 15.5)));
    u.uAmber.value = mix(1, 0.1, ramp(k, OUT, OUT + 0.6));
    u.uLit.value = mix(0.8, 0.55, ramp(k, LANDS, 14));
    /* The water only shows them once the city is off it. */
    if (k > DARK) all.layers.enable(0); else all.layers.disable(0);
    const seen = ramp(k, STOPS - 0.2, STOPS - 0.05);
    /** On 9 the shots come on, from the big one outwards. */
    const on = (far: number) => ramp(k, OUT + far * 0.13, OUT + far * 0.13 + 0.12), spark = (far: number) => 1 + 0.5 * Math.exp(-Math.max(0, k - OUT - far * 0.13) * 5) * (k >= OUT + far * 0.13 ? 1 : 0);
    if (k < LANDS) {
      const f = ramp(k, FALLS, LANDS), pulse = k < OUT || k > FALLS ? 0 : ring(k - Math.floor(k), 0, 0.05);
      all.put({ x: HERO[0], y: HERO[1] * (1 - f * f) + above, z: HERO[2], r: BIG, cell: PLAYING, shot: on(0), gain: spark(0), seen, long: Math.max(smear, 1 + 0.35 * f) + ring(k, STOPS + 0.4, 0.14) + pulse + ring(k, FALLS, 0.05) });
    } else if (k < LANDS + 1.4) {
      /* What it throws up. */
      let q = 91;
      const p = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
      const n = kit.small ? 18 : 36, age = (k - LANDS) * 1.1;
      for (let j = 0; j < n; j++) {
        const turn = ((j + p() * 0.7) / n) * Math.PI * 2, out2 = 0.5 + p() * 1.1, up = 1.7 + p() * 2.3, start = 0.16 + p() * 0.1, size = 0.014 + 0.04 * Math.pow(p(), 2), y = up * age - 2.1 * age * age;
        if (y > 0) all.put({ x: HERO[0] + Math.cos(turn) * (start + out2 * age), y, z: HERO[2] + Math.sin(turn) * (start + out2 * age), r: size, cell: post(j % POSTS), gain: 1.3 });
      }
    }
    for (const [i, c] of cloud.entries()) {
      const leaves = Math.max(FALLS + 0.1, c.lands - 0.95 - c.late * 0.45), u = ramp(k, leaves, c.lands);
      if (u >= 1) continue;
      let x = c.x, y = c.y + above * (0.7 + c.late * 0.6) + Math.sin(clock * 0.7 + c.late * 40) * 0.012, z = c.z, size = c.r;
      if (u > 0 && spot) {
        /* It lets go, swings round to the front of the phone, and goes in. */
        const e = Math.pow(u, 2.1) * (1.6 - 0.6 * u), b = Math.sin(Math.PI * Math.min(1, e)) ;
        spot(i < TILES ? tileAt(i, to) : to.set(c.u * SCREEN.w, c.v * SCREEN.h, FRONT));
        way.set(to.x - x, 0, to.z - z).normalize();
        x = mix(x, to.x, e) - way.z * b * 0.9 * c.turn;
        y = mix(y, to.y, e) + b * 0.35;
        z = mix(z, to.z, e) + way.x * b * 0.9 * c.turn + b * (c.z < PHONE[2] ? 1.1 : 0.2);
        size = mix(size, i < TILES ? TILE.w * TALL * 0.5 : 0.035, into(u, 3));
      }
      all.put({ x, y, z, r: size, cell: c.cell, shot: on(c.far), gain: mix(0.92, 0.8, on(c.far)) * spark(c.far) * (c.lands > 20 ? mix(1, 0.3, smooth(ramp(k, LANDS, 15))) * (1 - smooth(ramp(open(k), 0.5, 0.95))) : 1), seen, long: Math.max(smear, 1 + 0.5 * Math.sin(Math.PI * u) * u) + ring(k, STOPS + 0.4, 0.1) });
    }
    all.flush(eye);
  };
  return { mesh: all, run };
});

/**
 * The rain has stopped in mid air, and every drop has one of his edits in it.
 * The big one falls, a phone comes up where it went in, and the rest fly into
 * it and turn into the posts on his profile. Two of them get opened. Each time
 * the phone goes over on its side and the edit fills the screen.
 */
export function rain(kit: Kit): Scene {
  const group = new Group(), wet = storm(kit), phones = kit.models.headphones!, phone = iphone(kit), stand = new Group(), card = opened(kit), grip = once(kit, "grip", () => hold(phone)), ask = phone.ui.uAsk.value as Vector2, p = new Vector3(), way = new Vector3();
  phone.scale.setScalar(TALL);
  stand.add(phone, card);
  /* A warm light in the air behind it. */
  const glow = haze("#ff9a3c", 9);
  group.add(stand, glow);
  const spot = (v: Vector3) => phone.localToWorld(v);
  return {
    group,
    jolts: [[OUT, 0.6], [LANDS, 0.8], ...VISITS.map((v): [number, number] => [v.full, 0.5])],
    shots: [{ k: OUT, view: (u, s, tall, va) => follow(beatOf(beat(OUT) + s), tall, va) }],
    at(t, fx, clock, tall, va) {
      const k = beatOf(t), dim = 1 - smooth(ramp(k, OUT, DARK));
      /* The headphones are still behind it when the lights go out. */
      if (phones.parent !== group) group.add(phones);
      if (wet.mesh.parent !== group) group.add(wet.mesh);
      phones.visible = k < DARK;
      phones.position.y = 2.55;
      phones.rotation.y = 0;

      const e = open(k), v = visit(k), rises = ramp(k, LANDS + 0.05, UPRIGHT), calm = ramp(k, 14, 15.5) * (1 - e);
      stand.visible = k > LANDS;
      stand.position.set(PHONE[0], mix(-TALL * 0.62, PHONE[1], back(rises, 0.7)) + Math.sin(clock * 0.9) * 0.02 * calm, PHONE[2]);
      /* It turns round as it comes up, so you see its back first. */
      stand.rotation.set(0, -Math.PI * 1.35 * (1 - out(ramp(k, LANDS + 0.05, UPRIGHT + 0.25), 2.3)) + Math.sin(clock * 0.6) * 0.03 * calm, 0);
      phone.rotation.z = (Math.PI / 2) * e;
      stand.rotation.y += grip.yaw * (1 - e);
      stand.rotation.x = grip.tip * (1 - e);

      const ui = phone.ui;
      ui.uTop.value = smooth(ramp(k, 13.75, 14.5));
      ui.uDim.value = smooth(ramp(e, 0.05, 0.6));
      (ui.uPost.value as Vector3[]).forEach((o, i) => { const at = mix(POSTED[0], POSTED[1], i / (TILES - 1)); o.set(k < at ? 0 : back(ramp(k, at, at + 0.32), 1.5) * 0.45 + 0.55, k < at ? 0 : Math.exp(-(k - at) * 6), 0); });
      const s = v ? t - beat(v.touch) : -1;
      phone.tap(v?.post ?? 0, s >= 0 && s < 1 ? s : -1);
      if (grip.mark) (ui.uTap.value as Vector3).set(...grip.mark);
      for (const i of [0, 1]) { const to = !grip.asks ? 0 : grip.hot === i ? 1.9 : 0.62 + 0.3 * Math.sin(clock * 3.4 - i * 0.9), x = i ? "y" : "x"; ask[x] += (to - ask[x]) * 0.16; }

      card.visible = !!v && e > 0;
      if (v && card.visible) {
        tileAt(v.post, p).multiplyScalar(TALL);
        card.position.set(mix(p.x, 0, e), mix(p.y, 0, e), FRONT * TALL + 0.006 + Math.sin(Math.PI * e) * 0.3);
        card.show(v.post, mix(TILE.w * TALL, EDIT.w, e), mix(TILE.h * TALL, EDIT.h, e), smooth(ramp(e, 0.08, 0.4)));
      }
      const here = follow(k, tall, va);
      way.set(PHONE[0] - here.pos[0], 0, PHONE[2] - here.pos[2]).normalize();
      glow.position.set(PHONE[0], PHONE[1] + 0.3, PHONE[2]).addScaledVector(way, 3);
      glow.rotation.y = Math.atan2(-way.x, -way.z);
      glow.material.uniforms.uP.value = 0.05 * smooth(ramp(k, LANDS, 14.5)) * (1 - smooth(ramp(e, 0.5, 0.9)));
      const full = smooth(ramp(e, 0.9, 1)), alone = full * fills(va) === 1, land = VISITS.reduce((x, o) => x + hit(t, o.full, 7), 0);
      /* With the edit over the whole screen, nothing behind it needs drawing. */
      phone.visible = wet.mesh.visible = !alone;
      glow.visible = glow.material.uniforms.uP.value > 0;
      if (!alone) wet.run(k, clock, tall, va, spot);
      fx.water = alone ? 0 : 1;
      fx.sky = 0.85 * dim;
      fx.env = mix(0.85, 1.05, dim);
      fx.turn = 2.2 + (Math.min(t, beat(15)) - beat(3)) * 0.16;
      /* The little beads let go along with the big drop, and that is the last of the rain. */
      fx.rain = k < FALLS ? 0.012 : 0.05 + 1.1 * into(ramp(k, FALLS, LANDS), 1.6);
      fx.wet = 1 - smooth(ramp(k, LANDS, 13.8));
      fx.tint = mix(0.04, 1, dim);
      fx.swell = mix(0.45, 1, dim);
      fx.clean = full * fills(va);
      fx.blur = mix(0.4, 0.3, full);
      fx.bloom = mix(0.36, 0.03, full);
      fx.flash = hit(t, OUT, 7) * 0.1 + hit(t, LANDS, 7) * 0.05 + land * 0.07;
      fx.split = (hit(t, OUT, 5) * 0.8 + hit(t, LANDS, 6) * 0.4) * (1 - full);
      fx.zoom = hit(t, OUT, 9) * 0.08;
      fx.rings.push({ x: HERO[0], z: HERO[2], age: t - beat(LANDS), power: 0.8 }, { x: HERO[0], z: HERO[2], age: t - beat(LANDS + 0.4), power: 0.5 }, { x: HERO[0], z: HERO[2], age: t - beat(LANDS + 0.9), power: 0.35 });
    },
  };
}
