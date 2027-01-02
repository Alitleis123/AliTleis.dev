"use client";

import { LuArrowDown, LuArrowUp, LuArrowUpRight, LuChevronLeft, LuChevronRight, LuDiamond, LuEye, LuEyeOff, LuFlipHorizontal2, LuRewind, LuSlidersHorizontal, LuSparkles, LuTrash2, LuType, LuX } from "react-icons/lu";
import { useApp, useFrame, type App } from "./app";
import { CUTS } from "./gl/cuts";
import { FX } from "./gl/fx";
import type { Blend, Param, When } from "./gl/types";
import { KIND } from "./Panels";
import { FPS, clamp, num, setNum, toggleKey, type Clip, type Fx, type Num, type Ramp, type Words } from "./project";
import styles from "./suite.module.css";

type Look = { unit?: string; /** What one on the slider reads as. */ by?: number; digits?: number };

/** A slider for a number that can change over time. The diamond pins it to this frame. */
function Slide({ app, c, name, value, min, max, step = 0.01, unit = "%", by = 100, digits = 0, still, set }: Look & { /** It can't change over time. */ still?: boolean; app: App; c: Clip; name: string; value: Num; min: number; max: number; step?: number; set: (n: Num, what: string) => void }) {
  const keyed = typeof value !== "number", f = clamp(useFrame(app, keyed) - c.at, 0, c.len - 1), v = num(value, f), here = keyed && value.some((k) => k.f === f);
  const show = (v * by).toFixed(digits);
  return (
    <div className={styles.slide}>
      <label>
        <span>{name}</span>
        <input type="range" min={min} max={max} step={step} value={v} aria-valuetext={`${show}${unit}`} onChange={(e) => set(setNum(value, f, e.target.valueAsNumber), name)} style={{ "--p": `${((v - min) / (max - min)) * 100}%` } as React.CSSProperties} />
      </label>
      <input type="number" aria-label={`${name}, exact`} value={show} step={step * by} onChange={(e) => { const n = e.target.valueAsNumber; if (Number.isFinite(n)) set(setNum(value, f, clamp(n / by, min, max)), name); }} />
      <em aria-hidden>{unit}</em>
      {!still && <span className={styles.keys}>
      {keyed && <button type="button" aria-label="Previous keyframe" title="Previous keyframe" onClick={() => app.key(c, -1)}><LuChevronLeft /></button>}
      <button type="button" data-on={keyed} aria-pressed={here} aria-label={`${name}: ${here ? "take the keyframe off" : "add a keyframe here"}`} title={here ? "Take this keyframe off" : "Keyframe here"} onClick={() => { app.player?.pause(); set(toggleKey(value, clamp(app.frame - c.at, 0, c.len - 1)), ""); }}>
        <LuDiamond fill={here ? "currentColor" : "none"} />
      </button>
      {keyed && <button type="button" aria-label="Next keyframe" title="Next keyframe" onClick={() => app.key(c, 1)}><LuChevronRight /></button>}
      </span>}
    </div>
  );
}

function Pick<T extends string>({ name, value, of, set }: { name: string; value: T; of: readonly (readonly [T, string])[]; set: (v: T) => void }) {
  return (
    <div className={styles.pick} role="group" aria-label={name}>
      <span>{name}</span>
      <div>{of.map(([v, label]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => set(v)}>{label}</button>)}</div>
    </div>
  );
}

