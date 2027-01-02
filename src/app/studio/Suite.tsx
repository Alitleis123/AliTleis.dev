"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useEffectEvent, useState } from "react";
import {
  LuArrowLeft, LuCopy, LuDownload, LuFilm, LuMagnet, LuMousePointer2, LuMoveHorizontal, LuPlus, LuRedo2, LuRotateCcw, LuScissors, LuSlidersHorizontal, LuSquareSplitHorizontal, LuTrash2, LuUndo2, LuZap, LuZoomIn, LuZoomOut,
} from "react-icons/lu";
import ViewSwitch from "../components/ViewSwitch";
import Wordmark from "../components/Wordmark";
import { withBasePath } from "../data";
import { App, useApp } from "./app";
import type { Tool } from "./editor";
import Inspector from "./Inspector";
import Monitor from "./Monitor";
import { PANELS, Side } from "./Panels";
import { FINAL, type ProjectId } from "./presets";
import SaveDialog from "./SaveDialog";
import Timeline from "./Timeline";
import styles from "./suite.module.css";

const PROJECTS: [ProjectId, string, typeof LuFilm][] = [["eyes", "Attack on Titan edit", LuFilm], ["blank", "Blank project", LuPlus]];
const TOOLS: [Tool, string, string, typeof LuFilm][] = [["pick", "Move", "V", LuMousePointer2], ["cut", "Cut", "C", LuScissors], ["stretch", "Stretch", "R", LuMoveHorizontal]];
const SHAPES: [string, [number, number]][] = [["16:9", [1280, 720]], ["9:16", [720, 1280]], ["1:1", [960, 960]]];

/** What you see before you touch anything. */
function Poster({ hype, start, watch }: { hype: () => void; start: () => void; watch: () => void }) {
  return (
    <div className={styles.poster}>
      <Image fill priority sizes="100vw" src={withBasePath("/studio/featured-poster.webp")} alt="" />
      <div>
        <span className={styles.kicker}>Attack on Titan <i /> 2026</span>
        <h1>Recut my edit</h1>
        <p>This is the raw footage from my edit with 2.3M views, cut to the song. One press puts effects on the beat for you. Or do it all yourself and compare it to mine.</p>
        <div className={styles.start}>
          <button type="button" className={styles.primary} onClick={hype}><LuZap aria-hidden /> Make it hit</button>
          <button type="button" className={styles.second} onClick={start}><LuScissors aria-hidden /> Edit it myself</button>
          <button type="button" onClick={watch}>Watch my version</button>
        </div>
        <small>Flashing images. Works best on a computer.</small>
      </div>
    </div>
  );
}

function Watch({ app, close }: { app: App; close: () => void }) {
  return <div className={styles.watch}><video src={app.final} controls autoPlay playsInline onEnded={close} /><button type="button" className={styles.primary} onClick={close}>Back to the editor</button></div>;
}

