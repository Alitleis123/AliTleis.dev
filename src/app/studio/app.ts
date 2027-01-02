import { useSyncExternalStore } from "react";
import { Editor, type Tool } from "./editor";
import type { When } from "./gl/types";
import { Library, type Media } from "./media";
import { Player } from "./player";
import { FINAL, MEDIA, PROJECTS, STRIPS, type ProjectId } from "./presets";
import { FPS, clamp, end, keysOf, newFx, place, remove, retime, split, swap, total, trim, type Clip, type TrackId } from "./project";
import { MIXES, firstHit, mix } from "./mix";
import { beatsOf, loudAt } from "./sound";
import { allFiles, dropFile, keepFile } from "./files";

export type Panel = "media" | "fx" | "cuts" | "words" | "clip";
/** Something on its way from a panel to the timeline. */
export type Carry = { kind: "media" | "fx" | "cut"; id: string; name: string; x: number; y: number; ok: boolean };
/** What is under the pointer on the timeline. */
export type Hit = { track: TrackId; frame: number; clip?: Clip; /** The clip whose start is right there. */ cut?: Clip };

const on = (list: Set<() => void>) => (f: () => void) => { list.add(f); return () => { list.delete(f); }; };

/** Ties the library, the timeline and the player together. The page only ever talks to this. */
export class App {
  lib = new Library(MEDIA, STRIPS);
  ed!: Editor;
  player?: Player;
  id!: ProjectId;
  panel: Panel = "media";
  /** On a phone the panels cover the timeline, one at a time. */
  sheet = false;
  /** Pixels for each frame on the timeline. */
  zoom = 2.6;
  carry?: Carry;
  comparing = false;
  note = "";
  beats: number[] = [];
  /** The timeline says what is under a point on the screen. */
  hit: (x: number, y: number) => Hit | undefined = () => undefined;
  /** Whether the visitor's own files from last time are back. */
  private restored = false;
  private heard = new Set<() => void>();
  private ticks = new Set<() => void>();
  private stopEd = () => {};
  private version = 0;
  private noteTimer = 0;
  private beatsFor?: Clip[];

  constructor(id: ProjectId) {
    this.lib.changed = () => { this.player?.changed(); this.tell(); };
    this.open(id);
    void allFiles().then(async (files) => {
      for (const f of files) await this.lib.bring(f.file, f.name, f.id).catch(() => {});
      this.restored = true; this.tell();
    });
  }

  listen = on(this.heard);
  onTick = on(this.ticks);
  now = () => this.version;
  tell() { this.version++; this.heard.forEach((f) => f()); }
  private tick = () => { this.ed.frame = this.player!.frame; this.ticks.forEach((f) => f()); };

  open(id: ProjectId) {
    this.player?.pause();
    this.stopEd();
    this.id = id;
    this.ed = new Editor(PROJECTS[id](), this.lib);
    this.comparing = false; this.panel = "media"; this.sheet = false;
    this.stopEd = this.ed.listen(() => { this.player?.changed(); this.tell(); });
    this.player?.size(...this.ed.size);
    this.player?.seek(0);
    this.load();
    this.tell();
  }
  /** Opens every file the timeline uses. */
  load() { for (const c of this.ed.clips) { const m = this.lib.get(c.media); if (m) void this.lib.load(m).catch(() => this.say(`${m.name} didn't load. Check your connection.`)); } }
  get loading() { return this.ed.clips.some((c) => c.media && !this.lib.has(c.media) && (this.lib.get(c.media) || !this.restored)); }

  attach(canvas: HTMLCanvasElement) {
    const p = new Player(canvas, this.lib, () => ({ clips: this.ed.shown, off: this.ed.off }));
    p.tick = () => { const was = this.playing; this.playing = p.playing; this.tick(); if (was !== p.playing) this.tell(); };
    this.player = p;
    p.size(...this.ed.size);
    p.seek(this.ed.frame);
    return () => { p.dispose(); if (this.player === p) this.player = undefined; };
  }
  playing = false;

