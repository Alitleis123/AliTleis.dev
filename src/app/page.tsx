import Image from "next/image";
import { LuArrowUpRight } from "react-icons/lu";
import Wordmark from "./components/Wordmark";
import PageLink from "./components/PageLink";
import Monitor from "./Monitor";
import { RESUME_HREF, SITE_URL, socials, withBasePath } from "./data";
import styles from "./choose.module.css";

export const metadata = {
  alternates: { canonical: `${SITE_URL}/` },
};

export default function Choose() {
  return (
    <main className={styles.room}>
      <header className={styles.header}>
        <h1><Wordmark /></h1>
        <nav aria-label="Quick links">
          <a href={RESUME_HREF} target="_blank" rel="noopener noreferrer">
            Resume <LuArrowUpRight aria-hidden />
          </a>
          <a href={`mailto:${socials.email}`}>Get in touch <LuArrowUpRight aria-hidden /></a>
        </nav>
      </header>

      {[
        { href: "/galaxy/", label: "Developer", detail: "Experience, projects and skills" },
        { href: "/studio/", label: "Editor", detail: "Featured edit and portfolio reel" },
      ].map(({ href, label, detail }, index) => (
        <div className={styles.side} key={href}>
          <div className={styles.desk}>
            <Image src={withBasePath("/choose/desk.webp")} alt="" priority fill sizes="100vw" />
            {index === 1 && <Monitor />}
          </div>
          <PageLink href={href} className={styles.choice}>
            <div className={styles.copy}>
              <h2>{index ? <em>{label}</em> : label}
                <span><LuArrowUpRight aria-hidden /></span>
              </h2>
              <p>{detail}</p>
            </div>
          </PageLink>
        </div>
      ))}
    </main>
  );
}
