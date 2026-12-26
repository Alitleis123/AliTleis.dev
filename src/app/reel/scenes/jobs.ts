import { BoxGeometry, CanvasTexture, Group, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, Color } from "three";
import { beat } from "../cuts";
import { hit, mix, out, ramp, sign, smooth, type Kit, type Scene, type Shot } from "../kit";
import { haze } from "../world";
import { wall } from "./screens";

const STEP = 19;
const FROM = [81, 85, 89, 93];

/** What each of the office computers shows once the script has finished with it. */
function ready() {
  const c = document.createElement("canvas");
  c.width = 328;
  c.height = 192;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(164, 210, 10, 164, 120, 230);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.45, "#8d7a68");
  g.addColorStop(1, "#1d1712");
  x.fillStyle = g;
  x.fillRect(0, 0, 328, 192);
  x.fillStyle = "#0b0908";
  x.fillRect(0, 176, 328, 16);
  x.lineWidth = 15;
  x.lineCap = x.lineJoin = "round";
  x.strokeStyle = "#ffffff";
  x.beginPath();
  x.moveTo(132, 88);
  x.lineTo(156, 112);
  x.lineTo(200, 62);
  x.stroke();
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Four places in a row along the water, each with what Ali does there. The camera only ever goes one way. */
export function jobs(kit: Kit): Scene {
  const group = new Group();
  const signs = [
    sign(kit, ["Sideband", "co-founder"]),
    sign(kit, ["Top Choice Realty", "frontend intern"], ["Top Choice", "Realty", "frontend intern"]),
    sign(kit, ["Robert DeFalco Realty", "technician intern"], ["Robert DeFalco", "Realty", "technician intern"]),
    sign(kit, ["Northeastern", "computer science and sociology"], ["Northeastern", "computer science", "and sociology"]),
  ];
  const wide = [[5, 3.3], [6.1, 3.9], [5.7, 3.7], [8.2, 7.2]], narrow = [[5.2, 3.6], [4.6, 2.9, 4], [5.2, 2.9, 4.2], [5.8, 4.8, 3.9]];
  group.add(...signs);
  const screens = [kit.textures.studio, kit.textures.agents].map((tex, i) => {
    const w = wall(tex, 4.6, 4.6 * (i ? 986 / 1600 : 900 / 1600), [0, 0, 1, 1], 1200);
    w.face.material.uniforms.uGain.value = i ? 0.72 : 0.95;
    group.add(w);
    return w;
  });
  /* The twenty office computers, set up by one script and switched on one after another. */
  const N = 20;
  const cases = new InstancedMesh(new BoxGeometry(0.88, 0.56, 0.06), new MeshStandardMaterial({ color: "#0d0d0f", metalness: 0.8, roughness: 0.32 }), N);
  const glass = new InstancedMesh(new PlaneGeometry(0.82, 0.48), new MeshBasicMaterial({ map: ready() }), N);
  const m = new Matrix4();
  for (let i = 0; i < N; i++) {
    const x = 2 * STEP + 2.6 + ((i % 5) - 2) * 1.02, y = 0.75 + Math.floor(i / 5) * 0.72, z = -2.6;
    cases.setMatrixAt(i, m.makeTranslation(x, y, z));
    glass.setMatrixAt(i, m.makeTranslation(x, y, z + 0.034));
    glass.setColorAt(i, new Color(0, 0, 0));
  }
  cases.frustumCulled = glass.frustumCulled = false;
  group.add(cases, glass);
  const seal = haze("#ff9a3a", 15);
  group.add(seal);
  const tint = new Color();

  const stand = (i: number) => (u: number, s: number, tall: boolean) => {
    const x = i * STEP + mix(-0.55, 0.55, u), y = tall ? 1.8 : 1.5;
    return { pos: [x, y, tall ? 9.6 : 9.7] as [number, number, number], look: [x + 0.15, tall ? 1.9 : 1.75, 0] as [number, number, number], fov: tall ? 38 : 35, roll: 0 };
  };
  return {
    group,
    jolts: FROM.map((k) => [k, 0.7] as [number, number]),
    shots: [...FROM.map((k, i): Shot => ({ k, join: i ? { how: "move" as const, pre: 0.45, post: 0.7 } : { how: "seam" as const, pre: 0.55, post: 0.7, yaw: 5 }, view: stand(i) })),
      /* Straight back from the water, until the dot closes round it. */
      { k: 96, join: { how: "move", pre: 0.5, post: 1.2 }, view: (u, s, tall) => { const r = Math.max(0, s); return { pos: [3 * STEP + 0.4, 1.5 + r * 1.6, (tall ? 10 : 10.4) + r * 9 + r * r * 15], look: [3 * STEP + 0.4, 1.9, 0], fov: 0, half: tall ? 0.62 : 0.42, shift: [0, 0.3 * (1 - smooth(ramp(r, 0, 0.9)))] }; } },
    ],
    at(t, fx, now, tall) {
      const n = Math.max(0, FROM.findLastIndex((k) => t >= beat(k)));
      signs.forEach((w, i) => {
        w.stand([i * STEP + (tall ? 0 : i === 3 ? 0 : -2.3), 0, tall ? 1.6 : 0.4], (tall ? narrow : wide)[i], tall);
        const on = i === n || t < beat((FROM[i + 1] ?? 200) + 0.6);
        w.show(on ? t - beat(FROM[i]) + 0.1 : -1);
      });
      screens.forEach((w, i) => {
        w.visible = t > beat(FROM[i] - 0.5) && t < beat(FROM[i + 1] + 0.6);
        const s = t - beat(FROM[i]);
        w.position.set(i * STEP + (tall ? 0 : 3.4), mix(-2, tall ? 5.3 : 2.6, out(ramp(s, -0.2, 0.35), 3)) + Math.sin(now + i) * 0.02, tall ? -1 : -2.2);
        w.rotation.y = tall ? 0 : -0.16;
        w.scale.setScalar(tall ? 0.9 : 1);
      });
      cases.visible = glass.visible = t > beat(88.5) && t < beat(93.6);
      for (const o of [cases, glass]) { o.position.set(tall ? -2.6 : 1.4, tall ? 3.6 : 0.2, 0); }
      if (cases.visible) {
        for (let i = 0; i < N; i++) {
          const on = ramp(t - beat(89) - i * 0.055, 0.1, 0.2);
          glass.setColorAt(i, tint.set("#ffb765").multiplyScalar(on * (0.8 + 1.6 * Math.exp(-Math.max(0, t - beat(89) - 0.15 - i * 0.055) * 6))));
        }
        glass.instanceColor!.needsUpdate = true;
      }
      seal.position.set(n * STEP, 2.4, -7);
      seal.material.uniforms.uP.value = n === 3 ? 0.26 : 0.1;
      const k = FROM[n];
      fx.flash = hit(t, k, 15) * 0.12;
      fx.split = hit(t, k, 5);
      fx.zoom = hit(t, k, 8) * 0.06;
      fx.sky = 0.85;
      fx.env = 1.05;
      fx.turn = 0.5 + n * 1.3 + (t - beat(81)) * 0.15;
      fx.rays = (0.18 + hit(t, k, 1.4) * 0.5) * (n === 3 ? 1.4 : 1);
      fx.raysAt.set(n * STEP, 1.2, -1);
      fx.rings.push({ x: n * STEP, z: 0.4, age: t - beat(k), power: 1.2 });
    },
  };
}
