import type { VideoSampleSink } from "mediabunny";
import { findBeat, type Beat } from "./beats";
import type { Spans } from "./project";

/** Something in the media bin. Several can share one file, the way every shot of an edit does. */
export type Media = {
  id: string;
  name: string;
  kind: "video" | "image" | "audio";
  group: string;
  file: string;
  from: number;
  to: number;
  beat?: Beat;
  /** Brought in by the visitor, so it stays on their device. */
  own?: boolean;
};

/** Small pictures of a file, in rows, one every `gap` seconds. */
export type Strip = { img: CanvasImageSource; w: number; h: number; cols: number; gap: number; n: number };
/** A file that has been opened. */
export type Source = {
  w: number;
  h: number;
  sink?: VideoSampleSink;
  image?: ImageBitmap;
  sound?: AudioBuffer;
  /** The loudest moment in each hundredth of a second. */
  peaks?: Uint8Array;
  strip?: Strip;
};

const PEAKS = 100;
export const peakAt = (s: Source, t: number) => s.peaks?.[Math.floor(t * PEAKS)] ?? 0;

let quiet: OfflineAudioContext | undefined;
const decode = async (b: Blob) => (quiet ??= new OfflineAudioContext(2, 1, 44100)).decodeAudioData(await b.arrayBuffer());

function peaks(a: AudioBuffer) {
  const x = a.getChannelData(0), hop = a.sampleRate / PEAKS, out = new Uint8Array(Math.ceil(x.length / hop));
  for (let i = 0; i < out.length; i++) { let m = 0; for (let j = Math.floor(i * hop), e = Math.min(x.length, (i + 1) * hop); j < e; j += 3) m = Math.max(m, Math.abs(x[j])); out[i] = m * 255; }
  return out;
}

const picture = async (b: Blob) => createImageBitmap(b, { imageOrientation: "from-image" });

async function openVideo(blob: Blob): Promise<Source & { secs: number; first: number }> {
  const { Input, ALL_FORMATS, BlobSource, VideoSampleSink } = await import("mediabunny");
  const track = await new Input({ formats: ALL_FORMATS, source: new BlobSource(blob) }).getPrimaryVideoTrack();
  if (!track || !(await track.canDecode())) throw new Error("This browser can't play that video.");
  const [w, h, first, stop] = await Promise.all([track.getDisplayWidth(), track.getDisplayHeight(), track.getFirstTimestamp(), track.computeDuration()]);
  return { w, h, first, secs: stop, sink: new VideoSampleSink(track) };
}

/** Draws a strip for a file somebody brought in, a few pictures at a time so the page keeps moving. */
async function makeStrip(s: Source, from: number, to: number, ready: () => void) {
  const n = Math.min(160, Math.max(2, Math.ceil((to - from) * 2))), gap = (to - from) / n, cols = 16, img = document.createElement("canvas"), w = 128, h = 72;
  img.width = cols * w; img.height = Math.ceil(n / cols) * h;
  const x = img.getContext("2d")!, k = Math.max(w / s.w, h / s.h);
  s.strip = { img, w, h, cols, gap, n };
  let i = 0;
  for await (const f of s.sink!.samplesAtTimestamps(Array.from({ length: n }, (_, j) => from + j * gap))) {
    const at = [(i % cols) * w, Math.floor(i / cols) * h];
    if (f) {
      x.save(); x.beginPath(); x.rect(at[0], at[1], w, h); x.clip();
      f.draw(x, at[0] + (w - s.w * k) / 2, at[1] + (h - s.h * k) / 2, s.w * k, s.h * k);
      x.restore(); f.close();
    }
    if (++i % 8 === 0) { ready(); await new Promise((r) => setTimeout(r)); }
  }
  ready();
}

/** Everything that can go on the timeline, and the files behind it. */
export class Library {
  list: Media[] = [];
  private files = new Map<string, Promise<Source>>();
  private open = new Map<string, Source>();
  private blobs = new Map<string, Blob>();
  /** Called whenever a file, a strip or a waveform turns up. */
  changed = () => {};

  constructor(list: Media[], private strips: Record<string, { src: string } & Omit<Strip, "img">>) { this.list = list; }

  get = (id?: string) => (id ? this.list.find((m) => m.id === id) : undefined);
  spans: Spans = (id) => { const m = this.get(id); return m && m.kind !== "image" ? m : undefined; };
  /** The opened file, if it is here already. */
  has = (id?: string) => { const m = this.get(id); return m && this.open.get(m.file); };

  load(m: Media): Promise<Source> {
    let p = this.files.get(m.file);
    if (!p) {
      p = this.read(m).then((s) => { this.open.set(m.file, s); this.changed(); return s; });
      /* A download that failed can be tried again. */
      p.catch(() => this.files.delete(m.file));
      this.files.set(m.file, p);
    }
    return p;
  }

  private async read(m: Media): Promise<Source> {
    const blob: Blob = this.blobs.get(m.file) ?? await fetch(m.file).then((r) => { if (!r.ok) throw new Error(`${m.name} didn't load.`); return r.blob(); });
    if (m.kind === "image") { const image = await picture(blob); return { w: image.width, h: image.height, image }; }
    if (m.kind === "audio") { const sound = await decode(blob); return { w: 0, h: 0, sound, peaks: peaks(sound) }; }
    const s: Source = await openVideo(blob), strip = this.strips[m.file];
    if (strip) void fetch(strip.src).then((r) => r.blob()).then(picture).then((img) => { s.strip = { ...strip, img }; this.changed(); }, () => {});
    return s;
  }

  forget(id: string) { this.list = this.list.filter((m) => m.id !== id); this.files.delete(id); this.open.delete(id); this.blobs.delete(id); this.changed(); }

  /** Opens a file from the visitor's device. Nothing is uploaded. */
  async bring(file: Blob, name: string, id: string): Promise<Media> {
    const kind = file.type.startsWith("image/") ? "image" : file.type.startsWith("audio/") ? "audio" : "video";
    const m: Media = { id, name: name.replace(/\.\w+$/, ""), kind, group: "Your files", file: id, from: 0, to: 5, own: true };
    let s: Source;
    if (kind === "video") {
      const v = await openVideo(file);
      m.from = v.first; m.to = v.secs; s = v;
      /* The sound of a very long video would not fit in memory. */
      if (file.size < 4e8) await decode(file).then((a) => { s.sound = a; s.peaks = peaks(a); }, () => {});
      void makeStrip(s, m.from, m.to, () => this.changed()).catch(() => {});
    } else if (kind === "image") { const image = await picture(file); s = { w: image.width, h: image.height, image }; }
    else { const sound = await decode(file); m.to = sound.duration; m.beat = findBeat(sound.getChannelData(0), sound.sampleRate); s = { w: 0, h: 0, sound, peaks: peaks(sound) }; }
    this.blobs.set(id, file); this.open.set(id, s); this.files.set(id, Promise.resolve(s));
    this.list = [m, ...this.list];
    this.changed();
    return m;
  }
}