  get frame() { return this.player?.frame ?? this.ed.frame; }
  get final() { return this.id === "eyes" ? FINAL : undefined; }
  /** Beats of the song, worked out again only when the timeline changed. */
  get beat() { if (this.beatsFor !== this.ed.shown) { this.beatsFor = this.ed.shown; this.beats = beatsOf(this.ed.shown, this.lib); } return this.beats; }

  say(note: string) { this.note = note; this.tell(); clearTimeout(this.noteTimer); this.noteTimer = window.setTimeout(() => { this.note = ""; this.tell(); }, 3200); }
  show(panel: Panel, sheet = true) { this.sheet = sheet && !(this.sheet && this.panel === panel); this.panel = panel; this.tell(); }
  /** Changes what the side panel shows, without opening or closing it. */
  turn(panel: Panel) { this.panel = panel; this.tell(); }
  hide() { this.sheet = false; this.tell(); }
  magnet() { this.ed.snap = !this.ed.snap; this.tell(); }
  compare() { this.comparing = !this.comparing; this.tell(); }
  /** The timeline keeps this up to date. */
  aim(hit: App["hit"]) { this.hit = hit; }

  toggle() { if (this.playing) this.player?.pause(); else if (this.ed.clips.length) void this.player?.play(); else this.say("Add a clip first."); }
  seek(f: number) { if (this.player) this.player.seek(f); else this.ed.frame = f; }
  step(n: number) { this.player?.pause(); this.seek(this.frame + n); }
  /** The start of the clip before or after the line. */
  jump(way: 1 | -1) {
    const stops = [...new Set([0, ...this.ed.clips.flatMap((c) => [c.at, end(c)])])].sort((a, b) => a - b);
    const to = way > 0 ? stops.find((s) => s > this.frame) : stops.findLast((s) => s < this.frame);
    if (to !== undefined) this.seek(to);
  }

  /** Cuts whatever is picked at the line, or the pictures under it when nothing there is. Sound is only cut when it is picked, so the song stays whole. */
  cutHere() {
    const { ed } = this, f = this.frame, under = ed.clips.filter((c) => c.at < f && end(c) > f), picked = under.filter((c) => ed.picked.has(c.id));
    const cut = picked.length ? picked : under.filter((c) => c.track[0] === "V");
    if (!cut.length) return this.say(under.length ? "Pick the sound first to cut it." : "Move the line over a clip to cut it.");
    ed.edit(split(ed.clips, f, new Set(cut.map((c) => c.id))));
  }
  /** Brings the start or the end of what is picked to the line, or trims it there. The bracket keys do this in After Effects. */
  edge(side: "start" | "end", cut: boolean) {
    const { ed } = this, f = this.frame, on = ed.chosen.length ? ed.chosen : ed.target ? [ed.target] : [];
    if (!on.length) return this.say("Pick a clip first.");
    if (cut) return ed.edit(place(ed.clips, on.filter((c) => (side === "start" ? f < end(c) : f > c.at)).map((c) => trim(c, side, f, this.lib.spans))));
    this.nudge(f - (side === "start" ? Math.min(...on.map((c) => c.at)) : Math.max(...on.map(end))), on);
  }
  nudge(by: number, on = this.ed.chosen) {
    if (!on.length) return this.say("Pick a clip first.");
    const go = Math.max(by, -Math.min(...on.map((c) => c.at)));
    if (go) this.ed.edit(place(this.ed.clips, on.map((c) => ({ ...c, at: c.at + go }))), "nudge");
  }
  /** Every step of a slider starts from the clip as it was, so going faster and back again leaves it alone. */
  private pace?: { was: Clip; is: Clip };
  speed(c: Clip, v: number) {
    const was = this.pace?.is === c ? this.pace.was : c, is = retime(was, v, this.lib.spans);
    this.pace = { was, is };
    this.ed.edit(this.ed.clips.map((k) => (k.id === c.id ? is : k)), `speed${c.id}`);
  }
  /** Goes to the key before or after the line. */
  key(c: Clip, way: 1 | -1) {
    const f = this.frame - c.at, keys = keysOf(c).sort((a, b) => a - b), to = way > 0 ? keys.find((k) => k > f) : keys.findLast((k) => k < f);
    if (to !== undefined) { this.player?.pause(); this.seek(c.at + to); }
  }
  remove(close = false) {
    const { ed } = this;
    if (!ed.picked.size) return this.say("Pick a clip first.");
    ed.edit(remove(ed.clips, ed.picked, close)); ed.pick([]);
  }
  copy() {
    const { ed } = this, last = ed.chosen.reduce((n, c) => Math.max(n, end(c)), 0), first = Math.min(...ed.chosen.map((c) => c.at));
    if (!ed.chosen.length) return this.say("Pick a clip first.");
    const twins = ed.chosen.map((c) => ({ ...c, id: `${c.id}-${Date.now().toString(36)}`, at: c.at - first + last, cut: undefined }));
    ed.picked = new Set(twins.map((c) => c.id)); ed.edit(place(ed.clips, twins));
  }

