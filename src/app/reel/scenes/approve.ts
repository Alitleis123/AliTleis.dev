import { Color, Group, MeshStandardMaterial, Vector3, type Mesh, type Texture } from "three";
import { beat, beatOf } from "../cuts";
import { back, find, fit, hit, into, mix, orbit, ramp, rise, smooth, type Kit, type Scene, type View } from "../kit";
import { haze } from "../world";
import { DESK, ROOM, office } from "./bots";
import { BUTTON, block, legend, plate, task } from "./chat";
import { upright } from "./screens";

export const SIZE = 37;
/** How bright the word on it is after it has been pressed. */
export const LIT = 1.1;
/** Where the key sits once it is one key on a board. The water covers everything under the cap. */
export const REST = 0.2;

/** Straight up from the key, and still going when the next chapter starts. `at` is the key. */
export function above(k: number, at: [number, number, number], tall: boolean): View {
  const r = (tall ? 6.4 : 5) * Math.exp((k - 67.5) * 0.23), lean = 0.3;
  return { pos: [at[0], 1 + r * Math.cos(lean), at[2] + r * Math.sin(lean)], look: [at[0], 1, at[2]], fov: 0, half: tall ? 0.52 : 0.4, shift: [0, tall ? 0.2 : 0.24] };
}

const CW = 3.5, CH = CW * 0.35, THICK = 0.1;
/** How far out in front the key comes. */
const KZ = 1.5;
/** Where Otto's own desk is. The key needs the space in front of it. */
const OTTO = -1.9;

/** The beat the camera goes through the glass of the iPad on. The chapter before ends there. */
export const SWITCH = 56.12;
/** Down through the glass and between the desks, until you are sat across from him. The floor is at 0 and the glass is `ROOM.h` up. */
export function down(k: number, tall: boolean, va: number): View {
  const e = smooth(ramp(k, 54.2, 57.5)), low = tall ? 3.4 : 2.9, from = ROOM.h + Math.max(ROOM.d / 0.62, (ROOM.w * 1.12) / va) / 0.84, y = low * Math.pow(from / low, 1 - e), end = tall ? 11.4 : 9.6;
  const z = mix(mix(17, 2.6, smooth(ramp(k, 54.2, 55.9))), end, smooth(ramp(k, 55.75, 57.6)));
  return { pos: [0, y, z], look: [0, mix(ROOM.h, tall ? 2.6 : 2.35, smooth(ramp(k, 54.6, 56.6))), mix(0, -1, e)], fov: 0, half: mix(tall ? 0.52 : 0.42, tall ? 0.6 : 0.42, e), near: 0.1, shift: [0, 0.2] };
}

