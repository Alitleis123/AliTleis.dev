"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { LuEye, LuEyeOff, LuVolume2, LuVolumeX } from "react-icons/lu";
import { clock, useApp, type App, type Hit } from "./app";
import { RULER, drawTracks, type Row } from "./art";
import { FPS, TRACKS, clamp, end, keysOf, moveKeys, place, snap, split, trim, uid, type Clip } from "./project";
import styles from "./suite.module.css";

/** The tracks that are in use, and one more to put something on. */
function rowsOf(clips: Clip[], small: boolean, room: number): Row[] {
  const top = (kind: string) => Math.min(kind === "V" ? 4 : 3, Math.max(1, ...clips.filter((c) => c.track[0] === kind).map((c) => +c.track[1])) + 1);
  const v = top("V"), a = top("A");
  const used = TRACKS.filter((t) => +t[1] <= (t[0] === "V" ? v : a)), high = (t: string) => (t === "V1" ? (small ? 46 : 58) : t[0] === "V" ? (small ? 32 : 38) : small ? 28 : 34);
  /* On a phone the timeline has a set height, so the tracks grow to use it. */
  const more = Math.min(26, Math.max(0, Math.floor((room - RULER - 6 - used.reduce((n, t) => n + high(t) + 3, 0)) / used.length)));
  let y = RULER + 3;
  return used.map((track) => {
    const h = high(track) + more, r = { track, top: y, h };
    y += h + 3;
    return r;
  });
}

