"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LuPause, LuPlay, LuScissors, LuSparkles, LuVolume2, LuVolumeX } from "react-icons/lu";
import CommandPalette, { OPEN_EVENT } from "../components/CommandPalette";
import Wordmark from "../components/Wordmark";
import { RESUME_HREF, socials, withBasePath } from "../data";
import { captions, EDIT_EVENT } from "../reel/captions";
import { CHAPTERS, END, START, beat as beatAt, kickAt } from "../reel/cuts";
import type { Reel } from "../reel/engine";
import { HELLO, dive, inside, lit, outside } from "../reel/door";
import { Night, approach, glassSpan, ramp, windowView, type Dot } from "./engine";
import FullEdit, { type Showing } from "./FullEdit";
import { WRITING, dotOf, write, type Writing } from "./handwriting";
import styles from "./night.module.css";
import { useSound } from "./sound";

/** How many screens tall each part of the page is. The reel gets most of them, so it can be scrolled through like a timeline. */
const TALL = { top: 1.75, reel: 21, contact: 2.1 };
const LENGTH = 75.07;
/** Asks the page to go to a chapter. The search palette uses it. */
export const GO_EVENT = "night:go";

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

const pic = (name: string) => withBasePath(`/night/${name}.webp`);
/** The window as a flat picture. Tall screens have their own. */
const Still = ({ first }: { first?: boolean }) => (
  <picture>
    <source media="(max-aspect-ratio: 9/10)" srcSet={pic("hero-tall")} />
    <img className={styles.still} src={pic("hero")} alt="" data-still={first ? "hero" : undefined} {...(first ? { fetchPriority: "high" as const } : { loading: "lazy" as const })} />
  </picture>
);
const Out = ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;

