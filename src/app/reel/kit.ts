import {
  BufferGeometry, Color, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, ShapePath, Vector3,
  type Material, type Object3D, type Texture,
} from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import { beat } from "./cuts";

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const ramp = (x: number, a: number, b: number) => clamp((x - a) / (b - a));
export const smooth = (x: number) => x * x * (3 - 2 * x);
export const out = (x: number, p = 3) => 1 - Math.pow(1 - clamp(x), p);
export const into = (x: number, p = 3) => Math.pow(clamp(x), p);
/** Overshoots a little, then settles. */
export const back = (x: number, k = 1.4) => { const y = clamp(x) - 1; return 1 + (k + 1) * y * y * y + k * y * y; };
/** The speed ramp from his edits. A shot comes in fast, hangs, and leaves fast. `hang` is how slow the middle gets. */
export const speed = (u: number, hang = 0.35) => { const x = clamp(u) * 2 - 1; return 0.5 + 0.5 * (hang * x + (1 - hang) * x * x * x * x * x); };
/** 1 on a beat, falling to 0 after it. */
export const hit = (t: number, k: number, fall = 6) => { const s = t - beat(k); return s < 0 ? 0 : Math.exp(-s * fall); };

export type View = { pos: [number, number, number]; look: [number, number, number]; fov: number; roll?: number; near?: number; shift?: [number, number] };
export type Shot = { k: number; view: (u: number, s: number, tall: boolean) => View };

export const lerp3 = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
/** A place on a circle around `c`, `deg` from straight in front. */
export const orbit = (c: [number, number, number], deg: number, r: number, y: number): [number, number, number] => [c[0] + Math.sin((deg * Math.PI) / 180) * r, y, c[2] + Math.cos((deg * Math.PI) / 180) * r];

/** What a chapter can ask of the camera's finish on one frame. */
export type Fx = {
  flash: number; zoom: number; split: number; rays: number; raysAt: Vector3; bloom: number; dark: number;
  rain: number; sky: number; env: number; turn: number; swell: number; fog: number;
  rings: { x: number; z: number; age: number; power: number }[];
};

export type Kit = {
  models: Record<string, Group | undefined>;
  textures: Record<string, Texture>;
  letters: (text: string, size: number, look?: Material[]) => Word;
};

export type Scene = {
  group: Group;
  shots: Shot[];
  at: (t: number, fx: Fx, now: number, tall: boolean) => void;
};

/* ── Letters ──────────────────────────────────────────────────────── */

type Face = { glyphs: Record<string, { ha: number; o: string }>; kern: Record<string, number>; resolution: number };
export type Word = Group & { width: number; size: number; lift: number };

export const letterLook = () => [
  new MeshStandardMaterial({ color: "#1a140d", emissive: new Color("#ffe9c9"), emissiveIntensity: 0.8, metalness: 0, roughness: 0.6 }),
  new MeshStandardMaterial({ color: "#c98a3c", metalness: 1, roughness: 0.24, envMapIntensity: 1.5 }),
];

function glyphPath(o: string, k: number) {
  const p = new ShapePath();
  const n = o.split(" ");
  let i = 0;
  const v = () => Number(n[i++]) * k;
  while (i < n.length) {
    const op = n[i++];
    if (op === "m") p.moveTo(v(), v());
    else if (op === "l") p.lineTo(v(), v());
    else if (op === "q") { const x = v(), y = v(); p.quadraticCurveTo(v(), v(), x, y); }
    else if (op === "b") { const x = v(), y = v(); p.bezierCurveTo(v(), v(), v(), v(), x, y); }
  }
  return p;
}

/** Solid letters cut from the site's own serif. Each letter is its own mesh, so they can move one at a time. */
export function typeSetter(face: Face, look: Material[]) {
  const cut = new Map<string, BufferGeometry>();
  const shape = (ch: string) => {
    let g = cut.get(ch);
    if (!g) {
      g = new ExtrudeGeometry(glyphPath(face.glyphs[ch].o, 1 / face.resolution).toShapes(), { depth: 0.13, curveSegments: 7, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.011, bevelOffset: 0.002, bevelSegments: 2 });
      const groups = g.groups;
      g = toCreasedNormals(g, 0.7);
      g.clearGroups();
      groups.forEach((s) => g!.addGroup(s.start, s.count, s.materialIndex));
      g.translate(0, 0, -0.065);
      cut.set(ch, g);
    }
    return g;
  };
  return (text: string, size: number, own?: Material[]) => {
    const word = new Group() as Word;
    let x = 0, last = "";
    for (const ch of text) {
      x += (face.kern[last + ch] ?? 0) / face.resolution;
      if (ch !== " ") {
        const m = new Mesh(shape(ch), own ?? look);
        m.position.x = x;
        m.userData.x = x;
        word.add(m);
      }
      x += face.glyphs[ch].ha / face.resolution - 0.006;
      last = ch;
    }
    word.children.forEach((m) => { m.position.x -= x / 2; m.userData.x = m.position.x; });
    word.scale.setScalar(size);
    word.width = x * size;
    word.size = size;
    word.lift = /[gpqy]/.test(text) ? 0.23 : /[,;]/.test(text) ? 0.15 : 0;
    return word;
  };
}

/**
 * Letters come up out of the water one after another, and go back under.
 * `s` is seconds since they started, `end` how long until they leave.
 */
export function rise(word: Word, s: number, end = 1e9, gap = 0.045, deep = 1.35) {
  const n = word.children.length;
  word.visible = s > 0 && s < end + n * gap * 0.5 + 0.3;
  if (!word.visible) return;
  word.children.forEach((m, i) => {
    const a = (s - i * gap) / 0.55;
    const b = (s - end - i * gap * 0.5) / 0.28;
    const up = back(a, 1.1) * (1 - into(b, 2));
    m.position.y = word.lift - deep * (1 - up);
    m.rotation.x = (1 - out(a)) * -0.9;
    m.rotation.z = (1 - out(a)) * 0.16;
  });
}

export const find = (root: Object3D | undefined, name: string) => root?.getObjectByName(name);
export { Vector3 };
