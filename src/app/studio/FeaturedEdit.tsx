"use client";

import Image from "next/image";
import { type CSSProperties, useCallback, useEffect, useRef, useState } from "react";
import {
  LuArrowUpRight, LuChevronsLeftRight, LuColumns2, LuMaximize, LuMinimize,
  LuPause, LuPlay, LuRotateCcw, LuVolume2, LuVolumeX,
} from "react-icons/lu";
import { socials, withBasePath } from "../data";
import { TopBar } from "./Panels";
import { useReelAudioPref } from "./ReelAudio";
import styles from "./edit.module.css";

const POST = `${socials.tiktok}/video/7677287806443539743`;
const BREAKDOWN = `${socials.tiktok}/video/7680261629828730142`;
const FPS = 30;
const DURATION = 1361 / FPS;
const CUTS = [
  { name: "Eye glow", note: "Watch the green light spill past the iris.", time: 3 },
  { name: "Zoom transition", note: "The next shot starts inside the previous one.", time: 10 },
  { name: "Double exposure", note: "Two scenes share the frame as the figures fade in.", time: 19 },
  { name: "Typography", note: "The letters sit among the flowers, behind the foreground petals.", time: 21 },
  { name: "Reflection", note: "Look for the face reflected in the eye.", time: 41.3 },
];

function clock(seconds: number) {
  const frames = Math.floor(seconds * FPS);
  const pad = (v: number) => String(v).padStart(2, "0");
  return `00:${pad(Math.floor(frames / FPS))}:${pad(frames % FPS)}`;
}

