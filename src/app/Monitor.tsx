"use client";

import { useEffect, useRef } from "react";
import { withBasePath } from "./data";
import styles from "./choose.module.css";

export default function Monitor() {
  const screen = useRef<HTMLVideoElement>(null);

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
    <video className={styles.monitor} ref={screen} playsInline muted loop preload="none" disablePictureInPicture
      poster={withBasePath("/choose/monitor.webp")} src={withBasePath("/choose/monitor.mp4")} />
  );
}
