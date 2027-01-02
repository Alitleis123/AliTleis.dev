import { CUTS } from "./gl/cuts.ts";
import { before, end, newFx, type Clip, type Fx } from "./project.ts";

type Put = [type: string, v?: Record<string, number>, more?: Partial<Fx>];
/** What one clip gets: how it comes in, what goes on it, and how far it creeps closer. */
type Move = { cut?: string; fx?: Put[]; push?: number };
/** One look for a whole timeline. Loud cuts, ordinary ones and quiet ones each take turns through a list of their own. */
export type Mix = { name: string; all: Put[]; loud: Move[]; mid: Move[]; soft: Move[] };

const jolt = (amt: number): Put => ["shake", { amt, speed: 15 }, { when: "hit", fade: 14 }];

export const MIXES: Mix[] = [
  {
    name: "Glow",
    all: [["grade", { exposure: 0, contrast: 0.2, saturation: 0.3, temp: 0.1 }], ["bloom", { amt: 0.36, threshold: 0.74 }]],
    loud: [{ cut: "flash", fx: [["punch", { amt: 0.8 }]] }, { cut: "zoom", fx: [["shake", { amt: 0.45 }]] }, { fx: [["flash", { amt: 0.6 }], jolt(0.8)] }, { cut: "spin", fx: [["rays", { amt: 0.55 }]] }],
    mid: [{ cut: "left", push: 0.08 }, { fx: [["punch", { amt: 0.55 }]] }, { cut: "up", push: 0.08 }, { cut: "slash", fx: [["rays", { amt: 0.4 }]] }],
    soft: [{ cut: "dissolve", push: 0.12 }, { fx: [["rays", { amt: 0.45 }]], push: 0.1 }, { cut: "zoom", push: 0.06 }],
  },
  {
    name: "Manga",
    all: [["grade", { exposure: 0.55, contrast: 0.12, saturation: 0 }]],
    loud: [{ cut: "slash", fx: [["ink", { black: 0.2 }], ["punch", { amt: 0.7 }]] }, { cut: "glitch", fx: [["duo", { dark: 355, light: 40 }], ["shake", { amt: 0.45 }]] }, { fx: [["ink", { black: 0.2 }], ["invert", {}, { fade: 9 }], jolt(0.7)] }],
    mid: [{ fx: [["mono"], ["punch", { amt: 0.5 }]] }, { cut: "left", fx: [["ink", { black: 0.2 }]] }, { cut: "slash", fx: [["duo", { dark: 355, light: 40 }]], push: 0.06 }],
    soft: [{ cut: "dip", fx: [["mono"]], push: 0.1 }, { cut: "slash", fx: [["ink", { black: 0.16, dots: 0.3 }]], push: 0.08 }],
  },
  {
    name: "Tape",
    all: [["grade", { exposure: 0.05, contrast: 0.16, saturation: 0.12, temp: -0.3 }], ["film", { amt: 0.5 }]],
    loud: [{ cut: "glitch", fx: [["rgb", { amt: 0.7 }], ["punch", { amt: 0.55 }]] }, { fx: [["glitch", { amt: 0.9 }], jolt(0.6)] }, { cut: "zoom", fx: [["rgb", { amt: 0.8 }]] }, { fx: [["pixel", { amt: 0.55 }], ["rgb", { amt: 0.6 }]] }],
    mid: [{ fx: [["rgb", { amt: 0.45 }]], push: 0.08 }, { cut: "left", fx: [["rgb", { amt: 0.4 }]] }, { fx: [["glitch", { amt: 0.6 }]], push: 0.05 }],
    soft: [{ cut: "dissolve", fx: [["vignette"]], push: 0.1 }, { fx: [["rgb", { amt: 0.25 }], ["vignette"]], push: 0.08 }],
  },
];

/** Full-screen flashes stay this many frames apart, so there is never more than one a second. */
const REST = 40;
const flashes = (m: Move) => m.cut === "flash" || !!m.fx?.some(([t]) => t === "flash" || t === "invert");
/** Nobody has changed the look of this clip by hand. */
const free = (c: Clip) => c.auto || (!c.fx.length && !c.cut && c.scale === 1);

/**
 * Puts a look on every clip of the bottom picture track. `loud` says how loud the song is where a clip starts,
 * and the loudest of them get the hardest hits. Clips somebody changed by hand stay as they are.
 */
export function mix(clips: Clip[], look: Mix, loud: (c: Clip) => number): Clip[] {
  const low = (["V1", "V2", "V3", "V4"] as const).find((t) => clips.some((c) => c.track === t && c.media));
  const row = clips.filter((c) => c.track === low && c.media).sort((a, b) => a.at - b.at), level = row.map(loud), sorted = [...level].sort((a, b) => a - b);
  const turns = { loud: 0, mid: 0, soft: 0 }, done = new Map<string, Clip>();
  let flashed = -REST;
  row.forEach((c, i) => {
    if (!free(c)) return;
    /* With no song to go by, they take turns. */
    const rank = sorted[0] === sorted[sorted.length - 1] ? [0.9, 0.5, 0.1, 0.5][i % 4] : sorted.findIndex((v) => v >= level[i]) / sorted.length;
    const kind = rank > 0.62 ? "loud" : rank < 0.26 ? "soft" : "mid", list = look[kind], from = turns[kind]++, last = before(clips, c);
    const move = list.map((_, n) => list[(from + n) % list.length]).find((m) => !flashes(m) || c.at - flashed >= REST) ?? {};
    if (flashes(move)) flashed = c.at;
    /* A shot that is over in half a second has no room for a transition at both ends. */
    const room = last ? Math.min(c.len, last.len) : 0, cut = move.cut && room >= 14 ? { id: move.cut, len: Math.min(CUTS.find((x) => x.id === move.cut)!.frames, room) } : undefined;
    done.set(c.id, { ...c, auto: true, cut, fx: [...look.all, ...(move.fx ?? [])].map((p) => newFx(...p)), scale: move.push ? [{ f: 0, v: 1 }, { f: Math.max(1, c.len - 1), v: 1 + move.push }] : 1 });
  });
  return done.size ? clips.map((c) => done.get(c.id) ?? c) : clips;
}

/** A frame just after the first cut a mix changed, for showing it without playing. */
export const firstHit = (clips: Clip[]) => { const c = clips.find((k) => k.auto && k.at > 0); return c && Math.min(end(c) - 1, c.at + 2); };