export default function NightPage() {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLElement>(null);
  const head = useRef<HTMLSpanElement>(null);
  const [playing, setPlaying] = useState(false);
  const [loaded, setLoaded] = useState(0);
  const [waiting, setWaiting] = useState(false);
  const [full, setFull] = useState<Showing | null>(null);
  const grip = useRef<HTMLDivElement>(null);
  const hint = useRef<HTMLDivElement>(null);
  const covered = useRef(false);
  const { on: loud, play: startSong, pause: stopSong, toggle: toggleSound, indoors, kit } = useSound();
  const go = useRef<{ to: (t: number) => void; run: (on: boolean) => void; want: () => void }>({ to: () => {}, run: () => {}, want: () => {} });

  useEffect(() => {
    const page = root.current!;
    const holder = stage.current!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const sections = ["top", "reel", "contact"].map((id) => document.getElementById(id)!);
    const parts = [...page.querySelectorAll<HTMLElement>("[data-part]")];
    const lines = [...page.querySelectorAll<HTMLElement>("[data-line]")];
    const clips = [...strip.current!.querySelectorAll<HTMLElement>("[data-clip]")];
    const abort = new AbortController();
    const { signal } = abort;

    let glass = document.createElement("canvas"), film = document.createElement("canvas");
    let night: Night | null = null;
    let reel: Reel | null = null;
    let asked = false, gone = false, wanted = false;
    /* A phone may be on a data plan, so there the 3D waits until somebody touches the page. */
    let keen = Math.min(innerWidth, innerHeight) >= 700;
    let born = 0;
    /* Phones take the graphics card away from a page that sits in the background. Each picture asks for it again, unless it goes twice in a row. */
    const taken = { glass: -1e6, film: -1e6 };
    const mayRetry = (which: keyof typeof taken) => { const was = taken[which]; taken[which] = performance.now(); return taken[which] - was > 20000; };
    let broken = false;
    const openWindow = () => {
      broken = false;
      glass.addEventListener("webglcontextlost", () => {
        night = null;
        glass.remove();
        glass = document.createElement("canvas");
        delete page.dataset.ready;
        delete page.dataset.gl;
        if (mayRetry("glass")) broken = true;
        else fallback();
      }, { signal });
      try {
        night = new Night(glass, withBasePath(""), () => { born ||= performance.now(); page.dataset.ready = "1"; });
        holder.append(glass);
        page.dataset.gl = "1";
      } catch {
        night = null;
      }
    };
    openWindow();
    page.dataset.live = "1";

    let vh = innerHeight, vw = innerWidth;
    let tops = [0, 0, 0], end = 0;
    let raf = 0, last = performance.now();
    let clock = 0, target = 0, rate = 0, running = false, late = 0;
    let shown = "", chapter = -1;
    const lean: [number, number] = [0, 0], mouse: [number, number] = [0, 0];
    let lamp = 0, beat = 0, bob = 0, average = 0.2;
    let bins: Uint8Array<ArrayBuffer> | null = null;
    let slow = 0, frames = 0, pace = 1 / 60;
    /* What it looked like before it got fewer pixels, and whether that turned out to be no help. */
    let tried = { on: null as Night | Reel | null, scale: 1, pace: 1, steps: 0 }, enough: Night | Reel | null = null;
    /* The shortest gap this screen has between frames, over three of them. Phones saving power only draw 30 a second, and fewer pixels would not change that. */
    let quick = 1, gap1 = 1, gap2 = 1;
    /* Building the reel makes the page stutter a little, so it waits until the name is on the glass or somebody wants to go in. */
    let free = () => {};
    const written = new Promise<void>((r) => { free = r; });

    /* The fog has its own sheet to wipe and the words have another. */
    const wipe = document.createElement("canvas").getContext("2d")!;
    const name = document.createElement("canvas").getContext("2d")!;
    let nameAt = { x: 0, y: 0, size: 1, stacked: false };
    let wet = 0, faded = 0, dirty = true, drew = -1, seen = 0, near = false;
    let what: Writing = "name", rest = 0;
    let rect = [0, 0, 1, 1];
    const dots: Record<Writing, Dot> = { name: { x: 0, y: 0, r: 1 }, hello: { x: 0, y: 0, r: 1 } };

    /** Scroll position to seconds in the song, and back. The page is one long timeline. */
    const timeAt = (y: number) => {
      if (y < tops[1]) return (y / Math.max(1, tops[1])) * START;
      if (y < tops[2]) return START + ((y - tops[1]) / (tops[2] - tops[1])) * (END - START);
      return END + ((y - tops[2]) / Math.max(1, end - tops[2])) * (LENGTH - END);
    };
    const scrollAt = (t: number) => {
      if (t < START) return (t / START) * tops[1];
      if (t < END) return tops[1] + ((t - START) / (END - START)) * (tops[2] - tops[1]);
      return tops[2] + ((t - END) / (LENGTH - END)) * (end - tops[2]);
    };

    const sharp = (cap: number) => Math.min(devicePixelRatio || 1, cap, Math.max(1, 2200 / Math.max(vw, vh)));
    const clean = () => {
      wipe.fillStyle = "#000";
      wipe.fillRect(0, 0, wipe.canvas.width, wipe.canvas.height);
      wet = 0;
      dirty = true;
      drew = -1;
    };
    const fit = () => {
      night?.size(vw * sharp(2), vh * sharp(2));
      reel?.size(vw * sharp(1.5), vh * sharp(1.5));
    };
    const measure = () => {
      if (!holder.isConnected) return;
      vh = holder.clientHeight;
      vw = holder.clientWidth;
      tops = sections.map((s) => s.getBoundingClientRect().top + scrollY);
      end = document.documentElement.scrollHeight - innerHeight;
      const va = vw / vh;
      const v = windowView(va);
      const h = v.h * 1.14, w = v.h * va * 1.14;
      const long = 1280;
      const cw = Math.round(va > 1 ? long : long * va), ch = Math.round(va > 1 ? long / va : long);
      for (const c of [wipe, name]) {
        c.canvas.width = cw;
        c.canvas.height = ch;
      }
      const px = (x: number) => (x / 1.14 + 0.07 / 1.14) * cw;
      const py = (y: number) => (y / 1.14 + 0.07 / 1.14) * ch;
      const stacked = va < 0.9;
      const [from, to] = glassSpan(va);
      const size = stacked ? Math.min((0.56 * cw) / 2.1, 0.096 * ch) : Math.min(0.205 * ch, (px(to) - px(from)) / 3.82);
      nameAt = { x: px(stacked ? 0.1 : from), y: py(stacked ? 0.125 : 0.17), size, stacked };
      clean();
      rect = [v.x - w / 2, v.y - h / 2, w, h];
      for (const k of ["name", "hello"] as const) {
        const d = dotOf(k, nameAt);
        dots[k] = { x: rect[0] + (d.x / cw) * w, y: rect[1] + (d.y / ch) * h, r: (d.r / ch) * h };
      }
      night?.setRect(rect);
      fit();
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

    let tell: number | undefined;
    /** Goes on with the still pictures. With `retry` the 3D gets loaded again behind them. */
    const fallback = (retry = false) => {
      clearInterval(tell);
      run(false);
      reel?.dispose();
      reel = null;
      film.remove();
      film = document.createElement("canvas");
      delete page.dataset.reel;
      page.dataset.film = "0";
      setLoaded(retry ? 0 : -1);
      asked = !retry;
      if (wanted) { want(false); if (clock < START) to(START + 0.01); }
    };

    /* The 3D is a second download, so the window comes first and this follows. */
    const fetchReel = () => {
      if (asked || gone || !night || calm.matches) return;
      asked = true;
      void (async () => {
        let next: Reel | undefined;
        try {
          const { Reel } = await import("../reel/engine");
          if (gone) return;
          if (!night) { asked = false; return; }
          const mine = next = new Reel(film, withBasePath(""), Math.min(vw, vh) < 700);
          reel = next;
          next.hurry = wanted;
          film.addEventListener("webglcontextlost", () => { if (reel === mine) fallback(mayRetry("film")); }, { signal });
          film.style.visibility = "hidden";
          holder.prepend(film);
          fit();
          /* All of it is here before the last of it is built, and only then can it play. */
          tell = window.setInterval(() => setLoaded(Math.min(0.99, mine.progress)), 120);
          await next.load(written).finally(() => clearInterval(tell));
          if (gone || reel !== next) return;
          setLoaded(1);
          page.dataset.reel = "1";
          if (wanted) { want(false); run(true); }
        } catch (e) {
          if (gone || (next && reel !== next)) return;
          console.error(e);
          fallback();
        }
      })();
    };

    const run = (on: boolean) => {
      if (on === running) return;
      running = on;
      setPlaying(on);
      if (on) {
        if (clock > LENGTH - 1.5) { clock = target = 0; scrollTo({ top: 0, behavior: "instant" }); }
        /* Each new watch gets a chance to be a little sharper than the last one ended up. */
        if (reel && clock < START) { reel.scale = Math.min(reel.best, reel.scale / 0.84); enough = null; fit(); }
        startSong(clock);
        reel?.wake();
      } else stopSong();
    };
    const to = (t: number) => {
      const y = scrollAt(t);
      scrollTo({ top: y, behavior: "instant" });
      clock = target = t;
      if (running) startSong(t);
    };
    /* Pressing play before the 3D is here waits for it, and pressing again stops waiting. */
    const want = (on = !wanted) => {
      wanted = on;
      if (reel) reel.hurry = on;
      setWaiting(on);
      if (on) fetchReel();
    };
    go.current = { to, run, want };
    calm.addEventListener("change", () => {
      if (!calm.matches) return;
      if (wanted) want(false);
      run(false);
      reel?.rest();
    }, { signal });

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const past = (now - last) / 1000;
      const dt = Math.min(0.05, past);
      last = now;
      if (document.hidden) return;
      if (broken) {
        openWindow();
        if (night) measure();
        else fallback();
      }
      const still = calm.matches;
      const song = kit.current?.song;

      const before = clock;
      if (running) {
        /* The song keeps the time. Between its reports the clock runs on its own. */
        clock += Math.min(0.25, past);
        if (song && !song.paused) {
          const off = song.currentTime - clock;
          clock += Math.abs(off) > 0.12 ? off : off * 0.08;
        }
        if (clock >= LENGTH - 0.12) { clock = LENGTH - 0.12; run(false); }
        target = clock;
        scrollTo({ top: scrollAt(clock), behavior: "instant" });
        rate = 1;
      } else {
        target = timeAt(Math.max(0, Math.min(end, scrollY)));
        if (still || Math.abs(target - clock) > 5) clock = target;
        else clock += (target - clock) * (1 - Math.exp(-dt * 9));
        if (Math.abs(target - clock) < 0.0008) clock = target;
        rate += (Math.min(6, Math.abs(clock - before) / Math.max(dt, 0.004)) - rate) * 0.35;
        if (rate < 0.02) rate = 0;
      }

      const place = clock < START ? "top" : clock < END ? "reel" : "contact";
      if (place !== shown) {
        shown = place;
        page.dataset.place = place;
        if (place !== "reel") {
          seen = now;
          /* The finger waits for the camera to back out of the dot, unless it is already out. */
          rest = clock > END + 1.5 ? 0.3 : HELLO;
          clean();
          if (place === "top" && born && now - born > 1500) seen = now - 60000;
        }
      }
      const word: Writing = clock < END / 2 ? "name" : "hello";
      /* Coming back up, the name is already there. */
      if (word !== what) { what = word; seen = word === "hello" ? now : now - 60000; clean(); }
      for (const p of parts) {
        const on = clock >= Number(p.dataset.from) && clock < Number(p.dataset.to);
        if (on !== (p.dataset.on === "1")) p.dataset.on = on ? "1" : "0";
      }
      /* Not said yet, being said, or said already. */
      for (const l of lines) {
        const at = clock < Number(l.dataset.from) ? "0" : clock < Number(l.dataset.to) ? "1" : "2";
        if (l.dataset.line !== at) l.dataset.line = at;
      }
      const n = place === "reel" ? CHAPTERS.findLastIndex((c) => clock >= c.from) : place === "contact" ? clips.length - 1 : -1;
      if (n !== chapter) {
        chapter = n;
        clips.forEach((c, i) => (i === n ? c.setAttribute("aria-current", "true") : c.removeAttribute("aria-current")));
      }
      if (head.current) head.current.style.left = `${ramp(clock, START, LENGTH) * 100}%`;

      /* Sound in, light out. */
      const k = kit.current;
      if (k && song && !song.paused) {
        bins ??= new Uint8Array(k.analyser.frequencyBinCount);
        k.analyser.getByteFrequencyData(bins);
        const bass = (bins[1] + bins[2] + bins[3] + bins[4]) / 1020;
        average += (bass - average) * 0.02;
        const kick = Math.max(0, Math.min(1, (bass - average) * 4.5));
        beat += (kick - beat) * (kick > beat ? 0.5 : 0.12);
      } else beat += ((rate > 0.1 ? kickAt(clock) * 0.5 : 0) - beat) * 0.2;
      const nod = running && !still ? Math.sin((now / 1000) * Math.PI * 1.43) * 0.7 + beat * 1.6 : 0;
      bob += (nod - bob) * 0.12;
      lean[0] += (mouse[0] - lean[0]) * 0.055;
      lean[1] += (mouse[1] - lean[1]) * 0.055;

      /* Opening the page part way down never draws the window, so it is asked here too. */
      if (!born) night?.ready();
      if (born && keen && now - born > (place === "reel" ? 0 : 1400) && !asked) {
        const net = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
        if (!net?.saveData || place === "reel") fetchReel();
      }

      /* Near either end the reel is behind the window, and shows through the dot on the i. */
      const shows = !!reel?.ready && !still && outside(clock), pane = still ? place !== "reel" : inside(clock);
      const far = still ? 0 : dive(clock), dot = dots[what];
      const rush = running || rate > 0.1 ? Math.min(0.12, Math.abs(far - dive(clock - 1 / 60)) * 1.8) : 0;
      const way = approach(far, vw / vh, dot, still ? 0 : rush);
      /* The player covers all of it, so what is behind it can wait. */
      if (!shows || covered.current) reel?.rest();
      else reel!.render({ t: clock, rate, now: now / 1000, dt, lean, beat, door: pane ? { at: way.at, r: way.r } : undefined });
      place3d(shows && !pane ? reel : null);
      film.style.visibility = shows ? "" : "hidden";
      glass.style.visibility = pane || !shows ? "" : "hidden";
      if (night && pane) {
        const age = born ? (now - Math.max(born, what === "name" ? born : seen)) / 1000 : 0;
        const flick = still || what === "hello" ? 1 : age < 0.25 ? 0 : age < 0.33 ? 0.8 : age < 0.46 ? 0.1 : age < 0.53 ? 0.6 : age < 0.7 ? 0.22 : 1;
        lamp += (flick - lamp) * (flick < 1 ? 0.6 : 0.14);
        if (night.ready()) {
          const t = still ? 99 : Math.max(0, what === "name" ? (now - Math.max(born, seen)) / 1000 - 0.36 : place === "contact" ? (now - seen) / 1000 - rest : 0);
          const until = WRITING[what].time + 10, close = far > 0;
          if ((drew < until && t > drew) || close !== near || close) {
            drew = Math.min(t, until);
            near = close;
            const { width: cw, height: ch } = name.canvas, [x, y, vis] = way.view, z = windowView(vw / vh).h / vis;
            write(name, what, drew, nameAt, { x: ((x - rect[0]) / rect[2]) * cw, y: ((y - rect[1]) / rect[3]) * ch, z });
            night.draw2d("name", name.canvas, [x - rect[2] / 2 / z, y - rect[3] / 2 / z, rect[2] / z, rect[3] / z]);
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
        if (!covered.current) night.render({ time: still ? 4 : now / 1000, calm: still ? 0 : 1, pointer: lean, beat, bob, lamp, way, lit: shows ? lit(clock) : 0 });
      }
      indoors(clock < START - 0.15 || clock > END + 0.2);
      const filmState = shows ? "1" : "0";
      if (page.dataset.film !== filmState) page.dataset.film = filmState;

      if (wanted || clock > 0.05 || (born && now - born > 1000 * WRITING.name.time + 900)) free();

      /* Fewer pixels when it drops under about 50 a second, or well under what the screen can do if that is less. With the
         dot open both pictures are drawn, which says nothing about either one alone, and neither does a frame spent building. */
      const drawing = shows === pane ? null : shows ? reel : night;
      if (!drawing || still || covered.current || (reel && !reel.ready && reel.progress === 1)) { slow = 0; return; }
      frames++;
      quick = Math.min(quick, (past + gap1 + gap2) / 3);
      gap2 = gap1;
      gap1 = past;
      if (past < 0.2) pace += (past - pace) * 0.12;
      if (frames > 30 && past < 0.2) slow = Math.max(0, slow + (past > Math.max(0.021, quick * 1.35) ? 1 : -0.35));
      if (slow < 16 || now - late < 600 || enough === drawing) return;
      slow = 0;
      late = now;
      if (tried.on !== drawing || pace < tried.pace * 0.9) tried = { on: drawing, scale: drawing.scale, pace, steps: 0 };
      /* Half the pixels and still no faster means something else holds it back, like a screen that went down to 30, so it may as well be sharp. */
      if (tried.steps === 2) { drawing.scale = tried.scale; enough = drawing; }
      else if (drawing.scale > 0.45) { drawing.scale = Math.max(0.45, drawing.scale * 0.84); tried.steps++; }
      fit();
    };

    /* The phone in "My edits" can be picked up. A clear sheet goes over it while it is there, so a finger on it turns it and a finger beside it still scrolls. */
    const sheet = grip.current!, note = hint.current!;
    let hand: { id: number; x: number; y: number; at: number; from: [number, number]; far: number } | null = null, used = false, size = 1, put = "";
    const under = (x: number, y: number) => reel?.grip?.under((x / vw) * 2 - 1, 1 - (y / vh) * 2, reel.camera);
    const place3d = (on: Reel | null) => {
      const g = on?.grip, free = !!g?.free;
      if (free) {
        const b = g!.box(on!.camera), pad = 14, x = b.x * vw - pad, y = b.y * vh - pad, w = b.w * vw + pad * 2, h = b.h * vh + pad * 2;
        size = b.h * vh;
        /* It sways a little, which is not worth moving the sheet for. */
        const at = [x, y, w, h].map((v) => Math.round(v / 6) * 6).join(" ");
        if (at !== put && !hand) {
          put = at;
          const [l, t, wide, tall] = at.split(" ");
          Object.assign(sheet.style, { width: `${wide}px`, height: `${tall}px`, transform: `translate(${l}px,${t}px)` });
          note.style.transform = vw / vh > 0.95 ? `translate(${Math.round(x + w + 18)}px,${Math.round(y + h * 0.42)}px)` : "";
        }
      }
      const shown = free ? "1" : "0", told = free && !running && !used ? "1" : "0";
      if (sheet.dataset.on !== shown) sheet.dataset.on = shown;
      if (note.dataset.on !== told) note.dataset.on = told;
    };
    sheet.addEventListener("pointerdown", (e) => {
      const t = e.button === 0 && !hand ? under(e.clientX, e.clientY) : undefined;
      if (!t) return;
      run(false);
      hand = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, from: [e.clientX, e.clientY], far: 0 };
      sheet.setPointerCapture(e.pointerId);
      sheet.dataset.held = "1";
    }, { signal });
    sheet.addEventListener("pointermove", (e) => {
      const g = reel?.grip;
      if (!g) return;
      if (!hand) {
        const t = e.pointerType === "mouse" ? under(e.clientX, e.clientY) : undefined;
        g.hot = t?.post ?? -1;
        sheet.style.cursor = !t ? "" : t.post >= 0 ? "pointer" : "grab";
        return;
      }
      if (e.pointerId !== hand.id) return;
      hand.far = Math.max(hand.far, Math.hypot(e.clientX - hand.from[0], e.clientY - hand.from[1]));
      if (hand.far > 5) { sheet.style.cursor = "grabbing"; used = true; g.hot = -1; g.drag((e.clientX - hand.x) / size, (e.clientY - hand.y) / size, (e.timeStamp - hand.at) / 1000); }
      hand.x = e.clientX; hand.y = e.clientY; hand.at = e.timeStamp;
    }, { signal });
    let opening: number | undefined;
    const openEdit = (edit: Showing) => {
      clearTimeout(opening);
      if (gone || document.hidden || covered.current) return;
      if (wanted) want(false);
      run(false);
      reel?.rest();
      setFull(edit);
    };
    const letGo = (e: PointerEvent) => {
      const g = reel?.grip, h = hand;
      if (!h || e.pointerId !== h.id) return;
      hand = null;
      put = "";
      sheet.dataset.held = "0";
      sheet.style.cursor = "";
      g?.drop();
      if (!g || h.far > 5 || e.type !== "pointerup") return;
      const t = under(e.clientX, e.clientY);
      if (!t) return;
      /* A tap on its back turns it round. On its screen it does what the phone would do. */
      if (!t.at) return g.face();
      g.tap(t.at);
      if (t.post < 0) return;
      used = true;
      const b = g.tile(t.post, reel!.camera);
      clearTimeout(opening);
      opening = window.setTimeout(() => openEdit({ id: t.post ? "piece" : "aot", from: { x: b.x * vw, y: b.y * vh, w: b.w * vw, h: b.h * vh } }), 170);
    };
    for (const end of ["pointerup", "pointercancel", "lostpointercapture"] as const) sheet.addEventListener(end, letGo, { signal });
    sheet.addEventListener("pointerleave", () => { if (reel?.grip && !hand) reel.grip.hot = -1; }, { signal });

    addEventListener("pointermove", (e) => {
      if (e.pointerType === "mouse") {
        mouse[0] = e.clientX / vw - 0.5;
        mouse[1] = e.clientY / vh - 0.5;
      }
      if (shown !== "reel" && born && (e.movementX || e.movementY)) smear(e.clientX - e.movementX, e.clientY - e.movementY, e.clientX, e.clientY, e.pointerType === "mouse" ? 0.9 : 1.3);
    }, { signal, passive: true });
    for (const sign of ["pointerdown", "touchstart", "scroll", "keydown"] as const) addEventListener(sign, () => { keen = true; }, { signal, passive: true });
    let finger: [number, number] | null = null;
    addEventListener("touchmove", (e) => {
      const t = e.touches[0];
      if (shown !== "reel" && born && finger) smear(finger[0], finger[1], t.clientX, t.clientY, 1.2);
      finger = [t.clientX, t.clientY];
    }, { signal, passive: true });
    addEventListener("touchend", () => { finger = null; }, { signal });
    /* Scrolling or a key takes the reel off autoplay and leaves it where it was. */
    for (const stopper of ["wheel", "touchmove", "keydown"] as const) {
      addEventListener(stopper, (e) => {
        if (!running || (e.target instanceof Element && e.target.closest("dialog"))) return;
        if (e instanceof KeyboardEvent) {
          if (["Shift", "Control", "Alt", "Meta", "Tab", "Enter"].includes(e.key) || (e.key === " " && (e.target as Element).closest("button, a"))) return;
          if (e.key === " ") e.preventDefault();
        }
        run(false);
      }, { signal });
    }
    addEventListener("visibilitychange", () => {
      if (!document.hidden) return;
      frames = slow = 0;
      quick = gap1 = gap2 = 1;
      enough = null;
      run(false);
      if (wanted) want(false);
      reel?.rest();
    }, { signal });
    /* Tabbing to something in another part of the reel takes you to it. */
    page.addEventListener("focusin", (e) => {
      const el = e.target as HTMLElement;
      const part = el.closest<HTMLElement>("[data-part]");
      if (!part || part.dataset.on === "1" || !el.matches(":focus-visible")) return;
      const from = Number(part.dataset.from), until = Number(part.dataset.to);
      to(from <= 0 ? 0 : until > LENGTH ? LENGTH : from + (until - from) * 0.55);
    }, { signal });
    const visit = (id: string) => {
      const part = parts.find((p) => p.dataset.part === id);
      if (id === "contact") to(LENGTH);
      else if (part) to(CHAPTERS.find((c) => c.id === id)!.rest);
      return !!part || id === "contact";
    };
    addEventListener(GO_EVENT, (e) => { visit((e as CustomEvent<string>).detail); }, { signal });
    addEventListener(EDIT_EVENT, (e) => openEdit({ id: (e as CustomEvent<Showing["id"]>).detail ?? "aot" }), { signal });
    addEventListener("hashchange", () => { visit(location.hash.slice(1)); }, { signal });
    const sized = new ResizeObserver(() => {
      if (!holder.isConnected) return;
      const t = clock;
      const kept = vw === holder.clientWidth;
      measure();
      /* Turning a phone keeps the same moment on screen. */
      if (!kept && t > 0) scrollTo({ top: scrollAt(t), behavior: "instant" });
    });
    sized.observe(holder);
    measure();
    const [nav] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    const again = wentBack || (!opened && (nav?.type === "back_forward" || nav?.type === "reload"));
    opened = true;
    wentBack = false;
    const spot = Number(remember());
    if (again && spot) to(spot);
    else if (location.hash) visit(location.hash.slice(1));
    clock = target = timeAt(scrollY);
    raf = requestAnimationFrame(frame);
    const leave = () => remember(String(clock));
    addEventListener("pagehide", leave, { signal });
    return () => {
      leave();
      gone = true;
      clearInterval(tell);
      free();
      cancelAnimationFrame(raf);
      abort.abort();
      sized.disconnect();
      night?.destroy();
      reel?.dispose();
      glass.remove();
      film.remove();
      for (const k of ["live", "gl", "ready", "reel", "film", "place"]) delete page.dataset[k];
    };
  }, [kit, indoors, startSong, stopSong]);

  useEffect(() => { covered.current = !!full; }, [full]);

  const press = () => {
    if (playing) return go.current.run(false);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || loaded === -1 || !root.current?.dataset.gl) return go.current.to(START + 0.01);
    if (loaded === 1) return go.current.run(true);
    /* The browser only allows sound that starts from a click, so the click is used here. */
    startSong(0);
    stopSong();
    go.current.want();
  };
  const again = () => { go.current.to(0); press(); };

  /* Dragging along the strip scrubs the reel. A plain click jumps to a clip. */
  const drag = useRef<{ x: number; moved: boolean } | null>(null);
  const scrub = (x: number) => {
    const box = strip.current!.getBoundingClientRect();
    go.current.to(START + ramp(x, box.left, box.right) * (LENGTH - START - 0.2));
  };
  const strips = [...CHAPTERS, { id: "contact", label: "Contact", from: END, to: LENGTH, rest: LENGTH }];
  const busy = waiting ? `Loading ${Math.max(1, Math.round(loaded * 100))}%` : "Play the reel";

  return (
    <div ref={root} className={styles.night} data-night data-playing={playing ? "1" : "0"}>
      <a className={styles.skip} href={withBasePath("/galaxy/")}>Skip to the recruiter view</a>
      <div ref={stage} className={styles.stage} aria-hidden />
      <div className={styles.shade} aria-hidden />

      <header className={styles.header}>
        <a href="#top" className={styles.mark} aria-label="Ali Tleis, back to the start"
          onClick={(e) => { e.preventDefault(); go.current.run(false); go.current.to(0); history.replaceState(null, "", location.pathname); }}><Wordmark /></a>
        <nav aria-label="Main">
          <Link href="/galaxy/">Recruiter view</Link>
          <a href={RESUME_HREF} target="_blank" rel="noopener noreferrer" className={styles.wide}>Resume</a>
          <button type="button" className={`ai-trigger ${styles.ask}`} onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}>
            <LuSparkles aria-hidden /> Ask AI
          </button>
        </nav>
      </header>

      <main>
        <section id="top" style={{ "--len": TALL.top } as React.CSSProperties}>
          <div className={styles.pin}>
            {/* The picture on its own, until the camera starts and for browsers where it can't. */}
            <Still first />
            <h1 className={styles.name}>Ali Tleis</h1>
            <div className={styles.intro} data-part="top" data-from="-1" data-to={START * 0.3} data-on="1">
              <p>I study computer science and sociology at Northeastern, build apps at Sideband, and edit anime.</p>
              <div className={styles.doors}>
                <button type="button" className={styles.solid} onClick={press} data-play><LuPlay aria-hidden /> <span>{busy}</span></button>
                <Link className={styles.outline} href="/galaxy/">Recruiter view</Link>
              </div>
              <p className={styles.small}>75 seconds, with music and flashing lights. You can scroll through it too.</p>
            </div>
          </div>
        </section>

        <section id="reel" style={{ "--len": TALL.reel } as React.CSSProperties} aria-label="The reel">
          <div className={styles.pin}>
            <div ref={grip} className={styles.grip} data-on="0" aria-hidden />
            {captions.map((c) => (
              <article key={c.id} className={styles.part} data-part={c.id} data-from={c.from} data-to={c.to} data-on="0">
                <img className={styles.frame} src={withBasePath(`/reel/still/${c.still}.webp`)} alt="" loading="lazy" width={1440} height={810} />
                <div className={styles.words}>
                  {c.hint && <div ref={hint} className={styles.hint} data-on="0" aria-hidden>{c.hint}</div>}
                  <h2>{c.title}</h2>
                  <p className={styles.quick} aria-hidden>
                    {c.lines.map(([k, text], i) => <span key={k} data-line="0" data-from={beatAt(k)} data-to={c.lines[i + 1] ? beatAt(c.lines[i + 1][0]) : 999}>{text} </span>)}
                  </p>
                  <p className={styles.whole}>{c.body}</p>
                  {c.links && <div className={styles.links}>{c.links}</div>}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="contact" style={{ "--len": TALL.contact } as React.CSSProperties}>
          <div className={styles.pin}>
            <Still />
            <div className={`${styles.intro} ${styles.end}`} data-part="contact" data-from={END + 1.9} data-to={999} data-on="0">
              <h2>Say hi</h2>
              <a className={styles.mail} href={`mailto:${socials.email}`}>{socials.email}</a>
              <div className={styles.links}>
                <button type="button" onClick={() => window.dispatchEvent(new Event(EDIT_EVENT))}><LuPlay aria-hidden /> Watch the whole edit</button>
                <Link href="/studio/"><LuScissors aria-hidden /> Recut it yourself</Link>
                <Out href={socials.github}>GitHub</Out>
                <Out href={socials.linkedin}>LinkedIn</Out>
                <Out href={socials.tiktok}>TikTok</Out>
                <a href={RESUME_HREF} target="_blank" rel="noopener noreferrer">Resume</a>
              </div>
              <div className={styles.doors}>
                <Link className={styles.solid} href="/galaxy/">Recruiter view</Link>
                <button type="button" className={styles.outline} onClick={again}><LuPlay aria-hidden /> Play it again</button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <div className={styles.dock}>
        <button type="button" data-play className={styles.play} aria-label={playing ? "Pause the reel" : "Play the reel"} onClick={press}>
          {playing ? <LuPause aria-hidden /> : <LuPlay aria-hidden />}
        </button>
        <nav ref={strip} className={styles.strip} aria-label="Parts of the reel"
          onPointerDown={(e) => { if (e.button === 0) drag.current = { x: e.clientX, moved: false }; }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d) return;
            if (!d.moved && Math.abs(e.clientX - d.x) > 5) { d.moved = true; go.current.run(false); e.currentTarget.setPointerCapture(e.pointerId); }
            if (d.moved) scrub(e.clientX);
          }}
          onPointerUp={() => { setTimeout(() => { drag.current = null; }, 0); }}
          onPointerCancel={() => { drag.current = null; }}
          onClickCapture={(e) => { if (drag.current?.moved) { e.preventDefault(); e.stopPropagation(); } }}
        >
          {strips.map((c) => (
            <a key={c.id} href={`#${c.id}`} aria-label={c.label} data-clip draggable={false}
              style={{ flexGrow: c.to - c.from, backgroundImage: `url(${withBasePath(`/reel/still/${c.id}-s.webp`)})` }}
              onClick={(e) => {
                if (!root.current?.dataset.live || e.metaKey || e.ctrlKey || e.shiftKey) return;
                e.preventDefault();
                history.replaceState(null, "", `#${c.id}`);
                go.current.to(playing ? c.from : c.rest);
              }}>
              <span>{c.label}</span>
            </a>
          ))}
          <span ref={head} className={styles.head} aria-hidden />
        </nav>
        <button type="button" className={styles.sound} aria-pressed={loud} aria-label="Sound" onClick={toggleSound}>
          {loud ? <LuVolume2 aria-hidden /> : <LuVolumeX aria-hidden />}
        </button>
      </div>
      {full && <FullEdit {...full} onClose={() => setFull(null)} />}
      <CommandPalette />
    </div>
  );
}
