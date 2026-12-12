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
      <Link prefetch={false} href="/galaxy/" data-choice="developer" className={styles.developer}>
        <div className={styles.copy}>
          <span><LuAlignLeft aria-hidden /> Recruiter friendly</span>
          <h2><span>The portfolio</span></h2>
          <p>Everything in order, straight down the page. Roles, projects, stack and the resume, where you expect them to be.</p>
          <div><strong><LuTerminal aria-hidden />Open</strong> Scroll it like any other site</div>
        </div>
      </Link>
      <Link prefetch={false} href="/studio/" data-choice="editor" className={styles.editor}>
        <div className={styles.copy}>
          <span><LuClapperboard aria-hidden /> The creative one</span>
          <h2><span>The editing suite</span></h2>
          <p>The same work as a sequence in an editor. Scrub the timeline and every section composes itself to that moment, with the audio cut to match.</p>
          <div>
            <strong>
              <svg aria-hidden viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M2 8v4" /><path d="M6 4v12" /><path d="M10 2v16" /><path d="M14 6v8" /><path d="M18 8v4" />
              </svg>
              Open
            </strong>
            Slower to read, more to look at
          </div>
        </div>
      </Link>
    </main>
  );
}
