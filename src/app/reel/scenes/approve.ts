import { Color, Group, Mesh, MeshStandardMaterial, Object3D, Vector3, type Texture } from "three";
import { beat, beatOf } from "../cuts";
import { back, facing, find, fit, hit, into, lerp3, mix, orbit, out, ramp, rise, smooth, type Kit, type Scene, type View } from "../kit";
import { haze } from "../world";
import { BUBBLE, BUTTON, CHAT, SEEN, block, legend, message, plate, task } from "./chat";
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

const CW = 4.3, CH = CW * 0.35, WIDE = 5, THICK = 0.13;
/** How far out in front the key comes. */
const KZ = 1.5;

/** One message splits into the work of two bots. One needs an answer, and everything holds until the key goes down. */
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

  /* The window from the screen. Its message is a solid thing in front of it. */
  const px = WIDE / BUBBLE.w, tallness = BUBBLE.h * px, words = message(), chat = new Group();
  const say = plate(WIDE, tallness, words), slab = block(WIDE - 0.02, tallness - 0.02, 0.15, THICK, "#1f8f78"), app = plate(CHAT.w * px, CHAT.h * px, kit.textures.tasks);
  app.position.set((CHAT.w / 2 - BUBBLE.x) * px, (BUBBLE.y - CHAT.h / 2) * px, -THICK - 0.03);
  slab.position.z = -THICK / 2 - 0.016;
  chat.add(app, slab, say);
  /* Half of the message is on one side, and what a bot makes of it is on the other. */
  const { bots } = kit.textures;
  const card = (half: number, one: Texture, other = one) => {
    const g = new Group(), said = plate(CW, CH, words), face = plate(CW, CH, one, other), uv = said.geometry.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) + half) / 2);
    said.position.z = THICK / 2 + 0.016;
    face.position.z = -THICK / 2 - 0.016;
    face.rotation.y = Math.PI;
    g.add(block(CW - 0.07, CH - 0.07, 0.19, THICK, "#3a3d41"), said, face);
    return Object.assign(g, { said, face });
  };
  const left = card(0, task(bots, 0, "Marlow", "Checking backups", "On all three machines"));
  const right = card(1, task(bots, 1, "Otto", "Clearing old files", "On the media box"), task(bots, 2, "Otto", "Delete old files?", "This can't be undone.", true));
  const work = kit.letters("Bots work", 1), yes = kit.letters("You approve", 1);
  const start = new Object3D(), glow = haze("#ff9a35", 15);
  glow.position.set(0, 2.2, -6);
  group.add(key, chat, left, right, work, yes, glow);

  return {
    group,
    jolts: [[58, 0.5], [58.5, 0.5], [61, 0.9], [65, 2]],
    shots: [
      /* Back from the message until there is room for what it turns into. */
      { k: 57, view: (u, s, tall, va) => {
        const f = facing(start, WIDE * SEEN[0], WIDE * SEEN[1], FIT, va, 1), r = smooth(ramp(u, 0, 0.42)), g = smooth(ramp(u, 0.1, 1));
        const pos = lerp3(f.pos, tall ? [0.2, 2.6, 9.6] : [mix(-0.9, 0.7, g), 2.35, 8.2], r), look = lerp3(f.look, tall ? [0, 2.7, 0] : [0, 2.15, 0], r);
        return { pos, look, fov: 0, half: mix(FIT, tall ? 0.54 : 0.4, r), shift: [0, 0.2 * r] };
      } },
      /* One of them stops. In on it and its key, and nothing else moves. */
      { k: 61, join: { how: "move", pre: 0.15, post: 1.4 }, view: (u, s, tall) => { const r = smooth(u); return { pos: orbit([0, 0, 0.6], mix(-11, 9, r), mix(7.6, 6.9, r), mix(3.1, 3.3, r)), look: [0, tall ? 2.1 : 2.05, 0.4], fov: 0, half: tall ? 0.64 : 0.42, shift: [0, 0.22] }; } },
      { k: 65, join: { how: "move", pre: 0.05, post: 0.8 }, view: (u, s, tall) => ({ pos: [mix(0.4, -0.25, u), 3.5, mix(7.9, 8.3, u)], look: [0, 0.3, 0.6], fov: 0, half: tall ? 0.62 : 0.38, shift: [0, 0.2] }) },
      /* Over the top of it. The next chapter starts from here. */
      { k: 67, join: { how: "move", pre: 0.5, post: 1.3 }, view: (u, s, tall) => above(67 + 2 * u, [0, 0, KZ], tall) },
    ],
    at(t, fx, now, tall) {
      const k = beatOf(t), s = t - beat(65), w = t - beat(61), waiting = w >= 0 && s < 0, end = into(ramp(k, 66.5, 67.5), 2);
      start.position.set(0, tall ? 3.4 : 2.75, -0.3);
      start.updateMatrixWorld();
      /* The window goes and leaves the message by itself. It leans back like something about to be thrown. */
      const sc = tall ? mix(1, 0.74, smooth(ramp(k, 57, 58))) : 1, wind = smooth(ramp(k, 57.35, 57.95));
      chat.position.copy(start.position);
      chat.scale.setScalar(sc);
      chat.rotation.y = -0.22 * wind;
      chat.visible = k < 58;
      app.material.uniforms.uFade.value = 1 - smooth(ramp(k, 57.05, 57.6));
      app.visible = k < 57.6;
      slab.visible = k > 57.02;
      say.material.uniforms.uGain.value = mix(SEEN[2], 0.8, wind);

      const alone = smooth(ramp(k, 61.05, 62.1)), lift = smooth(ramp(k, 61, 62));
      /* It comes apart in the middle, and each half turns over into a bot with its own part of the work. */
      const flip = (m: typeof left, side: number, x: number, y: number, late: number) => {
        const go = ramp(k, 58 + late, 59.1 + late), u = back(go, 0.9), a = out(go, 2.4), full = tall ? 0.92 : 1;
        m.visible = k >= 58 && end < 1;
        m.said.visible = a < 0.55;
        m.position.set(mix((side * WIDE * sc) / 4, x, u), mix(start.position.y, y, u) + Math.sin(now * 0.8 + side) * 0.02 - end * 5, start.position.z + Math.sin(a * Math.PI) * 0.9);
        m.rotation.set(0, side * Math.PI * a - 0.22 * (1 - a) + (tall ? 0 : side * -0.09 * a * (1 - alone)), 0);
        m.scale.set(mix((WIDE * sc) / 2 / CW, full, a), mix((tallness * sc) / CH, full, a), 1);
      };
      flip(left, -1, tall ? 0 : -2.3, tall ? 4.05 : 2.55, 0);
      flip(right, 1, tall ? 0 : mix(2.3, 0, alone), mix(tall ? 2.5 : 2.55, tall ? 3.7 : 3.3, lift), 0.12);
      right.position.z -= 0.7 * alone;
      /* Once it has its answer it is off. */
      right.position.y += 6 * into(ramp(k, 65.25, 66.1), 2);
      right.visible &&= k < 66.1;
      /* The other one gets out of the way. */
      left.position.y -= 6 * into(ramp(k, 61, 61.9), 1.6);
      const run = Math.max(0, t - beat(58)) * 0.62, pause = beat(61) - beat(58);
      const ran = (w < 0 ? run : pause * 0.62 + Math.max(0, s) * 0.62), one = left.face.material.uniforms, two = right.face.material.uniforms;
      one.uRun.value = ran;
      two.uRun.value = ran + 0.4;
      two.uWait.value = waiting ? 1 : 0;
      two.uGain.value = waiting ? 1.05 + 0.2 * Math.sin(now * 3) + hit(t, 61, 5) * 1.2 : 1 + (s >= 0 ? Math.exp(-s * 3) : 0);
      one.uGain.value = waiting ? mix(1, 0.28, ramp(w, 0, 0.3)) : 1;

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
        mix(right.position.x + (BUTTON.x / 1200 - 0.5) * CW * right.scale.x, 0, come),
        mix(mix(right.position.y + (0.5 - BUTTON.y / 420) * CH * right.scale.y, 0.95, come) + Math.sin(come * Math.PI) * 0.35 + Math.sin(now * 0.8) * 0.015 * come * (1 - rest) - (s > 0 ? Math.exp(-s * 6) * 0.12 : 0), REST, rest),
        mix(right.position.z + 0.1 - 0.0223 * SIZE * size, KZ, come));
      key.rotation.set(mix(Math.PI / 2, 0.62, come) * (1 - smooth(ramp(s, 0, 0.4)) * 0.7) * (1 - rest), 0, 0);
      key.scale.setScalar(SIZE * size);
      ink.emissiveIntensity = s < 0 ? mix(1.8, 0.6 + 0.3 * Math.sin(now * 3), come) : LIT + 2.5 * Math.exp(-s * 4);

      fit(work, tall ? 3.1 : 4.4);
      fit(yes, tall ? 2.7 : 3.4);
      work.position.set(0, 0.05, tall ? 1.5 : 0.5);
      yes.position.set(0, 0.05, 3.5);
      rise(work, t - beat(59), beat(60.9) - beat(59), 0.025);
      rise(yes, s - 0.2, beat(66.9) - beat(65) - 0.2, 0.025);
      const still = ramp(w, 0, 0.12) * (1 - ramp(s, -0.02, 0.05));
      fx.rain = mix(1.1, 0.006, still);
      fx.swell = mix(1, 0.5, still);
      fx.env = mix(1.1, 0.75, still);
      fx.sky = mix(0.72, 0.4, still);
      fx.bloom = 0.36;
      /* The way up from the key keeps its long smear. */
      fx.blur = mix(0.35, 1, ramp(k, 66.4, 66.7));
      fx.flash = hit(t, 61, 12) * 0.2 + hit(t, 65, 15) * 0.42;
      fx.split = hit(t, 58, 8) * 0.4 + hit(t, 61, 5) * 0.9 + hit(t, 65, 6) * 1.1;
      fx.zoom = hit(t, 65, 9) * 0.14;
      fx.rays = hit(t, 65, 2.4) * 0.45;
      fx.raysAt.set(0, 1, KZ);
      fx.turn = 0.2 + (t - beat(57)) * 0.13;
      fx.rings.push({ x: 0, z: KZ, age: s, power: 2.4 }, { x: 0, z: KZ, age: s - 0.3, power: 1.5 }, { x: 0, z: KZ, age: w - 0.1, power: 1.3 });
      glow.material.uniforms.uP.value = 0.05 + (s < 0 ? 0 : 0.07 * (1 - rest) + 0.3 * Math.exp(-s * 2));
    },
  };
}
