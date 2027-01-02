import type { VideoSample, VideoSampleSink } from "mediabunny";
import { CUTS } from "./gl/cuts";
import type { Compositor, Layer, Tex } from "./gl/types";
import type { Library } from "./media";
import { FPS, before, clamp, end, envelope, num, timeAt, type Clip, type TrackId } from "./project";
import { beatsOf, sinceBeat } from "./sound";
import { drawWords, stage } from "./words";

/** A clip that is on screen at some frame, and the moment of its file that shows. */
export type Shot = { clip: Clip; /** Frames since the clip started. */ f: number; /** Which stream of pictures it comes from. */ key: string; time: number; cut?: Layer["cut"] };

const BOTTOM_UP: TrackId[] = ["V1", "V2", "V3", "V4"];
const both = new Set(CUTS.filter((c) => c.both).map((c) => c.id));

/** What is on screen at frame `f`, bottom first. */
export function plan(clips: Clip[], lib: Library, off: Set<TrackId>, f: number): Shot[] {
  const out: Shot[] = [];
  const add = (clip: Clip, slot: string, cut?: Layer["cut"]) => {
    const n = f - clip.at, span = lib.spans(clip.media ?? ""), inside = clamp(n, 0, clip.len), t = clip.ramp === "even" ? timeAt(clip, n) : timeAt(clip, inside);
    /* Past the footage it holds the last picture. The small step keeps it off the edge between two frames. */
    const time = span ? clamp(t + 0.004, span.from, span.to - 0.5 / FPS) : 0;
    out.push({ clip, f: n, key: `${lib.get(clip.media)?.file} ${clip.track} ${slot}`, time, cut });
  };
  for (const track of BOTTOM_UP) {
    if (off.has(track)) continue;
    const row = clips.filter((c) => c.track === track), on = row.find((c) => c.at <= f && f < end(c));
    /* The transition into this clip, or the one out of it into the next. */
    const near = (c?: Clip) => { if (!c?.cut) return; const p = (f - c.at) / c.cut.len + 0.5; return p >= 0 && p < 1 ? { c, id: c.cut.id, p } : undefined; };
    const go = near(on) ?? near(on ? row.find((c) => c.at === end(on)) : undefined);
    if (!go) { if (on) add(on, "a"); continue; }
    const last = before(row, go.c);
    if (both.has(go.id)) { if (last) add(last, "b", { id: go.id, side: "out", p: go.p }); add(go.c, "a", { id: go.id, side: "in", p: go.p }); }
    else if (on) add(on, "a", { id: go.id, side: on === go.c ? "in" : "out", p: go.p });
  }
  return out;
}

/** Turns a plan into a picture. It keeps the photos and words it has drawn, and asks `video` for the moving parts. */
export class Painter {
  private photos = new Map<string, Tex>();
  private texts = new Map<string, { tex: Tex; was: string }>();
  private pad = document.createElement("canvas").getContext("2d")!;
  private seen?: Clip[];
  private beats: number[] = [];
  constructor(readonly comp: Compositor, private lib: Library) {}

  paint(clips: Clip[], shots: Shot[], f: number, video: (s: Shot) => Tex | undefined) {
    if (clips !== this.seen) {
      this.seen = clips; this.beats = beatsOf(clips, this.lib);
      const ids = new Set(clips.map((c) => c.id));
      for (const [id, t] of this.texts) if (!ids.has(id)) { this.comp.drop(t.tex); this.texts.delete(id); }
    }
    const since = sinceBeat(this.beats, f), layers: Layer[] = [];
    for (const s of shots) {
      const c = s.clip, m = this.lib.get(c.media), n = clamp(s.f, 0, c.len - 1);
      const tex = c.words ? this.words(c, n, f) : m?.kind === "image" ? this.photo(m.id) : m ? video(s) : null;
      if (tex === undefined) continue;
      const fade = Math.min(1, c.fadeIn ? (n + 1) / c.fadeIn : 1, c.fadeOut ? (c.len - n) / c.fadeOut : 1);
      layers.push({
        tex, fit: c.words ? "cover" : c.fit, x: num(c.x, n), y: num(c.y, n), scale: num(c.scale, n), rot: num(c.rot, n), opacity: num(c.opacity, n) * fade,
        blend: c.blend, crop: c.crop, flip: c.flip, cut: s.cut, seed: seedOf(c.id),
        fx: c.fx.filter((e) => !e.off).map((e) => {
          const v = Object.fromEntries(Object.entries(e.v).map(([k, x]) => [k, num(x, n)]));
          return { id: e.type, v: { ...v, amt: v.amt * envelope(e, n, since) } };
        }),
      });
    }
    this.comp.draw(layers, f / FPS);
  }

  private photo(id: string) {
    let t = this.photos.get(id);
    const img = this.lib.has(id)?.image;
    if (!t && img) { t = this.comp.tex(); this.comp.put(t, img, img.width, img.height); this.photos.set(id, t); }
    return t;
  }

