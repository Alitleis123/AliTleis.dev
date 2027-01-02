import { createCompositor } from "./gl/compositor";
import type { Library } from "./media";
import { Feeds, Painter, plan } from "./picture";
import { FPS, total, type Clip, type TrackId } from "./project";
import { schedule } from "./sound";
import { loadFonts } from "./words";

/** Draws every frame in order, mixes the sound and packs both into an MP4, all in the browser. */
export async function save(clips: Clip[], lib: Library, off: Set<TrackId>, [w, h]: [number, number], progress: (p: number) => void, signal: AbortSignal): Promise<Blob> {
  const { Output, Mp4OutputFormat, BufferTarget, CanvasSource, AudioBufferSource, QUALITY_HIGH, QUALITY_VERY_HIGH, getFirstEncodableVideoCodec, getFirstEncodableAudioCodec, canEncodeAudio } = await import("mediabunny");
  const stop = total(clips), secs = stop / FPS, canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const video = await getFirstEncodableVideoCodec(["avc", "hevc", "av1", "vp9"], { width: w, height: h });
  if (!video) throw new Error("This browser can't save video. Chrome, Edge and Safari can.");
  await Promise.all([loadFonts(), ...clips.map((c) => { const m = lib.get(c.media); return m && lib.load(m); })]);

  const comp = createCompositor(canvas), paint = new Painter(comp, lib), feeds = new Feeds(comp, clips, lib, off, 0, stop, Math.max(w, h));
  const out = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
  const pictures = new CanvasSource(canvas, { codec: video, bitrate: QUALITY_VERY_HIGH, keyFrameInterval: 2 });
  out.addVideoTrack(pictures, { frameRate: FPS });
  const halt = () => feeds.end();
  signal.addEventListener("abort", halt);
  try {
    comp.size(w, h);
    const mix = new OfflineAudioContext(2, Math.ceil(secs * 48000), 48000);
    schedule(mix, mix.destination, clips, lib, off, 0, 0);
    const sound = await mix.startRendering(), loud = [0, 1].some((i) => sound.getChannelData(i).some((v) => Math.abs(v) > 1e-4)), how = { numberOfChannels: 2, sampleRate: 48000 };
    signal.throwIfAborted();
    /* Some browsers can't pack sound by themselves. AAC plays everywhere, so they get an encoder for it. */
    if (loud && !(await canEncodeAudio("aac", how))) await import("@mediabunny/aac-encoder").then((m) => m.registerAacEncoder()).catch(() => {});
    const audio = loud ? await getFirstEncodableAudioCodec(["aac", "opus"], how) : undefined;
    if (loud && !audio) throw new Error("This browser can't save the sound. Chrome, Edge and Safari can.");
    const track = audio ? new AudioBufferSource({ codec: audio, bitrate: QUALITY_HIGH }) : undefined;
    if (track) out.addAudioTrack(track);
    await out.start();
    if (track) { await track.add(sound); track.close(); }
    for (let f = 0; f < stop; f++) {
      signal.throwIfAborted();
      feeds.wake(f);
      const shots = plan(clips, lib, off, f), got = new Map(await Promise.all(shots.map(async (s) => [s, await feeds.get(s)?.exact(f)] as const)));
      paint.paint(clips, shots, f, (s) => got.get(s));
      await pictures.add(f / FPS, 1 / FPS);
      if (f % 5 === 0) { progress(f / stop); await new Promise((r) => setTimeout(r)); }
    }
    pictures.close();
    await out.finalize();
    return new Blob([out.target.buffer!], { type: "video/mp4" });
  } catch (e) {
    if (out.state === "started") await out.cancel();
    throw e;
  } finally { signal.removeEventListener("abort", halt); feeds.end(); comp.dispose(); }
}
