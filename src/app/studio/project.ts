import { FX } from "./gl/fx.ts";
import type { Blend, When } from "./gl/types";

/** The timeline counts in whole frames. Places inside a file are in seconds. */
export const FPS = 30;

/** Top of the picture first, then the sound. */
export const TRACKS = ["V4", "V3", "V2", "V1", "A1", "A2", "A3"] as const;
export type TrackId = (typeof TRACKS)[number];
export const isVideo = (t: TrackId) => t[0] === "V";

/** `f` counts from the clip's first frame. */
export type Key = { f: number; v: number };
export type Num = number | Key[];

export type Fx = { id: string; type: string; when: When; /** Frames a hit takes to fade. */ fade: number; off?: boolean; v: Record<string, Num> };
export type Font = "sans" | "serif" | "mono";
export type Words = { text: string; font: Font; size: number; color: string; outline: boolean; enter: "cut" | "type" | "rise" | "beat"; /** Frames that ran before this clip, when it is the second half of a cut. */ late?: number };
/** How a clip spreads its speed: the same all through, fast then slow, slow then fast, or fast at both ends. */
export type Ramp = "even" | "burst" | "rush" | "dip";

export type Clip = {
  id: string;
  track: TrackId;
  at: number;
  len: number;
  /** None for words and adjustments. */
  media?: string;
  /** The earliest moment of the file it uses. Played backwards, that is its last frame. */
  from: number;
  /** Seconds of the file for each second on the timeline. */
  speed: number;
  ramp: Ramp;
  /** The stretch of the ramp it plays, from 0 to 1. None is all of it. */
  part?: [number, number];
  back: boolean;
  words?: Words;
  x: Num; y: Num; scale: Num; rot: Num; opacity: Num; gain: Num;
  blend: Blend;
  fit: "cover" | "contain";
  flip: boolean;
  crop: [number, number, number, number];
  fadeIn: number;
  fadeOut: number;
  fx: Fx[];
  /** The transition out of whatever comes right before it. */
  cut?: { id: string; len: number };
  /** The "Make it hit" button did the look of this one, so it may do it again. */
  auto?: boolean;
};

export type Project = { id: string; name: string; size: [number, number]; clips: Clip[] };
/** The part of a file a clip may use. */
export type Span = { from: number; to: number };
export type Spans = (media: string) => Span | undefined;

let count = 0;
export const uid = () => `${Date.now().toString(36)}${(count++).toString(36)}`;
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export const end = (c: Clip) => c.at + c.len;
export const total = (clips: Clip[]) => clips.reduce((n, c) => Math.max(n, end(c)), 0);

export const clip = (c: Partial<Clip> & Pick<Clip, "track" | "at" | "len">): Clip => ({
  id: uid(), from: 0, speed: 1, ramp: "even", back: false, x: 0, y: 0, scale: 1, rot: 0, opacity: 1, gain: 1,
  blend: "normal", fit: "cover", flip: false, crop: [0, 0, 0, 0], fadeIn: 0, fadeOut: 0, fx: [], ...c,
});

/** An effect the way it is when you first put it on, apart from what `v` and `more` say. */
export function newFx(type: string, v: Record<string, number> = {}, more: Partial<Fx> = {}): Fx {
  const d = FX.find((x) => x.id === type)!;
  return { id: uid(), type, when: d.when, fade: 12, ...more, v: { ...Object.fromEntries(d.params.map((p) => [p.id, p.def])), ...v } };
}

/** What a number is at this frame. Between two keys it eases. */
export function num(n: Num, f: number): number {
  if (typeof n === "number") return n;
  const i = n.findIndex((k) => k.f > f);
  if (i === 0) return n[0].v;
  if (i < 0) return n[n.length - 1].v;
  const a = n[i - 1], b = n[i], u = (f - a.f) / (b.f - a.f);
  return a.v + (b.v - a.v) * u * u * (3 - 2 * u);
}

/** Changes a number here. Once it has keys, that means setting one at this frame. */
export function setNum(n: Num, f: number, v: number): Num {
  if (typeof n === "number") return v;
  return [...n.filter((k) => k.f !== f), { f, v }].sort((a, b) => a.f - b.f);
}

/** Adds a key at this frame, or takes it away. Taking the last one leaves a plain number. */
export function toggleKey(n: Num, f: number): Num {
  if (typeof n === "number") return [{ f, v: n }];
  if (!n.some((k) => k.f === f)) return setNum(n, f, num(n, f));
  const left = n.filter((k) => k.f !== f);
  return left.length ? left : num(n, f);
}

