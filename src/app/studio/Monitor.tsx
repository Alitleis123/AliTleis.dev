"use client";

import { useEffect, useRef, useState } from "react";
import { LuArrowUpRight, LuChevronsLeftRight, LuColumns2, LuMaximize, LuPause, LuPlay, LuSkipBack, LuSkipForward, LuStepBack, LuStepForward } from "react-icons/lu";
import { clock, useApp, useFrame, type App } from "./app";
import { FPS, clamp, end, num, setNum } from "./project";
import styles from "./suite.module.css";

function Time({ app }: { app: App }) {
  const f = useFrame(app);
  return <span className={styles.time}>{clock(f)} <i>/ {clock(app.stop)}</i></span>;
}

/** My version over theirs, on the same clock. */
function Compare({ app, src }: { app: App; src: string }) {
  const video = useRef<HTMLVideoElement>(null), [split, setSplit] = useState(50), [ready, setReady] = useState(false);
  useEffect(() => {
    const v = video.current!;
    const sync = () => {
      const want = (app.frame + 0.5) / FPS, off = Math.abs(v.currentTime - want);
      if (app.playing && want < v.duration) { if (v.paused) void v.play().catch(() => {}); if (off > 0.12) v.currentTime = want; }
      else { v.pause(); if (off > 0.01) v.currentTime = want; }
    };
    sync();
    const stop = app.onTick(sync);
    return () => { stop(); v.pause(); };
  }, [app]);
  return (
    <div className={styles.compare}>
      <video ref={video} src={src} muted playsInline preload="auto" onLoadedData={() => setReady(true)} style={{ clipPath: `inset(0 0 0 ${split}%)`, opacity: ready ? 1 : 0 }} />
      <span>Yours</span><span>{ready ? "Mine" : "Loading mine"}</span>
      <div className={styles.divider} style={{ left: `${split}%` }}><LuChevronsLeftRight aria-hidden /></div>
      <input type="range" min={0} max={100} value={split} aria-label="Wipe between your version and mine" onChange={(e) => setSplit(e.target.valueAsNumber)} />
    </div>
  );
}

/** The link on a clip that shows one of my projects. */
function Link({ app }: { app: App }) {
  const f = useFrame(app), link = app.ed.shown.find((c) => c.link && c.at <= f && f < end(c))?.link;
  return link ? <a className={styles.link} href={link.href} target="_blank" rel="noopener noreferrer">{link.label} <LuArrowUpRight aria-hidden /></a> : null;
}

export default function Monitor({ app, children }: { app: App; children?: React.ReactNode }) {
  useApp(app);
  const canvas = useRef<HTMLCanvasElement>(null), stage = useRef<HTMLDivElement>(null);
  useEffect(() => app.attach(canvas.current!), [app]);
  const [w, h] = app.ed.size;

  /* Dragging the picture moves the clip that is picked, if it is one you would want to move. */
  function drag(e: React.PointerEvent) {
    if (e.button || !e.isPrimary) return;
    const c = app.ed.chosen.find((k) => k.track !== "V1" && k.track[0] === "V" && (k.media || k.words) && k.at <= app.frame && app.frame < end(k));
    const from = [e.clientX, e.clientY], b = canvas.current!.getBoundingClientRect(), base = app.ed.clips;
    let next = base, moved = false;
    const move = (p: PointerEvent) => {
      if (p.pointerId !== e.pointerId) return;
      if (!c || (!moved && Math.hypot(p.clientX - from[0], p.clientY - from[1]) < 4)) return;
      moved = true;
      const f = clamp(app.frame - c.at, 0, c.len - 1), set = (n: typeof c.x, by: number) => { const v = num(n, f) + by; return setNum(n, f, app.ed.snap && Math.abs(v) < 0.012 ? 0 : v); };
      next = base.map((k) => (k.id === c.id ? { ...k, x: set(k.x, (p.clientX - from[0]) / b.width), y: set(k.y, (p.clientY - from[1]) / b.height) } : k));
      app.ed.attempt(next);
    };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); if (moved) app.ed.edit(next); else app.toggle(); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
  }

  const Play = app.playing ? LuPause : LuPlay;
  return (
    <section className={styles.monitor} aria-label="Preview">
      <div className={styles.stage} ref={stage}>
        <div className={styles.frame} style={{ "--ratio": w / h, aspectRatio: `${w} / ${h}` } as React.CSSProperties}>
          <canvas ref={canvas} width={w} height={h} onPointerDown={drag} aria-label="The picture at the line" />
          {app.comparing && app.final && <Compare app={app} src={app.final} />}
          <Link app={app} />
          {app.loading && <span className={styles.loading} role="status">Loading footage…</span>}
        </div>
        {children}
      </div>
      <div className={styles.controls}>
        <Time app={app} />
        <div>
          <button type="button" aria-label="Previous cut" title="Previous cut (↑)" onClick={() => app.jump(-1)}><LuSkipBack /></button>
          <button type="button" aria-label="Previous frame" title="Previous frame (←)" onClick={() => app.step(-1)}><LuStepBack /></button>
          <button type="button" className={styles.play} aria-label={app.playing ? "Pause" : "Play"} title="Space" onClick={() => app.toggle()}><Play fill="currentColor" /></button>
          <button type="button" aria-label="Next frame" title="Next frame (→)" onClick={() => app.step(1)}><LuStepForward /></button>
          <button type="button" aria-label="Next cut" title="Next cut (↓)" onClick={() => app.jump(1)}><LuSkipForward /></button>
        </div>
        <div>
          {app.final && <button type="button" className={styles.label} aria-pressed={app.comparing} title="Wipe between your version and mine" onClick={() => app.compare()}><LuColumns2 aria-hidden /> <span>Compare to mine</span></button>}
          {document.fullscreenEnabled && <button type="button" aria-label="Full screen" title="Full screen" onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void stage.current!.requestFullscreen().catch(() => {}); }}><LuMaximize /></button>}
        </div>
      </div>
    </section>
  );
}
