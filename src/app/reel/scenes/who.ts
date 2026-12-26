import { Group, Vector3, type Mesh } from "three";
import { beat } from "../cuts";
import { goOut, outlook } from "../door";
import { hit, into, lerp3, mix, orbit, out, ramp, rise, smooth, speed, type Kit, type Scene } from "../kit";
import { haze } from "../world";

const SIZE = 13;
const MID = 2.55;

/** His headphones. One close pass, the whole thing, then it comes apart and the camera goes in through the ear. */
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
  const edit = kit.letters("I edit", 3.2);
  const build = kit.letters("I build", 3.2);
  edit.position.set(0, 0.06, -2.9);
  build.position.set(0, 0.06, -2.9);
  const glow = haze("#ff9a3a", 13);
  glow.position.set(0.5, 2.6, -6);
  group.add(phones, edit, build, glow);

  const ear: [number, number, number] = [1.98, MID - 0.25, 0];
  return {
    group,
    jolts: [[3, 0.8], [5, 0.6], [7, 1.2]],
    shots: [
      /* Out of the window, over the water and up to one ear, without stopping. */
      { k: 1, view: (u, s, tall, va) => {
        const r = out((s + 0.35) / 1.75, 2.1), near = smooth(ramp(r, 0.35, 1));
        const a = outlook([mix(0.35, 0, r), 2.35, mix(30, 9, r)], goOut(beat(1) + s), va), from: [number, number, number] = [a.pos[0], a.pos[1], a.pos[2]];
        const pos = lerp3(from, [2.75, 2.35, 1.5], near);
        const far = new Vector3(a.look[0] - a.pos[0], a.look[1] - a.pos[1], a.look[2] - a.pos[2]).normalize(), close = new Vector3(1.25 - pos[0], 2.3 - pos[1], 0.05 - pos[2]).normalize();
        const way = far.lerp(close, near);
        return { pos, look: [pos[0] + way.x * 4, pos[1] + way.y * 4, pos[2] + way.z * 4], fov: 0, half: mix(a.half!, 0.27, near), roll: -0.16 * near, shift: [0, 0] };
      } },
      { k: 3, join: { how: "move", pre: 0.5, post: 0.75, arc: [0.6, 0.5, 1.6] }, view: (u, s, tall) => { const r = speed(u, 0.4); return { pos: orbit([0, 0, 0], mix(-26, 9, r), mix(9.2, 7.9, r), mix(0.85, 1.5, r)), look: [0, tall ? 1.9 : 2.5, -0.5], fov: tall ? 33 : 36, roll: mix(0.03, 0, r) }; } },
      { k: 7, join: { how: "move", pre: 0.2, post: 0.4 }, view: (u) => { const r = out(u, 2.2); return { pos: orbit([0, 0, 0], mix(4, -14, r), mix(7.8, 6.6, r), mix(1.7, 2.8, r)), look: [0, 2.75, 0], fov: 34, roll: mix(0, 0.03, r) }; } },
      /* In between the two halves, round, and out through the ear. */
      { k: 7.95, join: { how: "move", pre: 0.6, post: 0.4, arc: [-0.6, 0.2, 1.2] }, view: (u) => { const r = into(u, 2.2); return { pos: lerp3([-0.86, MID - 0.13, 0.02], [ear[0] - 0.24, ear[1], 0], r), look: [6, ear[1], 0], fov: mix(58, 46, r), roll: mix(-0.5, 0, out(u, 2)), near: 0.02, shift: [0, 0] }; } },
    ],
    at(t, fx, now, tall) {
      const s = t - beat(7);
      const apart = s < 0 ? 0 : out(s / 0.5, 4) * 1.12 + s * 0.17;
      parts.forEach((p, i) => {
        p.mesh.position.copy(p.home).addScaledVector(p.way, apart);
        p.mesh.rotation.x = apart * 0.1 * Math.sin(i * 2.4 + t * 0.6);
      });
      phones.position.y = MID + Math.sin(now * 0.9) * 0.025 + (t > beat(3) && t < beat(7) ? 0.2 : 0);
      phones.rotation.y = t < beat(3) ? 0 : 0.12 * Math.sin((t - beat(3)) * 0.8);
      const k = tall ? 0.72 : 1;
      edit.scale.setScalar(2.65 * k);
      build.scale.setScalar(2.65 * k);
      edit.position.z = build.position.z = tall ? -1.6 : -2.9;
      rise(edit, t - beat(3), beat(5) - beat(3) - 0.24);
      rise(build, t - beat(5), beat(7) - beat(5) - 0.2);
      /* Time slows while the parts hang there. */
      const slow = ramp(t, beat(7), beat(7) + 0.1) * (1 - ramp(t, beat(8), beat(8.4)));
      fx.rain = mix(1, 0.05, slow);
      fx.turn = t < beat(3) ? mix(0.2, 2.2, smooth(ramp(t, beat(1), beat(3)))) : 2.2 + (t - beat(3)) * 0.16;
      fx.env = 1.05 + slow * 0.7;
      fx.sky = mix(1, 0.85, ramp(t, beat(1), beat(3)));
      fx.flash = hit(t, 3, 16) * 0.2 + hit(t, 7, 14) * 0.6 + into(ramp(t, beat(8.7), beat(9)), 3) * 0.55;
      fx.split = hit(t, 3, 5) + hit(t, 5, 6) * 0.7 + hit(t, 7, 4) * 1.6;
      fx.zoom = hit(t, 3, 9) * 0.12 + hit(t, 7, 7) * 0.22;
      fx.rays = (hit(t, 5, 2.2) + hit(t, 3, 2.2)) * 0.5 + hit(t, 7, 2) * 0.7;
      fx.raysAt.set(0, 1.6, -3);
      fx.rings.push({ x: 0, z: -2.6, age: t - beat(3), power: 0.8 }, { x: 0, z: -2.6, age: t - beat(5), power: 0.8 }, { x: 0, z: 0, age: t - beat(7), power: 1.3 });
      (glow.material.uniforms.uP as { value: number }).value = 0.1 + 0.1 * smooth(ramp(t, beat(3), beat(4)));
    },
  };
}