const shift = (n: Num, by: number): Num => (typeof n === "number" ? n : n.map((k) => ({ ...k, f: k.f - by })));
const NUMS = ["x", "y", "scale", "rot", "opacity", "gain"] as const;
/** Keys stay on the same picture when a clip starts later or earlier. */
const shiftKeys = (c: Clip, by: number): Clip => ({
  ...c,
  ...Object.fromEntries(NUMS.map((k) => [k, shift(c[k], by)])),
  fx: c.fx.map((e) => ({ ...e, v: Object.fromEntries(Object.entries(e.v).map(([k, n]) => [k, shift(n, by)])) })),
});
export const keysOf = (c: Clip) => [...new Set([...NUMS.map((k) => c[k]), ...c.fx.flatMap((e) => Object.values(e.v))].flatMap((n) => (typeof n === "number" ? [] : n.map((k) => k.f))))].filter((f) => f >= 0 && f < c.len);

const RAMPS: Record<Ramp, (u: number) => number> = {
  even: (u) => u,
  burst: (u) => 0.16 * u + 0.84 * (1 - (1 - u) ** 3),
  rush: (u) => 0.16 * u + 0.84 * u ** 3,
  dip: (u) => 0.16 * u + 0.84 * (0.5 + 4 * (u - 0.5) ** 3),
};

/** Before its start and past its end a ramp carries on at the speed it had there. */
function curve(r: Ramp, u: number) {
  const g = RAMPS[r], edge = { even: [1, 1], burst: [2.68, 0.16], rush: [0.16, 2.68], dip: [2.68, 2.68] }[r];
  return u < 0 ? edge[0] * u : u > 1 ? 1 + edge[1] * (u - 1) : g(u);
}

/** How much of the file it runs through, in seconds. */
export const used = (c: Clip) => (c.len / FPS) * c.speed;
/** Which moment of its file shows at frame `f` of the clip. */
export function timeAt(c: Clip, f: number) {
  const [a, b] = c.part ?? [0, 1], low = curve(c.ramp, a), u = (curve(c.ramp, a + ((b - a) * f) / c.len) - low) / (curve(c.ramp, b) - low);
  return c.from + used(c) * (c.back ? 1 - u : u);
}

/** The same clip from its frame `a` to its frame `b`, either of which can be outside of it. Every frame keeps its picture. */
function piece(c: Clip, a: number, b: number): Clip {
  const len = b - a, x = timeAt(c, a), y = timeAt(c, b), [p, q] = c.part ?? [0, 1], at = (f: number) => p + ((q - p) * f) / c.len;
  if (c.ramp === "even") return { ...c, len, from: Math.min(x, y) };
  return { ...c, len, from: Math.min(x, y), speed: (Math.abs(y - x) * FPS) / len, part: [at(a), at(b)] };
}

/** Splits every clip the line `f` goes through, out of the ones in `ids`. */
export function split(clips: Clip[], f: number, ids?: Set<string>): Clip[] {
  return clips.flatMap((c) => {
    const n = f - c.at;
    if (n <= 0 || n >= c.len || (ids && !ids.has(c.id))) return [c];
    const late = c.words && { ...c.words, late: (c.words.late ?? 0) + n };
    return [
      { ...piece(c, 0, n), fadeOut: 0 },
      /* Text that was halfway in stays halfway in, and a hit at the start doesn't hit again. */
      { ...shiftKeys(piece(c, n, c.len), n), id: uid(), at: f, fadeIn: 0, cut: undefined, words: late, fx: shiftKeys(c, n).fx.filter((e) => e.when !== "hit").map((e) => ({ ...e, id: uid() })) },
    ];
  });
}

/** Moves one end of a clip to frame `f`, as far as there is footage. Stretching changes the speed instead and keeps the footage. */
export function trim(c: Clip, side: "start" | "end", f: number, spans: Spans, stretch = false): Clip {
  const span = c.media ? spans(c.media) : undefined;
  let len = Math.max(1, side === "start" ? end(c) - Math.max(0, f) : f - c.at);
  if (stretch) {
    if (!span) return trim(c, side, f, spans);
    const secs = used(c);
    len = clamp(len, Math.max(1, Math.ceil((secs * FPS) / 8)), Math.max(1, Math.floor((secs * FPS) / 0.1)));
    const out = { ...c, len, speed: (secs * FPS) / len };
    return side === "start" ? { ...out, at: end(c) - len } : out;
  }
  const cutTo = (n: number) => (side === "start" ? piece(c, c.len - n, c.len) : piece(c, 0, n));
  const fits = (n: number) => { const p = cutTo(n); return !span || (p.from > span.from - 1e-6 && p.from + used(p) < span.to + 1e-6); };
  while (len > c.len && !fits(len)) len--;
  const out = cutTo(len), grew = len - c.len;
  return side === "start" ? { ...shiftKeys(out, -grew), at: c.at - grew } : out;
}

