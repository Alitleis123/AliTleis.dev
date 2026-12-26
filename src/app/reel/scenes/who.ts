import { Group, Vector3, type Mesh } from "three";
import { beat } from "../cuts";
import { hit, into, lerp3, mix, orbit, out, ramp, rise, smooth, speed, type Kit, type Scene } from "../kit";
import { haze } from "../world";

const SIZE = 13;
const MID = 2.55;

/** His headphones. Two close passes, the whole thing, then it comes apart and the camera goes in through the ear. */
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
    shots: [
      { k: 1, view: (u) => { const r = speed(u, 0.3); return { pos: lerp3([2.9, 2.95, 1.9], [2.35, 1.95, 0.95], r), look: lerp3([1.25, 2.55, 0.25], [1.25, 2.15, -0.1], r), fov: 27, roll: mix(-0.22, 0.05, r), shift: [0, 0] }; } },
      { k: 3, view: (u) => { const r = speed(u, 0.3); return { pos: lerp3([-1.9, 3.5, 2.3], [0.9, 4.6, 2.1], r), look: lerp3([-0.75, 3.75, 0], [0.45, 3.85, 0], r), fov: 28, roll: mix(0.32, -0.1, r), shift: [0, 0] }; } },
      { k: 5, view: (u, s, tall) => { const r = speed(u, 0.22); return { pos: orbit([0, 0, 0], mix(-52, 9, r), mix(9.6, 7.9, r), mix(0.75, 1.5, r)), look: [0, tall ? 1.9 : 2.5, -0.5], fov: tall ? 33 : 36, roll: mix(0.05, 0, r) }; } },
      { k: 9, view: (u) => { const r = out(u, 2.2); return { pos: orbit([0, 0, 0], mix(9, 27, r), mix(7.8, 8.4, r), mix(1.7, 3.0, r)), look: [0, 2.75, 0], fov: 32, roll: mix(0, -0.03, r) }; } },
      { k: 11.5, view: (u) => { const r = into(u, 2.4); return { pos: lerp3([-0.86, MID - 0.13, 0.02], [ear[0] - 0.24, ear[1], 0], r), look: [6, ear[1], 0], fov: mix(58, 46, r), roll: mix(-0.5, 0, out(u, 2)), near: 0.02, shift: [0, 0] }; } },
    ],
    at(t, fx, now, tall) {
      const s = t - beat(9);
      const apart = s < 0 ? 0 : out(s / 0.5, 4) * 1.12 + s * 0.17;
      parts.forEach((p, i) => {
        p.mesh.position.copy(p.home).addScaledVector(p.way, apart);
        p.mesh.rotation.x = apart * 0.1 * Math.sin(i * 2.4 + t * 0.6);
      });
      phones.position.y = MID + Math.sin(now * 0.9) * 0.025 + (t > beat(5) && t < beat(9) ? 0.2 : 0);
      phones.rotation.y = t < beat(5) ? 0 : 0.12 * Math.sin((t - beat(5)) * 0.8);
      const k = tall ? 0.72 : 1;
      edit.scale.setScalar(2.65 * k);
      build.scale.setScalar(2.65 * k);
      edit.position.z = build.position.z = tall ? -1.6 : -2.9;
      rise(edit, t - beat(5), beat(7) - beat(5) - 0.24);
      rise(build, t - beat(7), beat(9) - beat(7) - 0.2);
      /* Time slows while the parts hang there. */
      const slow = ramp(t, beat(9), beat(9) + 0.15) * (1 - ramp(t, beat(11.2), beat(11.6)));
      fx.rain = mix(1, 0.05, slow);
      fx.turn = t < beat(3) ? mix(-1.9, 0.5, ramp(t, beat(1), beat(3))) : t < beat(5) ? mix(2.4, 4.4, ramp(t, beat(3), beat(5))) : 0.3 + (t - beat(5)) * 0.16;
      fx.env = 1.05 + slow * 0.7;
      fx.sky = t < beat(5) ? 0.5 : 0.85;
      fx.flash = hit(t, 1, 12) * 0.8 + hit(t, 3, 16) * 0.3 + hit(t, 5, 16) * 0.35 + hit(t, 9, 14) * 0.7 + into(ramp(t, beat(12.7), beat(13)), 3) * 0.55;
      fx.split = hit(t, 5, 5) + hit(t, 7, 6) * 0.7 + hit(t, 9, 4) * 1.6;
      fx.zoom = hit(t, 5, 9) * 0.12 + hit(t, 9, 7) * 0.22;
      fx.rays = (hit(t, 7, 2.2) + hit(t, 5, 2.2)) * 0.5 + hit(t, 9, 2) * 0.7;
      fx.raysAt.set(0, 1.6, -3);
      fx.rings.push({ x: 0, z: -2.6, age: t - beat(5), power: 0.8 }, { x: 0, z: -2.6, age: t - beat(7), power: 0.8 }, { x: 0, z: 0, age: t - beat(9), power: 1.3 });
      (glow.material.uniforms.uP as { value: number }).value = 0.1 + 0.1 * smooth(ramp(t, beat(5), beat(6)));
    },
  };
}
