"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LuGithub, LuHeadphones, LuPause, LuPlay, LuSparkles } from "react-icons/lu";
import CommandPalette, { OPEN_EVENT } from "../components/CommandPalette";
import Wordmark from "../components/Wordmark";
import { RESUME_HREF, coreStack, featuredProjects, followerLabel, socials, timeline, withBasePath } from "../data";
import Compare from "./Compare";
import { Night, glassSpan, lampBox, ramp, windowView, type Frame } from "./engine";
import { WRITE_TIME, drawName } from "./handwriting";
import styles from "./night.module.css";

const at = (id: string) => featuredProjects.find((p) => p.id === id)!;
const role = (id: string) => timeline.find((t) => t.id === id)!;
const pic = (name: string) => withBasePath(`/night/${name}`);

/** The five places, in order. `len` is how many screens tall each one is. */
const PLACES = [
  { id: "top", label: "Home", len: 2.2, wide: 1.5 },
  { id: "work", label: "Projects", len: 7.9, wide: 3.4 },
  { id: "lab", label: "Lincoln Lab", short: "Lab", len: 3.2, wide: 1.8 },
  { id: "street", label: "Experience", short: "Jobs", len: 5, wide: 2.2 },
  { id: "contact", label: "Contact", len: 1.7, wide: 1.5 },
];
const FIRST_SHOT = 1.15;
const LAST_SHOT = 6.2;

const upflow = at("upflow2x");
const monitor = at("eternal-monitor");
const clawtrate = at("clawtrate");
const summary = at("eternal-summary");

const JOBS = [
  { ...role("sideband"), when: "Co-founder and full-stack engineer, January 2026 to now", text: "Five of us started this software studio. I build the studio site, the engine behind Upflow2x and the Windows side of EternalMonitor." },
  { ...role("tcr-intern-2025"), when: "Frontend intern, summer 2025", text: "I built the client intake forms and the agent dashboard, plus the sync jobs that cut manual reconciliation time by 30%." },
  { ...role("neu-edu"), when: "Computer science and sociology, class of 2028", text: "I'm in the co-op program, the Video Editing Club and the Arab Student Association." },
  { ...role("rdr-intern-2023"), when: "Computer technician intern, summer 2023", text: "I automated the setup of more than 20 office computers with PowerShell, so each one came up the same way." },
];

/* Leaving for another page and coming back lands where you left. */
let opened = false;
let wentBack = false;
if (typeof window !== "undefined") {
  addEventListener("popstate", () => { wentBack = true; setTimeout(() => { wentBack = false; }, 1500); });
}
function remember(value?: string) {
  try {
    if (value !== undefined) sessionStorage.setItem("night", value);
    return sessionStorage.getItem("night");
  } catch {
    return null;
  }
}

/** Sound for the room: Ali's reel music and rain made from noise. */
function useRoomSound() {
  const kit = useRef<{ ctx: AudioContext; analyser: AnalyserNode; music: GainNode; rain: GainNode; song: HTMLAudioElement } | null>(null);
  const [on, setOn] = useState(false);

  const start = () => {
    if (!kit.current) {
      const ctx = new AudioContext();
      const song = new Audio(withBasePath("/audio/reel.m4a"));
      song.loop = true;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.72;
      const music = ctx.createGain();
      music.gain.value = 0;
      ctx.createMediaElementSource(song).connect(analyser);
      analyser.connect(music).connect(ctx.destination);
      const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
      const data = noise.getChannelData(0);
      let low = 0;
      for (let i = 0; i < data.length; i++) {
        low += (Math.random() * 2 - 1 - low) * 0.32;
        data[i] = low * 0.6 + (Math.random() < 0.0009 ? (Math.random() - 0.5) * 0.9 : 0);
      }
      const source = ctx.createBufferSource();
      source.buffer = noise;
      source.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = "lowpass";
      band.frequency.value = 2600;
      const rain = ctx.createGain();
      rain.gain.value = 0;
      source.connect(band).connect(rain).connect(ctx.destination);
      source.start();
      kit.current = { ctx, analyser, music, rain, song };
    }
    const k = kit.current;
    void k.ctx.resume();
    void k.song.play().catch(() => {});
    k.music.gain.setTargetAtTime(0.7, k.ctx.currentTime, 0.4);
    k.rain.gain.setTargetAtTime(0.16, k.ctx.currentTime, 0.6);
    setOn(true);
  };
  const stop = () => {
    const k = kit.current;
    if (k) {
      k.music.gain.setTargetAtTime(0, k.ctx.currentTime, 0.12);
      k.rain.gain.setTargetAtTime(0, k.ctx.currentTime, 0.12);
      k.song.pause();
    }
    setOn(false);
  };
  useEffect(() => () => { kit.current?.song.pause(); void kit.current?.ctx.close(); }, []);
  return { on, start, stop, kit };
}

