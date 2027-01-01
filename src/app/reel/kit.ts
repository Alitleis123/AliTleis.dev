import {
  BufferGeometry, Color, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, Quaternion, ShapePath, Vector3, Vector4,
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

/** `half` sets the lens outright, as the tangent of half its height, and skips the widening for captions and narrow screens. `up` is for the shots that don't have the sky above them. */
export type View = { pos: [number, number, number]; look: [number, number, number]; fov: number; roll?: number; near?: number; shift?: [number, number]; half?: number; up?: [number, number, number] };
/**
 * How the camera gets into a shot. `move` flies there from the shot before it,
 * fastest on the beat. `seam` hides a change of place: the camera leaves at some
 * speed and the next shot picks it up at the same speed. Speeds are per beat,
 * `pre` and `post` are beats either side. Without a join the shot just starts,
 * for the places where the picture already matches.
 */
export type Join =
  | { how: "move"; pre: number; post: number; arc?: [number, number, number] }
  | { how: "seam"; pre: number; post: number; yaw?: number; pitch?: number; roll?: number; push?: number; rise?: number; zoom?: number };
export type Shot = { k: number; join?: Join; view: (u: number, s: number, tall: boolean, va: number) => View };

export const lerp3 = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
/** A place on a circle around `c`, `deg` from straight in front. */
export const orbit = (c: [number, number, number], deg: number, r: number, y: number): [number, number, number] => [c[0] + Math.sin((deg * Math.PI) / 180) * r, y, c[2] + Math.cos((deg * Math.PI) / 180) * r];

/** Where a sign `z` deep has to be to stay in the middle of the screen while the camera goes past. */
export const centre = ({ pos, look }: View, z: number) => mix(look[0], pos[0], (z - look[2]) / (pos[2] - look[2]));

/**
 * How far to stand from a flat picture so it covers the whole screen, and the
 * place to stand. `keep` is how much of it to show.
 */
export function facing(o: Object3D, w: number, h: number, half: number, va: number, keep = 0.96, off: [number, number] = [0, 0]) {
  const p = new Vector3(), q = new Quaternion(), s = new Vector3();
  o.matrixWorld.decompose(p, q, s);
  const d = (Math.min(h, w / va) * keep) / (2 * half);
  const at = p.add(new Vector3(off[0], off[1], 0).applyQuaternion(q)), n = new Vector3(0, 0, 1).applyQuaternion(q);
  const up = new Vector3(0, 1, 0).applyQuaternion(q);
  const eye = at.clone().addScaledVector(n, d);
  /* Leaning the same way the picture does keeps its edges level on screen. */
  const side = new Vector3().crossVectors(new Vector3(0, 1, 0), n).normalize(), top = new Vector3().crossVectors(n, side);
  return { pos: eye.toArray() as [number, number, number], look: at.toArray() as [number, number, number], roll: Math.atan2(-up.dot(side), up.dot(top)) };
}

/** What a chapter can ask of the camera's finish on one frame. */
export type Fx = {
  flash: number; zoom: number; split: number; rays: number; raysAt: Vector3; bloom: number; dark: number;
  rain: number; sky: number; env: number; turn: number; swell: number; fog: number;
  /** The black water. 1 is the river, and 0 is a place that has none. `gloss` is how much it shows of what is above it, and `wood` makes it a desk. */
  water: number; gloss: number; wood: number;
  /** The water's own colour. 0 is black, for when the city is off. */
  tint: number;
  /** How much of the rain is left. */
  wet: number;
  /** 1 leaves the picture alone, for when it is all his own footage: no grain, no dark corners and no colour fringes. */
  clean: number;
  /** A hole in it: its middle, and half its width and depth. */
  hole: Vector4;
  /** How long the shutter stays open. 1 is a long smear, and less keeps a big move sharp. */
  blur: number;
  rings: { x: number; z: number; age: number; power: number }[];
};

export type Kit = {
  /** A phone, which gets fewer of everything. */
  small: boolean;
  models: Record<string, Group | undefined>;
  textures: Record<string, Texture>;
  letters: (text: string, size: number, look?: Material[]) => Word;
  /** Things two chapters both need, so the second one can carry on with them. */
  shared: Map<string, unknown>;
};
/** Makes something the first time a chapter asks for it. */
export const once = <T,>(kit: Kit, name: string, make: () => T): T => {
  if (!kit.shared.has(name)) kit.shared.set(name, make());
  return kit.shared.get(name) as T;
};

export type Scene = {
  group: Group;
  shots: Shot[];
  /** Beats that hit hard enough to shake the camera, with how hard. */
  jolts?: [number, number][];
  at: (t: number, fx: Fx, now: number, tall: boolean, va: number) => void;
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

/** Sets a word to a width on the water. */
export const fit = (word: Word, width: number) => word.scale.setScalar((width * word.size) / word.width);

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

/** Rows of words standing on the water as one sign, each set to its own width. Phones can have their own rows. */
export type Sign = Group & { stand: (at: [number, number, number], widths: number[], tall: boolean) => void; show: (s: number, end?: number, gap?: number) => void };
export function sign(kit: Kit, wide: string[], narrow = wide): Sign {
  const group = new Group() as Sign;
  const sets = [wide, narrow].map((rows, i) => (i && narrow === wide ? [] : rows.map((row) => { const w = kit.letters(row, 1); group.add(w); return w; })));
  if (narrow === wide) sets[1] = sets[0];
  let live = sets[0];
  group.stand = ([x, y, z], widths, tall) => {
    live = sets[tall ? 1 : 0];
    sets.flat().forEach((w) => { if (!live.includes(w)) w.visible = false; });
    let foot = 0.05;
    for (let i = live.length - 1; i >= 0; i--) {
      const w = live[i], k = widths[i] / w.width, hang = w.userData.hang ??= w.lift;
      /* Only the bottom row has to keep its tails out of the water by itself. The rest get the room when they are stacked. */
      w.lift = i === live.length - 1 ? hang : 0;
      foot += i === live.length - 1 ? 0 : hang * k;
      w.scale.setScalar(k);
      w.position.set(x, y + foot, z);
      w.userData.deep = 1.35 + foot / k;
      foot += k * (0.8 + (i === live.length - 1 ? hang : 0));
    }
  };
  group.show = (s, end = 1e9, gap = 0.03) => live.forEach((w, i) => rise(w, s - i * 0.16, end - i * 0.1, gap, w.userData.deep));
  return group;
}

/** A number that counts, in the middle of its group. Every place holds all ten digits and shows one, on a fixed width so it doesn't shake. `+` lands when it is done. */
export type Tally = Group & { set: (n: number, done: number) => void; width: number };
export function tally(kit: Kit): Tally {
  const group = new Group() as Tally;
  const places = [0, 1, 2, 3].map(() => Array.from("0123456789", (d) => { const w = kit.letters(d, 1); group.add(w); return w; }));
  const comma = kit.letters(",", 1), plus = kit.letters("+", 1), wide = Math.max(...places[0].map((w) => w.width)) * 0.98;
  group.add(comma, plus);
  comma.children[0].position.y = 0.02;
  group.width = wide * 4 + comma.width;
  group.set = (n, done) => {
    const text = String(Math.floor(n));
    const long = text.length > 3 ? group.width : wide * text.length;
    /* The + takes its own room, so the whole thing stays in the middle. */
    let x = -long / 2 - wide * Math.max(0, 4 - text.length) - (plus.width / 2) * smooth(done);
    places.forEach((place, i) => {
      const at = text.length - 4 + i, digit = at >= 0 ? Number(text[at]) : -1;
      if (i === 1) { comma.position.x = x + comma.width / 2; if (text.length > 3) x += comma.width; }
      place.forEach((w, d) => { w.visible = d === digit; w.position.x = x + wide / 2; });
      x += wide;
    });
    comma.visible = text.length > 3;
    plus.visible = done > 0;
    plus.position.x = x + plus.width / 2;
    plus.scale.setScalar(Math.max(1e-4, back(done, 2.4)));
  };
  return group;
}

export const find = (root: Object3D | undefined, name: string) => root?.getObjectByName(name);
export { Vector3 };
