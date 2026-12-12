"use client";

import Link from "next/link";
import { LuFilm, LuClapperboard } from "react-icons/lu";
import PageLink from "../components/PageLink";
import Wordmark from "../components/Wordmark";
import ViewSwitch from "../components/ViewSwitch";

export function TopBar({ featured = false }: { featured?: boolean }) {
  return (
    <header className="relative z-40 flex shrink-0 flex-wrap items-center justify-between gap-x-2 border-b border-white/10 bg-[#0d0d0e] px-4 sm:px-6">
      <PageLink href="/" aria-label="Ali Tleis, home" className="flex h-14 items-center">
        <Wordmark />
      </PageLink>
      <nav
        aria-label="Studio sequences"
        className="flex items-stretch justify-center gap-6 text-[13px] max-sm:order-last max-sm:w-full sm:h-14"
      >
        {[
          { label: "Featured edit", href: "/studio/", active: featured, Icon: LuFilm },
          { label: "Portfolio reel", href: "/studio/?c=intro", active: !featured, Icon: LuClapperboard },
        ].map(({ label, href, active, Icon }) => (
          <Link
            key={label}
            href={href}
            onNavigate={(event) => { if (active) event.preventDefault(); }}
            prefetch={false}
            aria-current={active ? "page" : undefined}
            className={`flex h-10 items-center gap-2 border-b-2 sm:h-auto ${active ? "border-[#ffb465] text-white" : "border-transparent text-white/65 hover:text-white"}`}
          >
            <Icon aria-hidden className={active ? "text-[#ffb465]" : ""} />
            {label}
          </Link>
        ))}
      </nav>
      <ViewSwitch />
    </header>
  );
}
