import { createCompositor } from "./gl/compositor";
import type { Tex } from "./gl/types";
import type { Library } from "./media";
import { Feeds, Painter, plan, upload, type Shot } from "./picture";
import { FPS, total, type Clip, type TrackId } from "./project";
import { schedule } from "./sound";
import { loadFonts } from "./words";

/** What the player shows. It asks again for every frame, so a slider moves the picture while it plays. */
export type View = { clips: Clip[]; off: Set<TrackId> };

/** The parts of a clip that decide which pictures and sounds have to be ready. */
const timing = (clips: Clip[], off: Set<TrackId>, lib: Library) => JSON.stringify([[...off], clips.map((c) => [!!lib.has(c.media), c.track, c.at, c.len, c.media, c.from, c.speed, c.ramp, c.part, c.back, c.cut, c.track[0] === "A" || c.gain, c.fadeIn, c.fadeOut, c.track[0] === "A" && c.gain])]);
const LIMIT = 1280;

export class Player {
  frame = 0;
  playing = false;
  /** Called with every new frame, and when it starts or stops. */
  tick = () => {};
  private paint?: Painter;
  private stills = new Map<string, { tex: Tex; time: number; file: string }>();
  private busy = false;
  private again = false;
  private feeds?: Feeds;
  private ctx?: AudioContext;
  private hush?: () => void;
  private raf = 0;
  private zero = 0;
  private start = 0;
  private plays = 0;
  private was = "";
  private lost = (e: Event) => { e.preventDefault(); this.pause(); this.paint = undefined; this.stills.clear(); };
  private back = () => { this.begin(); void this.refresh(); };

  constructor(private canvas: HTMLCanvasElement, private lib: Library, private view: () => View) {
    canvas.addEventListener("webglcontextlost", this.lost);
    canvas.addEventListener("webglcontextrestored", this.back);
    this.begin();
    void loadFonts().then(() => { this.paint?.forget(); void this.refresh(); });
  }

  private begin() { this.paint = new Painter(createCompositor(this.canvas), this.lib); }

  size(w: number, h: number) { this.paint?.comp.size(w, h); void this.refresh(); }

  seek(f: number) {
    const on = this.playing;
    if (on) this.halt();
    this.frame = Math.round(Math.min(Math.max(0, f), total(this.view().clips)));
    this.tick();
    if (on) void this.play(); else void this.refresh();
  }

  /** Something on the timeline changed. */
  changed() {
    if (!this.playing) return void this.refresh();
    const { clips, off } = this.view();
    if (timing(clips, off, this.lib) !== this.was) { this.halt(); void this.play(); }
  }

  /** Draws the frame it is stopped on. If it moved while the pictures were on their way, it goes again. */
  async refresh(): Promise<void> {
    if (this.playing) return;
    if (this.busy) { this.again = true; return; }
    this.busy = true;
    do {
      this.again = false;
      const { clips, off } = this.view(), f = Math.min(this.frame, Math.max(0, total(clips) - 1)), shots = plan(clips, this.lib, off, f);
      await Promise.all(shots.map((s) => this.still(s)));
      if (this.playing) break;
      this.paint?.paint(clips, shots, f, (s) => this.stills.get(s.key)?.tex);
    } while (this.again);
    this.busy = false;
  }

  private async still(s: Shot) {
    const m = this.lib.get(s.clip.media), sink = this.lib.has(s.clip.media)?.sink, comp = this.paint?.comp;
    if (!m || !sink || !comp) return;
    const have = this.stills.get(s.key);
    if (have && Math.abs(have.time - s.time) < 0.4 / FPS) return;
    const got = await sink.getSample(s.time).catch(() => null);
    if (!got || comp !== this.paint?.comp) return void got?.close();
    const tex = have?.tex ?? comp.tex();
    upload(comp, tex, got, LIMIT);
    this.stills.set(s.key, { tex, time: s.time, file: m.file });
  }

  async play() {
    const { clips, off } = this.view(), stop = total(clips), comp = this.paint?.comp;
    if (!stop || !comp) return;
    if (this.playing) this.halt();
    if (this.frame >= stop - 1) this.frame = 0;
    const turn = ++this.plays, from = this.frame;
    this.playing = true; this.was = timing(clips, off, this.lib); this.tick();
    /* Browsers only let sound start from a press, and this is called by one. */
    this.ctx ??= new AudioContext({ latencyHint: "interactive" });
    void this.ctx.resume();
    const feeds = this.feeds = new Feeds(comp, clips, this.lib, off, from, stop, LIMIT);
    feeds.wake(from);
    for (let i = 0; i < 90 && (!feeds.primed || this.ctx.state !== "running"); i++) { await new Promise((r) => setTimeout(r, 10)); if (turn !== this.plays) return; }
    const ctx = this.ctx, wait = 0.06;
    if (ctx.state === "running") this.hush = schedule(ctx, ctx.destination, clips, this.lib, off, from, ctx.currentTime + wait);
    /* The picture waits for as long as the sound takes to reach the speakers. */
    this.zero = performance.now() + (wait + (ctx.outputLatency || ctx.baseLatency || 0)) * 1000;
    this.start = from;
    let shown = -1;
    const loop = () => {
      this.raf = requestAnimationFrame(loop);
      const f = this.start + Math.max(0, Math.floor(((performance.now() - this.zero) / 1000) * FPS + 0.001));
      if (f === shown) return;
      if (f >= stop) { this.frame = stop - 1; this.pause(); return; }
      shown = this.frame = f;
      feeds.wake(f);
      const now = this.view().clips;
      this.paint?.paint(now, plan(now, this.lib, off, f), f, (s) => feeds.get(s)?.at(f) ?? this.stills.get(s.key)?.tex);
      this.tick();
    };
    loop();
  }

  private halt() { this.plays++; cancelAnimationFrame(this.raf); this.hush?.(); this.hush = undefined; this.feeds?.end(); this.feeds = undefined; this.playing = false; }
  pause() { if (!this.playing) return; this.halt(); this.tick(); void this.refresh(); }

  /** Plays one sound or song from the bin. */
  async listen(m: { id: string; from: number }, secs: number) {
    this.ctx ??= new AudioContext({ latencyHint: "interactive" });
    void this.ctx.resume();
    const sound = this.lib.has(m.id)?.sound;
    this.hush?.();
    if (!sound) return;
    const src = new AudioBufferSourceNode(this.ctx, { buffer: sound });
    src.connect(new GainNode(this.ctx, { gain: 0.7 })).connect(this.ctx.destination);
    src.start(0, m.from, secs);
    this.hush = () => { try { src.stop(); } catch { /* It is over. */ } };
  }
  quiet() { if (!this.playing) { this.hush?.(); this.hush = undefined; } }

  dispose() {
    this.halt();
    this.canvas.removeEventListener("webglcontextlost", this.lost);
    this.canvas.removeEventListener("webglcontextrestored", this.back);
    this.paint?.comp.dispose();
    void this.ctx?.close();
  }
}