/** An office full of bots. Two of them have your job, and one of them stops to ask. Everything waits until the key goes down. */
export function approve(kit: Kit): Scene {
  const group = new Group(), bots = office(kit), key = kit.models.key!;
  key.scale.setScalar(SIZE);
  const parts: { mesh: Mesh; home: Vector3; way: Vector3 }[] = [];
  key.traverse((o) => {
    const way = o.userData.explode as number[] | undefined;
    if (way) parts.push({ mesh: o as Mesh, home: o.position.clone(), way: new Vector3(...way) });
  });
  const top = upright(find(key, "cap_top") as Mesh);
  const ink = new MeshStandardMaterial({ color: "#0c0c0e", roughness: 0.38, metalness: 0.05, emissive: new Color("#ffb14a"), emissiveMap: legend(), emissiveIntensity: 0.5 });
  top.material = ink;

  /* What each of the two is doing, over their heads. */
  const card = (one: Texture, other = one) => {
    const g = new Group(), face = plate(CW, CH, one, other);
    face.position.z = THICK / 2 + 0.016;
    g.add(block(CW - 0.07, CH - 0.07, 0.16, THICK, "#1b2a28"), face);
    return Object.assign(g, { face });
  };
  const { bots: faces } = kit.textures;
  const left = card(task(faces, 0, "Marlow", "Checking backups", "On all three machines")), right = card(task(faces, 1, "Otto", "Clearing old files", "On the media box"), task(faces, 2, "Otto", "Delete old files?", "This can't be undone.", true));
  const work = kit.letters("Bots work", 1), yes = kit.letters("You approve", 1), glow = haze("#1fae90", 34);
  glow.position.set(0, 5, -34);
  group.add(key, left, right, work, yes, glow);

  return {
    group,
    jolts: [[61, 0.6], [65, 2]],
    shots: [
      { k: SWITCH, view: (u, s, tall, va) => { const k = beatOf(beat(SWITCH) + s), v = down(k, tall, va), pair = tall ? 0 : -DESK.x * 0.49 * smooth(ramp(k, 57.3, 58.7)); return { ...v, pos: [pair + (tall ? 0 : 0.5) * ramp(k, 57.3, 61), v.pos[1], v.pos[2] - 0.3 * ramp(k, 57.6, 61)], look: [pair, v.look[1], v.look[2]] }; } },
      /* One of them stops. In on him, and nothing else moves. */
      { k: 61, join: { how: "move", pre: 0.2, post: 1.5 }, view: (u, s, tall) => { const r = smooth(u); return { pos: orbit([0, 0, 0], mix(-7, 6, r), mix(8.2, 7.4, r), mix(3.0, 3.25, r)), look: [0, tall ? 2.2 : 2.0, 0], fov: 0, half: tall ? 0.62 : 0.42, shift: [0, 0.2] }; } },
      { k: 65, join: { how: "move", pre: 0.05, post: 0.8 }, view: (u, s, tall) => ({ pos: [mix(0.4, -0.25, u), 3.5, mix(7.9, 8.3, u)], look: [0, 1.05, 0.4], fov: 0, half: tall ? 0.62 : 0.4, shift: [0, 0.2] }) },
      /* Over the top of the key. The next chapter starts from here. */
      { k: 67, join: { how: "move", pre: 0.5, post: 1.3 }, view: (u, s, tall) => above(67 + 2 * u, [0, 0, KZ], tall) },
    ],
    at(t, fx, now, tall) {
      const k = beatOf(t), s = t - beat(65), w = t - beat(61), waiting = w >= 0 && s < 0, end = into(ramp(k, 65.9, 67.3), 2.2), clear = smooth(ramp(k, 61, 62));
      if (bots.parent !== group) group.add(bots);
      bots.userData.inside.visible = false;
      /* It all goes down into the dark once it has its answer, and the key is what is left. */
      bots.position.set(0, -7 * end, OTTO * clear);
      bots.visible = k < 67.4;
      const { light } = bots;
      light.uSize.value = 1;
      light.uFade.value = 1 - smooth(ramp(k, 66, 67.2));
      light.uKeyAt.value.set(0, 1.7, KZ - 0.3);
      light.uAmber.value = smooth(ramp(k, 61.8, 62.8)) * (s < 0 ? 0.55 : 0.55 + 1.6 * Math.exp(-s * 2.4));
      if (bots.visible) bots.run(k, t, now);

      const flip = (m: typeof left, x: number, y: number, z: number, late: number) => {
        const up = back(ramp(k, 57.7 + late, 58.35 + late), 1.3);
        m.visible = k > 57.7 + late && end < 1;
        m.position.set(x, y + Math.sin(now * 0.8 + x) * 0.03 - (1 - up) * 0.9, z);
        m.scale.setScalar(Math.max(1e-3, up) * (tall ? mix(0.72, 0.86, clear) : 1));
        m.rotation.set(0, 0, 0);
      };
      flip(left, tall ? -1.5 : -DESK.x * 0.98, 4.2, OTTO * clear - 0.6, 0);
      flip(right, tall ? mix(1.5, 0, clear) : 0, mix(4.2, tall ? 4.9 : 4.05, clear), OTTO * clear - 0.5, 0.2);
      /* Marlow has done his, so he is out of the way. */
      left.position.y += 7 * into(ramp(k, 61, 61.9), 1.8);
      left.visible &&= k < 61.9;
      right.position.y += 7 * into(ramp(k, 65, 65.7), 1.6);
      right.visible &&= k < 65.7;
      const run = Math.max(0, t - beat(58)) * 0.62, pause = beat(61) - beat(58), ran = w < 0 ? run : pause * 0.62 + Math.max(0, s) * 0.62, two = right.face.material.uniforms;
      left.face.material.uniforms.uRun.value = ran;
      two.uRun.value = ran + 0.4;
      two.uWait.value = waiting ? 1 : 0;
      two.uGain.value = waiting ? 1.05 + 0.15 * Math.sin(now * 3) + hit(t, 61, 5) * 0.8 : 1 + (s >= 0 ? Math.exp(-s * 3) : 0);

      /* The button on his card comes off it as a real key. The press slams it together, and it stays to become one key on a board. */
      const come = smooth(ramp(k, 61.75, 63.1)), rest = smooth(ramp(t, beat(66.2), beat(68)));
      const apart = s < 0 ? come * (0.11 + Math.sin(now * 0.7) * 0.006) - into(ramp(s, -0.16, 0), 2) * 0.11 : 0;
      const press = s < 0 ? 0 : Math.exp(-s * 5) * Math.cos(s * 11) * 0.0052;
      parts.forEach((p) => {
        p.mesh.position.copy(p.home).addScaledVector(p.way, apart);
        if (p.mesh.name === "cap" || p.mesh.name === "cap_top" || p.mesh.name === "stem") p.mesh.position.y -= Math.max(0, press);
      });
      const small = (BUTTON.w / 1200) * CW * right.scale.x / (0.06 * SIZE), size = mix(small, 1, come);
      key.visible = k > 61.7;
      key.position.set(
        mix(right.position.x + (BUTTON.x / 1200 - 0.5) * CW * right.scale.x, 0, come),
        mix(mix(right.position.y + (0.5 - BUTTON.y / 420) * CH * right.scale.y, 0.85, come) + Math.sin(come * Math.PI) * 0.35 + Math.sin(now * 0.8) * 0.015 * come * (1 - rest) - (s > 0 ? Math.exp(-s * 6) * 0.12 : 0), REST, rest),
        mix(right.position.z + 0.1 - 0.0223 * SIZE * size, KZ, come));
      key.rotation.set(mix(Math.PI / 2, 0.62, come) * (1 - smooth(ramp(s, 0, 0.4)) * 0.7) * (1 - rest), 0, 0);
      key.scale.setScalar(SIZE * size);
      ink.emissiveIntensity = s < 0 ? mix(1.8, 0.6 + 0.3 * Math.sin(now * 3), come) : LIT + 2.5 * Math.exp(-s * 4);

      fit(work, tall ? 3.4 : 3.9);
      fit(yes, tall ? 2.7 : 3.4);
      work.position.set(tall ? 0 : -DESK.x * 0.49, 0.05, tall ? 2.6 : 2.1);
      yes.position.set(0, 0.05, 3.5);
      rise(work, t - beat(58.7), beat(60.9) - beat(58.7), 0.025);
      rise(yes, s - 0.2, beat(66.9) - beat(65) - 0.2, 0.025);
      /* A polished floor, which is the river again by the time there is only a key on it. */
      const river = smooth(ramp(k, 66, 67.6)), still = ramp(w, 0, 0.12) * (1 - ramp(s, -0.02, 0.05));
      fx.rain = mix(0, 1.1, river);
      fx.swell = mix(mix(0.22, 0.12, still), 1, river) + (s > 0 ? Math.exp(-s * 2) * 0.6 : 0);
      fx.gloss = smooth(ramp(k, SWITCH, 57.4));
      fx.env = mix(0.62, 1.1, river);
      fx.sky = mix(0, 0.72, river);
      fx.bloom = 0.34;
      /* The way up from the key keeps its long smear. */
      fx.blur = mix(0.35, 1, ramp(k, 66.4, 66.7));
      fx.flash = hit(t, 61, 12) * 0.08 + hit(t, 65, 15) * 0.42;
      fx.split = hit(t, 61, 5) * 0.4 + hit(t, 65, 6) * 1.1;
      fx.zoom = hit(t, 65, 9) * 0.14;
      fx.rays = hit(t, 65, 2.4) * 0.45;
      fx.raysAt.set(0, 1, KZ);
      fx.turn = 0.2 + (t - beat(57)) * 0.13;
      fx.rings.push({ x: 0, z: KZ, age: s, power: 2.4 }, { x: 0, z: KZ, age: s - 0.3, power: 1.5 });
      glow.material.uniforms.uP.value = 0.05 * (1 - end);
    },
  };
}
