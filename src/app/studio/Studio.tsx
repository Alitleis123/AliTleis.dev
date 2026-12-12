"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import {
  LuArrowUpRight, LuSkipBack, LuSkipForward, LuPanelLeft, LuFilm, LuStepBack, LuStepForward, LuPause, LuPlay, LuRotateCcw, LuVolume2, LuVolumeX,
} from "react-icons/lu";
import {
  coreStack, featuredProjects, RESUME_HREF, RESUME_PREVIEW_SRC, socials, timeline, withBasePath,
} from "../data";
import { ICON_MAP, techColor } from "../lib/techIcons";
import FeaturedEdit from "./FeaturedEdit";
import { TopBar } from "./Panels";
import ReelAudio, { useReelAudioPref } from "./ReelAudio";
import { COMPS, TOTAL, clock } from "./comps";
import { MediaBin, ReelTimeline } from "./ReelTimeline";
import styles from "./reel.module.css";

const projectLines: Record<string, string> = {
  upflow2x: "I wanted slow motion without blurry drawings. My Resolve plugin finds the frames an animator held still and fills only the gaps.",
  "eternal-monitor": "I built the Windows display setup and AMD encoder for an app that turns an iPad into a second monitor.",
  "eternal-summary": "Highlight a sentence in Chrome and ask a question without leaving the article.",
  clawtrate: "I build the Windows client for Clawtrate, where you can give AI agents tasks and approve their tool requests.",
};

const experienceLines: Record<string, string> = {
  "mit-ll-2026": "I cut query latency by 70% on the lab's internal AI search.",
  sideband: "I co-founded a software studio where I make video tools and desktop apps.",
  "tcr-intern-2025": "I built the intake flow and agent dashboard, then automated record syncing.",
  "neu-edu": "I study computer science and sociology between full-time engineering co-ops.",
  "rdr-intern-2023": "I automated setup for more than 20 workstations with PowerShell.",
};

export default function Studio() {
  const chapter = useSearchParams().get("c");
  if (!chapter) return <FeaturedEdit />;
  return <PortfolioReel start={COMPS.find((c) => c.id === chapter)?.start ?? 0} />;
}

