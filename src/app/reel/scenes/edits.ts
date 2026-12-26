import { Group } from "three";
import { beat, beatOf, kickAt } from "../cuts";
import { hit, into, lerp3, mix, out, ramp, rise, speed, type Kit, type Scene } from "../kit";
import { wall } from "./screens";

const LOW = 1.05;
const MID = LOW + 2.25;

/** The edit on a wall over the river. In through the eye, out to the whole wall, then a run between more of his shots. */
export function edits(kit: Kit): Scene {
  const group = new Group();
  group.userData = { cut: true, wall: true };
  const main = wall(kit.textures.cut, 8, 4.5);
  main.position.set(0, MID, 0);
  group.add(main);
  const more = Array.from({ length: 9 }, (_, i) => {
    const s = wall(kit.textures.wall, 4.4, 2.475, [(i % 3) / 3, 1 - (Math.floor(i / 3) + 1) / 3, 1 / 3, 1 / 3], 256);
    const side = i % 2 ? 1 : -1;
    s.position.set(side * (3.9 + (i % 3) * 0.5), 1.9 + ((i * 7) % 5) * 0.32, 7 + i * 3.4);
    s.rotation.y = -side * 0.75;
    group.add(s);
    return s;
  });
  const views = kit.letters("2.2M views", 1.75);
  group.add(views);

  return {
    group,
    shots: [
      { k: 13, view: (u, s, tall) => { const r = out(u, 2.6); return { pos: lerp3([0.16, MID + 0.14, 1.5], [0, MID - 0.1, tall ? 9 : 6.6], r), look: lerp3([0.16, MID + 0.14, 0], [0, MID - 0.1, 0], r), fov: 40, roll: mix(0.3, 0, out(u, 2)), shift: tall ? [0, 0.2 * r] : [0, 0] }; } },
      { k: 15, view: (u, s, tall) => { const r = speed(u, 0.25); return { pos: lerp3([-6.2, 0.55, 5.2], [-4.9, 0.8, 6.2], r), look: [0, MID - 0.55, 0], fov: tall ? 46 : 38, roll: mix(-0.13, -0.05, r) }; } },
      { k: 16, view: (u, s, tall) => { const r = speed(u, 0.25); return { pos: lerp3([5.6, 0.5, 4.4], [4.3, 0.6, 5.4], r), look: [0, MID - 0.55, 0], fov: tall ? 46 : 38, roll: mix(0.13, 0.05, r) }; } },
      { k: 17, view: (u, s, tall) => { const r = speed(u, 0.4); return { pos: lerp3([0.9, 0.9, 15.4], [-0.5, 1.25, 12.4], r), look: [0, tall ? 2.6 : 2.75, 0], fov: tall ? 34 : 27, roll: 0 }; } },
      { k: 21, view: (u, s, tall) => { const r = mix(u, into(u, 2.2), 0.72); return { pos: lerp3([0.5, 2.1, 41], [0, MID, 2.35], r), look: lerp3([0, 2.2, 0], [0, MID, 0], r), fov: mix(tall ? 60 : 52, 40, r), roll: Math.sin(u * 7) * 0.1 * (1 - u), shift: tall ? [0, 0.2 * (1 - into(u, 4))] : [0, 0] }; } },
    ],
    at(t, fx, now, tall) {
      const k = tall ? 0.72 : 1;
      views.scale.setScalar(1.75 * k);
      views.position.set(0, 0.05, tall ? 2.4 : 2.1);
      rise(views, t - beat(17) - 0.05, beat(21) - beat(17) - 0.3);
      more.forEach((m) => { m.visible = t > beat(20.9); });
      main.face.material.uniforms.uGain.value = 1.05 + kickAt(t) * 0.2;
      const n = Math.floor(beatOf(t) + 0.001);
      const cut = hit(t, n, 9);
      fx.flash = hit(t, 13, 20) * 0.25 + (n > 13 && n < 21 ? cut * 0.12 : 0) + hit(t, 17, 15) * 0.3 + hit(t, 21, 15) * 0.4;
      fx.split = cut * 1.1;
      fx.zoom = cut * 0.05 + into(ramp(t, beat(23.6), beat(25)), 2) * 0.25;
      fx.sky = t < beat(17) ? 0.5 : 0.75;
      fx.bloom = 0.42;
      fx.env = 0.9;
      fx.turn = t * 0.2;
      fx.rays = hit(t, 17, 1.6) * 0.5;
      fx.raysAt.set(0, 1, 0);
      fx.rings.push({ x: 0, z: 2.2, age: t - beat(17), power: 1 }, { x: 0, z: 2.2, age: t - beat(19), power: 0.6 });
    },
  };
}
