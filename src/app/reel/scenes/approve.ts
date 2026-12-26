import { CanvasTexture, Color, Group, Mesh, MeshStandardMaterial, Object3D, PlaneGeometry, ShaderMaterial, SRGBColorSpace, Vector3 } from "three";
import { beat } from "../cuts";
import { back, facing, find, fit, hit, into, lerp3, mix, orbit, ramp, rise, smooth, speed, type Kit, type Scene } from "../kit";
import { haze } from "../world";
import { upright } from "./screens";
import { FIT } from "./upflow";

const SIZE = 43;
const MINT = "#3ee6c2", AMBER = "#f2b155";

function paint(w: number, h: number, draw: (x: CanvasRenderingContext2D, font: (weight: number, size: number) => string) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const family = getComputedStyle(document.body).fontFamily;
  draw(c.getContext("2d")!, (weight, size) => `${weight} ${size}px ${family}`);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const legend = () => paint(1024, 700, (x, font) => {
  x.fillStyle = "#000";
  x.fillRect(0, 0, 1024, 700);
  x.fillStyle = "#fff";
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.font = font(600, 196);
  x.fillText("Approve", 512, 360, 880);
});
/** The message and the two tasks from Clawtrate's own screenshot, drawn again so they stay sharp up close. */
const message = () => paint(1536, 236, (x, font) => {
  x.fillStyle = MINT;
  x.beginPath();
  x.roundRect(4, 4, 1528, 228, 60);
  x.fill();
  x.fillStyle = "#07231d";
  x.font = font(500, 50);
  x.fillText("Put the book club questions in a task, and compare", 62, 102, 1420);
  x.fillText("the trail apps in another one. Tell me when they need me.", 62, 172, 1420);
});
const task = (title: string, line: string, status: string, colour: string) => paint(1200, 420, (x, font) => {
  x.fillStyle = "#1b1d1f";
  x.strokeStyle = status === "Working" ? "#34383b" : AMBER;
  x.lineWidth = status === "Working" ? 4 : 9;
  x.beginPath();
  x.roundRect(8, 8, 1184, 404, 58);
  x.fill();
  x.stroke();
  x.fillStyle = "#a3a6a8";
  x.font = font(500, 46);
  x.fillText("Started a task", 70, 104);
  x.fillStyle = "#fff";
  x.font = font(600, 82);
  x.fillText(title, 70, 212, 1060);
  x.fillStyle = "#a3a6a8";
  x.font = font(500, 46);
  x.fillText(line, 70, 292, 1060);
  x.fillStyle = colour;
  x.font = font(600, 60);
  x.textAlign = "right";
  x.fillText(status, 1130, 108);
});

const CW = 4.3, CH = CW * 0.35;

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

  const plate = (w: number, h: number, map: CanvasTexture, other = map) => new Mesh(new PlaneGeometry(w, h), new ShaderMaterial({
    transparent: true, side: 2,
    uniforms: { uTex: { value: map }, uOther: { value: other }, uWait: { value: 0 }, uRun: { value: -1 }, uGain: { value: 1 }, uMint: { value: new Color(MINT) }, uAmber: { value: new Color(AMBER) } },
    vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex, uOther; uniform float uWait, uRun, uGain; uniform vec3 uMint, uAmber; varying vec2 v;
      void main(){
        vec4 c = mix(texture2D(uTex, v), texture2D(uOther, v), uWait);
        if (uRun >= 0.) {
          /* A light runs along the bottom of a task while it is being worked on. */
          float x = (v.x - .058) / .884, on = step(0., x) * step(x, 1.) * step(.115, v.y) * step(v.y, .155);
          float head = fract(uRun), tail = head - x;
          float lit = tail >= 0. ? exp(-tail * 3.2) : exp(-(tail + 1.) * 3.2) * .6;
          c.rgb = mix(c.rgb, mix(vec3(.05), mix(uMint, uAmber, uWait) * 1.5, mix(lit, .85, uWait)), on);
        }
        if (c.a < .02) discard;
        gl_FragColor = vec4(c.rgb * uGain, c.a);
      }`,
  }));
  const say = plate(5, 5 * (236 / 1536), message());
  const trail = ["Trail apps compared", "Compare three trail apps: offline maps, price"] as const, book = ["Book club questions", "Ten questions for chapters 4 to 6"] as const;
  const left = plate(CW, CH, task(...trail, "Working", MINT));
  const right = plate(CW, CH, task(...book, "Working", MINT), task(...book, "Waiting for you", AMBER));
  say.renderOrder = 1; left.renderOrder = right.renderOrder = 2;
  const work = kit.letters("Agents work", 1), yes = kit.letters("You approve", 1);
  const start = new Object3D(), glow = haze("#ff9a35", 15);
  glow.position.set(0, 2.2, -6);
  group.add(key, say, left, right, work, yes, glow);

  return {
    group,
    jolts: [[58, 0.5], [58.5, 0.5], [61, 0.9], [65, 2]],
    shots: [
      { k: 57, view: (u, s, tall, va) => {
        const f = facing(start, 5.3, 9, FIT, va, 1), r = smooth(ramp(u, 0.02, 0.42)), g = speed(u, 0.5);
        const pos = lerp3(f.pos, tall ? [0.3, 2.0, 9.6] : [mix(-1.5, 0.8, g), mix(1.6, 2.0, g), 8.6], r), look = lerp3(f.look, tall ? [0, 2.7, 0] : [0, 2.5, 0], r);
        return { pos, look, roll: mix(0, mix(-0.03, 0.01, g), r), fov: 0, half: mix(FIT, tall ? 0.54 : 0.4, r), shift: [0, 0.36 * r] };
      } },
      /* One of them stops. Down to the key, and round it while nothing else moves. */
      { k: 61, join: { how: "move", pre: 0.12, post: 1.3 }, view: (u, s, tall) => { const r = smooth(u), c: [number, number, number] = [tall ? 0 : 1.95, 0, 1.4]; return { pos: orbit(c, mix(-26, 12, r), mix(6.7, 6.1, r), mix(3.0, 3.3, r)), look: [c[0], tall ? 1.9 : 2.2, 0.6], fov: tall ? 28 : 38, roll: mix(0.04, -0.02, r) }; } },
      { k: 65, join: { how: "move", pre: 0.05, post: 0.7, arc: [0, 0.3, 0.6] }, view: (u, s, tall) => { const r = speed(u, 0.3); return { pos: lerp3([tall ? 0 : 2.4, 1.5, 8.4], [tall ? 0 : -0.7, 1.9, 9], r), look: tall ? [0, 2.4, 0] : [0, 2.0, 0], fov: tall ? 22 : 36 }; } },
    ],
    at(t, fx, now, tall) {
      const s = t - beat(65), w = t - beat(61), waiting = w >= 0 && s < 0;
      start.position.set(0, tall ? 5.1 : 3.95, -0.4);
      start.updateMatrixWorld();
      say.position.copy(start.position);
      say.position.y += smooth(ramp(t, beat(58.6), beat(59.4))) * 0.12;
      say.scale.setScalar(tall ? 0.86 : 1);
      say.visible = t < beat(61.4);
      say.material.uniforms.uGain.value = mix(0.92, 0.5, smooth(ramp(t, beat(58.6), beat(59.6)))) * (1 - ramp(t, beat(60.9), beat(61.35)));

      const lift = smooth(ramp(w, 0.05, 0.6)) * (1 - smooth(ramp(s, 0.1, 0.6)));
      /* Each task drops out of the message on its own half beat. */
      const place = (m: typeof left, k: number, x: number, y: number, z: number, turn: number) => {
        const u = back(ramp(t, beat(k), beat(k) + 0.42), 1.1);
        m.visible = t > beat(k);
        m.position.set(mix(start.position.x + x * 0.3, x, u), mix(start.position.y, y, u) + Math.sin(now * 0.8 + x) * 0.02, mix(start.position.z - 0.1, z, u));
        m.rotation.set(0, turn * u, 0);
        m.scale.setScalar(mix(0.25, tall ? 0.92 : 1, u));
      };
      place(left, 58, tall ? 0 : -2.3, tall ? 4.05 : 2.6, -0.3, tall ? 0 : 0.1);
      place(right, 58.5, tall ? 0 : 2.3, (tall ? 2.7 : 2.6) + lift * 0.12, -0.3, tall ? 0 : -0.1);
      const run = Math.max(0, t - beat(58)) * 0.62, pause = beat(61) - beat(58);
      const ran = (w < 0 ? run : pause * 0.62 + Math.max(0, s) * 0.62);
      left.material.uniforms.uRun.value = ran;
      right.material.uniforms.uRun.value = ran + 0.4;
      right.material.uniforms.uWait.value = waiting ? 1 : 0;
      right.material.uniforms.uGain.value = waiting ? 1.05 + 0.2 * Math.sin(now * 3) + hit(t, 61, 5) * 1.4 : 1 + (s >= 0 ? Math.exp(-s * 3) : 0);
      left.material.uniforms.uGain.value = waiting ? mix(1, 0.28, ramp(w, 0, 0.3)) : 1;

      /* The key comes up out of the water in front of the task that stopped. The press slams it together. */
      const apart = s < 0 ? 0.13 + Math.sin(now * 0.7) * 0.006 - into(ramp(s, -0.16, 0), 2) * 0.13 : 0;
      const down = s < 0 ? 0 : Math.exp(-s * 5) * Math.cos(s * 11) * 0.0052;
      parts.forEach((p) => {
        p.mesh.position.copy(p.home).addScaledVector(p.way, apart);
        if (p.mesh.name === "cap" || p.mesh.name === "cap_top" || p.mesh.name === "stem") p.mesh.position.y -= Math.max(0, down);
      });
      const come = back(ramp(w, 0.05, 0.75), 0.8), go = into(ramp(s, 0.45, 1), 2);
      key.visible = w > 0.05 && go < 1;
      key.position.set(tall ? 0 : 1.95, mix(-1.6, 0.95, come) - go * 2.6 + Math.sin(now * 0.8) * 0.015 - (s > 0 ? Math.exp(-s * 6) * 0.12 : 0), 1.5);
      key.rotation.set(mix(0.12, 0.62, come) * (1 - smooth(ramp(s, 0, 0.4)) * 0.7), 0, 0);
      key.scale.setScalar(SIZE * 0.86);
      ink.emissiveIntensity = s < 0 ? 0.6 + 0.3 * Math.sin(now * 3) : 1.1 + 2.5 * Math.exp(-s * 4);

      const width = tall ? 3.1 : 4.6;
      fit(work, width);
      fit(yes, width);
      work.position.set(0, 0.05, tall ? 1.6 : 1.4);
      yes.position.set(tall ? 0 : -0.6, 0.05, tall ? 1.8 : 1.4);
      rise(work, t - beat(59), beat(60.85) - beat(59), 0.025);
      rise(yes, s - 0.12, 99, 0.03);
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
      fx.raysAt.set(tall ? 0 : 1.95, 1, 1.5);
      fx.turn = 0.2 + (t - beat(57)) * 0.13;
      fx.dark = into(ramp(t, beat(68.6), beat(69)), 2) * 0.75;
      fx.rings.push({ x: tall ? 0 : 1.95, z: 1.5, age: s, power: 2.4 }, { x: tall ? 0 : 1.95, z: 1.5, age: s - 0.3, power: 1.5 }, { x: tall ? 0 : 1.95, z: 1.5, age: w - 0.1, power: 1.3 });
      glow.material.uniforms.uP.value = 0.05 + (s < 0 ? 0 : 0.07 + 0.3 * Math.exp(-s * 2));
    },
  };
}