  private words(c: Clip, n: number, f: number) {
    const { width, height } = this.comp.canvas, w = c.words!, cv = this.pad.canvas;
    const beat = w.enter === "beat" ? this.beats.filter((b) => b >= c.at - 1.5 && b <= f + 0.5).length : 0;
    const was = JSON.stringify([w, stage(w, n, beat), width, height]);
    let t = this.texts.get(c.id);
    if (t?.was === was) return t.tex;
    if (cv.width !== width || cv.height !== height) { cv.width = width; cv.height = height; }
    drawWords(this.pad, w, n, beat);
    t = { tex: t?.tex ?? this.comp.tex(), was };
    this.comp.put(t.tex, cv, width, height);
    this.texts.set(c.id, t);
    return t.tex;
  }

  /** Letters drawn before their font arrived have to be drawn again. */
  forget() { for (const t of this.texts.values()) t.was = ""; }
}

const seedOf = (id: string) => { let h = 7; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 9973; return h; };

const pad = typeof document === "undefined" ? undefined : document.createElement("canvas").getContext("2d");
/** Puts a decoded picture on the graphics card and lets go of it. Phones store video sideways, and 4K is more than a preview needs, so those are drawn first. */
export function upload(comp: Compositor, tex: Tex, s: VideoSample, limit: number) {
  const w = s.displayWidth, h = s.displayHeight, k = Math.min(1, limit / Math.max(w, h));
  if (s.rotation || k < 1 || !pad) {
    pad!.canvas.width = Math.round(w * k); pad!.canvas.height = Math.round(h * k);
    s.draw(pad!, 0, 0, pad!.canvas.width, pad!.canvas.height);
    comp.put(tex, pad!.canvas, pad!.canvas.width, pad!.canvas.height);
  } else { const v = s.toVideoFrame(); comp.put(tex, v, w, h); v.close(); }
  s.close();
}

/** The frames one stream has to show, in order, from `f` on. */
function* wanted(clips: Clip[], lib: Library, off: Set<TrackId>, key: string, f: number, stop: number) {
  for (; f < stop; f++) { const s = plan(clips, lib, off, f).find((x) => x.key === key); if (s) yield { f, time: s.time }; }
}

/** One stream of pictures, decoded a little ahead of when they are needed. */
export class Feed {
  private ready: { f: number; tex: Tex }[] = [];
  private spare: Tex[] = [];
  private bell?: () => void;
  private over = false;
  private halted = false;
  constructor(private comp: Compositor, sink: VideoSampleSink, frames: Iterable<{ f: number; time: number }>, private limit: number, private ahead = 8) { void this.run(sink, frames); }

  private async run(sink: VideoSampleSink, frames: Iterable<{ f: number; time: number }>) {
    const order: number[] = [];
    function* times() { for (const n of frames) { order.push(n.f); yield n.time; } }
    try {
      for await (const s of sink.samplesAtTimestamps(times())) {
        const f = order.shift()!;
        while (this.ready.length >= this.ahead && !this.halted) await new Promise<void>((r) => { this.bell = r; });
        if (this.halted) { s?.close(); break; }
        if (!s) continue;
        const tex = this.spare.pop() ?? this.comp.tex();
        upload(this.comp, tex, s, this.limit);
        this.ready.push({ f, tex });
        this.ring();
      }
    } catch { /* A file that breaks halfway keeps its last picture. */ }
    this.over = true; this.ring();
  }
  private ring() { const b = this.bell; this.bell = undefined; b?.(); }

  /** The newest picture that is due. */
  at(f: number) {
    while (this.ready.length > 1 && this.ready[1].f <= f) { this.spare.push(this.ready.shift()!.tex); this.ring(); }
    return this.ready[0]?.f <= f ? this.ready[0].tex : undefined;
  }
  /** Waits for the picture of exactly this frame, for an export. */
  async exact(f: number) {
    for (;;) {
      const tex = this.at(f);
      if (this.over || this.ready[0]?.f === f) return tex ?? this.ready[0]?.tex;
      await new Promise<void>((r) => { this.bell = r; });
    }
  }
  get primed() { return this.over || this.ready.length > 2; }
  stop() { this.halted = true; this.ring(); for (const t of [...this.ready.map((r) => r.tex), ...this.spare]) this.comp.drop(t); this.ready = []; this.spare = []; }
}

/** Every stream that is running. One starts shortly before its first picture is due. */
export class Feeds {
  private on = new Map<string, Feed>();
  private first = new Map<string, number>();
  constructor(private comp: Compositor, private clips: Clip[], private lib: Library, private off: Set<TrackId>, private from: number, private stop: number, private limit: number) {
    for (let f = from; f < stop; f++) for (const s of plan(clips, lib, off, f)) if (!this.first.has(s.key) && lib.has(s.clip.media)?.sink) this.first.set(s.key, f);
  }
  /** Starts what is coming up. */
  wake(f: number) {
    for (const [key, first] of this.first) {
      if (first - f > FPS) continue;
      const shot = plan(this.clips, this.lib, this.off, first).find((s) => s.key === key)!;
      this.on.set(key, new Feed(this.comp, this.lib.has(shot.clip.media)!.sink!, wanted(this.clips, this.lib, this.off, key, Math.max(first, f), this.stop), this.limit));
      this.first.delete(key);
    }
  }
  get(s: Shot) { return this.on.get(s.key); }
  get primed() { return [...this.on.values()].every((x) => x.primed); }
  end() { this.on.forEach((x) => x.stop()); this.on.clear(); this.first.clear(); }
}