const WHENS = [["hold", "All the time"], ["hit", "At the start"], ["beat", "On the beat"]] as const satisfies readonly (readonly [When, string])[];
const RAMPS = [["even", "Even"], ["burst", "Fast start"], ["rush", "Fast end"], ["dip", "Slow middle"]] as const satisfies readonly (readonly [Ramp, string])[];
const BLENDS: [Blend, string][] = [["normal", "Normal"], ["screen", "Screen"], ["add", "Add"], ["multiply", "Multiply"], ["overlay", "Overlay"], ["difference", "Difference"]];
const ENTERS = [["cut", "Cut in"], ["rise", "Rise"], ["type", "Type"], ["beat", "On the beat"]] as const satisfies readonly (readonly [Words["enter"], string])[];
const FONTS = [["serif", "Serif"], ["sans", "Bold"], ["mono", "Mono"]] as const satisfies readonly (readonly [Words["font"], string])[];
const COLORS = ["#fff3e0", "#ffffff", "#ffba76", "#ff4b3e", "#5fe08f", "#8fd3ff", "#111111"];

/** Whole numbers and degrees read as they are. Everything from 0 to 1 reads as a percentage. */
const look = (p: Param): Look => (p.unit || p.max > 3 ? { unit: p.unit ?? "", by: 1, digits: p.step < 1 ? 2 : 0 } : {});

function FxCard({ app, c, e, i }: { app: App; c: Clip; e: Fx; i: number }) {
  const d = FX.find((x) => x.id === e.type);
  if (!d) return null;
  const put = (f: (e: Fx) => Fx, what = "") => app.ed.change(c.id, (k) => ({ ...k, fx: k.fx.map((x) => (x.id === e.id ? f(x) : x)) }), what && e.id + what);
  const move = (by: number) => app.ed.change(c.id, (k) => { const fx = [...k.fx]; fx.splice(i + by, 0, ...fx.splice(i, 1)); return { ...k, fx }; });
  return (
    <div className={styles.fx} data-off={e.off}>
      <header>
        <b>{d.name}</b>
        {i > 0 && <button type="button" aria-label={`Run ${d.name} earlier`} title="Run earlier" onClick={() => move(-1)}><LuArrowUp /></button>}
        {i < c.fx.length - 1 && <button type="button" aria-label={`Run ${d.name} later`} title="Run later" onClick={() => move(1)}><LuArrowDown /></button>}
        <button type="button" aria-label={`${d.name} on`} aria-pressed={!e.off} title={e.off ? "Turn on" : "Turn off"} onClick={() => put((x) => ({ ...x, off: !x.off }))}>{e.off ? <LuEyeOff /> : <LuEye />}</button>
        <button type="button" aria-label={`Remove ${d.name}`} title="Remove" onClick={() => app.ed.change(c.id, (k) => ({ ...k, fx: k.fx.filter((x) => x.id !== e.id) }))}><LuTrash2 /></button>
      </header>
      <Pick name="Shows" value={e.when} of={WHENS} set={(when) => { put((x) => ({ ...x, when })); app.demo(c, when); }} />
      {e.when !== "hold" && <Slide still app={app} c={c} name="Fades over" value={e.fade} min={2} max={45} step={1} by={1 / FPS} digits={2} unit="s" set={(n) => put((x) => ({ ...x, fade: typeof n === "number" ? n : x.fade }), "fade")} />}
      {d.params.map((p) => <Slide key={p.id} app={app} c={c} name={p.name} value={e.v[p.id] ?? p.def} min={p.min} max={p.max} step={p.step} {...look(p)} set={(n, what) => put((x) => ({ ...x, v: { ...x.v, [p.id]: n } }), what && p.id)} />)}
    </div>
  );
}

