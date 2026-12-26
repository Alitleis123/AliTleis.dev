import { BoxGeometry, CanvasTexture, Group, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, Color } from "three";
import { beat } from "../cuts";
import { comeIn, outlook } from "../door";
import { hit, lerp3, mix, out, ramp, rise, speed, type Kit, type Scene, type Shot, type Word } from "../kit";
import { haze } from "../world";
import { wall } from "./screens";

const STEP = 26;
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

/** Four places, one after another along the water, with a whip pan between them. */
export function jobs(kit: Kit): Scene {
  const group = new Group();
  const signs = [["Sideband"], ["Top Choice", "Realty"], ["Robert", "DeFalco", "Realty"], ["Northeastern"]].map((lines) => {
    const words = lines.map((line, k) => {
      const w = kit.letters(line, 1);
      group.add(w);
      w.userData = { row: lines.length - 1 - k, em: w.width };
      return w;
    });
    const lift = Math.max(...words.map((w) => w.lift));
    words.forEach((w) => { w.lift = lift; });
    return words;
  });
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

  const stand = (i: number, side: number) => (u: number, s: number, tall: boolean) => {
    const r = speed(u, 0.16), x = i * STEP, wide = tall ? 9.6 : 9.8;
    return {
      pos: lerp3([x - side * 6.5, 0.8, wide - 1.6], [x + side * 5.4, 1.4, wide - 0.6], r) as [number, number, number],
      look: lerp3([x - side * 5.2, 1.65, 0], [x + side * 4.4, 1.6, 0], mix(r, u, 0.1)) as [number, number, number],
      fov: tall ? 38 : 35, roll: mix(side * 0.07, -side * 0.04, r),
    };
  };
  return {
    group,
    jolts: FROM.map((k) => [k, 0.7] as [number, number]),
    shots: [...FROM.map((k, i): Shot => ({ k, join: i ? { how: "move" as const, pre: 0.45, post: 0.65, arc: [0, 0.2, 2.5] as [number, number, number] } : { how: "seam" as const, pre: 0.55, post: 0.7, yaw: 5 }, view: stand(i, 1) })),
      /* Back from the water, in through the window and past his shoulder. */
      { k: 96.2, join: { how: "move", pre: 0.6, post: 1.1 }, view: (u, s, tall, va) => outlook([3 * STEP + 0.35, 2.35, 12 + Math.max(0, s) * 11], comeIn(beat(96.2) + s), va) },
    ],
    at(t, fx, now, tall) {
      const n = Math.max(0, FROM.findLastIndex((k) => t >= beat(k)));
      signs.forEach((words, i) => {
        const s = t - beat(FROM[i]);
        words.forEach((w: Word) => {
          const longest = Math.max(...words.map((x) => x.userData.em));
          const size = Math.min(words.length > 2 ? (tall ? 1 : 1.2) : tall ? 1.35 : 2, (tall ? 4.4 : i === 3 ? 8.4 : 5.3) / longest);
          w.size = size;
          w.scale.setScalar(size);
          w.position.set(i * STEP + (tall ? 0 : i === 3 ? 0 : -2), 0.05 + w.userData.row * size * 0.9, tall ? 1.6 : i === 3 ? 0 : 0.4);
          rise(w, i === n || t < beat((FROM[i + 1] ?? 97) + 0.6) ? s + 0.1 - (1 - w.userData.row) * 0.08 : -1, i === 3 ? beat(96.1) - beat(93) : 1e9, 0.03, 1.35 + w.userData.row);
        });
      });
      screens.forEach((w, i) => {
        w.visible = t > beat(FROM[i] - 0.5) && t < beat(FROM[i + 1] + 0.6);
        const s = t - beat(FROM[i]);
        w.position.set(i * STEP + (tall ? 0 : 2.9), mix(-2, tall ? 3.1 : 2.5, out(ramp(s, -0.2, 0.35), 3)) + Math.sin(now + i) * 0.02, tall ? -1 : -2.2);
        w.rotation.y = tall ? 0 : -0.16;
        w.scale.setScalar(tall ? 0.9 : 1);
      });
      cases.visible = glass.visible = t > beat(88.5) && t < beat(93.6);
      for (const o of [cases, glass]) { o.position.set(tall ? -2.6 : 0, tall ? 3.05 : 0, 0); }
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
      fx.sky = mix(0.85, 1, ramp(t, beat(96), beat(97)));
      fx.env = 1.05;
      fx.turn = 0.5 + n * 1.3 + (t - beat(81)) * 0.15;
      fx.rays = (0.18 + hit(t, k, 1.4) * 0.5) * (n === 3 ? 1.4 : 1);
      fx.raysAt.set(n * STEP, 1.2, -1);
      fx.rings.push({ x: n * STEP, z: 0.4, age: t - beat(k), power: 1.2 });
    },
  };
}
