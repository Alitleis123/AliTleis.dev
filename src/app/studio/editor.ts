import { CUTS } from "./gl/cuts";
import { FX } from "./gl/fx";
import type { Library, Media } from "./media";
import { readSaved } from "./saved";
import { clip, end, place, swap, uid, type Clip, type Fx, type Project, type TrackId } from "./project";

export type Tool = "pick" | "cut" | "stretch";
const KEEP = "suite:";

/** An effect the way it is when you first put it on. */
export function newFx(type: string): Fx {
  const d = FX.find((x) => x.id === type)!;
  return { id: uid(), type, when: d.when, fade: 12, v: Object.fromEntries(d.params.map((p) => [p.id, p.def])) };
}

/** The project that is open, and everything you can do to it. */
export class Editor {
  clips: Clip[];
  size: [number, number];
  picked = new Set<string>();
  off = new Set<TrackId>();
  tool: Tool = "pick";
  snap = true;
  /** Where the line is, for anything that gets added. The player moves it. */
  frame = 0;
  /** What the picture shows while something is being dragged or looked at, without it being done yet. */
  private trying?: Clip[];
  private past: Clip[][] = [];
  private future: Clip[][] = [];
  private last = { what: "", at: 0 };
  private heard = new Set<() => void>();
  private timer = 0;
  version = 0;

  constructor(readonly project: Project, private lib: Library) {
    let kept: ReturnType<typeof readSaved>;
    try { kept = readSaved(localStorage.getItem(KEEP + project.id)); } catch { /* Not allowed to look. */ }
    /* A visitor's own files open a little later, so clips that use them stay even when they aren't there yet. */
    this.clips = kept?.clips ?? project.clips;
    this.size = kept?.size ?? project.size;
  }

  listen = (f: () => void) => { this.heard.add(f); return () => { this.heard.delete(f); }; };
  now = () => this.version;
  tell() { this.version++; this.heard.forEach((f) => f()); }

  get shown() { return this.trying ?? this.clips; }
  get canUndo() { return this.past.length > 0; }
  get canRedo() { return this.future.length > 0; }
  /** Whether it still is the way it came. */
  get fresh() { return this.clips === this.project.clips; }
  get chosen() { return this.shown.filter((c) => this.picked.has(c.id)); }

  /** Does something to the timeline. Repeats of the same `what` in quick succession, like a slider, undo in one go. */
  edit(clips: Clip[], what = "") {
    this.trying = undefined;
    if (clips === this.clips) return this.tell();
    const now = Date.now(), same = what && what === this.last.what && now - this.last.at < 900;
    if (!same) { this.past.push(this.clips); if (this.past.length > 200) this.past.shift(); }
    this.last = { what, at: now };
    this.future = [];
    this.clips = clips;
    this.keep();
  }
  attempt(clips?: Clip[]) { this.trying = clips; this.tell(); }
  undo() { this.step(this.past, this.future); }
  redo() { this.step(this.future, this.past); }
  private step(from: Clip[][], to: Clip[][]) {
    const c = from.pop();
    if (!c) return;
    to.push(this.clips); this.clips = c; this.trying = undefined; this.last.what = "";
    this.keep();
  }
  private keep() {
    this.tell();
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => { try { localStorage.setItem(KEEP + this.project.id, JSON.stringify({ clips: this.clips, size: this.size })); } catch { /* Full, or not allowed. */ } }, 300);
  }
  /** Takes a file out of the project for good, out of the undo steps too. */
  forget(media: string) {
    if (![this.clips, ...this.past, ...this.future].some((l) => l.some((c) => c.media === media))) return;
    const without = (clips: Clip[]) => clips.filter((c) => c.media !== media);
    this.past = this.past.map(without); this.future = this.future.map(without); this.clips = without(this.clips);
    this.keep();
  }
  /** Puts it back the way it came. It can be undone. */
  reset() { this.picked.clear(); this.edit(this.project.clips); }
  resize(size: [number, number]) { this.size = size; this.keep(); }

  pick(ids: string[], more = false) {
    if (more) ids.forEach((id) => (this.picked.has(id) ? this.picked.delete(id) : this.picked.add(id)));
    else this.picked = new Set(ids);
    this.tell();
  }
  use(tool: Tool) { this.tool = tool; this.tell(); }
  toggle(t: TrackId) { if (!this.off.delete(t)) this.off.add(t); this.off = new Set(this.off); this.tell(); }

  change(id: string, f: (c: Clip) => Clip, what = "") { this.edit(this.clips.map((c) => (c.id === id ? f(c) : c)), what && what + id); }

  /** The clip that effects go to: the one you picked, or the picture under the line. */
  get target() {
    const on = (c: Clip) => c.track[0] === "V" && c.at <= this.frame && this.frame < end(c);
    return this.clips.find((c) => this.picked.has(c.id) && c.track[0] === "V") ?? (["V1", "V2", "V3", "V4"] as const).map((t) => this.clips.find((c) => c.track === t && on(c))).find(Boolean);
  }

  private free(tracks: TrackId[], at: number, len: number) { return tracks.find((t) => !this.clips.some((c) => c.track === t && c.at < at + len && end(c) > at)) ?? tracks[0]; }

  make(m: Media, at: number, track?: TrackId): Clip {
    const len = m.kind === "image" ? 90 : Math.max(1, Math.round((m.to - m.from) * 30)), sound = m.kind === "audio";
    const t = track && (track[0] === "A") === sound ? track : this.free(sound ? ["A2", "A3", "A1"] : ["V1", "V2", "V3", "V4"], at, len);
    return clip({ track: t, at, len, media: m.id, from: m.from, gain: m.group === "Sounds" ? 0.6 : 1 });
  }
  add(c: Clip) { this.picked = new Set([c.id]); this.edit(place(this.clips, [c])); return c; }
  addMedia(m: Media, at = this.frame, track?: TrackId) { return this.add(this.make(m, at, track)); }
  addWords(text = "Your words", at = this.frame) {
    return this.add(clip({ track: this.free(["V2", "V3", "V4"], at, 60), at, len: 60, words: { text, font: "serif", size: 0.22, color: "#fff3e0", outline: false, enter: "rise" } }));
  }
  addAdjust(at = this.frame) { return this.add({ ...clip({ track: this.free(["V2", "V3", "V4"], at, 90), at, len: 90 }), fx: [newFx("grade")] }); }
  swapMedia(id: string, m: Media) { this.picked = new Set([id]); this.change(id, (c) => swap(c, m.id, this.lib.spans(m.id))); }
  addFx(id: string, type: string) { const e = newFx(type); this.picked = new Set([id]); this.change(id, (c) => ({ ...c, fx: [...c.fx, e] })); }
  cutLength = (type: string) => CUTS.find((x) => x.id === type)!.frames;
  addCut(id: string, type: string) { this.change(id, (c) => ({ ...c, cut: { id: type, len: this.cutLength(type) } })); }

  /** The cut closest to the line, as the clip it leads into. */
  nearestCut(f = this.frame, tracks: TrackId[] = ["V1", "V2", "V3", "V4"]) {
    const near = this.clips.filter((c) => tracks.includes(c.track) && c.at > 0);
    return near.sort((a, b) => Math.abs(a.at - f) - Math.abs(b.at - f))[0];
  }
}
