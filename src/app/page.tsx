import Image from "next/image";
import Link from "next/link";
import { LuArrowRight, LuArrowUpRight, LuClapperboard, LuCodeXml, LuPlay } from "react-icons/lu";
import Wordmark from "./components/Wordmark";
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
          <a href={RESUME_HREF} target="_blank" rel="noopener noreferrer">
            Resume <LuArrowUpRight aria-hidden />
          </a>
          <a href={`mailto:${socials.email}`}>
            Get in touch <LuArrowUpRight aria-hidden />
          </a>
        </nav>
      </header>

      <Link href="/galaxy" className={styles.half} prefetch={false}>
        <Image src={withBasePath("/choose/eclipse.webp")} alt="" fill priority
          sizes="(min-width: 761px) 50vw, 100vw" className={styles.moon} />
        <div className={styles.copy}>
          <span className={styles.category}><LuCodeXml aria-hidden /> Recruiter view</span>
          <h2>Developer</h2>
          <p>Software projects, experience and skills.</p>
          <span className={styles.action}>View portfolio <LuArrowRight aria-hidden /></span>
        </div>
      </Link>

      <Link href="/studio" className={styles.half} prefetch={false}>
        <Image src={withBasePath("/studio/reflection.webp")} alt="" fill priority
          sizes="(min-width: 761px) 50vw, 100vw" className={styles.eye} />
        <div className={styles.copy}>
          <span className={styles.category}><LuClapperboard aria-hidden /> Editing suite</span>
          <h2><em>Editor</em></h2>
          <p>Watch my edit and reveal the original shots.</p>
          <span className={styles.action}><LuPlay aria-hidden fill="currentColor" /> Open studio</span>
        </div>
      </Link>

      <div className={styles.seam} aria-hidden>
        <svg width="32" height="38" viewBox="0 0 32 38" fill="currentColor">
          <path d="M16 0C17.4 15 19 17 32 19 19 21 17.4 23 16 38 14.6 23 13 21 0 19 13 17 14.6 15 16 0Z" />
        </svg>
      </div>
    </main>
  );
}