function PortfolioReel({ start }: { start: number }) {
  const [binToggled, toggleBin] = useState(false);
  const [time, setTime] = useState(start);
  const [running, setRunning] = useState(false);
  const { muted, toggle } = useReelAudioPref();
  const [audioFailed, setAudioFailed] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const scrubbing = useRef(false);
  const touch = useRef<[number, number] | null>(null);
  const index = COMPS.findLastIndex((c) => time >= c.start);
  const scene = COMPS[index];
  const items = scene.id === "projects" ? featuredProjects : scene.id === "timeline" ? timeline : [];
  const duration = (COMPS[index + 1]?.start ?? TOTAL) - scene.start;
  const step = duration / (items.length || 1);
  const shot = Math.min(Math.floor((time - scene.start) / step), Math.max(0, items.length - 1));
  const project = featuredProjects[shot];
  const entry = timeline[shot];
  const screenshot = project?.gallery?.[0];
  const ended = time >= TOTAL;
  const playing = running && !ended;
  const Play = playing ? LuPause : ended ? LuRotateCcw : LuPlay;
  const Volume = muted || audioFailed ? LuVolumeX : LuVolume2;
  const playText = playing ? "Pause reel" : ended ? "Replay reel" : "Play reel";

  function play() {
    scrubbing.current = false;
    if (ended) setTime(0);
    setRunning(!playing);
  }

  function seek(seconds: number, instant = false) {
    scrubbing.current = instant;
    setRunning(false);
    setTime(seconds);
  }

  function scrub(seconds: number) {
    seek(seconds, true);
  }

  // Stepping through a cut should show the requested frame immediately.
  useLayoutEffect(() => {
    if (!scrubbing.current) return;
    scrubbing.current = false;
    for (const animation of stage.current?.getAnimations({ subtree: true }) ?? []) {
      if (animation instanceof CSSAnimation && animation.effect?.getComputedTiming().iterations === 1) {
        animation.finish();
      }
    }
  }, [index, shot]);

  function frame(offset: number) {
    scrub(Math.max(0, Math.min(TOTAL, (Math.round(time * 24) + offset) / 24)));
  }

  function jump(offset: number) {
    const next = (index + offset + COMPS.length) % COMPS.length;
    seek(COMPS[next].start);
  }

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("c") !== scene.id) {
      url.searchParams.set("c", scene.id);
      window.history.replaceState(null, "", url);
    }
  }, [scene.id]);

  useEffect(() => {
    if (!playing) return;
    let previous = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const elapsed = (now - previous) / 1000;
      previous = now;
      setTime((t) => Math.min(TOTAL, t + elapsed));
    }, 1000 / 24);
    const pause = () => { if (document.hidden) setRunning(false); };
    document.addEventListener("visibilitychange", pause);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", pause);
    };
  }, [playing]);

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.target instanceof HTMLInputElement) return;
    if (event.key === "Escape") toggleBin(false);
    else if (event.key === ",") frame(-1);
    else if (event.key === ".") frame(1);
    else if (event.key === "k") play();
    else if (event.key === "ArrowLeft") jump(-1);
    else if (event.key === "ArrowRight") jump(1);
    else if (event.key === " " && !(event.target as Element).closest("a,button")) play();
    else return;
    event.preventDefault();
  });
  useEffect(() => {
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className={`st-root ${styles.reel}`}>
      <TopBar />
      <ReelAudio time={time} playing={playing} muted={muted} onUnavailable={() => setAudioFailed(true)} />
      <main className={styles.player} aria-label="Portfolio reel">
        <div className={styles.workspace} data-toggled={binToggled}>
          <MediaBin index={index} seek={(t) => {
            seek(t);
            if (matchMedia("(max-width: 900px), (max-height: 645px)").matches) toggleBin(false);
          }} />
          <div className={styles.monitor}>
            <div className={styles.bar}>
              <button aria-label="Toggle chapters" title="Toggle chapters" aria-controls="reel-bin" onClick={() => toggleBin(!binToggled)}>
                <LuPanelLeft aria-hidden /> <span>Chapters</span>
              </button>
              <LuFilm aria-hidden />
              <span className={styles.filename}>Portfolio.aep</span>
              <span aria-hidden className={styles.divider}>/</span> {scene.name}
              <small>24 fps</small>
            </div>
            <div ref={stage} className={styles.stage}
              onTouchStart={(e) => { touch.current = [e.touches[0].clientX, e.touches[0].clientY]; }}
              onTouchEnd={(e) => {
                if (!touch.current) return;
                const dx = e.changedTouches[0].clientX - touch.current[0];
                const dy = e.changedTouches[0].clientY - touch.current[1];
                if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.5) jump(dx < 0 ? 1 : -1);
                touch.current = null;
              }}>
              <section key={scene.id} className={styles.scene} data-scene={scene.id} aria-label={scene.name}>
                <Image className={styles.backdrop} alt="" fill priority sizes="100vw"
                  src={withBasePath(`/studio/${scene.art}.webp`)} />
                {scene.id === "intro" && <>
                  <div className={styles.rain} aria-hidden />
                  <div className={styles.copy}>
                    <span className={styles.eyebrow}>Portfolio reel</span>
                    <h1 aria-label="Ali Tleis"><span aria-hidden>Ali</span>{" "}<em aria-hidden>Tleis</em></h1>
                    <p>Software developer &amp; video editor</p>
                    <div className={styles.actions}>
                      <button type="button" className={styles.primary} onClick={play}>
                        <Play fill="currentColor" aria-hidden /> {playText}
                      </button>
                      <span>1 min 15 sec</span>
                    </div>
                  </div>
                </>}
                {items.length > 0 && (
                  <div className={styles.feature}>
                    <div className={styles.copy}>
                      <span className={styles.eyebrow}>{scene.name} &nbsp; {shot + 1} / {items.length}</span>
                      <div key={shot} className={styles.shot}>
                        <h1>{items[shot].title}</h1>
                        {scene.id === "timeline" && <small>{entry.subtitle} · {entry.range}</small>}
                        <p>{scene.id === "projects" ? projectLines[project.id] : experienceLines[entry.id]}</p>
                        <div className={styles.actions}>
                          {scene.id === "projects" ?
                            <a href={project.demo ?? project.repo} target="_blank" rel="noopener noreferrer">Visit project <LuArrowUpRight /></a>
                            : <Link prefetch={false} href="/galaxy/#timeline">Full experience <LuArrowUpRight /></Link>}
                        </div>
                      </div>
                      <div className={styles.picks}>
                        {items.map((item, i) => (
                          <button key={item.id} onClick={() => seek(scene.start + step * i)}
                            aria-current={i === shot ? "true" : undefined} aria-label={item.title} title={item.title}>
                            {String(i + 1).padStart(2, "0")}
                          </button>
                        ))}
                      </div>
                    </div>
                    {scene.id === "projects" && screenshot ?
                      <div key={shot} className={styles.cover}><Image src={screenshot.src} alt={screenshot.alt} fill sizes="(max-width: 720px) 78vw, 40vw" className="bg-black object-contain" /></div>
                      : <div key={shot} className={styles.logo}>
                          {entry.icon && <Image src={entry.icon} width={180} height={180} alt="" />}
                        </div>}
                  </div>
                )}
                {scene.id === "stack" && (
                  <div className={styles.feature}>
                    <div className={styles.copy}>
                      <span className={styles.eyebrow}>Skills</span>
                      <h1>My <em>toolkit</em></h1>
                      <p>Python for video processing, Rust for streaming and TypeScript for the web.</p>
                      <div className={styles.actions}><Link prefetch={false} href="/galaxy/#stack">All technical skills <LuArrowUpRight /></Link></div>
                    </div>
                    <ul className={styles.tools}>
                      {coreStack.map((tool, i) => {
                        const Icon = tool.iconKey && ICON_MAP[tool.iconKey];
                        return <li key={tool.name} style={{ animationDelay: `${i * 70}ms` }}>
                          {Icon && <Icon style={{ color: techColor(tool.name) }} />}{tool.name}
                        </li>;
                      })}
                    </ul>
                  </div>
                )}
                {scene.id === "offclock" && (
                  <div className={styles.feature}>
                    <div className={styles.copy}>
                      <span className={styles.eyebrow}>Editing</span>
                      <h1>Eyes Without<br /><em>a Face</em></h1>
                      <p>Drag across the original shot to reveal the light, reflections and type I added.</p>
                      <div className={styles.actions}><Link prefetch={false} href="/studio/">Open featured edit <LuArrowUpRight /></Link></div>
                    </div>
                    <div className={styles.preview}>
                      <Image src={withBasePath("/studio/reflection.webp")} alt="An eye with a face in the reflection" fill sizes="50vw" />
                      <Image src={withBasePath("/offclock/eye-edit.webp")} alt="An editing session in After Effects" fill sizes="50vw" />
                    </div>
                  </div>
                )}
                {scene.id === "resume" && (
                  <div className={styles.feature}>
                    <div className={styles.copy}>
                      <span className={styles.eyebrow}>Resume</span>
                      <h1>On <em>paper</em></h1>
                      <p>Experience, education and selected work in a one-page PDF.</p>
                      <div className={styles.actions}>
                        <a className={styles.primary} href={RESUME_HREF} download>Download PDF</a>
                        <a href={RESUME_HREF} target="_blank" rel="noopener noreferrer">Open <LuArrowUpRight /></a>
                      </div>
                    </div>
                    <Image className={styles.paper} src={RESUME_PREVIEW_SRC} alt="" width={900} height={1165} sizes="330px" />
                  </div>
                )}
                {scene.id === "contact" && (
                  <div className={styles.copy}>
                    <span className={styles.eyebrow}>Contact</span>
                    <h1>Get in <em>touch</em></h1>
                    <div className={styles.actions}>
                      <a className={styles.primary} href={`mailto:${socials.email}`}>Email me <LuArrowUpRight /></a>
                      <a href={socials.github} target="_blank" rel="noopener noreferrer">GitHub <LuArrowUpRight /></a>
                      <a href={socials.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn <LuArrowUpRight /></a>
                    </div>
                  </div>
                )}
              </section>
            </div>

            <div className={styles.controls}>
              <span>{clock(time)}:{String(Math.floor(time * 24 + 0.0001) % 24).padStart(2, "0")}</span>
              <div>
                <button type="button" aria-label="Previous chapter" title="Previous chapter" onClick={() => jump(-1)}><LuSkipBack /></button>
                <button type="button" aria-label="Previous frame" title="Previous frame (,)" onClick={() => frame(-1)}><LuStepBack /></button>
                <button type="button" aria-label={playText} title={playText + " (K)"} onClick={play} className={styles.play}>
                  <Play fill={ended ? "none" : "currentColor"} />
                </button>
                <button type="button" aria-label="Next frame" title="Next frame (.)" onClick={() => frame(1)}><LuStepForward /></button>
                <button type="button" aria-label="Next chapter" title="Next chapter" onClick={() => jump(1)}><LuSkipForward /></button>
              </div>
              <button type="button" title="Eyes Without a Face, instrumental by Billy Idol" disabled={audioFailed}
                aria-label={audioFailed ? "Audio unavailable" : muted ? "Unmute" : "Mute"} onClick={toggle}><Volume /></button>
            </div>
          </div>
        </div>
        <ReelTimeline index={index} time={time} muted={muted || audioFailed} seek={seek} scrub={scrub} />
      </main>
    </div>
  );
}
