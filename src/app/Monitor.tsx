"use client";

import { useEffect, useRef, useState } from "react";
import { LuPause, LuPlay } from "react-icons/lu";
import { withBasePath } from "./data";
import styles from "./choose.module.css";

export default function Monitor() {
  const screen = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const video = screen.current!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      if (motion.matches) video.pause();
      else void video.play().catch(() => {});
    };
    sync();
    motion.addEventListener("change", sync);
    return () => motion.removeEventListener("change", sync);
  }, []);

  return (
    <>
      <div className={styles.screen}>
        <video ref={screen} aria-hidden playsInline muted loop preload="none"
          poster={withBasePath("/choose/monitor.webp")} src={withBasePath("/choose/monitor.mp4")}
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
      </div>
      <button type="button" className={styles.transport}
        aria-label={playing ? "Pause preview" : "Play preview"}
        onClick={() => {
          const video = screen.current!;
          if (video.paused) void video.play().catch(() => {});
          else video.pause();
        }}>
        {playing ? <LuPause /> : <LuPlay />}
      </button>
    </>
  );
}