function Toolbar({ app }: { app: App }) {
  const { ed } = app;
  return (
    <div className={styles.toolbar} role="toolbar" aria-label="Editing">
      <div><button type="button" className={styles.hype} title="Put effects on the beat of the song. Every press is another mix" onClick={() => void app.hype()}><LuZap aria-hidden /><span>Make it hit</span></button></div>
      <div className={styles.tools}>
        {TOOLS.map(([id, name, key, Icon]) => <button key={id} type="button" aria-pressed={ed.tool === id} title={`${name} (${key})`} onClick={() => app.use(id)}><Icon aria-hidden /><span>{name}</span></button>)}
      </div>
      <div>
        <button type="button" title="Cut at the line (S)" onClick={() => app.cutHere()}><LuSquareSplitHorizontal aria-hidden /><span>Cut at line</span></button>
        <button type="button" aria-label="Duplicate" title="Duplicate (Ctrl D)" disabled={!ed.picked.size} onClick={() => app.copy()}><LuCopy /></button>
        <button type="button" aria-label="Delete" title="Delete. Hold Shift to close the gap" disabled={!ed.picked.size} onClick={(e) => app.remove(e.shiftKey)}><LuTrash2 /></button>
      </div>
      <div>
        <button type="button" aria-label="Undo" title="Undo (Ctrl Z)" disabled={!ed.canUndo} onClick={() => ed.undo()}><LuUndo2 /></button>
        <button type="button" aria-label="Redo" title="Redo (Ctrl Shift Z)" disabled={!ed.canRedo} onClick={() => ed.redo()}><LuRedo2 /></button>
        <button type="button" aria-label="Start over" title="Put the project back the way it came" disabled={ed.fresh} onClick={() => { ed.reset(); app.load(); app.say("Back to how it came. Undo brings yours back."); }}><LuRotateCcw /></button>
      </div>
      <div className={styles.push}>
        <select aria-label="Shape of the picture" value={`${ed.size}`} onChange={(e) => { const s = SHAPES.find(([, v]) => `${v}` === e.target.value)![1]; ed.resize(s); app.player?.size(...s); }}>
          {SHAPES.map(([n, v]) => <option key={n} value={`${v}`}>{n}</option>)}
        </select>
        <button type="button" aria-label="Snap to cuts and beats" title="Snap to cuts and beats (N)" aria-pressed={ed.snap} onClick={() => app.magnet()}><LuMagnet /></button>
        <button type="button" aria-label="Zoom out" title="Zoom out (-)" onClick={() => app.scale(app.zoom / 1.5)}><LuZoomOut /></button>
        <button type="button" aria-label="Zoom in" title="Zoom in (+)" onClick={() => app.scale(app.zoom * 1.5)}><LuZoomIn /></button>
      </div>
    </div>
  );
}

function Editor({ app, poster, leave }: { app: App; poster: boolean; leave: (quiet?: boolean) => void }) {
  useApp(app);
  const [saving, setSaving] = useState(false), [watching, setWatching] = useState(false), { ed } = app;

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    const el = e.target as HTMLElement, mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
    if (poster || saving || watching || el.closest("textarea, select, input:not([type=range]), dialog")) return;
    const press = el.closest("button, a") && !el.closest("[data-clip]");
    if (k === " ") { if (press) return; app.toggle(); }
    else if (mod && k === "z") { if (e.shiftKey) ed.redo(); else ed.undo(); }
    else if (mod && k === "y") ed.redo();
    else if (mod && k === "d") app.copy();
    else if (mod && k === "a") ed.pick(ed.clips.map((c) => c.id));
    else if (mod && (k === "b" || k === "k")) app.cutHere();
    else if (!mod && (e.code === "BracketLeft" || e.code === "BracketRight")) app.edge(e.code === "BracketLeft" ? "start" : "end", e.altKey);
    else if (!mod && e.altKey && (k === "arrowleft" || k === "arrowright")) app.nudge((k === "arrowleft" ? -1 : 1) * (e.shiftKey ? 10 : 1));
    else if (mod || e.altKey) return;
    else if (k === "k") app.toggle();
    else if (k === "s") app.cutHere();
    else if (k === "v") app.use("pick");
    else if (k === "c") app.use("cut");
    else if (k === "r") app.use("stretch");
    else if (k === "n") app.magnet();
    else if (k === "delete" || k === "backspace") app.remove(e.shiftKey);
    else if (k === "escape") { ed.pick([]); app.use("pick"); app.hide(); }
    else if (k === "arrowleft" || k === "arrowright") { if (el.matches("input")) return; app.step((k === "arrowleft" ? -1 : 1) * (e.shiftKey ? 10 : 1)); }
    else if (k === "arrowup" || k === "arrowdown") { if (el.matches("input")) return; app.jump(k === "arrowup" ? -1 : 1); }
    else if (k === "home") app.seek(0);
    else if (k === "end") app.seek(app.stop);
    else if (k === "=" || k === "+") app.scale(app.zoom * 1.5);
    else if (k === "-") app.scale(app.zoom / 1.5);
    else return;
    e.preventDefault();
  });
  useEffect(() => {
    const hide = () => { if (document.hidden) app.player?.pause(); };
    window.addEventListener("keydown", onKey); document.addEventListener("visibilitychange", hide);
    return () => { window.removeEventListener("keydown", onKey); document.removeEventListener("visibilitychange", hide); };
  }, [app]);

  return (
    <div className={`st-root ${styles.suite}`} data-poster={poster} data-carry={!!app.carry}
      /* After a click with the mouse, Space belongs to the player again. */
      onClick={(e) => { if (e.detail) (e.target as HTMLElement).closest("button")?.blur(); }}
      onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files.length) void app.bring(e.dataTransfer.files); }}>
      <header className={styles.top}>
        <Link href="/#edits" className={styles.back}><LuArrowLeft aria-hidden /><Wordmark /><span>Back to the reel</span></Link>
        <nav aria-label="Projects">
          {PROJECTS.map(([id, name, Icon]) => <button key={id} type="button" aria-current={app.id === id ? "page" : undefined} onClick={() => { leave(); setWatching(false); if (app.id !== id) app.open(id); }}><Icon aria-hidden /><span>{name}</span></button>)}
        </nav>
        <div>
          <ViewSwitch />
          <button type="button" className={styles.primary} onClick={() => setSaving(true)}><LuDownload aria-hidden /> <span>Save video</span></button>
        </div>
      </header>
      <main className={styles.desk}>
        <Side app={app} />
        <Monitor app={app}>
          {poster && !watching && <Poster hype={() => { leave(true); void app.hype(); }} start={() => leave()} watch={() => setWatching(true)} />}
          {watching && <Watch app={app} close={() => { setWatching(false); leave(); }} />}
        </Monitor>
        <Inspector app={app} />
      </main>
      <div className={styles.bottom}>
        <Toolbar app={app} />
        <Timeline app={app} />
        <nav className={styles.dock} aria-label="Panels">
          {[...PANELS, { id: "clip" as const, name: "Clip", Icon: LuSlidersHorizontal }].map(({ id, name, Icon }) => (
            <button key={id} type="button" aria-expanded={app.sheet && app.panel === id} onClick={() => { leave(); app.show(id); }}><Icon aria-hidden />{name}</button>
          ))}
        </nav>
      </div>
      {app.carry && <div className={styles.ghost} data-ok={app.carry.ok} style={{ left: app.carry.x, top: app.carry.y }}>{app.carry.name}</div>}
      <p className={styles.note} role="status" data-on={!!app.note}>{app.note}</p>
      {saving && <SaveDialog app={app} close={() => setSaving(false)} />}
    </div>
  );
}

