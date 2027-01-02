"use client";

import { useEffect, useRef, useState } from "react";
import { LuAudioLines, LuClapperboard, LuFilm, LuImage, LuPlay, LuSlidersHorizontal, LuSparkles, LuSquare, LuType, LuUpload, LuX } from "react-icons/lu";
import { withBasePath } from "../data";
import { useApp, type App, type Panel } from "./app";
import { CUTS } from "./gl/cuts";
import { FX } from "./gl/fx";
import type { Media } from "./media";
import { clamp } from "./project";
import styles from "./suite.module.css";

export const PANELS: { id: Panel; name: string; Icon: typeof LuFilm }[] = [
  { id: "media", name: "Media", Icon: LuFilm },
  { id: "fx", name: "Effects", Icon: LuSparkles },
  { id: "cuts", name: "Transitions", Icon: LuClapperboard },
  { id: "words", name: "Text", Icon: LuType },
];

/** One small picture out of a file's strip. Moving across it runs through the shot. */
function Thumb({ app, m }: { app: App; m: Media }) {
  const cv = useRef<HTMLCanvasElement>(null), s = app.lib.has(m.id), strip = s?.strip;
  const draw = (u: number) => {
    const x = cv.current?.getContext("2d");
    if (!x) return;
    if (s?.image) { const k = Math.max(128 / s.w, 72 / s.h); x.drawImage(s.image, (128 - s.w * k) / 2, (72 - s.h * k) / 2, s.w * k, s.h * k); }
    else if (strip) { const i = clamp(Math.floor((m.from + (m.to - m.from) * clamp(u, 0.02, 0.98)) / strip.gap), 0, strip.n - 1); x.drawImage(strip.img, (i % strip.cols) * strip.w, Math.floor(i / strip.cols) * strip.h, strip.w, strip.h, 0, 0, 128, 72); }
  };
  useEffect(() => draw(0.35));
  return <canvas ref={cv} width={128} height={72} aria-hidden onPointerMove={(e) => { const b = e.currentTarget.getBoundingClientRect(); draw((e.clientX - b.left) / b.width); }} onPointerLeave={() => draw(0.35)} />;
}

const length = (m: Media) => (m.kind === "image" ? "" : `${(m.to - m.from).toFixed(1)}s`);

