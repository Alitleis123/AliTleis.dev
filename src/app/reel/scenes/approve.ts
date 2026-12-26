import { CanvasTexture, Color, Group, Mesh, MeshStandardMaterial, SRGBColorSpace, Vector3 } from "three";
import { beat } from "../cuts";
import { back, find, hit, into, lerp3, mix, orbit, ramp, rise, smooth, speed, type Kit, type Scene } from "../kit";
import { haze } from "../world";
import { upright, wall } from "./screens";

const SIZE = 43;

function legend() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 700;
  const x = c.getContext("2d")!;
  x.fillStyle = "#000";
  x.fillRect(0, 0, 1024, 700);
  x.fillStyle = "#fff";
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.font = `600 196px ${getComputedStyle(document.body).fontFamily}`;
  x.fillText("Approve", 512, 360, 880);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Everything stops, rain included, until one key goes down. */
export function approve(kit: Kit): Scene {
  const group = new Group();
  const key = kit.models.key!;
  key.scale.setScalar(SIZE);
  const parts: { mesh: Mesh; home: Vector3; way: Vector3 }[] = [];
  key.traverse((o) => {
    const way = o.userData.explode as number[] | undefined;
    if (way) parts.push({ mesh: o as Mesh, home: o.position.clone(), way: new Vector3(...way) });
  });
  const top = upright(find(key, "cap_top") as Mesh);
  const ink = new MeshStandardMaterial({ color: "#0c0c0e", roughness: 0.38, metalness: 0.05, emissive: new Color("#ffb14a"), emissiveMap: legend(), emissiveIntensity: 0.5 });
  top.material = ink;
  const yes = kit.letters("Approved", 2.7);
  const app = wall(kit.textures.tasks, 5.2, 5.2 * (720 / 1100), [0, 0, 1, 1], 1100);
  app.face.material.uniforms.uGain.value = 1;
  const glow = haze("#ff9a35", 15);
  glow.position.set(0, 2.2, -5);
  group.add(key, yes, app, glow);

  return {
    group,
    shots: [
      { k: 57, view: (u) => { const r = smooth(u); return { pos: orbit([0, 0, 0], mix(-46, 24, r), mix(5.4, 4.7, r), mix(6.1, 5.3, r)), look: [0, 2.15, 0], fov: 41, roll: mix(0.05, 0, r) }; } },
      { k: 61, view: (u, s, tall) => { const r = speed(u, 0.3), q = Math.exp(-s * 7) * 0.09; return { pos: orbit([tall ? 0 : -1.7, 0, 0], mix(-14, 7, r), mix(7.8, 9, r), mix(3.6, 4.2, r) + Math.sin(s * 70) * q), look: [(tall ? 0 : -1.6) + Math.sin(s * 83) * q, 1.35 + Math.sin(s * 61) * q, -0.4], fov: tall ? 38 : 34, roll: Math.sin(s * 47) * q * 0.4 }; } },
      { k: 65, view: (u, s, tall) => { const r = speed(u, 0.4); return { pos: lerp3([2.4, 2.4, 8.9], [-0.9, 3.1, 8.2], r), look: [tall ? 0 : 0.2, tall ? 2.0 : 1.8, -1], fov: tall ? 40 : 34, roll: mix(0.05, 0, r) }; } },
    ],
    at(t, fx, now, tall) {
      const s = t - beat(61);
      /* The parts hang apart, and the press slams them together. */
      const apart = s < 0 ? 0.3 + Math.sin(now * 0.7) * 0.01 - into(ramp(s, -0.16, 0), 2) * 0.3 : 0;
      const down = s < 0 ? 0 : Math.exp(-s * 5) * Math.cos(s * 11) * 0.0052;
      parts.forEach((p) => {
        p.mesh.position.copy(p.home).addScaledVector(p.way, apart);
        if (p.mesh.name === "cap" || p.mesh.name === "cap_top" || p.mesh.name === "stem") p.mesh.position.y -= Math.max(0, down);
      });
      const w = t - beat(65);
      const put = smooth(ramp(t, beat(65), beat(66)));
      const kx = tall || s < 0 ? 0 : w > 0 ? mix(0, -2.5, put) : 1.75;
      key.position.set(kx, (tall && s > 0 ? mix(2.5, 1.35, put) : 1.35) + Math.sin(now * 0.8) * 0.02 - (s > 0 ? Math.exp(-s * 6) * 0.12 : 0), tall ? put * 1.6 : put * 0.6);
      key.rotation.y = tall ? 0 : put * 0.35;
      key.scale.setScalar(SIZE * mix(1, tall ? 0.72 : 0.82, put));
      ink.emissiveIntensity = s < 0 ? 0.55 + 0.3 * Math.sin(now * 3) : 1.1 + 2.5 * Math.exp(-s * 4);
      yes.scale.setScalar(tall ? 1.55 : 1.9);
      yes.position.set(tall ? 0 : -3.2, 0.05, tall ? 1.5 : -1.1);
      rise(yes, s - 0.03, beat(65) - beat(61) - 0.35);
      app.visible = w > 0;
      app.position.set(tall ? 0 : 1.75, mix(-2.2, tall ? 3.3 : 2.15, back(ramp(w, 0, 0.6), 0.9)), -1.2);
      app.rotation.y = tall ? 0 : -0.2;
      app.scale.setScalar(tall ? 0.78 : 1);
      const still = ramp(t, beat(57), beat(57) + 0.2) * (1 - ramp(s, -0.02, 0.05));
      fx.rain = mix(1.15, 0.006, still);
      fx.swell = mix(1, 0.5, still);
      fx.env = mix(1.15, 0.72, still);
      fx.sky = mix(0.85, 0.42, still);
      fx.flash = hit(t, 57, 12) * 0.12 + hit(t, 61, 13) * 0.95 + hit(t, 65, 16) * 0.3;
      fx.split = hit(t, 61, 4) * 1.8 + hit(t, 65, 6) * 0.7;
      fx.zoom = hit(t, 61, 6) * 0.3;
      fx.rays = hit(t, 61, 1.5) * 0.8;
      fx.raysAt.set(-3, 0.9, -1.1);
      fx.turn = 0.2 + (t - beat(57)) * 0.13;
      fx.dark = into(ramp(t, beat(68.5), beat(69)), 2) * 0.9;
      fx.rings.push({ x: tall ? 0 : 1.75, z: 0, age: s, power: 2.4 }, { x: tall ? 0 : 1.75, z: 0, age: s - 0.3, power: 1.5 }, { x: 1.7, z: -1.2, age: w, power: 1 });
      glow.material.uniforms.uP.value = s < 0 ? 0.05 : 0.12 + 0.3 * Math.exp(-s * 2);
    },
  };
}
