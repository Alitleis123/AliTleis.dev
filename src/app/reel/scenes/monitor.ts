import { Group, Mesh, MeshBasicMaterial, Object3D, PlaneGeometry, Quaternion, Vector3 } from "three";
import { beat } from "../cuts";
import { back, find, hit, into, lerp3, mix, orbit, out, ramp, rise, smooth, speed, type Kit, type Scene } from "../kit";
import { haze } from "../world";
import { sheet } from "./screens";

/** A PC and an iPad over the water. A window leaves one screen, crosses the gap and lands on the other. */
export function monitor(kit: Kit): Scene {
  const group = new Group();
  group.userData = { cut: true };
  const pc = kit.models.monitor!, pad = kit.models.ipad!;
  pc.scale.setScalar(8.4);
  pc.position.set(-1.35, 0, -0.5);
  pc.rotation.y = 0.2;
  pad.scale.setScalar(10.2);
  pad.rotation.set(-0.16, -0.34, 0.02);
  group.add(pc, pad);
  const lit = (root: Object3D) => { const s = (find(root, "screen") as Mesh); s.material = sheet(kit.textures.desk, 0.62); return s; };
  const pcFace = lit(pc), padFace = lit(pad);
  group.updateMatrixWorld(true);

  /* Where a window sits on each screen, in that screen's own axes. */
  const spot = (face: Mesh, x: number, y: number, z: number, w: number) => {
    face.geometry.computeBoundingBox();
    const b = face.geometry.boundingBox!, sx = b.max.x - b.min.x, sy = b.max.y - b.min.y;
    const o = new Object3D();
    o.position.set((b.min.x + b.max.x) / 2 + x * sx, (b.min.y + b.max.y) / 2 + y * sy, b.max.z + z);
    o.scale.setScalar(w * sx);
    face.add(o);
    return o;
  };
  const pane = (map: Parameters<typeof sheet>[0], ratio: number, gain: number) => new Mesh(new PlaneGeometry(1, ratio), sheet(map, gain));
  const app = pane(kit.textures.host, 1024 / 1600, 0.95);
  spot(pcFace, -0.21, 0.02, 0.0006, 0.5).add(app);
  const film = new Group();
  const bar = new Mesh(new PlaneGeometry(1, 0.045), new MeshBasicMaterial({ color: "#14110e" }));
  bar.position.y = 9 / 32 + 0.0225;
  film.add(pane(kit.textures.cut, 9 / 16, 1.05), bar);
  const from = spot(pcFace, 0.25, 0.04, 0.0012, 0.42), to = spot(padFace, 0, 0, 0.0008, 0.94);
  group.add(film);
  const trail = Array.from({ length: 4 }, () => { const m = new Mesh(new PlaneGeometry(1, 9 / 16), new MeshBasicMaterial({ map: kit.textures.cut, transparent: true, opacity: 0, depthWrite: false })); group.add(m); return m; });
  const big = kit.letters("10,000+", 1.6);
  const glow = haze("#ffab52", 15);
  glow.position.set(0, 2.4, -6);
  group.add(big, glow);

  const p0 = new Vector3(), p1 = new Vector3(), q0 = new Quaternion(), q1 = new Quaternion(), s0 = new Vector3(), s1 = new Vector3();
  const carry = (o: Object3D, u: number) => {
    from.matrixWorld.decompose(p0, q0, s0);
    to.matrixWorld.decompose(p1, q1, s1);
    const e = smooth(u), lift = Math.sin(u * Math.PI);
    o.position.lerpVectors(p0, p1, e);
    o.position.z += lift * 1.5;
    o.position.y += lift * 0.75;
    o.quaternion.slerpQuaternions(q0, q1, e);
    o.rotateX(-lift * 0.5);
    o.rotateZ(-lift * 0.24);
    o.scale.lerpVectors(s0, s1, e);
  };
  const crossing = (t: number) => ramp(t, beat(41) - 0.25, beat(43));

  return {
    group,
    shots: [
      { k: 37, view: (u) => { const r = speed(u, 0.3); return { pos: lerp3([-4.4, 3.5, 1.6], [-3.5, 3.05, 1.35], r), look: lerp3([-1.6, 2.7, -0.4], [-1.2, 2.3, -0.4], r), fov: 33, roll: mix(-0.3, -0.1, r), shift: [0, 0] }; } },
      { k: 39, view: (u, s, tall) => { const r = speed(u, 0.4); return { pos: orbit([0.2, 0, 0], mix(-30, 10, r), mix(9.9, 9, r), mix(1.1, 2.2, r)), look: [tall ? 0.4 : 0.35, tall ? 1.7 : 1.95, 0], fov: tall ? 36 : 34, roll: mix(0.05, 0, r) }; } },
      { k: 45, view: (u, s, tall) => { const r = speed(u, 0.4); return { pos: orbit([1.1, 0, 0.6], mix(22, -4, r), mix(8.4, 7.6, r), mix(1.3, 1.9, r)), look: [tall ? 1.2 : 0.45, tall ? 1.7 : 1.6, 0.4], fov: 33, roll: 0 }; } },
      { k: 48, view: (u) => { const r = into(u, 2.6); const p = pad.position; return { pos: lerp3(orbit([1.1, 0, 0.6], -4, 7.6, 1.9), [p.x - 0.28, p.y + 0.12, p.z + 0.85], r), look: lerp3([0.45, 1.6, 0.4], [p.x, p.y, p.z], r), fov: 33, roll: -0.12 * r, shift: [0, 0.05 * (1 - r)] }; } },
    ],
    at(t, fx, now, tall) {
      const land = hit(t, 43, 6);
      pad.position.set(tall ? 1.45 : 2.35, (tall ? 1.75 : 1.75) + Math.sin(now * 0.9) * 0.03 - land * 0.09, 1.7);
      pad.updateMatrixWorld(true);
      const u = crossing(t);
      carry(film, u);
      const lift = Math.sin(u * Math.PI);
      trail.forEach((m, i) => {
        const v = Math.max(0, u - (i + 1) * 0.055);
        m.visible = u > 0 && u < 1;
        carry(m, v);
        m.position.z -= 0.02 * (i + 1);
        (m.material as MeshBasicMaterial).opacity = lift * 0.3 * (1 - i / 4);
      });
      big.scale.setScalar(tall ? 1.2 : 1.6);
      big.position.set(tall ? 1.1 : -1.3, 0.05, tall ? 3.1 : 2.2);
      rise(big, t - beat(43) - 0.06, beat(48.4) - beat(43));
      const on = back(ramp(t, beat(37), beat(37) + 0.35), 1);
      (pcFace.material as MeshBasicMaterial).color.setScalar(0.62 * on);
      (padFace.material as MeshBasicMaterial).color.setScalar(0.62 * out(ramp(t, beat(39), beat(39) + 0.5)));
      fx.flash = hit(t, 37, 12) * 0.7 + hit(t, 39, 16) * 0.25 + hit(t, 43, 16) * 0.25 + into(ramp(t, beat(48.5), beat(49)), 2) * 0.9;
      fx.split = hit(t, 37, 5) + hit(t, 39, 7) * 0.6 + land;
      fx.zoom = land * 0.08 + hit(t, 37, 8) * 0.1;
      fx.sky = 0.8;
      fx.env = 1;
      fx.turn = 1.1 + (t - beat(37)) * 0.2;
      fx.rays = hit(t, 43, 1.8) * 0.5;
      fx.raysAt.set(-1.5, 0.8, 2);
      fx.rings.push({ x: 2.3, z: 1.7, age: t - beat(43), power: 1.2 });
      glow.material.uniforms.uP.value = 0.12;
    },
  };
}