export default function FeaturedEdit() {
  const player = useRef<HTMLDivElement>(null);
  const final = useRef<HTMLVideoElement>(null);
  const source = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [comparing, setComparing] = useState(false);
  const [split, setSplit] = useState(50);
  const [time, setTime] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [error, setError] = useState("");
  const { muted, toggle: toggleMuted } = useReelAudioPref();

  // The final cut owns the clock. Only fetch the silent source on comparison.
  const syncSource = useCallback(() => {
    const a = final.current;
    const b = source.current;
    if (!a || !b || !b.readyState || b.seeking) return;
    if (Math.abs(Math.min(a.currentTime, b.duration) - b.currentTime) > (a.paused ? 0.01 : 0.06)) {
      b.currentTime = Math.min(a.currentTime, b.duration);
    }
    if (a.paused || a.readyState < 3) b.pause();
    else if (b.paused && !b.ended) void b.play().catch(() => b.pause());
  }, []);

  useEffect(() => {
    if (!playing) return;
    let frame: number;
    const update = () => {
      if (final.current) setTime(final.current.currentTime);
      syncSource();
      frame = requestAnimationFrame(update);
    };
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [playing, syncSource]);

  const seek = useCallback((position: number) => {
    const video = final.current;
    if (!video) return;
    setStarted(true);
    video.pause();
    video.preload = "auto";
    video.currentTime = Math.max(0, Math.min(DURATION, position));
    setTime(video.currentTime);
    syncSource();
  }, [syncSource]);

  const togglePlay = useCallback(() => {
    const video = final.current;
    if (!video) return;
    if (!video.paused) {
      video.pause();
      return;
    }
    setStarted(true);
    if (video.currentTime >= DURATION - 0.01) video.currentTime = 0;
    void video.play().catch((e) => {
      if (e.name !== "AbortError") setError("This browser couldn't play the edit.");
    });
  }, []);

  function compare() {
    if (!started) seek(CUTS[0].time);
    setComparing(!comparing);
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.target instanceof HTMLInputElement) return;
      if (e.key === " " && !(e.target instanceof HTMLElement && e.target.closest("button, a"))) {
        e.preventDefault();
        togglePlay();
      } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        seek((final.current?.currentTime ?? 0) + (e.key === "ArrowLeft" ? -1 : 1) / FPS);
      }
    };
    const onFullscreen = () => setFullscreen(!!document.fullscreenElement);
    window.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("fullscreenchange", onFullscreen);
    };
  }, [seek, togglePlay]);

  function expand() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (player.current?.requestFullscreen && document.fullscreenEnabled) {
      void player.current.requestFullscreen().catch(() => setFullscreen(true));
    } else setFullscreen(!fullscreen);
  }

  const selected = comparing && !playing ? CUTS.find((c) => Math.abs(time - c.time) < 1 / FPS) : null;
  const PlayIcon = playing ? LuPause : LuPlay;
  const SoundIcon = muted ? LuVolumeX : LuVolume2;
  const ExpandIcon = fullscreen ? LuMinimize : LuMaximize;
  const playLabel = playing ? "Pause edit" : "Play edit";

  return (
    <div className={`st-root ${styles.studio}`}>
      <TopBar featured />
      <main ref={player} className={styles.player} data-fullscreen={fullscreen}>
        <div className={styles.stage}>
          <div className={styles.frame}>
            <video
              ref={final}
              aria-label="Ali Tleis's Attack on Titan edit with music and on-screen lyrics"
              playsInline muted={muted} preload="none" src={withBasePath("/studio/eyes.mp4")}
              onPlaying={() => setPlaying(true)}
              onWaiting={() => { setPlaying(false); source.current?.pause(); }}
              onPause={(e) => { setTime(e.currentTarget.currentTime); setPlaying(false); syncSource(); }}
              onSeeked={syncSource}
              onError={() => setError("The edit couldn't load.")}
              onEnded={() => { setPlaying(false); setComparing(false); setStarted(false); setTime(0); }}
            />
            {comparing && (
              <>
                <video
                  ref={source} muted playsInline aria-hidden
                  src={withBasePath("/studio/source.mp4")}
                  onLoadedMetadata={syncSource}
                  onSeeked={syncSource}
                  onError={() => { setComparing(false); setError("The source footage couldn't load."); }}
                  style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
                />
                <span className={styles.before}>Source</span>
                <span className={styles.after}>Edit</span>
                <span className={styles.divider} style={{ left: `${split}%` }}>
                  <LuChevronsLeftRight aria-hidden />
                </span>
                <input className={styles.wipe} type="range" min="0" max="100" value={split}
                  aria-label="Reveal source footage" aria-valuetext={`${split}% source`}
                  onChange={(e) => setSplit(e.target.valueAsNumber)} />
              </>
            )}
            {started && !comparing && (
              <button type="button" aria-label={playLabel} className={styles.canvasButton} onClick={togglePlay}>
                {!playing && <LuPlay aria-hidden fill="currentColor" />}
              </button>
            )}
          </div>

          {!started && (
            <div className={styles.poster}>
              <Image fill priority sizes="100vw" src={withBasePath("/studio/reflection.webp")} alt="" />
              <div className={styles.title}>
                <span className={styles.kicker}>Attack on Titan <i /> 2026</span>
                <h1>Eyes Without<br /><em>a Face</em></h1>
                <a href={POST} target="_blank" rel="noopener noreferrer">
                  Edited by Ali Tleis <span>·</span> 2.2M views on TikTok <LuArrowUpRight aria-hidden />
                </a>
                <div className={styles.start}>
                  <button type="button" onClick={togglePlay}><LuPlay aria-hidden fill="currentColor" /> Play edit</button>
                  <span>45 seconds <span>·</span> Flashing images</span>
                </div>
              </div>
            </div>
          )}
          {started && comparing && (
            <span className={styles.caption}>{selected?.note ?? "Drag the divider to compare both shots."}</span>
          )}
          {error && (
            <div className={styles.error} role="alert">
              {error} <a href={POST} target="_blank" rel="noopener noreferrer">Watch on TikTok ↗</a>
            </div>
          )}
        </div>

        <div className={styles.transport}>
          <button type="button" aria-label={playLabel} onClick={togglePlay}><PlayIcon fill="currentColor" /></button>
          <button type="button" aria-label="Return to start" onClick={() => seek(0)}><LuRotateCcw /></button>
          <button type="button" aria-label={muted ? "Unmute" : "Mute"} onClick={toggleMuted}><SoundIcon /></button>
          <span className={styles.time}>{clock(time)} <span>/ {clock(DURATION)}</span></span>
          {comparing && <span className={styles.insight}>{selected?.note ?? "Drag the divider to compare both shots."}</span>}
          <button type="button" className={styles.compare} onClick={compare} aria-pressed={comparing}>
            <LuColumns2 aria-hidden /> Compare
          </button>
          <button type="button" aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen"} onClick={expand}><ExpandIcon /></button>
        </div>

        <div className={styles.timeline}>
          <div className={styles.ruler} aria-hidden>
            {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45].map((t) => (
              <span key={t}>{String(t).padStart(2, "0")}s</span>
            ))}
          </div>
          <div className={styles.strip} style={{
            "--strip": `url(${withBasePath("/studio/filmstrip.webp")})`,
            "--compact": `url(${withBasePath("/studio/filmstrip-small.webp")})`,
          } as CSSProperties} />
          <div className={styles.wave} style={{ backgroundImage: `url(${withBasePath("/studio/eyes-wave.svg")})` }} />
          <span className={styles.head} style={{ left: `${time / DURATION * 100}%` }} />
          <input type="range" min="0" max={Math.round(DURATION * FPS)} step="1" value={Math.round(time * FPS)}
            aria-label="Edit timeline" aria-valuetext={clock(time)}
            onChange={(e) => seek(e.target.valueAsNumber / FPS)} />
        </div>
        <div className={styles.cuts}>
          <span>Compare cuts</span>
          {CUTS.map((cut) => (
            <button type="button" key={cut.time}
              aria-pressed={selected === cut}
              onClick={() => { setSplit(50); setComparing(true); seek(cut.time); }}>
              <span>{clock(cut.time).slice(3)}</span> {cut.name}
            </button>
          ))}
          <a href={BREAKDOWN} target="_blank" rel="noopener noreferrer">
            Breakdown <LuArrowUpRight aria-hidden />
          </a>
        </div>
      </main>
    </div>
  );
}