function MediaPanel({ app }: { app: App }) {
  const pick = useRef<HTMLInputElement>(null), [over, setOver] = useState(false), [heard, setHeard] = useState("");
  const target = app.ed.chosen.length === 1 && app.ed.chosen[0].media && app.ed.chosen[0].track[0] === "V" ? app.ed.chosen[0] : undefined;
  const groups = [...new Set(app.lib.list.map((m) => m.group))], order = app.id === "reel" ? ["Your files", "My projects", "Pictures", "Songs", "Sounds"] : ["Your files"];
  groups.sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
  useEffect(() => { for (const m of app.lib.list) if (m.kind === "image") void app.lib.load(m).catch(() => {}); }, [app]);
  const listen = async (m: Media) => {
    if (heard === m.id) { setHeard(""); app.player?.quiet(); return; }
    setHeard(m.id); app.player?.pause();
    await app.lib.load(m).catch(() => {});
    await app.player?.listen(m, Math.min(12, m.to - m.from));
    setTimeout(() => setHeard((h) => (h === m.id ? "" : h)), Math.min(12, m.to - m.from) * 1000);
  };
  return (
    <>
      <button type="button" className={styles.bring} data-over={over} onClick={() => pick.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); void app.bring(e.dataTransfer.files); }}>
        <LuUpload aria-hidden /> <span>Add your own files<small>They stay on your device</small></span>
      </button>
      <input ref={pick} type="file" hidden multiple accept="video/*,audio/*,image/*" onChange={(e) => { void app.bring(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
      {target && <p className={styles.hint}>Click a shot to swap it into <b>{app.lib.get(target.media)?.name}</b>.</p>}
      {!app.ed.clips.length && <p className={styles.hint}>Drag something onto the timeline, or click it to add it at the line.</p>}
      {groups.map((g) => {
        const list = app.lib.list.filter((m) => m.group === g), sounds = list.filter((m) => m.kind === "audio"), shots = list.filter((m) => m.kind !== "audio");
        return (
          <section key={g}>
            <h3>{g} <small>{list.length}</small></h3>
            {!!sounds.length && <div className={styles.sounds}>
              {sounds.map((m) => (
                <div key={m.id} className={styles.sound}>
                  <button type="button" aria-label={heard === m.id ? `Stop ${m.name}` : `Listen to ${m.name}`} onClick={() => listen(m)}>{heard === m.id ? <LuSquare fill="currentColor" /> : <LuPlay fill="currentColor" />}</button>
                  <button type="button" onPointerDown={(e) => app.lift(e, { kind: "media", id: m.id, name: m.name })} onClick={() => void app.addMedia(m)} title="Add at the line">{m.name}<span>{length(m)}</span></button>
                </div>
              ))}
            </div>}
            {!!shots.length && <div className={styles.shots}>
              {shots.map((m) => (
                <button key={m.id} type="button" className={styles.shot} title={target ? "Swap it into the clip you picked" : "Add at the line"}
                  onPointerDown={(e) => app.lift(e, { kind: "media", id: m.id, name: m.name })}
                  onClick={() => { if (target) { void app.lib.load(m).then(() => app.ed.swapMedia(target.id, m)); app.hide(); } else void app.addMedia(m); }}>
                  <Thumb app={app} m={m} /><span>{m.name}</span><small>{length(m)}</small>
                </button>
              ))}
            </div>}
          </section>
        );
      })}
    </>
  );
}

/** Every effect and then every transition, drawn once by the engine itself on a shot from the edit. */
const sheet = withBasePath("/studio/effect-cards.webp"), COLS = 6, ROWS = Math.ceil((FX.length + CUTS.length) / COLS);
const card = (i: number) => ({ backgroundImage: `url(${sheet})`, backgroundSize: `${COLS * 100}% ${ROWS * 100}%`, backgroundPosition: `${((i % COLS) / (COLS - 1)) * 100}% ${(Math.floor(i / COLS) / (ROWS - 1)) * 100}%` });

function FxPanel({ app }: { app: App }) {
  const t = app.ed.target;
  return (
    <>
      <p className={styles.hint}>{t ? <>Goes on <b>{t.words?.text ?? app.lib.get(t.media)?.name ?? "the adjustment"}</b>. <span className={styles.mouse}>Point at one to see it first.</span></> : "Move the line over a clip, or drag one onto it."}</p>
      {(["Light", "Motion", "Color", "Break"] as const).map((g) => (
        <section key={g}>
          <h3>{g}</h3>
          <div className={styles.cards}>
            {FX.filter((f) => f.group === g).map((f) => (
              <button key={f.id} type="button" className={styles.card} onPointerDown={(e) => app.lift(e, { kind: "fx", id: f.id, name: f.name })}
                onPointerEnter={(e) => { if (e.pointerType === "mouse") app.tryFx(f.id); }} onPointerLeave={() => app.tryFx()} onClick={() => app.addFx(f.id)}>
                <i style={card(FX.indexOf(f))} aria-hidden /><b>{f.name}</b><span>{f.blurb}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}

function CutsPanel({ app }: { app: App }) {
  return (
    <>
      <p className={styles.hint}>Goes on the cut closest to the line, or the start of the clip you picked.</p>
      <div className={styles.cards}>
        {CUTS.map((c, i) => (
          <button key={c.id} type="button" className={styles.card} onPointerDown={(e) => app.lift(e, { kind: "cut", id: c.id, name: c.name })} onClick={() => app.addCut(c.id)}>
            <i style={card(FX.length + i)} aria-hidden /><b>{c.name}</b><span>{c.blurb}</span>
          </button>
        ))}
      </div>
    </>
  );
}

const TEXTS = [
  { name: "Title", text: "Your title", w: { font: "serif", size: 0.24, enter: "rise" } },
  { name: "Lyrics", text: "one word a beat", w: { font: "serif", size: 0.17, enter: "beat" } },
  { name: "Caption", text: "Type a caption", w: { font: "sans", size: 0.055, enter: "type" } },
  { name: "Outline", text: "LOUD", w: { font: "sans", size: 0.34, outline: true, enter: "cut" } },
] as const;

function WordsPanel({ app }: { app: App }) {
  return (
    <>
      <p className={styles.hint}>Adds text at the line. Type over it in the clip&apos;s settings.</p>
      <div className={styles.texts}>
        {TEXTS.map((t) => (
          <button key={t.name} type="button" data-font={t.w.font} data-outline={"outline" in t.w} onClick={() => { const c = app.ed.addWords(t.text); app.ed.change(c.id, (k) => ({ ...k, y: t.name === "Caption" ? 0.36 : 0, words: { ...k.words!, ...t.w } }), "words"); app.turn(app.sheet ? "clip" : "words"); }}>
            <b>{t.text}</b><span>{t.name}</span>
          </button>
        ))}
      </div>
      <button type="button" className={styles.wideButton} onClick={() => { app.ed.addAdjust(); app.turn(app.sheet ? "clip" : "words"); }}><LuSlidersHorizontal aria-hidden /> Adjustment layer</button>
      <p className={styles.hint}>Its effects go over everything below it.</p>
    </>
  );
}

export function Side({ app }: { app: App }) {
  useApp(app);
  const panel = app.panel === "clip" ? "media" : app.panel, [last, setLast] = useState(panel);
  /* The clip's settings have a side of their own on a big screen, so this one stays where it was. */
  if (app.panel !== "clip" && last !== panel) setLast(panel);
  const open = app.panel === "clip" ? last : panel;
  return (
    <aside className={styles.side} data-sheet={app.sheet && app.panel !== "clip"} aria-label="Library">
      <div className={styles.tabs} role="tablist">
        {PANELS.map(({ id, name, Icon }) => (
          <button key={id} type="button" role="tab" aria-selected={open === id} onClick={() => app.turn(id)}><Icon aria-hidden /><span>{name}</span></button>
        ))}
        <button type="button" className={styles.close} aria-label="Close" onClick={() => app.hide()}><LuX /></button>
      </div>
      <div className={styles.list} key={open} role="tabpanel">
        {open === "media" && <MediaPanel app={app} />}
        {open === "fx" && <FxPanel app={app} />}
        {open === "cuts" && <CutsPanel app={app} />}
        {open === "words" && <WordsPanel app={app} />}
      </div>
    </aside>
  );
}

export const KIND = { video: LuFilm, image: LuImage, audio: LuAudioLines };
