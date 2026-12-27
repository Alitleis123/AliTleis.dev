import { Group, Vector3, type Mesh } from "three";
import { beat, beatOf } from "../cuts";
import { hit, into, lerp3, mix, orbit, out, ramp, sign, smooth, speed, type Kit, type Scene } from "../kit";
import { haze } from "../world";
import { H, W, whole } from "./edits";
import { drop, drops } from "./footage";
import { FIT } from "./gallop";

const SIZE = 13;
const MID = 2.55;

/** The drop the camera goes into. It hangs in front of the middle of the headphones. */
const DROP: [number, number, number] = [0, 2.62, 3.1], ROUND = 0.17;
/** Close enough that it is all there is. */
const INSIDE = ROUND * 1.5;

/** His headphones, first seen through the dot on the i. They come apart, the rain stops around them, and one of the drops has the first shot of his edit in it. */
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

  /* None of them hang in the way of the one that matters. */
  const rain = drops(kit, kit.small, (p, r) => Math.hypot(p.x, p.y - DROP[1]) > (p.z > DROP[2] - 0.4 ? 0.5 + r * 2 + Math.max(0, p.z - DROP[2]) * 0.1 : 0.42 + r) && (p.z < 0.9 || Math.abs(p.x) > 0.7));
  const lens = drop(kit);
  lens.position.set(...DROP);
  lens.scale.set(ROUND, ROUND * 1.04, ROUND);
  group.add(rain, lens);
  const open = (s: number) => (s < 0 ? 0 : out(s / 0.5, 4) * 1.12 + s * 0.17);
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
      /* Round them once while everything hangs there, then straight into one drop. Each moment is as many times closer as the last. */
      { k: 7, join: { how: "move", pre: 0.5, post: 0.8 }, view: (u, s, tall) => {
        const k = beatOf(beat(7) + s), near = into(ramp(k, 7.55, 9), 1.7), line = smooth(ramp(k, 7.3, 8.4));
        const far = mix(tall ? 5.6 : 4.7, tall ? 5 : 4.2, out(ramp(k, 7, 8), 2)) * Math.pow(INSIDE / (tall ? 5 : 4.2), near), deg = mix(8, -9, smooth(ramp(k, 6.8, 8.1))) * (1 - line);
        return { pos: lerp3(orbit([DROP[0], 0, DROP[2]], deg, far, DROP[1] + 0.25 * (1 - line)), [DROP[0], DROP[1], DROP[2] + far], line), look: lerp3([0, 2.5, 0], DROP, smooth(ramp(k, 7.2, 8.2))), fov: 0, half: mix(tall ? 0.62 : 0.46, FIT, smooth(ramp(k, 7.6, 9))), near: 0.02, shift: [0, 0.18 * (1 - smooth(ramp(k, 7.8, 8.9)))] };
      } },
    ],
    at(t, fx, now, tall, va) {
      const s = t - beat(7);
      const apart = open(s);
      parts.forEach((p, i) => {
        p.mesh.position.copy(p.home).addScaledVector(p.way, apart);
        p.mesh.rotation.x = apart * 0.1 * Math.sin(i * 2.4 + t * 0.6);
      });
      phones.position.y = MID + Math.sin(now * 0.9) * 0.025 + 0.2 * smooth(ramp(t, beat(2), beat(3))) * (t < beat(7) ? 1 : 0);
      const k = beatOf(t), u = rain.material.uniforms, w = lens.material.uniforms;
      rain.visible = lens.visible = k > 7;
      u.uIn.value = w.uIn.value = smooth(ramp(k, 7, 7.35));
      u.uPic.value = w.uPic.value = smooth(ramp(k, 7.7, 8.3));
      /* Upside down, then one colour as the camera reaches the point where it all comes together, then the right way up. */
      w.uTurn.value = mix(-1, 1.15, smooth(ramp(k, 8.35, 8.9)));
      w.uFlat.value = smooth(ramp(k, 8.72, 8.97));
      w.uFit.value.set((whole(va) * va) / W, whole(va) / H);
      phones.visible = k < 8.8;
      phones.rotation.y = t < beat(3) ? 0.5 * (1 - smooth(ramp(t, 0, beat(3)))) : 0.12 * Math.sin((t - beat(3)) * 0.8) * (1 - smooth(ramp(t, beat(7), beat(8))));
      edit.stand([0, 0, tall ? 1.7 : -2.4], tall ? [1.9, 2.4] : [8.4], tall);
      build.stand([0, 0, tall ? 1.7 : -2.4], tall ? [2, 2.7] : [9.4], tall);
      edit.show(t - beat(3), beat(5) - beat(3) - 0.24, 0.028);
      build.show(t - beat(5), beat(7) - beat(5) - 0.2, 0.024);
      /* Time slows while the parts hang there. */
      const slow = ramp(t, beat(7), beat(7) + 0.1);
      fx.rain = k > 8.6 ? 0 : mix(1, 0.004, slow);
      fx.blur = t < beat(1.6) ? 1 : 0.45;
      fx.bloom = mix(0.5, 0.36, smooth(ramp(k, 8, 9)));
      fx.turn = t < beat(3) ? mix(0.6, 2.2, smooth(ramp(t, 0, beat(3)))) : 2.2 + (t - beat(3)) * 0.16;
      fx.env = 1.05 + slow * 1.1 + 0.9 * (1 - ramp(t, beat(1), beat(3)));
      /* The city goes down so that the parts and the drops stand out. */
      fx.sky = mix(mix(0.5, 0.85, ramp(t, beat(1), beat(3))), 0.3, smooth(ramp(k, 6.95, 7.3)));
      fx.flash = hit(t, 1, 12) * 0.14 + hit(t, 3, 16) * 0.2 + hit(t, 7, 14) * 0.3;
      fx.split = hit(t, 1, 5) * 0.9 + hit(t, 3, 5) + hit(t, 5, 6) * 0.7 + hit(t, 7, 5) * 0.8;
      fx.zoom = hit(t, 1, 7) * 0.1 + hit(t, 3, 9) * 0.12 + hit(t, 7, 8) * 0.03;
      fx.rays = (hit(t, 5, 2.2) + hit(t, 3, 2.2)) * 0.5 + hit(t, 7, 2) * 0.3;
      fx.raysAt.set(0, 1.6, -3);
      fx.rings.push({ x: 0, z: 1.5, age: t - beat(1), power: 2 }, { x: 0, z: -2.6, age: t - beat(3), power: 0.8 }, { x: 0, z: -2.6, age: t - beat(5), power: 0.8 }, { x: 0, z: 0, age: t - beat(7), power: 1.3 });
      (glow.material.uniforms.uP as { value: number }).value = 0.1 + 0.1 * smooth(ramp(t, beat(3), beat(4)));
    },
  };
}
