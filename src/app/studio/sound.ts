import { peakAt, type Library } from "./media";
import { FPS, clamp, end, num, timeAt, type Clip, type Num, type TrackId } from "./project";

/** The frame each beat falls on. They follow the song, so moving or cutting it moves them too. */
export function beatsOf(clips: Clip[], lib: Library): number[] {
  const out: number[] = [];
  for (const c of clips) {
    const b = lib.get(c.media)?.beat;
    if (!b || c.back) continue;
    for (let t = b.first + Math.ceil((c.from - b.first) / b.gap - 1e-6) * b.gap; t < timeAt(c, c.len); t += b.gap) out.push(c.at + ((t - c.from) / c.speed) * FPS);
  }
  return out.sort((a, b) => a - b);
}

/** How loud it is over the sixth of a second that starts at frame `f`. */
export function loudAt(clips: Clip[], lib: Library, off: Set<TrackId>, f: number) {
  let sum = 0;
  for (const c of clips) {
    const s = lib.has(c.media);
    if (!s?.peaks || off.has(c.track)) continue;
    for (let i = 0; i < 15; i++) { const x = f + i / 3 - c.at; if (x >= 0 && x < c.len) sum += peakAt(s, timeAt(c, x)) * num(c.gain, x); }
  }
  return sum;
}

/** Frames since the last beat. */
export function sinceBeat(beats: number[], f: number) {
  let a = 0, b = beats.length;
  while (a < b) { const m = (a + b) >> 1; if (beats[m] <= f + 0.5) a = m + 1; else b = m; }
  return a ? Math.max(0, f - beats[a - 1]) : Infinity;
}

const backwards = new WeakMap<AudioBuffer, AudioBuffer>();
function reversed(a: AudioBuffer) {
  let r = backwards.get(a);
  if (!r) {
    r = new AudioBuffer({ length: a.length, numberOfChannels: a.numberOfChannels, sampleRate: a.sampleRate });
    for (let i = 0; i < a.numberOfChannels; i++) r.copyToChannel(a.getChannelData(i).slice().reverse(), i);
    backwards.set(a, r);
  }
  return r;
}

const points = (n: Num) => (typeof n === "number" ? [] : n.map((k) => k.f));

/** Lines up every sound from frame `f`, to start at `when` on the context's clock. The preview and the export both use it. */
export function schedule(ctx: BaseAudioContext, out: AudioNode, clips: Clip[], lib: Library, off: Set<TrackId>, f: number, when: number) {
  const going: AudioBufferSourceNode[] = [];
  for (const c of clips) {
    const s = lib.has(c.media), a = s?.sound;
    if (!a || off.has(c.track) || end(c) <= f) continue;
    const skip = Math.max(0, f - c.at), start = when + (c.at + skip - f) / FPS, len = (c.len - skip) / FPS;
    const src = new AudioBufferSourceNode(ctx, { buffer: c.back ? reversed(a) : a, playbackRate: c.speed }), gain = new GainNode(ctx, { gain: 0 });
    const level = (x: number) => num(c.gain, x) * Math.min(1, c.fadeIn ? x / c.fadeIn : 1, c.fadeOut ? (c.len - x) / c.fadeOut : 1);
    const at = (x: number) => start + (x - skip) / FPS;
    /* Two fades that overlap meet somewhere in the middle. */
    const meet = c.fadeIn + c.fadeOut > c.len ? [(c.len * c.fadeIn) / (c.fadeIn + c.fadeOut)] : [];
    const stops = [...new Set([c.fadeIn, c.len - c.fadeOut, c.len, ...meet, ...points(c.gain).flatMap((k) => [k - 6, k, k + 6])])].filter((x) => x > skip && x <= c.len).sort((p, q) => p - q);
    gain.gain.setValueAtTime(level(skip), start);
    for (const x of stops) gain.gain.linearRampToValueAtTime(Math.max(0, level(x)), at(x));
    /* A ramp changes the speed from frame to frame, and the pitch goes with it, like tape. */
    if (c.ramp !== "even") {
      const rate = (x: number) => clamp(Math.abs(timeAt(c, x + 0.5) - timeAt(c, x - 0.5)) * FPS, 0.01, 64);
      src.playbackRate.setValueAtTime(rate(skip), start);
      for (let x = Math.floor(skip) + 1; x <= c.len; x++) src.playbackRate.linearRampToValueAtTime(rate(x), at(x));
    }
    const t = timeAt(c, skip);
    src.connect(gain).connect(out);
    src.start(start, Math.max(0, c.back ? a.duration - t : t), c.ramp === "even" ? len * c.speed : undefined);
    src.stop(start + len);
    going.push(src);
  }
  return () => going.forEach((s) => { try { s.stop(); } catch { /* It never started. */ } s.disconnect(); });
}