  private presses = 0;
  /** Puts effects and transitions on the song, all through the timeline, and plays it. Every press is another look. */
  async hype() {
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!this.ed.clips.some((c) => c.media && c.track[0] === "V")) return this.say("Add a few clips first.");
    /* Browsers only let sound start from a press, so it plays before the song is here. */
    if (!calm && !this.playing) void this.player?.play();
    const { ed } = this;
    await Promise.all(ed.clips.map((c) => this.lib.get(c.media)).filter((m) => m?.kind === "audio").map((m) => this.lib.load(m!).catch(() => {})));
    if (ed !== this.ed) return;
    const look = MIXES[this.presses++ % MIXES.length], next = mix(ed.clips, look, (c) => loudAt(ed.clips, this.lib, ed.off, c.at));
    if (next === ed.clips) return this.say("You've changed every clip yourself, so they stay as they are.");
    ed.edit(next);
    this.say(`${look.name} mix. Press it again for another one.`);
    const at = firstHit(next);
    if (calm && at !== undefined) this.seek(at);
  }

  addFx(type: string, id = this.ed.target?.id) {
    if (!id) return this.say("Move the line over a clip first.");
    this.ed.addFx(id, type);
    const c = this.ed.clips.find((x) => x.id === id)!;
    this.demo(c, c.fx[c.fx.length - 1].when);
  }
  /** An effect that comes and goes can't be seen on a still, so it plays once. */
  demo(c: Clip, when: When) { if (when !== "hold") this.glance(c.at - 6, Math.min(end(c), c.at + (when === "hit" ? 24 : 50)), c.at + 1); }
  /** Plays a short part and comes back. */
  private glance(from: number, to: number, back: number) {
    this.unglance();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { this.player?.pause(); return this.seek(back); }
    this.player?.pause(); this.seek(Math.max(0, from));
    void this.player?.play();
    const stop = this.onTick(() => { if (!this.playing) stop(); else if (this.frame > to) { stop(); this.player?.pause(); this.seek(back); } });
    this.unglance = stop;
  }
  private unglance = () => {};
  addCut(type: string, id = (this.ed.chosen.find((c) => c.track[0] === "V") ?? this.ed.nearestCut())?.id) {
    const c = this.ed.clips.find((x) => x.id === id);
    if (!c) return this.say("A transition needs two clips next to each other.");
    this.ed.addCut(c.id, type);
    this.glance(c.at - 20, c.at + 24, c.at);
  }
  async addMedia(m: Media) { await this.lib.load(m).catch(() => {}); this.ed.addMedia(m, this.frame); this.hide(); }

  /** Tries an effect on the picture while the pointer is over its card. */
  tryFx(type?: string) {
    const t = this.ed.target;
    if (this.playing || this.carry) return;
    this.ed.attempt(type && t ? this.ed.clips.map((c) => (c.id === t.id ? { ...c, fx: [...c.fx, { ...newFx(type), when: "hold" }] } : c)) : undefined);
  }

  /** Follows the pointer from a card to the timeline. A press that goes nowhere is a click, and the card deals with that. */
  lift(e: React.PointerEvent, item: Pick<Carry, "kind" | "id" | "name">) {
    if (e.button || e.pointerType !== "mouse") return;
    this.made = undefined;
    const from = [e.clientX, e.clientY];
    const move = (p: PointerEvent) => {
      if (!this.carry && Math.hypot(p.clientX - from[0], p.clientY - from[1]) < 6) return;
      const h = this.hit(p.clientX, p.clientY), next = h && this.drop(item, h);
      this.carry = { ...item, x: p.clientX, y: p.clientY, ok: !!next };
      this.ed.attempt(next);
    };
    const up = (p: PointerEvent) => {
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
      if (!this.carry) return;
      const h = p.type === "pointerup" ? this.hit(p.clientX, p.clientY) : undefined, next = h && this.drop(item, h);
      /* The click that follows belongs to the drag. */
      window.addEventListener("click", (c) => { c.stopPropagation(); c.preventDefault(); }, { capture: true, once: true });
      setTimeout(() => { this.carry = undefined; this.tell(); });
      if (next) { this.ed.edit(next); this.load(); } else this.ed.attempt();
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
  }
  /** The clip on its way. It keeps its name while it moves about. */
  private made?: Clip;
  private drop({ kind, id }: Pick<Carry, "kind" | "id">, h: Hit): Clip[] | undefined {
    const { ed } = this;
    if (kind === "media") {
      const m = this.lib.get(id)!, sound = m.kind === "audio";
      if (sound !== (h.track[0] === "A")) return;
      /* Onto a clip it takes its place and keeps its length, so the cut stays on the beat. */
      if (h.clip && !sound && h.clip.media) { const at = h.clip.id; return ed.clips.map((c) => (c.id === at ? swap(c, id, this.lib.spans(id)) : c)); }
      const fresh = this.made ??= ed.make(m, h.frame, h.track);
      const c = { ...fresh, at: h.frame, track: h.track };
      ed.picked = new Set([c.id]);
      return place(ed.clips, [c]);
    }
    if (kind === "fx") { const c = h.clip; if (!c || c.track[0] === "A") return; ed.picked = new Set([c.id]); return ed.clips.map((x) => (x.id === c.id ? { ...x, auto: undefined, fx: [...x.fx, newFx(id)] } : x)); }
    const c = h.cut ?? h.clip;
    if (!c || c.track[0] === "A") return;
    ed.picked = new Set([c.id]);
    return ed.clips.map((x) => (x.id === c.id ? { ...x, auto: undefined, cut: { id, len: ed.cutLength(id) } } : x));
  }

  async bring(files: Iterable<File>) {
    for (const f of files) {
      if (!/^(video|audio|image)\//.test(f.type)) { this.say(`${f.name} isn't a video, a sound or a picture.`); continue; }
      const id = `own-${Date.now().toString(36)}-${f.size}`;
      try { await this.lib.bring(f, f.name, id); void keepFile({ id, name: f.name, file: f }); this.say(`${f.name} is in your files.`); } catch (e) { this.say(e instanceof Error ? e.message : `${f.name} didn't open.`); }
    }
  }

  /** Corrects the beat found in a visitor's own song. */
  tempo(id: string, bpm: number) { const m = this.lib.get(id); if (m?.beat) { m.beat = { ...m.beat, gap: 60 / bpm }; this.beatsFor = undefined; this.ed.edit([...this.ed.clips], `tempo${id}`); } }

  /** Lets go of a visitor's file, in every project. */
  forget(m: Media) {
    for (const id of Object.keys(PROJECTS) as ProjectId[]) (id === this.id ? this.ed : new Editor(PROJECTS[id](), this.lib)).forget(m.id);
    this.lib.forget(m.id); void dropFile(m.id);
    this.say(`${m.name} is out of the editor.`);
  }

  scale(zoom: number) { this.zoom = clamp(zoom, 0.25, 26); this.tell(); }
  use(t: Tool) { this.ed.use(t); }
  get stop() { return total(this.ed.shown); }
}

export const useApp = (app: App) => useSyncExternalStore(app.listen, app.now, app.now);
/** Runs with every frame too, for the few places that show the time. */
export const useFrame = (app: App, on = true) => useSyncExternalStore(app.onTick, () => (on ? app.frame : 0), () => 0);
export const clock = (f: number) => { const s = Math.floor(f / FPS); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}:${String(Math.floor(f % FPS)).padStart(2, "0")}`; };