function Shot({ n, title, children, media, links }: { n: number; title: string; children: React.ReactNode; media: React.ReactNode; links: React.ReactNode }) {
  return (
    <article className={styles.shot} data-shot={n}>
      <div className={styles.media}>{media}</div>
      <div className={styles.words}>
        <h3>{title}</h3>
        <p>{children}</p>
        <div className={styles.links}>{links}</div>
      </div>
    </article>
  );
}

const Out = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
);

const Still = ({ name, eager }: { name: string; eager?: boolean }) => (
  // The picture on its own, for the moment before the camera starts and for browsers where it can't.
  <img className={styles.still} src={pic(`${name}.webp`)} alt="" loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : "auto"} data-still={name} />
);

export default function NightPage() {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const edit = useRef<HTMLVideoElement>(null);
  const strip = useRef<HTMLElement>(null);
  const head = useRef<HTMLSpanElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const shade = useRef<HTMLButtonElement>(null);
  const lamp = useRef(1);
  const playing = useRef(false);
  const seek = useRef<(place: number, inside: number) => void>(() => {});
  const [lampOn, setLampOn] = useState(true);
  const [play, setPlay] = useState(false);
  const { on: soundOn, start, stop, kit } = useRoomSound();
  const sound = useRef(false);

  useEffect(() => { sound.current = soundOn; }, [soundOn]);
  useEffect(() => { playing.current = play; }, [play]);
  useEffect(() => { lamp.current = lampOn ? 1 : 0; }, [lampOn]);

  useEffect(() => {
    const page = root.current!;
    const holder = stage.current!;
    const video = edit.current!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const sections = PLACES.map((p) => document.getElementById(p.id)!);
    const beats = sections.map((s) => [...s.querySelectorAll<HTMLElement>("[data-from]")].map((el) => ({
      el, from: Number(el.dataset.from), to: Number(el.dataset.to), was: -1, held: 0,
    })));
    const shots = [...page.querySelectorAll<HTMLElement>("[data-shot]")];
    const clips = [...strip.current!.querySelectorAll<HTMLElement>("[data-clip]")];
    const abort = new AbortController();
    const { signal } = abort;

    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    let night: Night | null = null;
    try {
      night = new Night(canvas, withBasePath(""), (scene) => {
        if (scene === 0) born = performance.now();
        page.dataset.ready = "1";
      });
      holder.append(canvas);
      page.dataset.gl = "1";
    } catch {
      night = null;
    }
    page.dataset.live = "1";

    let vh = innerHeight, vw = innerWidth;
    let tops: number[] = [];
    let boxes: number[][] = [];
    let born = 0;
    let raf = 0;
    let last = performance.now();
    let smoothY = scrollY, reel = scrollY;
    const lean: [number, number] = [0, 0];
    const mouse: [number, number] = [0, 0];
    let shown = -1, cutFor = -1, cutAt = 0;
    let place = -1;
    let lampA = 0, lampB = 1;
    let beat = 0, bob = 0, average = 0.2;
    const wave = new Float32Array(32);
    let bins: Uint8Array<ArrayBuffer> | null = null;
    let samples: Uint8Array<ArrayBuffer> | null = null;
    let slow = 0, frames = 0;
    let drew = -1;

    /* The fog has its own sheet to wipe and the name has another. */
    const wipe = document.createElement("canvas").getContext("2d")!;
    const name = document.createElement("canvas").getContext("2d")!;
    let rect = [0, 0, 1, 1];
    let nameAt = { x: 0, y: 0, size: 1, stacked: false };
    let wet = 0, faded = 0, dirty = true;

    /* The pictures are 2400 wide, so there is nothing to gain past about that. */
    const sharp = () => Math.min(devicePixelRatio || 1, 2, Math.max(1, 2200 / Math.max(vw, vh)));
    const measure = () => {
      vh = holder.clientHeight;
      vw = holder.clientWidth;
      tops = sections.map((s) => s.getBoundingClientRect().top + scrollY);
      boxes = clips.map((c) => [c.offsetLeft, c.offsetWidth]);
      const va = vw / vh;
      const v = windowView(va);
      const h = v.h * 1.14, w = v.h * va * 1.14;
      rect = [v.x - w / 2, v.y - h / 2, w, h];
      const long = 1280;
      const cw = Math.round(va > 1 ? long : long * va), ch = Math.round(va > 1 ? long / va : long);
      for (const c of [wipe, name]) {
        c.canvas.width = cw;
        c.canvas.height = ch;
        c.fillStyle = "#000";
        c.fillRect(0, 0, cw, ch);
      }
      const bulb = lampBox(va);
      for (const side of ["left", "top", "width", "height"] as const) shade.current!.style[side] = `${(bulb[side] * 100).toFixed(1)}%`;
      const px = (x: number) => (x / 1.14 + 0.07 / 1.14) * cw;
      const py = (y: number) => (y / 1.14 + 0.07 / 1.14) * ch;
      const stacked = va < 0.9;
      const [from, to] = glassSpan(va);
      const size = stacked ? Math.min((0.62 * cw) / 2.1, 0.115 * ch) : Math.min(0.205 * ch, (px(to) - px(from)) / 3.82);
      nameAt = { x: px(stacked ? 0.1 : from), y: py(stacked ? 0.125 : 0.17), size, stacked };
      drew = -1;
      wet = 0;
      dirty = true;
      night?.setRect(rect);
      const dpr = sharp();
      night?.size(vw * dpr, vh * dpr);
    };

    const smear = (x0: number, y0: number, x1: number, y1: number, fat = 1) => {
      const { width: cw, height: ch } = wipe.canvas;
      const map = (x: number, y: number) => [((x / vw) / 1.14 + 0.07 / 1.14) * cw, ((y / vh) / 1.14 + 0.07 / 1.14) * ch];
      const [ax, ay] = map(x0, y0), [bx, by] = map(x1, y1);
      const r = Math.min(cw, ch) * 0.062 * fat;
      const steps = Math.min(40, Math.ceil(Math.hypot(bx - ax, by - ay) / (r * 0.3)) || 1);
      for (let i = 1; i <= steps; i++) {
        const x = ax + ((bx - ax) * i) / steps, y = ay + ((by - ay) * i) / steps;
        const g = wipe.createRadialGradient(x, y, r * 0.35, x, y, r);
        g.addColorStop(0, "rgba(255,255,255,.75)");
        g.addColorStop(1, "rgba(255,255,255,0)");
        wipe.fillStyle = g;
        wipe.fillRect(x - r, y - r, r * 2, r * 2);
      }
      wet = 40;
      dirty = true;
    };

    seek.current = (i, inside) => {
      const y = tops[i] + inside * PLACES[i].len * vh;
      scrollTo({ top: Math.min(y, document.documentElement.scrollHeight - innerHeight), behavior: "instant" });
    };

    const show = (n: number) => {
      if (n === shown) return;
      const was = shown;
      shown = n;
      page.dataset.shots = n >= 0 ? "1" : "0";
      shots.forEach((s, i) => {
        s.dataset.on = i === n ? "1" : i === was && n >= 0 ? "leaving" : "0";
        s.dataset.cut = was < 0 || n < 0 ? "hard" : n > was ? "in" : "back";
        s.querySelectorAll("video").forEach((v) => {
          if (v === video) return;
          if (i === n && !calm.matches) void v.play().catch(() => {});
          else v.pause();
        });
      });
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const gone = (now - last) / 1000;
      const dt = Math.min(0.05, gone);
      last = now;
      if (document.hidden) return;
      const still = calm.matches;
      if (playing.current) {
        const end = document.documentElement.scrollHeight - innerHeight;
        const total = kit.current?.song.duration || 75;
        /* The page only scrolls by whole pixels, so the position is kept here. */
        if (Math.abs(reel - scrollY) > 4) reel = scrollY;
        reel += (end / (total - 4)) * Math.min(0.5, gone);
        scrollTo({ top: reel, behavior: "instant" });
        if (reel >= end) setPlay(false);
      }
      /* The camera eases after the page, and cuts when the jump is a long one. */
      const y = scrollY;
      if (still || Math.abs(y - smoothY) > vh * 1.6) smoothY = y;
      else smoothY += (y - smoothY) * (1 - Math.exp(-dt * 11));
      if (Math.abs(y - smoothY) < 0.3) smoothY = y;

      const clock = tops.map((t) => (smoothY - t) / vh);
      let here = 0;
      clock.forEach((c, i) => { if (c >= -0.5) here = i; });
      const c1 = clock[1];

      beats.forEach((list, i) => list.forEach((b) => {
        const t = clock[i];
        const v = Math.min(ramp(t, b.from, b.from + 0.16), 1 - ramp(t, b.to - 0.16, b.to));
        const o = Math.round(v * 100) / 100;
        /* While its section is still arriving, the words wait where they will end up. */
        const hold = t < 0 ? t * vh : 0;
        if (o === b.was && (o === 0 || b.held === hold)) return;
        b.was = o;
        b.held = hold;
        b.el.style.opacity = String(o);
        b.el.style.filter = o > 0.99 || still ? "" : `blur(${((1 - o) * 14).toFixed(1)}px)`;
        b.el.style.pointerEvents = o > 0.5 ? "" : "none";
        b.el.style.transform = `translateY(${(hold + (still ? 0 : (1 - o) * (t < (b.from + b.to) / 2 ? 26 : -26))).toFixed(1)}px)`;
      }));

      show(c1 >= FIRST_SHOT && c1 < LAST_SHOT ? Math.min(4, Math.floor(c1 - FIRST_SHOT)) : -1);

      const lit = Math.pow(ramp(clock[2], -0.55, 1.15), 1.5);
      if (count.current) {
        const n = String(Math.round(4500 * lit).toLocaleString("en-US"));
        if (count.current.textContent !== n) count.current.textContent = n;
      }

      if (here !== place) {
        place = here;
        clips.forEach((c, i) => (i === here ? c.setAttribute("aria-current", "true") : c.removeAttribute("aria-current")));
      }
      const inside = tops.findLastIndex((t) => smoothY >= t);
      if (head.current && inside >= 0) {
        const to = inside < 4 ? tops[inside + 1] : document.documentElement.scrollHeight - innerHeight;
        const [x, w] = boxes[inside];
        head.current.style.transform = `translateX(${(x + w * ramp(smoothY, tops[inside], Math.max(to, tops[inside] + 1))).toFixed(1)}px)`;
      }
      for (const i of [2, 3, 4]) if (clock[i] > -1 && clock[i] < 0.2) sections[i].style.setProperty("--hold", `${(Math.min(0, clock[i]) * vh).toFixed(1)}px`);
      sections[2].style.setProperty("--shade", Math.min(ramp(clock[2], -0.6, -0.2), 1 - ramp(clock[2], 2, 2.3)).toFixed(2));
      sections[3].style.setProperty("--shade", Math.min(ramp(clock[3], -0.5, 0), 1 - ramp(clock[3], 3.6, 3.9)).toFixed(2));
      sections[4].style.setProperty("--shade", ramp(clock[4], -0.5, 0).toFixed(2));

      /* Sound in, light out. */
      const k = kit.current;
      if (k && sound.current) {
        bins ??= new Uint8Array(k.analyser.frequencyBinCount);
        samples ??= new Uint8Array(k.analyser.fftSize);
        k.analyser.getByteFrequencyData(bins);
        k.analyser.getByteTimeDomainData(samples);
        const bass = (bins[1] + bins[2] + bins[3] + bins[4]) / 1020;
        average += (bass - average) * 0.02;
        const kick = Math.max(0, Math.min(1, (bass - average) * 4.5));
        beat += (kick - beat) * (kick > beat ? 0.5 : 0.12);
        for (let i = 0; i < 32; i++) wave[i] += ((samples[i * 28] - 128) / 70 - wave[i]) * 0.45;
      } else {
        beat *= 0.9;
        for (let i = 0; i < 32; i++) wave[i] += ((still ? 0 : Math.sin(now / 420 + i * 0.62) * 0.10 * Math.sin(now / 1900 + i * 0.11)) - wave[i]) * 0.1;
      }
      const nod = sound.current && !still ? Math.sin(now / 1000 * Math.PI * 1.5) * 0.7 + beat * 1.6 : 0;
      bob += (nod - bob) * 0.12;

      if (!night) return;
      if (shown !== cutFor) { cutFor = shown; cutAt = now; }
      const covered = shown >= 0 && shots[shown].dataset.on === "1" && now - cutAt > 420;

      /* Load the place you are in, then its neighbours once it is up. */
      void night.load(here);
      const wait = night.ready(here) ? -1 : clock.findLastIndex((c) => c >= 0);
      sections.forEach((s, i) => s.toggleAttribute("data-wait", i === wait));
      if (night.ready(here) && now - born > 900) {
        if (here < 4) void night.load(here + 1);
        if (here > 0) void night.load(here - 1);
      }

      const wantVideo = c1 > -0.7 && c1 < 2.3 || c1 > 5.9 && c1 < 7.9;
      if (wantVideo && !still) { if (video.paused) void video.play().catch(() => {}); } else if (!video.paused) video.pause();
      if (covered) return;

      const age = born ? (now - born) / 1000 : 0;
      const flick = still ? 1 : age < 0.25 ? 0 : age < 0.33 ? 0.8 : age < 0.46 ? 0.1 : age < 0.53 ? 0.6 : age < 0.7 ? 0.22 : 1;
      lampA += (flick - lampA) * (flick < 1 ? 0.6 : 0.14);
      lampB += (lamp.current - lampB) * (still ? 1 : 0.3);

      if (clock[0] < 2 && night.ready(0)) {
        const t = still ? 99 : age - 0.75;
        const until = WRITE_TIME + 10;
        if (drew < until && t > drew && t > 0) {
          drew = Math.min(t, until);
          drawName(name, drew, nameAt);
          night.draw2d("name", name.canvas);
        }
        if (now - faded > 160) {
          faded = now;
          if (wet > 0) {
            wet -= 0.16;
            wipe.fillStyle = "rgba(0,0,0,.022)";
            wipe.fillRect(0, 0, wipe.canvas.width, wipe.canvas.height);
            dirty = true;
          }
        }
        if (dirty) { night.draw2d("wipe", wipe.canvas); dirty = false; }
      }

      const screen = ramp(c1, 0.1, 0.28);
      if (screen > 0) night.setVideo(video, now / 1000);
      lean[0] += (mouse[0] - lean[0]) * 0.055;
      lean[1] += (mouse[1] - lean[1]) * 0.055;

      const layers: Frame["layers"] = [];
      for (let i = 0; i < 5; i++) {
        const t = clock[i], end = PLACES[i].len;
        const enter = i === 0 ? 1 : ramp(t, [0, -0.62, -0.75, -0.75, -0.75][i], [0, -0.12, -0.1, -0.1, -0.1][i]);
        if (enter <= 0 || (t > end && i < 4)) continue;
        if (enter >= 1) layers.length = 0;
        layers.push({ scene: i, clock: t, alpha: enter });
      }
      night.render({ time: still ? 4 : now / 1000, calm: still ? 0 : 1, pointer: lean, beat, bob, wave, lampA, lampB, layers, screen, lit });

      /* Fewer pixels when frames run late. */
      frames++;
      if (frames > 30) slow += dt > 0.024 ? 1 : -0.35;
      slow = Math.max(0, slow);
      if (slow > 14 && night.scale > 0.42) {
        night.scale *= 0.8;
        slow = 0;
        const dpr = sharp();
        night.size(vw * dpr, vh * dpr);
      }
    };
    addEventListener("pointermove", (e) => {
      if (e.pointerType === "mouse") {
        mouse[0] = e.clientX / vw - 0.5;
        mouse[1] = e.clientY / vh - 0.5;
      }
      if (place === 0 && born && scrollY < vh * 0.9 && (e.movementX || e.movementY)) smear(e.clientX - e.movementX, e.clientY - e.movementY, e.clientX, e.clientY, e.pointerType === "mouse" ? 0.9 : 1.3);
    }, { signal, passive: true });
    let finger: [number, number] | null = null;
    addEventListener("touchmove", (e) => {
      const t = e.touches[0];
      if (place === 0 && born && finger && scrollY < vh * 0.9) smear(finger[0], finger[1], t.clientX, t.clientY, 1.2);
      finger = [t.clientX, t.clientY];
    }, { signal, passive: true });
    addEventListener("touchend", () => { finger = null; }, { signal });
    for (const stopper of ["wheel", "touchstart", "keydown"] as const) {
      addEventListener(stopper, (e) => {
        if (playing.current && (stopper === "wheel" || !(e.target instanceof Element && e.target.closest("[data-play]")))) {
          playing.current = false;
          setPlay(false);
        }
      }, { signal, passive: true });
    }
    /* Tabbing to something the camera has not reached takes you to it. */
    page.addEventListener("focusin", (e) => {
      const el = e.target as HTMLElement;
      const shot = el.closest<HTMLElement>("[data-shot]");
      const part = el.closest<HTMLElement>("[data-from]");
      const section = el.closest("section");
      if (!section || !el.matches(":focus-visible")) return;
      const i = sections.indexOf(section);
      const t = shot ? FIRST_SHOT + Number(shot.dataset.shot) + 0.45 : part ? Math.max(0, Math.min((Number(part.dataset.from) + Number(part.dataset.to)) / 2, PLACES[i].len - 1)) : 0;
      if (Math.abs((scrollY - tops[i]) / vh - t) > 0.3) scrollTo({ top: tops[i] + t * vh, behavior: "instant" });
    }, { signal });
    const sized = new ResizeObserver(measure);
    sized.observe(holder);
    canvas.addEventListener("webglcontextlost", () => { night = null; canvas.remove(); delete page.dataset.ready; delete page.dataset.gl; }, { signal });

    measure();
    /* The browser went to the hash before the sections had their heights. */
    const start = PLACES.findIndex((p) => `#${p.id}` === location.hash);
    const [visit] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    const again = wentBack || (!opened && (visit?.type === "back_forward" || visit?.type === "reload"));
    opened = true;
    wentBack = false;
    const spot = Number(remember());
    if (again && spot) scrollTo({ top: spot * vh, behavior: "instant" });
    else if (start > 0) seek.current(start, 0);
    /* The spot is saved on the way out, for coming back to. */
    let kept = scrollY / vh;
    addEventListener("scroll", () => { kept = scrollY / vh; }, { signal, passive: true });
    const leave = () => remember(String(kept));
    addEventListener("pagehide", leave, { signal });
    raf = requestAnimationFrame(frame);
    return () => {
      leave();
      cancelAnimationFrame(raf);
      abort.abort();
      sized.disconnect();
      night?.destroy();
      canvas.remove();
      delete page.dataset.live;
      delete page.dataset.gl;
      delete page.dataset.ready;
      sections.forEach((s) => s.removeAttribute("data-wait"));
    };
  }, [kit]);

  /* Dragging along the strip scrubs the night. A plain click jumps to a clip. */
  const drag = useRef<{ x: number; moved: boolean } | null>(null);
  const scrub = (x: number) => {
    const box = strip.current!.getBoundingClientRect();
    const clips = [...strip.current!.querySelectorAll<HTMLElement>("[data-clip]")];
    const left = Math.min(box.width - 1, Math.max(0, x - box.left));
    const i = Math.max(0, clips.findLastIndex((c) => c.offsetLeft <= left));
    seek.current(i, Math.min(0.999, (left - clips[i].offsetLeft) / clips[i].offsetWidth));
  };

  const toggleSound = () => (soundOn ? stop() : start());
  const togglePlay = () => {
    if (play) return setPlay(false);
    if (scrollY > document.documentElement.scrollHeight - innerHeight - 40) scrollTo({ top: 0, behavior: "instant" });
    start();
    setPlay(true);
  };

  return (
    <div ref={root} className={styles.night} data-night>
      <a className={styles.skip} href="#work">Skip to projects</a>
      <div ref={stage} className={styles.stage} aria-hidden />

      <header className={styles.header}>
        <a href="#top" className={styles.mark} aria-label="Ali Tleis, back to the start"><Wordmark /></a>
        <nav aria-label="Main">
          <button type="button" className={`ai-trigger ${styles.ask}`} onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}>
            <LuSparkles aria-hidden /> Ask AI
          </button>
          <Link href="/studio/">Editing suite</Link>
          <a href={RESUME_HREF} target="_blank" rel="noopener noreferrer">Resume</a>
          <button type="button" className={styles.sound} aria-pressed={soundOn} aria-label="Sound" onClick={toggleSound}>
            <LuHeadphones aria-hidden />
          </button>
        </nav>
      </header>

      <main>
        <section id="top" style={{ "--len": PLACES[0].len } as React.CSSProperties}>
          <div className={styles.pin}>
            <Still name="hero" eager />
            <h1 className={styles.name}>Ali Tleis</h1>
            <div className={`${styles.words} ${styles.intro}`} data-from="-2" data-to="0.55">
              <p>I study computer science and sociology at Northeastern, build apps at Sideband, and edit anime.</p>
              <div className={styles.links}>
                <a href={RESUME_HREF} target="_blank" rel="noopener noreferrer">Resume</a>
                <Link href="/galaxy/">One-page portfolio</Link>
                <a href={`mailto:${socials.email}`}>Email</a>
              </div>
            </div>
          </div>
        </section>

        <section id="work" style={{ "--len": PLACES[1].len } as React.CSSProperties}>
          <div className={styles.pin}>
            <Still name="desk" />
            <div className={`${styles.words} ${styles.open}`} data-from="-0.35" data-to="0.72">
              <h2>Projects</h2>
              <p>I edit anime and I build software. Upflow2x started as a fix for my own edits.</p>
            </div>
            <div className={styles.shots}>
              <Shot n={0} title="My edits"
                media={<video ref={edit} className={styles.full} src={pic("edit.mp4")} poster={pic("edit.webp")} muted loop playsInline preload="none" aria-label="A few seconds of one of Ali's anime edits" />}
                links={<><Link href="/studio/">Open the editing suite</Link><Out href={socials.tiktok}>TikTok</Out></>}>
                I&apos;m Lightt on TikTok, where {followerLabel} people follow my anime edits. This one has 2.2M views.
              </Shot>
              <Shot n={1} title="Upflow2x"
                media={<Compare src={pic("upflow2x.mp4")} poster={pic("upflow2x.webp")} />}
                links={<><Out href={upflow.demo!}>upflow2x.com</Out><Out href={upflow.repo!}><LuGithub aria-hidden /> GitHub</Out></>}>
                Anime holds each drawing for two or three frames, and most tools smear it. My DaVinci Resolve plugin finds the real drawings, draws the missing ones and upscales everything 2x. I got one 4K render from 93 seconds down to 33.
              </Shot>
              <Shot n={2} title="EternalMonitor"
                media={<div className={styles.tilt}><video src={pic("eternalmonitor.mp4")} poster={pic("eternalmonitor.webp")} muted loop playsInline preload="none" aria-label="A Windows window moving from the PC's monitor to an iPad" /></div>}
                links={<><Out href={monitor.demo!}>eternalmonitor.dev</Out><Out href={monitor.repo!}><LuGithub aria-hidden /> GitHub</Out></>}>
                It turns an iPad into a second screen for a Windows PC. I co-founded it and own the display driver setup and AMD encoding. It has 10,000+ installs, and 1,000+ people use it every week.
              </Shot>
              <Shot n={3} title="Clawtrate"
                media={<div className={styles.tilt}><img src={clawtrate.gallery![0].src} alt={clawtrate.gallery![0].alt} loading="lazy" /></div>}
                links={<><Out href={clawtrate.demo!}>clawtrate.dev</Out><Out href={clawtrate.repo!}><LuGithub aria-hidden /> GitHub</Out></>}>
                A desktop app for handing tasks to AI agents and approving what they ask to do. I co-own it and run the Windows client, from packaging to updates.
              </Shot>
              <Shot n={4} title="Eternal Summary"
                media={<div className={styles.tilt}><img src={summary.gallery![0].src} alt={summary.gallery![0].alt} loading="lazy" /></div>}
                links={<><Out href={summary.store!}>Chrome Web Store</Out><Out href={summary.repo!}><LuGithub aria-hidden /> GitHub</Out><Link href="/galaxy/#projects">All projects</Link></>}>
                A Chrome extension that sums up the page you&apos;re reading and answers questions about it. Every answer links back to the passage it came from.
              </Shot>
            </div>
          </div>
        </section>

        <section id="lab" className={styles.left} style={{ "--len": PLACES[2].len } as React.CSSProperties}>
          <div className={styles.pin}>
            <Still name="city" />
            <div className={`${styles.words} ${styles.lab}`} data-from="-0.45" data-to="2.25">
              <h2 aria-label="4,500+ engineers"><span ref={count}>4,500</span><i>+</i></h2>
              <p className={styles.lead}>engineers use the AI search I built at MIT Lincoln Laboratory.</p>
              <p>I wrote the proposal, built it and shipped it on a seven-month co-op. Query latency is down 70% and each request uses 40% fewer tokens.</p>
            </div>
          </div>
        </section>

        <section id="street" className={styles.right} style={{ "--len": PLACES[3].len } as React.CSSProperties}>
          <div className={styles.pin}>
            <Still name="street" />
            <h2 className={styles.hush}>Experience</h2>
            {JOBS.map((j, i) => (
              <article key={j.id} className={`${styles.words} ${styles.job}`} data-from={i ? i * 0.95 - 0.02 : -0.4} data-to={i * 0.95 + 0.95}>
                <h3>{j.title}</h3>
                <p className={styles.when}>{j.when}, {j.meta?.split(",")[0]}</p>
                <p>{j.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="contact" className={`${styles.right} ${styles.last}`} style={{ "--len": PLACES[4].len } as React.CSSProperties}>
          <div className={styles.pin}>
            <Still name="lamp" />
            <button ref={shade} type="button" className={styles.switch} aria-pressed={lampOn} aria-label="Desk lamp" onClick={() => setLampOn(!lampOn)} />
            <div className={`${styles.words} ${styles.end}`} data-from="-0.4" data-to="9">
              <h2>Write to me</h2>
              <a className={styles.mail} href={`mailto:${socials.email}`}>{socials.email}</a>
              <p>I&apos;m in Greater Boston. I speak Arabic and English, and I lift. I mostly work in {coreStack.slice(0, -1).map((s) => s.name).join(", ")} and {coreStack.at(-1)!.name}.</p>
              <div className={styles.links}>
                <Out href={socials.github}>GitHub</Out>
                <Out href={socials.linkedin}>LinkedIn</Out>
                <a href={RESUME_HREF} target="_blank" rel="noopener noreferrer">Resume</a>
                <Link href="/galaxy/">One-page portfolio</Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <div className={styles.dock}>
        <button type="button" data-play className={styles.play} aria-label={play ? "Pause" : "Play the whole page"} onClick={togglePlay}>
          {play ? <LuPause aria-hidden /> : <LuPlay aria-hidden />}
        </button>
        <nav ref={strip} className={styles.strip} aria-label="Sections"
          onPointerDown={(e) => { if (e.button === 0) drag.current = { x: e.clientX, moved: false }; }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d) return;
            if (!d.moved && Math.abs(e.clientX - d.x) > 5) { d.moved = true; e.currentTarget.setPointerCapture(e.pointerId); }
            if (d.moved) scrub(e.clientX);
          }}
          onPointerUp={() => { setTimeout(() => { drag.current = null; }, 0); }}
          onPointerCancel={() => { drag.current = null; }}
          onClickCapture={(e) => { if (drag.current?.moved) { e.preventDefault(); e.stopPropagation(); } }}
        >
          {PLACES.map((p, i) => (
            <a key={p.id} href={`#${p.id}`} data-clip draggable={false}
              style={{ flexGrow: p.wide, backgroundImage: `url(${pic(`strip-${p.id}.webp`)})` }}
              onClick={(e) => {
                if (!root.current?.dataset.live || e.metaKey || e.ctrlKey || e.shiftKey) return;
                e.preventDefault();
                history.replaceState(null, "", i ? `#${p.id}` : location.pathname);
                seek.current(i, 0);
              }}>
              <span data-short={p.short}>{p.label}</span>
            </a>
          ))}
          <span ref={head} className={styles.head} aria-hidden />
        </nav>
      </div>
      <CommandPalette />
    </div>
  );
}
