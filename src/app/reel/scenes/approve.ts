import { Color, Group, Mesh, MeshStandardMaterial, Object3D, Vector3 } from "three";
import { beat } from "../cuts";
import { back, facing, find, fit, hit, into, lerp3, mix, orbit, ramp, rise, smooth, speed, type Kit, type Scene, type View } from "../kit";
import { haze } from "../world";
import { AMBER, BUBBLE, BUTTON, CARDS, CHAT, MINT, SEEN, legend, message, plate, task } from "./chat";
import { FIT } from "./gallop";
import { upright } from "./screens";

export const SIZE = 37;
/** How bright the word on it is after it has been pressed. */
export const LIT = 1.1;
/** Where the key sits once it is one key on a board. The water covers everything under the cap. */
export const REST = 0.2;

/** Straight up from the key, and still going when the next chapter starts. `at` is the key. */
export function above(k: number, at: [number, number, number], tall: boolean): View {
  const r = (tall ? 6.4 : 5) * Math.exp((k - 67.5) * 0.23), lean = 0.3;
  return { pos: [at[0], 1 + r * Math.cos(lean), at[2] + r * Math.sin(lean)], look: [at[0], 1, at[2]], fov: 0, half: tall ? 0.52 : 0.4, shift: [0, tall ? 0.2 : 0.24] };
}

const CW = 4.3, CH = CW * 0.35, WIDE = 5;
/** Where the key comes to, on a wide screen. Phones have it in the middle. */
const KX = 1.95, KZ = 1.5;

