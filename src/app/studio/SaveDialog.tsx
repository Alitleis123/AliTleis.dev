"use client";

import { useEffect, useRef, useState } from "react";
import { LuDownload, LuShare, LuX } from "react-icons/lu";
import { type App } from "./app";
import { FPS } from "./project";
import { save } from "./save";
import styles from "./suite.module.css";

const SIZES = [["720p", 1], ["1080p", 1.5]] as const;

export default function SaveDialog({ app, close }: { app: App; close: () => void }) {
  const box = useRef<HTMLDialogElement>(null), stop = useRef<AbortController>(null);
  const [by, setBy] = useState<number>(1), [done, setDone] = useState<number>(), [file, setFile] = useState<{ url: string; file: File }>(), [wrong, setWrong] = useState("");
  const [w, h] = app.ed.size;
  useEffect(() => { box.current!.showModal(); return () => stop.current?.abort(); }, []);
  useEffect(() => () => { if (file) URL.revokeObjectURL(file.url); }, [file]);

  async function go() {
    const mine = stop.current = new AbortController(), now = (f: () => void) => { if (stop.current === mine && !mine.signal.aborted) f(); };
    setWrong(""); setDone(0); app.player?.pause();
    try {
      const blob = await save(app.ed.clips, app.lib, app.ed.off, [w * by, h * by], (p) => now(() => setDone(p)), mine.signal);
      const name = `${app.ed.project.name.toLowerCase().replace(/\s+/g, "-")}.mp4`;
      now(() => { setFile({ url: URL.createObjectURL(blob), file: new File([blob], name, { type: "video/mp4" }) }); setDone(undefined); });
    } catch (e) { now(() => { setWrong(e instanceof Error ? e.message : "That didn't work."); setDone(undefined); }); }
  }
  const share = file && typeof navigator.canShare === "function" && navigator.canShare({ files: [file.file] }) && matchMedia("(pointer: coarse)").matches;

  return (
    <dialog ref={box} className={styles.dialog} onClose={close} aria-label="Save as a video">
      <header><h2>Save as a video</h2><button type="button" aria-label="Close" onClick={() => box.current?.close()}><LuX /></button></header>
      {file ? (
        <>
          <video src={file.url} controls playsInline />
          <div className={styles.row}>
            <span>{(file.file.size / 1e6).toFixed(1)} MB</span>
            {share && <button type="button" className={styles.primary} onClick={() => void navigator.share({ files: [file.file] }).catch(() => {})}><LuShare aria-hidden /> Share</button>}
            <a className={styles.primary} href={file.url} download={file.file.name}><LuDownload aria-hidden /> Download</a>
          </div>
        </>
      ) : done !== undefined ? (
        <>
          <p>Drawing every frame. Keep this tab open.</p>
          <progress max={1} value={done} aria-label="Progress" />
          <div className={styles.row}><span>{Math.round(done * 100)}%</span><button type="button" onClick={() => { stop.current?.abort(); setDone(undefined); }}>Stop</button></div>
        </>
      ) : (
        <>
          <p>{(app.stop / FPS).toFixed(1)} seconds, as an MP4. It&apos;s made on your device, and nothing is uploaded.</p>
          <div className={styles.sizes}>{SIZES.map(([n, k]) => <button key={n} type="button" aria-pressed={by === k} onClick={() => setBy(k)}><b>{n}</b><span>{w * k} × {h * k}</span></button>)}</div>
          {wrong && <p role="alert" className={styles.wrong}>{wrong}</p>}
          <div className={styles.row}><span /><button type="button" className={styles.primary} disabled={!app.stop} onClick={() => void go()}>Make the video</button></div>
        </>
      )}
    </dialog>
  );
}
