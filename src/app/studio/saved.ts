import { CUTS } from "./gl/cuts.ts";
import { FX } from "./gl/fx.ts";
import { TRACKS, clip, type Clip, type Fx, type Num, type Words } from "./project.ts";

type Loose = Record<string, unknown>;
const thing = (x: unknown): x is Loose => typeof x === "object" && x !== null && !Array.isArray(x);
const real = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const one = <T extends string>(x: unknown, of: readonly T[], or: T): T => (of.includes(x as T) ? (x as T) : or);
const whole = (x: unknown, or: number, min = 0) => (real(x) ? Math.max(min, Math.round(x)) : or);

function number(x: unknown, or: Num): Num {
  if (real(x)) return x;
  const keys = Array.isArray(x) ? x.filter((k): k is { f: number; v: number } => thing(k) && real(k.f) && real(k.v)).map(({ f, v }) => ({ f, v })) : [];
  return keys.length ? keys.sort((a, b) => a.f - b.f) : or;
}

function effect(x: unknown): Fx[] {
  const d = thing(x) && FX.find((f) => f.id === x.type);
  if (!d || !thing(x) || typeof x.id !== "string") return [];
  const v = thing(x.v) ? x.v : {};
  return [{ id: x.id, type: d.id, when: one(x.when, ["hold", "hit", "beat"], d.when), fade: whole(x.fade, 12, 1), off: x.off === true, v: Object.fromEntries(d.params.map((p) => [p.id, number(v[p.id], p.def)])) }];
}

function text(x: unknown): Words | undefined {
  if (!thing(x) || typeof x.text !== "string") return;
  return { text: x.text, font: one(x.font, ["sans", "serif", "mono"], "serif"), size: real(x.size) ? x.size : 0.2, color: typeof x.color === "string" ? x.color : "#fff3e0", outline: x.outline === true, enter: one(x.enter, ["cut", "type", "rise", "beat"], "cut"), late: whole(x.late, 0) };
}

function readClip(x: unknown): Clip[] {
  if (!thing(x) || typeof x.id !== "string" || !real(x.at) || !real(x.len) || x.len < 1 || !TRACKS.includes(x.track as Clip["track"])) return [];
  const d = clip({ track: x.track as Clip["track"], at: whole(x.at, 0), len: whole(x.len, 1, 1) }), cut = thing(x.cut) && CUTS.some((c) => c.id === (x.cut as Loose).id) ? (x.cut as Loose) : undefined;
  const part = Array.isArray(x.part) && real(x.part[0]) && real(x.part[1]) && x.part[1] > x.part[0] ? [x.part[0], x.part[1]] as [number, number] : undefined, link = thing(x.link) && typeof x.link.href === "string" && /^(https?:|mailto:|\/)/.test(x.link.href) ? { href: x.link.href, label: String(x.link.label) } : undefined;
  return [{
    ...d, id: x.id, media: typeof x.media === "string" ? x.media : undefined, from: real(x.from) ? x.from : 0, speed: real(x.speed) && x.speed > 0 ? x.speed : 1, ramp: one(x.ramp, ["even", "burst", "rush", "dip"], "even"), part, back: x.back === true,
    words: text(x.words), x: number(x.x, 0), y: number(x.y, 0), scale: number(x.scale, 1), rot: number(x.rot, 0), opacity: number(x.opacity, 1), gain: number(x.gain, 1),
    blend: one(x.blend, ["normal", "add", "screen", "multiply", "overlay", "difference"], "normal"), fit: one(x.fit, ["cover", "contain"], "cover"), flip: x.flip === true,
    crop: d.crop.map((_, i) => (Array.isArray(x.crop) && real(x.crop[i]) ? Math.min(0.95, Math.max(0, x.crop[i])) : 0)) as Clip["crop"],
    fadeIn: whole(x.fadeIn, 0), fadeOut: whole(x.fadeOut, 0), fx: Array.isArray(x.fx) ? x.fx.flatMap(effect) : [], cut: cut && { id: cut.id as string, len: whole(cut.len, 12, 2) }, link,
  }];
}

/** Reads a saved project. Whatever is broken or from another version is left out, and with nothing usable there is no project. */
export function readSaved(json: string | null): { clips: Clip[]; size?: [number, number] } | undefined {
  let x: unknown;
  try { x = JSON.parse(json ?? "null"); } catch { return; }
  if (!thing(x) || !Array.isArray(x.clips)) return;
  const seen = new Set<string>(), clips = x.clips.flatMap(readClip).filter((c) => !seen.has(c.id) && seen.add(c.id));
  if (x.clips.length && !clips.length) return;
  const s = x.size, fine = (n: unknown) => real(n) && n >= 16 && n <= 1920 && n % 2 === 0;
  return { clips, size: Array.isArray(s) && fine(s[0]) && fine(s[1]) ? [s[0], s[1]] : undefined };
}
