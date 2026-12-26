"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LuPause, LuPlay, LuX } from "react-icons/lu";
import { socials, withBasePath } from "../data";
import styles from "./night.module.css";

const POST = `${socials.tiktok}/video/7677287806443539743`;
const LENGTH = 1361 / 30;
/** The places where the difference from the footage is easiest to see. */
const CUTS = [
  { name: "Eye glow", time: 3 },
  { name: "Zoom", time: 10 },
  { name: "Double exposure", time: 19 },
  { name: "Lettering", time: 21 },
  { name: "Reflection", time: 41.3 },
];
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** The whole edit with its own song. Drag across it to see the footage it was cut from. */
export default function FullEdit({ onClose }: { onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const final = useRef<HTMLVideoElement>(null);
  const source = useRef<HTMLVideoElement>(null);
  const song = useRef<HTMLAudioElement>(null);
  const bar = useRef<HTMLDivElement>(null);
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
    const v = final.current!, s = song.current!;
    s.currentTime = v.currentTime;
    void s.play().catch(() => {});
    void v.play().catch((e) => { s.pause(); if (e.name !== "AbortError") setFailed(true); });
  }, []);

  useEffect(() => {
    const d = box.current!, s = song.current!;
    d.showModal();
    play();
    return () => s.pause();
  }, [play]);
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const go = () => { setTime(final.current?.currentTime ?? 0); sync(); raf = requestAnimationFrame(go); };
    raf = requestAnimationFrame(go);
    return () => cancelAnimationFrame(raf);
  }, [playing, sync]);

  const seek = (to: number) => {
    const v = final.current!;
    v.currentTime = Math.max(0, Math.min(LENGTH - 0.05, to));
    setTime(v.currentTime);
    sync();
  };
  const scrub = (e: React.PointerEvent) => {
    if (e.type === "pointermove" && !e.buttons) return;
    if (e.type === "pointerdown") e.currentTarget.setPointerCapture(e.pointerId);
    const r = bar.current!.getBoundingClientRect();
    seek(((e.clientX - r.left) / r.width) * LENGTH);
  };
  const toggle = () => (playing ? final.current!.pause() : play());

  return (
    <dialog ref={box} className={styles.full} aria-label="Eyes Without a Face, my Attack on Titan edit" onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) box.current!.close(); }}>
      <div className={styles.fullBox}>
        <div className={styles.fullTop}>
          <h2>Eyes Without a Face</h2>
          <button type="button" aria-label="Close" onClick={() => box.current!.close()}><LuX aria-hidden /></button>
        </div>
        <div className={styles.screen} style={{ "--split": `${split}%` } as React.CSSProperties}>
          <video ref={final} muted playsInline preload="auto" src={withBasePath("/studio/eyes.mp4")} poster={withBasePath("/studio/featured-poster.webp")}
            onPlay={() => setPlaying(true)} onPause={() => { setPlaying(false); sync(); }} onSeeked={sync} onError={() => setFailed(true)} onClick={toggle} />
          <video ref={source} muted playsInline aria-hidden tabIndex={-1} preload="auto" src={withBasePath("/studio/source.mp4")} onLoadedMetadata={sync} />
          <audio ref={song} preload="auto" src={withBasePath("/studio/eyes.m4a")} />
          <span className={styles.seam} data-off={split === 0 || undefined}><i>Footage</i><i>My edit</i></span>
        </div>
        {failed && <p>The edit did not load here. <a href={POST} target="_blank" rel="noopener noreferrer">It is on TikTok too.</a></p>}
        <div className={styles.fullKeys}>
          <button type="button" className={styles.play} aria-label={playing ? "Pause" : "Play"} onClick={toggle}>{playing ? <LuPause aria-hidden /> : <LuPlay aria-hidden />}</button>
          <div ref={bar} className={styles.film} role="slider" tabIndex={0} aria-label="Position in the edit" aria-valuemin={0} aria-valuemax={45} aria-valuenow={Math.round(time)} aria-valuetext={clock(time)}
            style={{ backgroundImage: `url(${withBasePath("/studio/filmstrip.webp")})` }} onPointerDown={scrub} onPointerMove={scrub}
            onKeyDown={(e) => {
              const by = { ArrowLeft: -1 / 30, ArrowRight: 1 / 30, PageDown: 1, PageUp: -1 }[e.key];
              if (by) { e.preventDefault(); seek(final.current!.currentTime + by); }
              if (e.key === " " || e.key === "Enter") { e.preventDefault(); toggle(); }
            }}>
            <b style={{ left: `${(time / LENGTH) * 100}%` }} />
          </div>
        </div>
        <div className={styles.fullNotes}>
          <label>See the raw footage <input type="range" min={0} max={100} value={split} aria-valuetext={`${split}% footage`} onChange={(e) => setSplit(Number(e.target.value))} /></label>
          <p>{CUTS.map((c) => <button key={c.name} type="button" onClick={() => { final.current!.pause(); setSplit(50); seek(c.time); }}>{c.name}</button>)}</p>
        </div>
      </div>
    </dialog>
  );
}
