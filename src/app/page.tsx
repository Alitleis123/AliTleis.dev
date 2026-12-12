import Image from "next/image";
import { LuAlignLeft, LuClapperboard } from "react-icons/lu";
import Wordmark from "./components/Wordmark";
import Link from "next/link";
import SpaceField from "./components/SpaceField";
import Monitor from "./Monitor";
import { RESUME_HREF, SITE_URL, socials, withBasePath } from "./data";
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
        <div className={styles.desk}>
          <Image src={withBasePath("/choose/desk-night.webp")} fill priority sizes="110vw" alt="" />
          <span className={styles.lamp} />
          <div className={styles.terminal}>
            <span>const portfolio = await build();</span>
            <span>await portfolio.open();</span>
          </div>
          <div className={styles.screen}><Monitor /></div>
        </div>
        <div className={styles.sky}><SpaceField /></div>
      </div>
      <Link prefetch={false} href="/galaxy/" data-choice="developer" className={styles.developer}>
        <div className={styles.copy}>
          <span><LuAlignLeft aria-hidden /> Recruiter friendly</span>
          <h2><span>The portfolio</span></h2>
          <p>Everything in order, straight down the page. Roles, projects, stack and the resume, where you expect them to be.</p>
          <div><strong>Open</strong> Scroll it like any other site</div>
        </div>
      </Link>
      <Link prefetch={false} href="/studio/" data-choice="editor" className={styles.editor}>
        <div className={styles.copy}>
          <span><LuClapperboard aria-hidden /> The creative one</span>
          <h2><span>The editing suite</span></h2>
          <p>The same work as a sequence in an editor. Scrub the timeline and every section composes itself to that moment, with the audio cut to match.</p>
          <div><strong>Open</strong> Slower to read, more to look at</div>
        </div>
      </Link>
    </main>
  );
}