export default function Timeline({ app }: { app: App }) {
  useApp(app);
  const { ed, zoom } = app, clips = ed.shown;
  const box = useRef<HTMLDivElement>(null), inner = useRef<HTMLDivElement>(null), art = useRef<HTMLCanvasElement>(null), ruler = useRef<HTMLDivElement>(null), needle = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ left: 0, w: 0, small: false, room: 0 });
  const [line, setLine] = useState<number>();
  /* While something is dragged the tracks stay put under the pointer. */
  const rows = rowsOf(ed.clips, view.small, view.room), h = rows[rows.length - 1].top + rows[rows.length - 1].h + 3;
  const wide = Math.max(view.w, (app.stop + FPS * 8) * zoom);

  useEffect(() => {
    const el = box.current!, see = () => setView({ left: el.scrollLeft, w: el.clientWidth, small: innerWidth < 760 || innerHeight < 620, room: innerWidth <= 900 ? el.parentElement!.clientHeight : 0 });
    const watch = new ResizeObserver(see);
    watch.observe(el); watch.observe(el.parentElement!); el.addEventListener("scroll", see, { passive: true });
    /* A pinch on a trackpad arrives as a wheel with Ctrl held down. The moment under the pointer stays put. */
    const at = (z: number, x: number) => { const f = (el.scrollLeft + x) / app.zoom; app.scale(z); requestAnimationFrame(() => { el.scrollLeft = f * app.zoom - x; }); };
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) { e.preventDefault(); at(app.zoom * Math.exp(-e.deltaY * 0.0045), e.clientX - el.getBoundingClientRect().left); }
      else if (e.shiftKey && !e.deltaX) { e.preventDefault(); el.scrollLeft += e.deltaY; }
    };
    let gap = 0;
    const pinch = (e: TouchEvent) => {
      if (e.touches.length !== 2) { gap = 0; return; }
      e.preventDefault();
      const [a, b] = [e.touches[0], e.touches[1]], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (gap) at((app.zoom * d) / gap, (a.clientX + b.clientX) / 2 - el.getBoundingClientRect().left);
      gap = d;
    };
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("touchmove", pinch, { passive: false });
    el.addEventListener("touchend", pinch);
    return () => { watch.disconnect(); el.removeEventListener("scroll", see); el.removeEventListener("wheel", wheel); el.removeEventListener("touchmove", pinch); el.removeEventListener("touchend", pinch); };
  }, [app]);

  useEffect(() => {
    const move = () => {
      const el = box.current, x = app.frame * app.zoom;
      if (needle.current) needle.current.style.transform = `translateX(${x}px)`;
      ruler.current?.setAttribute("aria-valuenow", `${app.frame}`); ruler.current?.setAttribute("aria-valuetext", clock(app.frame));
      if (!el || !app.playing) return;
      if (x > el.scrollLeft + el.clientWidth * 0.86 || x < el.scrollLeft) el.scrollLeft = x - el.clientWidth * 0.14;
    };
    move();
    return app.onTick(move);
  }, [app, zoom]);

  useLayoutEffect(() => {
    const cv = art.current!, k = devicePixelRatio || 1;
    if (!view.w) return;
    const w = Math.round(view.w * k), tall = Math.round(h * k);
    if (cv.width !== w || cv.height !== tall) { cv.width = w; cv.height = tall; }
    const x = cv.getContext("2d")!;
    x.setTransform(k, 0, 0, k, 0, 0);
    drawTracks(x, { clips, lib: app.lib, rows, beats: app.beat, picked: ed.picked, off: ed.off, zoom, left: view.left, w: view.w, h, mono: getComputedStyle(cv).fontFamily });
  });

  /** The ends of other clips, the line and the beats. */
  const points = (skip: Set<string>) => [0, app.frame, ...ed.clips.filter((c) => !skip.has(c.id)).flatMap((c) => [c.at, end(c)]), ...app.beat.map(Math.round)];
  const frameAt = (x: number) => Math.max(0, (x - inner.current!.getBoundingClientRect().left) / zoom);
  const rowAt = (y: number) => { const t = y - inner.current!.getBoundingClientRect().top; return rows.find((r) => t < r.top + r.h + 2) ?? rows[rows.length - 1]; };
  const reach = 9 / zoom;

  useEffect(() => {
    app.aim((x, y): Hit | undefined => {
      const b = box.current!.getBoundingClientRect();
      if (x < b.left || x > b.right || y < b.top || y > b.bottom) return;
      const f = frameAt(x), { track } = rowAt(y), row = ed.clips.filter((c) => c.track === track);
      return { track, frame: Math.round(ed.snap ? f + snap([f], points(new Set()), reach).by : f), clip: row.find((c) => c.at <= f && f < end(c)), cut: row.filter((c) => Math.abs(c.at - f) < 16 / zoom).sort((p, q) => Math.abs(p.at - f) - Math.abs(q.at - f))[0] };
    });
  });

  function down(e: React.PointerEvent) {
    if (e.button || !e.isPrimary) return;
    const el = e.target as HTMLElement, id = el.closest<HTMLElement>("[data-clip]")?.dataset.clip, c = ed.clips.find((k) => k.id === id), touch = e.pointerType !== "mouse";
    const startX = e.clientX, startY = e.clientY, f0 = frameAt(e.clientX);
    const follow = (move: (p: PointerEvent) => void, up?: (p: PointerEvent, moved: boolean) => void) => {
      let moved = false;
      const go = (p: PointerEvent) => { if (p.pointerId !== e.pointerId) return; if (!moved && Math.hypot(p.clientX - startX, p.clientY - startY) < (touch ? 7 : 4)) return; moved = true; move(p); };
      const stop = (p: PointerEvent) => { if (p.pointerId !== e.pointerId) return; window.removeEventListener("pointermove", go); window.removeEventListener("pointerup", stop); window.removeEventListener("pointercancel", stop); window.removeEventListener("pointerdown", second); setLine(undefined); up?.(p, moved && p.type === "pointerup"); };
      /* A second finger means a pinch, so whatever the first one was doing is off. */
      const second = (p: PointerEvent) => { if (p.pointerId !== e.pointerId) { const was = Object.create(p, { pointerId: { value: e.pointerId }, type: { value: "pointercancel" } }) as PointerEvent; stop(was); } };
      window.addEventListener("pointerdown", second);
      window.addEventListener("pointermove", go); window.addEventListener("pointerup", stop); window.addEventListener("pointercancel", stop);
    };

    if (e.clientY - inner.current!.getBoundingClientRect().top < RULER || el.dataset.grip === "needle") {
      const on = app.playing;
      app.player?.pause(); app.seek(f0);
      return follow((p) => app.seek(frameAt(p.clientX)), () => { if (on) app.toggle(); });
    }
    if (!c) return follow(() => {}, (p, moved) => { if (!moved && p.type === "pointerup") { ed.pick([]); app.seek(f0); } });

    if (ed.tool === "cut") {
      const f = Math.round(ed.snap ? f0 + snap([f0], points(new Set([c.id])), reach).by : f0);
      if (!touch) return ed.edit(split(ed.clips, f, new Set([c.id])));
      return follow(() => {}, (p, moved) => { if (!moved && p.type === "pointerup") ed.edit(split(ed.clips, f, new Set([c.id]))); });
    }
    /* A click also brings the line over, so you see the clip you are about to change. */
    const look = () => { if (c.track[0] === "V" && !app.playing) app.seek(f0); };
    /* On a phone the first tap picks a clip, so that a swipe can still scroll. */
    if (touch && !ed.picked.has(c.id)) return follow(() => {}, (p, moved) => { if (!moved && p.type === "pointerup") { ed.pick([c.id]); look(); } });
    if (e.shiftKey || e.metaKey || e.ctrlKey) return ed.pick([c.id], true);
    if (!ed.picked.has(c.id)) ed.pick([c.id]);

    if (el.dataset.key) {
      const was = +el.dataset.key, base = ed.clips;
      let to = was;
      return follow((p) => {
        const want = c.at + was + frameAt(p.clientX) - f0, s = ed.snap ? snap([want], points(new Set()), reach) : { by: 0, to: undefined };
        to = clamp(Math.round(want + s.by) - c.at, 0, c.len - 1);
        setLine(s.to); ed.attempt(base.map((k) => (k.id === c.id ? moveKeys(k, was, to) : k)));
      }, (_, done) => { if (done && to !== was) ed.edit(base.map((k) => (k.id === c.id ? moveKeys(k, was, to) : k))); else ed.attempt(); app.player?.pause(); app.seek(c.at + to); });
    }

    const side = el.dataset.side as "start" | "end" | undefined, base = ed.clips;
    if (side) {
      const from = side === "start" ? c.at : end(c);
      let next = base;
      return follow((p) => {
        const want = from + frameAt(p.clientX) - f0, s = ed.snap ? snap([want], points(new Set([c.id])), reach) : { by: 0, to: undefined };
        const t = trim(c, side, Math.round(want + s.by), app.lib.spans, ed.tool === "stretch" || p.altKey);
        setLine(s.to); next = place(base, [t]); ed.attempt(next);
      }, (_, done) => (done ? ed.edit(next) : ed.attempt()));
    }

    const going = base.filter((k) => ed.picked.has(k.id)), ids = new Set(going.map((k) => k.id)), first = Math.min(...going.map((k) => k.at)), order = rows.map((r) => r.track);
    /* Everything of the same kind goes up or down together, and stops when one of them runs out of tracks. */
    const mine = order.filter((t) => t[0] === c.track[0]).map((t) => order.indexOf(t)), on = going.filter((k) => k.track[0] === c.track[0]).map((k) => order.indexOf(k.track));
    let next = base;
    follow((p) => {
      const copies = p.altKey, want = Math.max(-first, frameAt(p.clientX) - f0);
      const s = ed.snap ? snap(going.flatMap((k) => [k.at + want, end(k) + want]), points(copies ? new Set() : ids), reach) : { by: 0, to: undefined };
      const by = Math.max(-first, Math.round(want + s.by)), up = clamp(order.indexOf(rowAt(p.clientY).track) - order.indexOf(c.track), mine[0] - Math.min(...on), mine[mine.length - 1] - Math.max(...on));
      const moved = going.map((k) => { return { ...k, at: k.at + by, track: k.track[0] === c.track[0] ? order[order.indexOf(k.track) + up] : k.track, id: copies ? `${k.id}+` : k.id }; });
      setLine(s.to); next = place(base, moved); ed.attempt(next);
      const el2 = box.current!, b = el2.getBoundingClientRect();
      if (p.clientX > b.right - 30) el2.scrollLeft += 14; else if (p.clientX < b.left + 30) el2.scrollLeft -= 14;
    }, (p, done) => {
      if (!done) { ed.attempt(); if (p.type === "pointerup") look(); return; }
      /* Copies need a name of their own. */
      const fresh = new Map(next.filter((k) => k.id.endsWith("+")).map((k) => [k.id, uid()]));
      if (fresh.size) ed.picked = new Set(fresh.values());
      ed.edit(next.map((k) => (fresh.has(k.id) ? { ...k, id: fresh.get(k.id)! } : k)));
    });
  }

  return (
    <div className={styles.timeline} style={{ "--h": `${h}px` } as React.CSSProperties}>
      <div className={styles.heads}>
        {rows.map((r) => {
          const off = ed.off.has(r.track), Icon = r.track[0] === "V" ? (off ? LuEyeOff : LuEye) : off ? LuVolumeX : LuVolume2;
          return (
            <button key={r.track} type="button" style={{ top: r.top, height: r.h }} data-off={off} data-sound={r.track[0] === "A"} onClick={() => ed.toggle(r.track)}
              aria-pressed={!off} aria-label={`${r.track} ${r.track[0] === "V" ? "picture" : "sound"}`} title={off ? "Turn this track on" : "Turn this track off"}>
              {r.track} <Icon aria-hidden />
            </button>
          );
        })}
      </div>
      <div className={styles.scroll} ref={box} data-tool={ed.tool}>
        <div className={styles.inner} ref={inner} style={{ width: wide, height: h }} onPointerDown={down}>
          <canvas ref={art} className={styles.art} style={{ width: view.w || "100%", height: h }} aria-hidden />
          <div ref={ruler} className={styles.ruler} role="slider" tabIndex={0} aria-label="Playhead" aria-valuemin={0} aria-valuemax={app.stop} aria-valuenow={Math.min(app.frame, app.stop)} aria-valuetext={clock(app.frame)}
            onKeyDown={(e) => { if (e.key === "Home") app.seek(0); if (e.key === "End") app.seek(app.stop); }} />
          {clips.map((c) => {
            const r = rows.find((k) => k.track === c.track);
            if (!r || (end(c) * zoom < view.left - 200) || (c.at * zoom > view.left + view.w + 200)) return null;
            const on = ed.picked.has(c.id), name = c.words?.text ?? app.lib.get(c.media)?.name ?? (c.media ? "Missing file" : "Adjustment");
            return (
              <div key={c.id} data-clip={c.id} data-on={on} className={styles.clip} role="button" tabIndex={0} aria-pressed={on}
                aria-label={`${name}, ${c.track}, starts at ${clock(c.at)}, ${(c.len / FPS).toFixed(1)} seconds`}
                onKeyDown={(e) => { if (e.key === "Enter") ed.pick([c.id], e.shiftKey); }}
                style={{ left: c.at * zoom, top: r.top, width: Math.max(3, c.len * zoom), height: r.h }}>
                <i data-side="start" /><i data-side="end" />
                {on && ed.picked.size === 1 && keysOf(c).map((f) => <b key={f} data-key={f} title="Keyframe" style={{ left: f * zoom }} />)}
              </div>
            );
          })}
          {line !== undefined && <div className={styles.snapline} style={{ left: line * zoom }} />}
          <div ref={needle} className={styles.needle}><i data-grip="needle" /></div>
        </div>
      </div>
    </div>
  );
}
