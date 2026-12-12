import Image from "next/image";
import { LuFilm, LuAudioLines } from "react-icons/lu";
import { withBasePath } from "../data";
import { COMPS, TOTAL, clock } from "./comps";
import { BARS } from "./waveform";
import styles from "./reel.module.css";

const ticks = Array.from({ length: TOTAL / 5 }, (_, i) => i * 5);
const waveform = BARS.map((level, i) => `M${i * 4 + 2} ${50 - level / 2}v${level}`).join("");

export function MediaBin({ index, seek }: { index: number; seek: (time: number) => void }) {
  return (
    <nav className={styles.bin} aria-label="Reel chapters" id="reel-bin">
      <div className={styles.bar}><LuFilm aria-hidden /> Chapters <small>{COMPS.length} clips</small></div>
      {COMPS.map((c, i) => (
        <button type="button" key={c.id} aria-current={index === i ? "step" : undefined}
          onClick={() => seek(c.start)} style={{ animationDelay: `${i * 55}ms` }}>
          <Image src={withBasePath(`/studio/${c.art}.webp`)} width={96} height={54} alt="" />
          {c.name}
          <span>{clock(c.start)}</span>
        </button>
      ))}
    </nav>
  );
}

export function ReelTimeline({ index, time, muted, seek, scrub }: {
  index: number; time: number; muted: boolean; seek: (time: number) => void; scrub: (time: number) => void;
}) {
  return (
    <div className={styles.sequence}>
      <div className={styles.labels} aria-hidden>
        <span>V1 <LuFilm /></span>
        <span>A1 <LuAudioLines /></span>
      </div>
      <div className={styles.tracks}>
        <div className={styles.ruler} aria-hidden>
          {ticks.map((t) => <span key={t}>{clock(t)}</span>)}
        </div>
        <div className={styles.clips}>
          {COMPS.map((c, i) => (
            <button key={c.id} type="button" aria-label={`Jump to ${c.name}`} title={c.name}
              aria-current={index === i ? "step" : undefined} onClick={() => seek(c.start)}
              style={{ flex: (COMPS[i + 1]?.start ?? TOTAL) - c.start }}>
              <Image src={withBasePath(`/studio/${c.art}.webp`)} fill sizes="26vw" alt="" />
              <span>{c.name}</span>
            </button>
          ))}
        </div>
        <div className={styles.wave} data-muted={muted}>
          <svg viewBox={`0 0 ${BARS.length * 4} 100`} preserveAspectRatio="none" aria-hidden>
            <path d={waveform} stroke="currentColor" strokeWidth="2.8" />
          </svg>
        </div>
        <div className={styles.needle} style={{ transform: `translateX(${time / TOTAL * 100}%)` }} />
        <input className={styles.scrub} type="range" min="0" max={TOTAL * 24} step="1"
          value={Math.floor(time * 24 + .0001)} aria-label="Reel timeline" title="Drag to scrub"
          aria-valuetext={`${COMPS[index].name}, ${clock(time)} of ${clock(TOTAL)}`}
          onChange={(e) => scrub(e.target.valueAsNumber / 24)} />
      </div>
    </div>
  );
}
