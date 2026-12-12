"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { withBasePath } from "./data";
import styles from "./choose.module.css";

export default function Desk() {
  const [ready, setReady] = useState(false);
  const screen = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!ready) return;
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
  }, [ready]);

  return (
    <div className={styles.desk} data-ready={ready}>
      <Image src={withBasePath("/choose/desk-night.webp")} fill priority sizes="110vw" alt=""
        onLoad={() => setReady(true)} />
      <span className={styles.lamp} />
      <div className={styles.terminal}>
        <span>const portfolio = await build();</span>
        <span>await portfolio.open();</span>
      </div>
      <div className={styles.laptop}>
        <Image src={withBasePath("/choose/portfolio.webp")} fill loading="eager" sizes="20vw" alt="" />
      </div>
      <div className={styles.screen}>
        <video className={styles.monitor} ref={screen} playsInline muted loop preload="none" disablePictureInPicture
          poster={withBasePath("/choose/monitor.webp")} src={withBasePath("/choose/monitor.mp4")} />
      </div>
    </div>
  );
}
