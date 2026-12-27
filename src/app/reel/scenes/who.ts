import { Group, Vector3, type Mesh } from "three";
import { beat } from "../cuts";
import { hit, mix, orbit, out, ramp, sign, smooth, speed, type Kit, type Scene } from "../kit";
import { haze } from "../world";
import { H, W, frame } from "./edits";
import { drops } from "./footage";
import { FIT } from "./gallop";

const SIZE = 13;
const MID = 2.55;

/** Where the drops come together, in front of the headphones. */
const WALL: [number, number, number] = [0, 2.6, 2.3];

/** His headphones, first seen through the dot on the i. They come apart, the rain stops around them, and the next beat turns the drops into the first shot of his edit. */
export function who(kit: Kit): Scene {
  const group = new Group();
  const phones = kit.models.headphones!;
  phones.scale.setScalar(SIZE);
  phones.position.y = MID;
  const parts: { mesh: Mesh; home: Vector3; way: Vector3 }[] = [];
  phones.traverse((o) => {
    const way = o.userData.explode as number[] | undefined;
    if (way) parts.push({ mesh: o as Mesh, home: o.position.clone(), way: new Vector3(way[0], way[1] > 0 ? way[1] * 0.42 : way[1], way[2]) });
  });
  const edit = sign(kit, ["I edit anime"], ["I edit", "anime"]), build = sign(kit, ["I build software"], ["I build", "software"]);
  const glow = haze("#ff9a3a", 13);
  glow.position.set(0.5, 2.6, -6);
  group.add(phones, edit, build, glow);

  const rain = drops(kit, W, H, kit.small);
  rain.position.set(...WALL);
  group.add(rain);
  const open = (s: number) => (s < 0 ? 0 : out(s / 0.5, 4) * 1.12 + s * 0.17);
  return {
    group,
    jolts: [[1, 0.7], [3, 0.8], [5, 0.6], [7, 1.2]],
    shots: [
      /* Seen from the room before the reel starts, straight in through the glass, and slowing down in front of them. */
      { k: 1, view: (u, s, tall) => {
        const r = 1 - smooth(ramp(s, -1.31, 1.4)), far = Math.pow(r, 1.25);
        return { pos: orbit([0, 0, 0], mix(-24, 5, far), mix(tall ? 9.6 : 9.2, 25, far), mix(1.0, 2.7, far)), look: [0, mix(2.2, 2.5, far), 0], fov: 0, half: mix(tall ? 0.62 : 0.44, 0.4, far), roll: Math.sin(r * Math.PI) * 0.05, shift: [0, 0.3 * smooth(ramp(s, 0.2, 1.4))] };
      } },
      { k: 3, join: { how: "move", pre: 0.5, post: 0.75 }, view: (u, s, tall) => { const r = speed(u, 0.4); return { pos: orbit([0, 0, 0], mix(-22, 9, r), mix(9.2, 7.9, r), mix(0.85, 1.5, r)), look: [0, tall ? 1.9 : 2.5, -0.5], fov: tall ? 33 : 36, roll: mix(0.03, 0, r) }; } },
      { k: 7, join: { how: "move", pre: 0.2, post: 0.4 }, view: (u) => { const r = out(u, 2.2); return { pos: orbit([0, 0, 0], mix(4, -14, r), mix(7.8, 6.6, r), mix(1.7, 2.8, r)), look: [0, 2.75, 0], fov: 34, roll: mix(0, 0.03, r) }; } },
      /* Straight back, to give the drops room. The next chapter starts on the picture they make. */
      { k: 7.9, join: { how: "move", pre: 0.35, post: 0.75 }, view: (u, s, tall, va) => {
        const f = frame(H, va, tall), far = f.see / (2 * FIT), r = 1 - out(u, 2);
        return { pos: [WALL[0], WALL[1], WALL[2] + far + r * 0.5], look: WALL, fov: 0, half: FIT, roll: r * 0.05, shift: [0, f.up] };
      } },
    ],
    at(t, fx, now, tall) {
      const s = t - beat(7);
      const apart = open(s);
      parts.forEach((p, i) => {
        p.mesh.position.copy(p.home).addScaledVector(p.way, apart);
        p.mesh.rotation.x = apart * 0.1 * Math.sin(i * 2.4 + t * 0.6);
      });
      phones.position.y = MID + Math.sin(now * 0.9) * 0.025 + 0.2 * smooth(ramp(t, beat(2), beat(3))) * (t < beat(7) ? 1 : 0);
      const u = rain.material.uniforms;
      rain.visible = t > beat(7);
      u.uIn.value = ramp(t, beat(7), beat(7.5));
      u.uNow.value = now;
      u.uPush.value = Math.max(0, (t - beat(7)) * 1.6) * (1 - ramp(t, beat(7.6), beat(8)));
      u.uGo.value = ramp(t, beat(7.75), beat(9) - 0.03);
      phones.rotation.y = t < beat(3) ? 0.5 * (1 - smooth(ramp(t, 0, beat(3)))) : 0.12 * Math.sin((t - beat(3)) * 0.8) * (1 - smooth(ramp(t, beat(7), beat(8))));
      edit.stand([0, 0, tall ? 1.7 : -2.4], tall ? [1.9, 2.4] : [8.4], tall);
      build.stand([0, 0, tall ? 1.7 : -2.4], tall ? [2, 2.7] : [9.4], tall);
      edit.show(t - beat(3), beat(5) - beat(3) - 0.24, 0.028);
      build.show(t - beat(5), beat(7) - beat(5) - 0.2, 0.024);
      /* Time slows while the parts hang there. */
      const slow = ramp(t, beat(7), beat(7) + 0.1);
      fx.rain = mix(1, 0.004, slow);
      fx.turn = t < beat(3) ? mix(0.6, 2.2, smooth(ramp(t, 0, beat(3)))) : 2.2 + (t - beat(3)) * 0.16;
      fx.env = 1.05 + slow * 0.7 + 0.9 * (1 - ramp(t, beat(1), beat(3)));
      fx.sky = mix(0.5, 0.85, ramp(t, beat(1), beat(3)));
      fx.flash = hit(t, 1, 12) * 0.14 + hit(t, 3, 16) * 0.2 + hit(t, 7, 14) * 0.6;
      fx.split = hit(t, 1, 5) * 0.9 + hit(t, 3, 5) + hit(t, 5, 6) * 0.7 + hit(t, 7, 4) * 1.6;
      fx.zoom = hit(t, 1, 7) * 0.1 + hit(t, 3, 9) * 0.12 + hit(t, 7, 7) * 0.22;
      fx.rays = (hit(t, 5, 2.2) + hit(t, 3, 2.2)) * 0.5 + hit(t, 7, 2) * 0.7;
      fx.raysAt.set(0, 1.6, -3);
      fx.rings.push({ x: 0, z: 1.5, age: t - beat(1), power: 2 }, { x: 0, z: -2.6, age: t - beat(3), power: 0.8 }, { x: 0, z: -2.6, age: t - beat(5), power: 0.8 }, { x: 0, z: 0, age: t - beat(7), power: 1.3 });
      (glow.material.uniforms.uP as { value: number }).value = 0.1 + 0.1 * smooth(ramp(t, beat(3), beat(4)));
    },
  };
}
