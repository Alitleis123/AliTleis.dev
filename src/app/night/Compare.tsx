"use client";

import { useEffect, useRef } from "react";
import styles from "./night.module.css";

/**
 * One video holding both versions, stacked, so the two sides never drift apart.
 * The top half is the footage as drawn and the bottom half is after Upflow2x.
 */
export default function Compare({ src, poster }: { src: string; poster: string }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const range = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = box.current!, out = canvas.current!, v = video.current!, input = range.current!;
    const ctx = out.getContext("2d")!;
    const first = new Image();
    let source: CanvasImageSource | null = null;
    let raf = 0, split = 0.5, touched = false, seen = 1;
    const draw = () => {
      if (!source) return;
      const x = Math.round(960 * split);
      ctx.drawImage(source, 0, 0, 960, 540, 0, 0, 960, 540);
      if (x < 960) ctx.drawImage(source, x, 540, 960 - x, 540, x, 0, 960 - x, 540);
    };
    const set = (n: number) => {
      split = n;
      el.style.setProperty("--split", String(n));
      draw();
    };
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (v.paused) return;
      if (v.readyState >= 2) source = v;
      /* `seen` is how much of the picture's width is on screen. */
      if (!touched) set(0.5 + (0.06 + Math.sin(t / 1500) * 0.2) * seen);
      else draw();
    };
    raf = requestAnimationFrame(loop);
    const sized = new ResizeObserver(() => { seen = Math.min(1, el.clientWidth / ((el.clientHeight * 16) / 9 || 1)); });
    sized.observe(el);
    first.onload = () => { source ??= first; draw(); };
    first.src = poster;
    /* The picture fills the screen and is cropped, so the line is placed on the picture. */
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const w = Math.max(r.width, (r.height * 16) / 9);
      touched = true;
      const n = Math.min(0.98, Math.max(0.02, (e.clientX - r.left + (w - r.width) / 2) / w));
      set(n);
      input.value = String(Math.round(n * 100));
    };
    const enter = (e: PointerEvent) => { if (e.pointerType === "mouse" || e.buttons) move(e); };
    const typed = () => { touched = true; set(Number(input.value) / 100); };
    el.addEventListener("pointermove", enter);
    el.addEventListener("pointerdown", move);
    input.addEventListener("input", typed);
    return () => {
      cancelAnimationFrame(raf);
      sized.disconnect();
      el.removeEventListener("pointermove", enter);
      el.removeEventListener("pointerdown", move);
      input.removeEventListener("input", typed);
    };
  }, [poster]);

  return (
    <div ref={box} className={styles.compare}>
      <canvas ref={canvas} width={960} height={540} aria-hidden style={{ backgroundImage: `url(${poster})` }} />
      <video ref={video} src={src} muted loop playsInline preload="none" aria-hidden tabIndex={-1} />
      <div className={styles.line} aria-hidden><span>As drawn</span><span>With Upflow2x</span></div>
      <input ref={range} className={styles.hush} type="range" min={2} max={98} defaultValue={50} aria-label="Move the line between the original footage and Upflow2x" />
    </div>
  );
}
