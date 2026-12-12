import { LuActivity, LuMousePointer2, LuSparkles } from "react-icons/lu";
import styles from "./projects.module.css";

export default function ProjectArt({ id }: { id: string }) {
  return (
    <div aria-hidden className={styles.art} data-project={id}>
      {id === "upflow2x" && (
        <div className={styles.frames}>
          {[23, -4, -21, -27, -21, -4, 23].map((y, i) => (
            <span key={i}>
              <i style={{ translate: `0 ${y}%`, animationDelay: `${i * 85}ms` }} />
            </span>
          ))}
        </div>
      )}
      {id === "eternal-monitor" && (
        <div className={styles.screens}><span /><span /><LuMousePointer2 /></div>
      )}
      {id === "eternal-summary" && (
        <div className={styles.article}>
          <div><i /><i /><i /><i /><i /><i /></div>
          <div><LuSparkles /><i /><i /><i /></div>
        </div>
      )}
      {id === "exerly-fitness" && (
        <div className={styles.activity}>
          <svg viewBox="0 0 160 160" fill="none" strokeWidth="12" strokeLinecap="round">
            {[68, 50, 32].map((r, i) => (
              <g key={r} transform="rotate(-90 80 80)" stroke={["#ff9779","#ffca79","#b6d4ff"][i]}>
                <circle cx="80" cy="80" r={r} opacity=".15" />
                <circle cx="80" cy="80" r={r} pathLength="100" strokeDasharray={`${86 - i * 13} 100`} />
              </g>
            ))}
          </svg>
          <LuActivity />
        </div>
      )}
    </div>
  );
}
