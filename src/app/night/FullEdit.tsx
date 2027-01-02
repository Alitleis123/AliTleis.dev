"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { LuPause, LuPlay, LuScissors, LuX } from "react-icons/lu";
import { socials, withBasePath } from "../data";
import styles from "./night.module.css";

type Edit = { name: string; label: string; post: string; length: number; video: string; poster: string; strip: string; song?: string; source?: string; cuts?: { name: string; time: number }[] };
const EDITS: Record<"aot" | "piece", Edit> = {
  aot: {
    name: "Eyes Without a Face", label: "my Attack on Titan edit", post: "7677287806443539743", length: 1361 / 30,
    video: "/studio/eyes.mp4", poster: "/studio/featured-poster.webp", strip: "/studio/filmstrip.webp", song: "/studio/eyes.m4a", source: "/studio/source.mp4",
    /* The places where the difference from the footage is easiest to see. */
    cuts: [
      { name: "Eye glow", time: 3 },
      { name: "Zoom", time: 10 },
      { name: "Double exposure", time: 19 },
      { name: "Lettering", time: 21 },
      { name: "Reflection", time: 41.3 },
    ],
  },
  piece: { name: "Flashing Lights", label: "my One Piece edit", post: "7666533647440203038", length: 749 / 30, video: "/studio/flashing-lights.mp4", poster: "/studio/flashing-lights-poster.webp", strip: "/studio/flashing-lights-strip.webp" },
};
/** Which edit to open, and the box on the page it opens out of. */
export type Showing = { id: keyof typeof EDITS; from?: { x: number; y: number; w: number; h: number } };
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** A whole edit with its own song. With the footage it was cut from, you can drag across to compare the two. */
export default function FullEdit({ id, from, onClose }: Showing & { onClose: () => void }) {
  const edit = EDITS[id];
  const box = useRef<HTMLDialogElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const final = useRef<HTMLVideoElement>(null);
  const source = useRef<HTMLVideoElement>(null);
  const song = useRef<HTMLAudioElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const key = useRef<HTMLButtonElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [split, setSplit] = useState(0);
  const [failed, setFailed] = useState(false);

  /* The finished edit keeps the time. The footage and the song follow it. */
  const sync = useCallback(() => {
    const v = final.current;
    if (!v) return;
    for (const t of [source.current, song.current]) {
      if (!t || !t.readyState || (t.seeking && !v.paused)) continue;
      const to = Math.min(v.currentTime, t.duration);
      if (Math.abs(to - t.currentTime) > (v.paused ? 0.01 : 0.06)) t.currentTime = to;
      if (v.paused || v.readyState < 3) t.pause();
      else if (t.paused && !t.ended) void t.play().catch(() => {});
    }
  }, []);
  const play = useCallback(() => {
    const v = final.current!, s = song.current;
    if (s) { s.currentTime = v.currentTime; void s.play().catch(() => {}); }
    void v.play().catch((e) => { s?.pause(); if (e.name !== "AbortError") setFailed(true); });
  }, []);

  useEffect(() => {
    const d = box.current!, s = song.current, big = screen.current!;
    d.showModal();
    key.current!.focus();
    play();
    /* It grows out of the post that was tapped. */
    if (from) {
      const r = big.getBoundingClientRect(), k = Math.max(from.w / r.width, from.h / r.height), x = from.x + from.w / 2 - r.x - r.width / 2, y = from.y + from.h / 2 - r.y - r.height / 2, cx = (1 - from.w / k / r.width) * 50, cy = (1 - from.h / k / r.height) * 50;
      big.animate([{ transform: `translate(${x}px,${y}px) scale(${k})`, clipPath: `inset(${cy}% ${cx}%)` }, { transform: "none", clipPath: "inset(0)" }], { duration: 520, easing: "cubic-bezier(.2,.9,.25,1)" });
      d.animate([{ backgroundColor: "rgba(4,3,2,0)" }, { backgroundColor: "rgba(4,3,2,.95)" }], { duration: 420, easing: "ease-out" });
    }
    const hide = () => {
      if (!document.hidden) return;
      final.current?.pause();
      source.current?.pause();
      s?.pause();
    };
    document.addEventListener("visibilitychange", hide);
    return () => { document.removeEventListener("visibilitychange", hide); s?.pause(); };
  }, [play, from]);
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const go = () => { setTime(final.current?.currentTime ?? 0); sync(); raf = requestAnimationFrame(go); };
    raf = requestAnimationFrame(go);
    return () => cancelAnimationFrame(raf);
  }, [playing, sync]);

  const seek = (to: number) => {
    const v = final.current!;
    v.currentTime = Math.max(0, Math.min(edit.length - 0.05, to));
    setTime(v.currentTime);
    sync();
  };
  const scrub = (e: React.PointerEvent) => {
    if (e.type === "pointermove" && !e.buttons) return;
    if (e.type === "pointerdown") e.currentTarget.setPointerCapture(e.pointerId);
    const r = bar.current!.getBoundingClientRect();
    seek(((e.clientX - r.left) / r.width) * edit.length);
  };
  const toggle = () => (playing ? final.current!.pause() : play());

  return (
    <dialog ref={box} className={styles.full} aria-label={`${edit.name}, ${edit.label}`} onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) box.current!.close(); }}>
      <div className={styles.fullBox}>
        <div className={styles.fullTop}>
          <h2>{edit.name}</h2>
          {edit.source && <Link className={styles.recut} href="/studio/"><LuScissors aria-hidden /> Recut it<span> yourself</span></Link>}
          <button type="button" aria-label="Close" onClick={() => box.current!.close()}><LuX aria-hidden /></button>
        </div>
        <div ref={screen} className={styles.screen} style={{ "--split": `${split}%` } as React.CSSProperties}>
          <video ref={final} muted={!!edit.song} playsInline preload="auto" src={withBasePath(edit.video)} poster={withBasePath(edit.poster)}
            onPlay={() => setPlaying(true)} onPause={() => { setPlaying(false); sync(); }} onSeeked={sync} onError={() => setFailed(true)} onClick={toggle} />
          {edit.source && <video ref={source} muted playsInline aria-hidden tabIndex={-1} preload="auto" src={withBasePath(edit.source)} onLoadedMetadata={sync} />}
          {edit.song && <audio ref={song} preload="auto" src={withBasePath(edit.song)} />}
          {edit.source && <span className={styles.seam} data-off={split === 0 || undefined}><i>Footage</i><i>My edit</i></span>}
        </div>
        {failed && <p>The edit did not load here. <a href={`${socials.tiktok}/video/${edit.post}`} target="_blank" rel="noopener noreferrer">It is on TikTok too.</a></p>}
        <div className={styles.fullKeys}>
          <button ref={key} type="button" className={styles.play} aria-label={playing ? "Pause" : "Play"} onClick={toggle}>{playing ? <LuPause aria-hidden /> : <LuPlay aria-hidden />}</button>
          <div ref={bar} className={styles.film} role="slider" tabIndex={0} aria-label="Position in the edit" aria-valuemin={0} aria-valuemax={Math.round(edit.length)} aria-valuenow={Math.round(time)} aria-valuetext={clock(time)}
            style={{ backgroundImage: `url(${withBasePath(edit.strip)})` }} onPointerDown={scrub} onPointerMove={scrub}
            onKeyDown={(e) => {
              const by = { ArrowLeft: -1 / 30, ArrowRight: 1 / 30, PageDown: 1, PageUp: -1 }[e.key];
              if (by) { e.preventDefault(); seek(final.current!.currentTime + by); }
              if (e.key === " " || e.key === "Enter") { e.preventDefault(); toggle(); }
            }}>
            <b style={{ left: `${(time / edit.length) * 100}%` }} />
          </div>
        </div>
        {edit.cuts && <div className={styles.fullNotes}>
          <label>See the raw footage <input type="range" min={0} max={100} value={split} aria-valuetext={`${split}% footage`} onChange={(e) => setSplit(Number(e.target.value))} /></label>
          <p>{edit.cuts.map((c) => <button key={c.name} type="button" onClick={() => { final.current!.pause(); setSplit(50); seek(c.time); }}>{c.name}</button>)}</p>
        </div>}
      </div>
    </dialog>
  );
}
