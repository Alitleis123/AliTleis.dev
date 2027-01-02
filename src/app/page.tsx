import { LuAlignLeft, LuClapperboard, LuTerminal } from "react-icons/lu";
import Wordmark from "./components/Wordmark";
import Link from "next/link";
import SpaceField from "./components/SpaceField";
import Desk from "./Desk";
import { RESUME_HREF, SITE_URL, socials } from "./data";
import styles from "./choose.module.css";

export const metadata = {
  alternates: { canonical: `${SITE_URL}/` },
};

export default function Choose() {
  return (
    <main className={styles.split}>
      <header className={styles.header}>
        <h1><Wordmark /></h1>
        <nav aria-label="Quick links">
          <a href={RESUME_HREF} target="_blank" rel="noopener noreferrer">Resume</a>
          <a href={`mailto:${socials.email}`}>Contact</a>
        </nav>
      </header>
      <div className={styles.scene} aria-hidden>
        <Desk />
        <div className={styles.sky}><SpaceField /></div>
      </div>
      <Link href="/galaxy/" data-choice="developer" className={styles.developer}
        aria-labelledby="open-portfolio" aria-describedby="portfolio-summary">
        <div className={styles.copy}>
          <span><LuAlignLeft aria-hidden /> Recruiter friendly</span>
          <h2><span>The</span> <span>portfolio</span></h2>
          <p id="portfolio-summary">My experience, projects, tech stack and resume. Read straight through or ask AI about my work.</p>
          <strong id="open-portfolio"><LuTerminal aria-hidden />Open portfolio</strong>
        </div>
      </Link>
      <Link href="/studio/" data-choice="editor" className={styles.editor}
        aria-labelledby="open-suite" aria-describedby="suite-summary">
        <div className={styles.copy}>
          <span><LuClapperboard aria-hidden /> The creative one</span>
          <h2><span>The</span> <span>editing</span> <span>suite</span></h2>
          <p id="suite-summary">Recut my Attack on Titan edit in a real editor. Move the shots, add effects, and save your own version.</p>
          <strong id="open-suite">
            <svg aria-hidden viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M2 8v4" /><path d="M6 4v12" /><path d="M10 2v16" /><path d="M14 6v8" /><path d="M18 8v4" />
            </svg>
            Open editing suite
          </strong>
        </div>
      </Link>
    </main>
  );
}