function Settings({ app, c }: { app: App; c: Clip }) {
  const { ed, lib } = app, m = lib.get(c.media), video = c.track[0] === "V", timed = !!lib.spans(c.media ?? ""), Icon = c.words ? LuType : m ? KIND[m.kind] : LuSlidersHorizontal;
  const put = (f: Partial<Clip>, what = "") => ed.change(c.id, (k) => ({ ...k, ...f }), what);
  const words = (w: Partial<Words>, what = "") => ed.change(c.id, (k) => ({ ...k, words: { ...k.words!, ...w } }), what);
  const cut = c.cut && CUTS.find((x) => x.id === c.cut!.id);
  const speed = (v: number) => app.speed(c, v);
  return (
    <>
      <div className={styles.about}>
        <Icon aria-hidden /><div><b>{c.words ? "Text" : m?.name ?? (c.media ? "Missing file" : "Adjustment layer")}</b><small>{(c.len / FPS).toFixed(2)}s on {c.track}</small></div>
        {c.link && <a href={c.link.href} target="_blank" rel="noopener noreferrer">{c.link.label} <LuArrowUpRight aria-hidden /></a>}
      </div>

      {c.words && (
        <section>
          <h3>Text</h3>
          <textarea value={c.words.text} rows={2} aria-label="Text" onChange={(e) => words({ text: e.target.value }, "text")} onFocus={(e) => e.target.select()} />
          <Pick name="Font" value={c.words.font} of={FONTS} set={(font) => words({ font })} />
          <Pick name="Comes in" value={c.words.enter} of={ENTERS} set={(enter) => words({ enter })} />
          <Slide still app={app} c={c} name="Size" value={c.words.size} min={0.02} max={0.8} set={(n) => words({ size: num(n, 0) }, "size")} />
          <div className={styles.colors} role="group" aria-label="Color">
            {COLORS.map((k) => <button key={k} type="button" aria-label={k} aria-pressed={c.words!.color === k} style={{ background: k }} onClick={() => words({ color: k })} />)}
            <input type="color" value={c.words.color} aria-label="Any color" onChange={(e) => words({ color: e.target.value }, "color")} />
            <button type="button" className={styles.chip} aria-pressed={c.words.outline} onClick={() => words({ outline: !c.words!.outline })}>Outline</button>
          </div>
        </section>
      )}

      {timed && (
        <section>
          <h3>Speed</h3>
          <Slide still app={app} c={c} name="Speed" value={c.speed} min={0.1} max={4} step={0.05} set={(n) => speed(num(n, 0))} />
          {video && <Pick name="Ramp" value={c.ramp} of={RAMPS} set={(ramp) => put({ ramp, part: undefined })} />}
          <div className={styles.chips}>
            {[0.25, 0.5, 1, 2].map((v) => <button key={v} type="button" className={styles.chip} aria-pressed={Math.abs(c.speed - v) < 0.01} onClick={() => speed(v)}>{v * 100}%</button>)}
            <button type="button" className={styles.chip} aria-pressed={c.back} onClick={() => put({ back: !c.back })}><LuRewind aria-hidden /> Reverse</button>
          </div>
        </section>
      )}

      {cut && (
        <section>
          <h3>Transition in</h3>
          <div className={styles.fx}>
            <header><b>{cut.name}</b><button type="button" aria-label="Remove the transition" title="Remove" onClick={() => put({ cut: undefined })}><LuTrash2 /></button></header>
            <Slide still app={app} c={c} name="Length" value={c.cut!.len} min={4} max={60} step={1} by={1 / FPS} digits={2} unit="s" set={(n) => put({ cut: { ...c.cut!, len: num(n, 0) } }, "cut")} />
          </div>
        </section>
      )}

      {video && (
        <section>
          <h3>Effects</h3>
          {c.fx.map((e, i) => <FxCard key={e.id} app={app} c={c} e={e} i={i} />)}
          <button type="button" className={styles.wideButton} onClick={() => app.turn("fx")}><LuSparkles aria-hidden /> Add an effect</button>
        </section>
      )}

      {video && (
        <section>
          <h3>Picture</h3>
          {(c.media || c.words) && <>
            <Slide app={app} c={c} name="Scale" value={c.scale} min={0.05} max={4} set={(scale, w) => put({ scale }, w)} />
            <Slide app={app} c={c} name="Across" value={c.x} min={-1} max={1} set={(x, w) => put({ x }, w)} />
            <Slide app={app} c={c} name="Down" value={c.y} min={-1} max={1} set={(y, w) => put({ y }, w)} />
            <Slide app={app} c={c} name="Turn" value={c.rot} min={-180} max={180} step={1} by={1} unit="°" set={(rot, w) => put({ rot }, w)} />
          </>}
          <Slide app={app} c={c} name="Opacity" value={c.opacity} min={0} max={1} set={(opacity, w) => put({ opacity }, w)} />
          {c.media && (["Left", "Top", "Right", "Bottom"] as const).map((n, i) => (
            <Slide key={n} still app={app} c={c} name={`Crop ${n.toLowerCase()}`} value={c.crop[i]} min={0} max={0.9} set={(v) => put({ crop: c.crop.map((x, j) => (j === i ? num(v, 0) : x)) as Clip["crop"] }, `crop${i}`)} />
          ))}
          {(c.media || c.words) && <>
            <label className={styles.select}><span>Blend</span><select value={c.blend} onChange={(e) => put({ blend: e.target.value as Blend })}>{BLENDS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
            <div className={styles.chips}>
              <button type="button" className={styles.chip} aria-pressed={c.flip} onClick={() => put({ flip: !c.flip })}><LuFlipHorizontal2 aria-hidden /> Flip</button>
              {c.media && <button type="button" className={styles.chip} aria-pressed={c.fit === "contain"} onClick={() => put({ fit: c.fit === "contain" ? "cover" : "contain" })}>Show all of it</button>}
            </div>
          </>}
        </section>
      )}

      {lib.has(c.media)?.sound && (
        <section>
          <h3>Sound</h3>
          <Slide app={app} c={c} name="Volume" value={c.gain} min={0} max={2} set={(gain, w) => put({ gain }, w)} />
          {m?.own && m.beat && <Slide still app={app} c={c} name="Beat" value={60 / m.beat.gap} min={50} max={200} step={0.1} by={1} digits={1} unit="bpm" set={(n) => app.tempo(m.id, num(n, 0))} />}
        </section>
      )}
      <section>
        <h3>Fade</h3>
        {(["fadeIn", "fadeOut"] as const).map((k) => <Slide key={k} still app={app} c={c} name={k === "fadeIn" ? "In" : "Out"} value={c[k]} min={0} max={Math.min(150, c.len)} step={1} by={1 / FPS} digits={2} unit="s" set={(n) => put({ [k]: num(n, 0) }, k)} />)}
      </section>
      {m?.own && <button type="button" className={styles.wideButton} onClick={() => app.forget(m)}><LuTrash2 aria-hidden /> Take this file out of the editor</button>}
    </>
  );
}

const KEYS = (mac: boolean) => [["Space", "Play"], ["C", "Cutting tool"], ["S", "Cut at the line"], ["[  ]", "Move the start or end here"], [mac ? "⌥ [  ]" : "Alt [  ]", "Trim to the line"], ["Delete", "Remove a clip"], [mac ? "⌘ Z" : "Ctrl Z", "Undo"], [mac ? "⌥ drag" : "Alt drag", "Copy a clip"]];

export default function Inspector({ app }: { app: App }) {
  useApp(app);
  const picked = app.ed.chosen;
  return (
    <aside className={styles.inspector} data-sheet={app.sheet && app.panel === "clip"} aria-label="Clip settings">
      <div className={styles.bar}><LuSlidersHorizontal aria-hidden /> {picked.length > 1 ? `${picked.length} clips` : "Clip"}<button type="button" className={styles.close} aria-label="Close" onClick={() => app.hide()}><LuX /></button></div>
      <div className={styles.list}>
        {picked.length === 1 ? <Settings key={picked[0].id} app={app} c={picked[0]} /> : (
          <div className={styles.empty}>
            <p>{picked.length ? "Drag one to move them together." : "Pick a clip on the timeline to change its speed, size, effects and more."}</p>
            <dl>{KEYS(/Mac/.test(navigator.platform)).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          </div>
        )}
      </div>
    </aside>
  );
}
