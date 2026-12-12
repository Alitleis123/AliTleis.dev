"use client";

import { useEffect, useRef } from "react";
import { withBasePath } from "./data";
import styles from "./choose.module.css";

export default function Monitor() {
  const screen = useRef<HTMLVideoElement>(null);
  const needle = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const video = screen.current!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      if (motion.matches || document.hidden) video.pause();
      else void video.play().catch(() => {});
    };
    sync();
    motion.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      motion.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  return (
    <div className={styles.monitor}>
      <div className={styles.display}>
        <video ref={screen} playsInline muted loop preload="none" disablePictureInPicture
          poster={withBasePath("/choose/monitor.webp")} src={withBasePath("/choose/monitor.mp4")}
          onTimeUpdate={({ currentTarget }) => {
            if (needle.current && currentTarget.duration) {
              needle.current.style.transform = `translateX(${100 * currentTarget.currentTime / currentTarget.duration}%)`;
            }
          }} />
        <div className={styles.tracks}>
          <div className={styles.clips} />
          <div className={styles.wave} style={{ backgroundImage: `url(${withBasePath("/studio/eyes-wave.svg")})` }} />
          <div ref={needle} className={styles.playhead} />
        </div>
      </div>
      <div className={styles.stand} />
    </div>
  );
}