/** You hand out work and the agents get on with it. One needs an answer, and everything holds until the key goes down. */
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

  /* The window from the screen, with its message drawn sharp on top. */
  const px = WIDE / BUBBLE.w, chat = new Group();
  const say = plate(WIDE, BUBBLE.h * px, message()), app = plate(CHAT.w * px, CHAT.h * px, kit.textures.tasks);
  app.position.set((CHAT.w / 2 - BUBBLE.x) * px, (BUBBLE.y - CHAT.h / 2) * px, -0.01);
  chat.add(app, say);
  const trail = ["Trail apps compared", "Compare three trail apps: offline maps, price"] as const, book = ["Book club questions", "Ten questions for chapters 4 to 6"] as const;
  const left = plate(CW, CH, task(...trail, "Working", MINT));
  const right = plate(CW, CH, task(...book, "Working", MINT), task(...book, "Waiting for you", AMBER));
  say.renderOrder = 1;
  left.renderOrder = right.renderOrder = 2;
  const work = kit.letters("Agents work", 1), yes = kit.letters("You approve", 1);
  const start = new Object3D(), glow = haze("#ff9a35", 15);
  glow.position.set(0, 2.2, -6);
  group.add(key, chat, left, right, work, yes, glow);

  return {
    group,
    jolts: [[58, 0.5], [58.5, 0.5], [61, 0.9], [65, 2]],
    shots: [
      { k: 57, view: (u, s, tall, va) => {
        const f = facing(start, WIDE * SEEN[0], WIDE * SEEN[1], FIT, va, 1), r = smooth(ramp(u, 0.02, 0.45)), g = speed(u, 0.5);
        const pos = lerp3(f.pos, tall ? [0.3, 2.0, 9.6] : [mix(-1.5, 0.8, g), mix(1.6, 2.0, g), 8.6], r), look = lerp3(f.look, tall ? [0, 2.7, 0] : [0, 2.5, 0], r);
        return { pos, look, roll: mix(0, mix(-0.03, 0.01, g), r), fov: 0, half: mix(FIT, tall ? 0.54 : 0.4, r), shift: [0, 0.36 * r] };
      } },
      /* One of them stops. Down to the key, and round it while nothing else moves. */
      { k: 61, join: { how: "move", pre: 0.12, post: 1.3 }, view: (u, s, tall) => { const r = smooth(u), c: [number, number, number] = [tall ? 0 : KX, 0, 1.4]; return { pos: orbit(c, mix(-26, 12, r), mix(6.7, 6.1, r), mix(3.0, 3.3, r)), look: [c[0], tall ? 1.9 : 2.2, 0.6], fov: tall ? 28 : 38, roll: mix(0.04, -0.02, r) }; } },
      { k: 65, join: { how: "move", pre: 0.05, post: 0.7, arc: [0, 0.3, 0.6] }, view: (u, s, tall) => { const r = speed(u, 0.3); return { pos: lerp3([tall ? 0 : 2.4, 1.5, 8.4], [tall ? 0 : -0.7, 1.9, 9], r), look: tall ? [0, 2.4, 0] : [0, 2.0, 0], fov: tall ? 22 : 36 }; } },
      /* Over the top of it. The next chapter starts from here. */
      { k: 67, join: { how: "move", pre: 0.5, post: 1.3 }, view: (u, s, tall) => above(67 + 2 * u, [tall ? 0 : KX, 0, KZ], tall) },
    ],
    at(t, fx, now, tall) {
      const s = t - beat(65), w = t - beat(61), waiting = w >= 0 && s < 0, end = into(ramp(t, beat(66.7), beat(67.7)), 2);
      start.position.set(0, tall ? 4.6 : 3.95, -0.4);
      start.updateMatrixWorld();
      const sc = tall ? mix(1, 0.74, smooth(ramp(t, beat(57), beat(58.4)))) : 1, gone = into(ramp(t, beat(59), beat(60.4)), 2);
      chat.position.copy(start.position);
      chat.position.y -= gone * 8;
      chat.position.z -= smooth(ramp(t, beat(57.8), beat(59))) * 0.5;
      chat.scale.setScalar(sc);
      chat.visible = gone < 1;
      const dim = smooth(ramp(t, beat(57.9), beat(58.8)));
      say.material.uniforms.uGain.value = mix(SEEN[2], 0.4, dim);
      app.material.uniforms.uGain.value = mix(1, 0.3, dim);

      const lift = smooth(ramp(w, 0.05, 0.6)) * (1 - smooth(ramp(s, 0.1, 0.6)));
      /* Each task lifts off its own place in the window, on its own half beat. */
      const place = (m: typeof left, from: { x: number; y: number }, k: number, x: number, y: number, z: number, turn: number) => {
        const u = back(ramp(t, beat(k), beat(k) + 0.6), 1.1), full = tall ? 0.92 : 1;
        m.visible = t > beat(k) && end < 1;
        m.position.set(mix(start.position.x + (from.x - BUBBLE.x) * px * sc, x, u), mix(start.position.y + (BUBBLE.y - from.y) * px * sc, y, u) + Math.sin(now * 0.8 + x) * 0.02 - end * 5, mix(start.position.z + 0.02, z, u));
        m.rotation.set(0, turn * u, 0);
        m.scale.set(mix((CARDS.w * px * sc) / CW, full, u), mix((CARDS.h * px * sc) / CH, full, u), 1);
      };
      place(right, CARDS.book, 58, tall ? 0 : 2.3, (tall ? 2.7 : 2.6) + lift * 0.12, -0.3, tall ? 0 : -0.1);
      place(left, CARDS.trail, 58.5, tall ? 0 : -2.3, tall ? 4.05 : 2.6, -0.3, tall ? 0 : 0.1);
      const run = Math.max(0, t - beat(58)) * 0.62, pause = beat(61) - beat(58);
      const ran = (w < 0 ? run : pause * 0.62 + Math.max(0, s) * 0.62);
      left.material.uniforms.uRun.value = ran;
      right.material.uniforms.uRun.value = ran + 0.4;
      right.material.uniforms.uWait.value = waiting ? 1 : 0;
      right.material.uniforms.uGain.value = waiting ? 1.05 + 0.2 * Math.sin(now * 3) + hit(t, 61, 5) * 1.4 : 1 + (s >= 0 ? Math.exp(-s * 3) : 0);
      left.material.uniforms.uGain.value = waiting ? mix(1, 0.28, ramp(w, 0, 0.3)) : 1;

      /* The button on the task that stopped comes off it as a real key. The press slams it together, and it stays to become one key on a board. */
      const come = smooth(ramp(w, 0.22, 1.05)), rest = smooth(ramp(t, beat(66.2), beat(68)));
      const apart = s < 0 ? come * (0.13 + Math.sin(now * 0.7) * 0.006) - into(ramp(s, -0.16, 0), 2) * 0.13 : 0;
      const down = s < 0 ? 0 : Math.exp(-s * 5) * Math.cos(s * 11) * 0.0052;
      parts.forEach((p) => {
        p.mesh.position.copy(p.home).addScaledVector(p.way, apart);
        if (p.mesh.name === "cap" || p.mesh.name === "cap_top" || p.mesh.name === "stem") p.mesh.position.y -= Math.max(0, down);
      });
      const small = (BUTTON.w / 1200) * CW * right.scale.x / (0.06 * SIZE), size = mix(small, 1, come);
      key.visible = w > 0.02;
      key.position.set(
        mix(right.position.x + (BUTTON.x / 1200 - 0.5) * CW * right.scale.x, tall ? 0 : KX, come),
        mix(mix(right.position.y + (0.5 - BUTTON.y / 420) * CH * right.scale.y, 0.95, come) + Math.sin(come * Math.PI) * 0.35 + Math.sin(now * 0.8) * 0.015 * come * (1 - rest) - (s > 0 ? Math.exp(-s * 6) * 0.12 : 0), REST, rest),
        mix(right.position.z + 0.1 - 0.0223 * SIZE * size, KZ, come));
      key.rotation.set(mix(Math.PI / 2, 0.62, come) * (1 - smooth(ramp(s, 0, 0.4)) * 0.7) * (1 - rest), 0, 0);
      key.scale.setScalar(SIZE * size);
      ink.emissiveIntensity = s < 0 ? mix(1.8, 0.6 + 0.3 * Math.sin(now * 3), come) : LIT + 2.5 * Math.exp(-s * 4);

      const width = tall ? 3.1 : 4.6;
      fit(work, width);
      fit(yes, tall ? 2.5 : 3.9);
      work.position.set(0, 0.05, tall ? 1.6 : 1.4);
      yes.position.set(tall ? 0 : -1.75, 0.05, tall ? 3 : 1.4);
      rise(work, t - beat(59), beat(60.85) - beat(59), 0.025);
      rise(yes, s - 0.12, beat(67) - beat(65) - 0.12, 0.03);
      const still = ramp(w, 0, 0.12) * (1 - ramp(s, -0.02, 0.05));
      fx.rain = mix(1.1, 0.006, still);
      fx.swell = mix(1, 0.5, still);
      fx.env = mix(1.1, 0.75, still);
      fx.sky = mix(0.72, 0.4, still);
      fx.bloom = 0.36;
      fx.flash = hit(t, 61, 12) * 0.2 + hit(t, 65, 15) * 0.42;
      fx.split = hit(t, 58, 8) * 0.4 + hit(t, 61, 5) * 0.9 + hit(t, 65, 6) * 1.1;
      fx.zoom = hit(t, 65, 9) * 0.14;
      fx.rays = hit(t, 65, 2.4) * 0.45;
      fx.raysAt.set(tall ? 0 : KX, 1, KZ);
      fx.turn = 0.2 + (t - beat(57)) * 0.13;
      fx.rings.push({ x: tall ? 0 : KX, z: KZ, age: s, power: 2.4 }, { x: tall ? 0 : KX, z: KZ, age: s - 0.3, power: 1.5 }, { x: tall ? 0 : KX, z: KZ, age: w - 0.1, power: 1.3 });
      glow.material.uniforms.uP.value = 0.05 + (s < 0 ? 0 : 0.07 * (1 - rest) + 0.3 * Math.exp(-s * 2));
    },
  };
}
