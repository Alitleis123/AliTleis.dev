/**
 * The reel's timing. The song runs at 85.8 beats a minute and every cut sits on
 * one of its beats, so the whole edit is written in beats rather than seconds.
 */
export const BEAT = 0.69931;
const FIRST = 0.61;
export const beat = (k: number) => FIRST + BEAT * k;
export const beatOf = (t: number) => (t - FIRST) / BEAT;

/** `rest` is where it waits when you jump to it with the reel stopped. */
export type Chapter = { id: string; label: string; from: number; to: number; rest: number };

/** Each chapter's first beat. The last number is where the reel hands back to the window. */
const PLAN: [string, string, number][] = [
  ["who", "Ali", 1],
  ["edits", "Edits", 9],
  ["upflow2x", "Upflow2x", 33],
  ["eternalmonitor", "EternalMonitor", 46],
  ["clawtrate", "Clawtrate", 57],
  ["lincoln-lab", "Lincoln Lab", 69],
];
const LAST = 97;
/** Most of them wait just after they start. "My edits" waits on the phone, because you can pick it up. */
const RESTS: Record<string, number> = { edits: 15.6 };

export const CHAPTERS: Chapter[] = PLAN.map(([id, label, k], i) => ({ id, label, from: beat(k), to: beat(PLAN[i + 1]?.[2] ?? LAST), rest: RESTS[id] ? beat(RESTS[id]) : beat(k) + 1.4 }));
export const START = beat(1);
export const END = beat(LAST);
export const chapterAt = (t: number) => Math.max(0, CHAPTERS.findLastIndex((c) => t >= c.from));
/** 1 on every beat, falling away before the next. */
export const kickAt = (t: number) => { const k = beatOf(t); return Math.exp(-(k - Math.floor(k)) * 5); };
