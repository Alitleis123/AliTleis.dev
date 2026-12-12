"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { withBasePath } from "./data";
import styles from "./choose.module.css";

const photo = withBasePath("/choose/desk-night.webp");
const layer = { backgroundImage: `url("${photo}")` };

export default function Desk() {
  const [ready, setReady] = useState(false);
  const desk = useRef<HTMLDivElement>(null);
  const skyline = useRef<HTMLDivElement>(null);
  const foreground = useRef<HTMLDivElement>(null);
  const screen = useRef<HTMLVideoElement>(null);
  const reflection = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const enabled = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) and (min-width: 521px) and (orientation: landscape)");
    const room = desk.current!, city = skyline.current!, keys = foreground.current!;
    const shift = (x: number, y: number) => {
      room.style.transform = `translate(${-x * .24}%, ${-y * .36}%)`;
      city.style.transform = `translate(${x * .54}%, ${y * .66}%)`;
      keys.style.transform = `translate(${-x * .15}%, ${-y * .16}%)`;
    };
    const move = (event: PointerEvent) => {
      if (enabled.matches && event.pointerType === "mouse") {
        shift(2 * event.clientX / innerWidth - 1, 2 * event.clientY / innerHeight - 1);
      }
    };
    const reset = () => shift(0, 0);
    enabled.addEventListener("change", reset);
    window.addEventListener("pointermove", move);
    window.addEventListener("blur", reset);
    document.documentElement.addEventListener("pointerleave", reset);
    return () => {
      enabled.removeEventListener("change", reset);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("blur", reset);
      document.documentElement.removeEventListener("pointerleave", reset);
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const video = screen.current!;
    const light = reflection.current!;
    const ctx = light.getContext("2d");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    // Blend a tiny, inverted copy of each frame into the previous light.
    // Stretching it across the desk softens cuts without reading pixels back.
    if (ctx) {
      ctx.setTransform(1, 0, 0, -1, 0, light.height);
      ctx.globalAlpha = .23;
    }
    // Some WebKit builds play the clip without exposing video frame callbacks.
    const schedule = video.requestVideoFrameCallback?.bind(video)
      ?? ((draw: () => void) => window.setTimeout(draw, 1000 / 24));
    const cancel = video.cancelVideoFrameCallback?.bind(video) ?? window.clearTimeout;
    let frame = 0;
    const reflect = () => {
      if (!ctx || video.paused || document.hidden || video.readyState < 2) return;
      ctx.drawImage(video, 0, 0, light.width, light.height);
      frame = schedule(reflect);
    };
    const startLight = () => {
      cancel(frame);
      frame = schedule(reflect);
    };
    const sync = () => {
      if (motion.matches || document.hidden) video.pause();
      else void video.play().catch(() => {});
    };
    video.addEventListener("playing", startLight);
    // Buffer behind the dark screen. Start the edit with the signal so the
    // opening title is still on screen when the picture opens up.
    if (!motion.matches && !document.hidden) video.preload = "auto";
    const start = window.setTimeout(sync, 320);
    motion.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.clearTimeout(start);
      video.removeEventListener("playing", startLight);
      cancel(frame);
      motion.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [ready]);

  return (
    <div className={styles.desk} data-ready={ready} ref={desk}>
      <div className={styles.room}>
        <Image src={photo} fill priority sizes="143vw" alt="" onLoad={() => setReady(true)} />
        <div className={styles.foreground} ref={foreground} style={layer} />
        <span className={styles.lamp} />
        <canvas className={styles.reflection} ref={reflection} width={12} height={4} />
        <div className={styles.screen}>
          <video className={styles.monitor} ref={screen} playsInline muted loop preload="none" disablePictureInPicture
            poster={withBasePath("/choose/monitor.webp")} src={withBasePath("/choose/monitor.mp4")} />
        </div>
      </div>
      <div className={styles.workspace}>
        <div className={styles.skyline} ref={skyline} style={layer} />
        <div className={styles.terminal}>
          <span>const portfolio = await build();</span>
          <span>await portfolio.open();</span>
        </div>
        <div className={styles.laptop}>
          <Image src={withBasePath("/choose/portfolio.webp")} fill loading="eager" sizes="20vw" alt="" />
        </div>
      </div>
    </div>
  );
}
