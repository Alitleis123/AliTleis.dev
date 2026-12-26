/**
 * The reel's timing. The song runs at 85.8 beats a minute and every cut sits on
 * one of its beats, so the whole edit is written in beats rather than seconds.
 */
export const BEAT = 0.69931;
const FIRST = 0.61;
export const beat = (k: number) => FIRST + BEAT * k;
export const beatOf = (t: number) => (t - FIRST) / BEAT;

export type Chapter = { id: string; label: string; from: number; to: number };

/** Each chapter's first beat. The last number is where the reel hands back to the window. */
const PLAN: [string, string, number][] = [
  ["who", "Ali", 1],
  ["edits", "Edits", 13],
  ["upflow2x", "Upflow2x", 25],
  ["eternalmonitor", "EternalMonitor", 37],
  ["eternal-summary", "Eternal Summary", 49],
  ["clawtrate", "Clawtrate", 57],
  ["lincoln-lab", "Lincoln Lab", 69],
  ["experience", "Experience", 81],
];
const LAST = 97;

export const CHAPTERS: Chapter[] = PLAN.map(([id, label, k], i) => ({ id, label, from: beat(k), to: beat(PLAN[i + 1]?.[2] ?? LAST) }));
export const START = beat(1);
export const END = beat(LAST);
export const chapterAt = (t: number) => Math.max(0, CHAPTERS.findLastIndex((c) => t >= c.from));
/** 1 on every beat, falling away before the next. */
export const kickAt = (t: number) => { const k = beatOf(t); return Math.exp(-(k - Math.floor(k)) * 5); };