/** Where each chapter of the old reel lives now, for links that still ask for one. */
const CHAPTERS: Record<string, string> = {
  intro: "", projects: "#upflow2x", timeline: "galaxy/#timeline", stack: "#lincoln-lab", offclock: "#edits", resume: "#contact", contact: "#contact",
};

const able = () => typeof VideoDecoder !== "undefined" && !!document.createElement("canvas").getContext("webgl2");

export default function Suite() {
  const [app, setApp] = useState<App>(), [poster, setPoster] = useState(true), [cant, setCant] = useState(false);
  useEffect(() => {
    const chapter = new URLSearchParams(location.search).get("c");
    if (chapter !== null) return location.replace(withBasePath(`/${CHAPTERS[chapter] ?? "#edits"}`));
    /* The editor only exists in the browser. */
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!able()) return setCant(true);
    setApp(new App("eyes"));
  }, []);
  if (cant) return (
    <main className={styles.cant}>
      <h1>This browser can&apos;t run the editor</h1>
      <p>It needs a recent Chrome, Edge, Safari or Firefox. My finished edit still plays here.</p>
      <video src={FINAL} controls playsInline poster={withBasePath("/studio/featured-poster.webp")} />
      <Link href="/galaxy/">Read my portfolio instead</Link>
    </main>
  );
  if (!app) return <main className={`st-root ${styles.suite}`} data-poster aria-busy />;
  return <Editor app={app} poster={poster && app.id === "eyes"} leave={(quiet) => { if (poster && !quiet && app.id === "eyes") app.say(matchMedia("(hover: hover)").matches ? "Space plays it. Click a clip to change it." : "Tap a clip to change it."); setPoster(false); }} />;
}
