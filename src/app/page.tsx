import { LuCodeXml } from "react-icons/lu";
import Wordmark from "./components/Wordmark";
import PageLink from "./components/PageLink";
import SpaceField from "./components/SpaceField";
import Monitor from "./Monitor";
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
      <PageLink href="/galaxy/" data-choice="developer" className={styles.developer}>
        <div className={styles.sky}><SpaceField /></div>
        <div className={styles.art} aria-hidden>
          <div className={styles.orbits}>
            <span><i /></span><span><i /></span><span><i /></span>
            <div className={styles.planet}><LuCodeXml /></div>
          </div>
        </div>
        <div className={styles.copy}>
          <span>Recruiter friendly</span>
          <h2>Developer</h2>
          <p>Experience, projects, skills and resume</p>
        </div>
      </PageLink>
      <PageLink href="/studio/" data-choice="editor" className={styles.editor}>
        <div className={styles.art} aria-hidden><Monitor /></div>
        <div className={styles.copy}>
          <span>Editing suite</span>
          <h2><em>Editor</em></h2>
          <p>Featured edit and interactive portfolio reel</p>
        </div>
      </PageLink>
    </main>
  );
}