/** Plays a clip at another speed without moving its cuts. It uses less or more of the footage, and only gets shorter when the footage runs out. */
export function retime(c: Clip, speed: number, spans: Spans): Clip {
  const span = c.media ? spans(c.media) : undefined, stop = c.from + used(c), want = (c.len / FPS) * speed;
  const have = Math.min(want, !span ? want : c.back ? stop - span.from : span.to - c.from), len = Math.max(1, Math.round((have * FPS) / speed));
  return { ...c, len, speed, from: c.back ? Math.max(span?.from ?? 0, stop - (len / FPS) * speed) : c.from };
}

/** Moves every key on frame `f` to frame `to`. */
export function moveKeys(c: Clip, f: number, to: number): Clip {
  const go = (n: Num): Num => (typeof n === "number" || !n.some((k) => k.f === f) ? n : [...n.filter((k) => k.f !== to || k.f === f).map((k) => (k.f === f ? { ...k, f: to } : k))].sort((a, b) => a.f - b.f));
  return { ...c, ...Object.fromEntries(NUMS.map((k) => [k, go(c[k])])), fx: c.fx.map((e) => ({ ...e, v: Object.fromEntries(Object.entries(e.v).map(([k, n]) => [k, go(n)])) })) };
}

/** Puts clips down. Whatever was under them on the same track is cut away. */
export function place(clips: Clip[], put: Clip[]): Clip[] {
  const ids = new Set(put.map((c) => c.id));
  let under = clips.filter((c) => !ids.has(c.id));
  for (const p of put) {
    under = under.flatMap((c) => (c.track === p.track && c.at < end(p) && end(c) > p.at ? split(split([c], p.at), end(p)).filter((s) => s.at < p.at || s.at >= end(p)) : [c]));
  }
  return [...under, ...put];
}

/** With `close`, everything after a clip on its track moves up to fill the hole. */
export function remove(clips: Clip[], ids: Set<string>, close = false): Clip[] {
  const gone = clips.filter((c) => ids.has(c.id));
  return clips.filter((c) => !ids.has(c.id)).map((c) => {
    const by = close ? gone.reduce((n, g) => n + (g.track === c.track && g.at < c.at ? g.len : 0), 0) : 0;
    return by ? { ...c, at: c.at - by } : c;
  });
}

/** Puts other footage in a clip and keeps its length, place, effects and transition. Footage that is too short slows down to fill it. */
export function swap(c: Clip, media: string, span: Span | undefined): Clip {
  const have = span ? span.to - span.from : Infinity;
  return { ...c, media, from: span?.from ?? 0, back: false, words: undefined, ramp: span ? c.ramp : "even", part: undefined, speed: Math.min(1, (have * FPS) / c.len) };
}

/** The closest of `points` to any of `edges`, as how far to move. Nothing within reach is 0. */
export function snap(edges: number[], points: number[], reach: number) {
  let best = 0, near = reach;
  for (const e of edges) for (const p of points) if (Math.abs(p - e) < near) { near = Math.abs(p - e); best = p - e; }
  return { by: best, to: near < reach ? points.find((p) => edges.some((e) => Math.abs(p - e - best) < 1e-6)) : undefined };
}

/** Whether nothing but clips that touch lies between these two, so one runs on into the other. */
export function joined(row: Clip[], a: Clip, b: Clip): boolean {
  let c: Clip | undefined = a;
  while (c && c !== b) { const stop: number = end(c); c = row.find((x) => x.at === stop); }
  return c === b;
}

/** The clip right before this one, touching it. */
export const before = (clips: Clip[], c: Clip) => clips.find((b) => b.track === c.track && end(b) === c.at);

/** How strong an effect is at frame `f` of its clip. `since` is how many frames ago the last beat was. */
export function envelope(e: Fx, f: number, since: number) {
  if (e.when === "hold") return 1;
  const x = clamp(1 - (e.when === "hit" ? f : since) / e.fade, 0, 1);
  return x * x;
}
