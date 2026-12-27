import { Group } from "three";
import { beat, beatOf } from "../cuts";
import { hit, into, lerp3, mix, orbit, ramp, sign, smooth, speed, type Kit, type Scene } from "../kit";
import { haze } from "../world";
import { ENTER } from "./dive";

const SIZE = 13;
const MID = 2.55;

/** The middle of the right ear cup, and how far in its grille is. */
const CUP: [number, number, number] = [0, MID - 0.016 * SIZE, 0], GRILLE = 0.074 * SIZE;

/** His headphones, first seen through the dot on the i. Then the camera goes round and into one side of them. */
export function who(kit: Kit): Scene {
  const group = new Group();
  const phones = kit.models.headphones!;
  phones.scale.setScalar(SIZE);
  phones.position.y = MID;
  const edit = sign(kit, ["I edit anime"], ["I edit", "anime"]), build = sign(kit, ["I build software"], ["I build", "software"]);
  const glow = haze("#ff9a3a", 13);
  glow.position.set(0.5, 2.6, -6);
  group.add(phones, edit, build, glow);

  return {
    group,
    jolts: [[1, 0.7], [3, 0.8], [5, 0.6], [7, 1.2]],
    shots: [
      /* Seen from the room before the reel starts, straight in through the glass, and slowing down in front of them. */
      { k: 1, view: (u, s, tall) => {
        const r = 1 - smooth(ramp(s, -1.31, 1.4)), far = Math.pow(r, 1.25);
        return { pos: orbit([0, 0, 0], mix(-24, 5, far), mix(tall ? 9.6 : 9.2, 25, far), mix(1.0, 2.7, far)), look: [0, mix(2.2, 2.5, far), 0], fov: 0, half: mix(tall ? 0.62 : 0.44, 0.4, far), roll: Math.sin(r * Math.PI) * 0.05, shift: [0, 0.2 * smooth(ramp(s, 0.2, 1.4))] };
      } },
      { k: 3, join: { how: "move", pre: 0.5, post: 0.75 }, view: (u, s, tall) => { const r = speed(u, 0.4); return { pos: orbit([0, 0, 0], mix(-22, 9, r), mix(9.2, 7.9, r), mix(0.85, 1.5, r)), look: [0, tall ? 1.9 : 2.5, -0.5], fov: tall ? 33 : 36, roll: mix(0.03, 0, r) }; } },
      /* In between the two cups, round to face one of them, and into it as far as the grille. */
      { k: 7, join: { how: "move", pre: 0.5, post: 0.7 }, view: (u, s, tall) => {
        const k = beatOf(beat(7) + s), e = mix(ramp(k, 6.6, ENTER), into(ramp(k, 6.6, ENTER), 2.2), 0.6), far = tall ? 7.6 : 6.6;
        const a: [number, number, number] = [-1.7, 2.75, far], b: [number, number, number] = [-0.62, CUP[1] + 0.02, -0.12], c: [number, number, number] = [GRILLE - 0.05, CUP[1], 0];
        return { pos: lerp3(lerp3(a, b, e), lerp3(b, c, e), e), look: lerp3([0.1, 2.5, 0], [GRILLE + 0.6, CUP[1], 0], smooth(ramp(e, 0.05, 0.62))), fov: 0, half: mix(tall ? 0.62 : 0.46, 0.62, e), roll: -0.3 * Math.sin(ramp(e, 0, 0.8) * Math.PI), near: 0.02, shift: [0, 0.2 * (1 - smooth(ramp(e, 0.2, 0.7)))] };
      } },
    ],
    at(t, fx, now, tall) {
      const k = beatOf(t), close = smooth(ramp(k, 7, 8.3));
      phones.position.y = MID + (Math.sin(now * 0.9) * 0.025 + 0.2 * smooth(ramp(k, 2, 3))) * (1 - smooth(ramp(k, 6.4, 7.2)));
      phones.rotation.y = t < beat(3) ? 0.5 * (1 - smooth(ramp(t, 0, beat(3)))) : 0.12 * Math.sin((t - beat(3)) * 0.8) * (1 - smooth(ramp(k, 6.3, 7)));
      edit.stand([0, 0, tall ? 1.7 : -2.4], tall ? [1.9, 2.4] : [8.4], tall);
      build.stand([0, 0, tall ? 1.7 : -2.4], tall ? [2, 2.7] : [9.4], tall);
      edit.show(t - beat(3), beat(5) - beat(3) - 0.24, 0.028);
      build.show(t - beat(5), beat(7) - beat(5) - 0.2, 0.024);
      fx.rain = 1 - 0.7 * close;
      fx.blur = k < 1.6 ? 1 : 0.45;
      fx.bloom = mix(0.5, 0.36, close);
      fx.turn = k < 3 ? mix(0.6, 2.2, smooth(ramp(t, 0, beat(3)))) : 2.2 + (t - beat(3)) * 0.16;
      fx.env = 1.05 + 0.5 * hit(t, 7, 2) + 0.9 * (1 - ramp(k, 1, 3));
      fx.sky = mix(0.5, 0.85, ramp(k, 1, 3)) * (1 - 0.6 * close);
      /* It is dark in there. */
      fx.dark = into(ramp(k, 8.05, ENTER), 1.4);
      fx.flash = hit(t, 1, 12) * 0.14 + hit(t, 3, 16) * 0.2 + hit(t, 7, 14) * 0.3;
      fx.split = hit(t, 1, 5) * 0.9 + hit(t, 3, 5) + hit(t, 5, 6) * 0.7 + hit(t, 7, 5) * 0.8;
      fx.zoom = hit(t, 1, 7) * 0.1 + hit(t, 3, 9) * 0.12;
      fx.rays = (hit(t, 5, 2.2) + hit(t, 3, 2.2)) * 0.5 + hit(t, 7, 2) * 0.3;
      fx.raysAt.set(0, 1.6, -3);
      fx.rings.push({ x: 0, z: 1.5, age: t - beat(1), power: 2 }, { x: 0, z: -2.6, age: t - beat(3), power: 0.8 }, { x: 0, z: -2.6, age: t - beat(5), power: 0.8 });
      (glow.material.uniforms.uP as { value: number }).value = 0.1 + 0.1 * smooth(ramp(t, beat(3), beat(4)));
    },
  };
}
