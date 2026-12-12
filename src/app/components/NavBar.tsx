"use client";

import { useEffect, useState } from "react";
import { RESUME_HREF } from "../data";
import Link from "next/link";
import { LuClapperboard } from "react-icons/lu";
import Wordmark from "./Wordmark";
import AmbientAudio from "./AmbientAudio";
import ViewSwitch from "./ViewSwitch";

const NAV_SECTIONS = [
  { id: "about", label: "About" },
  { id: "timeline", label: "Experience" },
  { id: "projects", label: "Projects" },
  { id: "stack", label: "Skills" },
  { id: "offclock", label: "Editing" },
  { id: "resume", label: "Resume" },
  { id: "contact", label: "Contact" },
];

export default function NavBar({
  /** Arrived from the editing suite, so the parts that differ animate in. */
  entering = false,
}: {
  entering?: boolean;
}) {
  const [active, setActive] = useState("about");
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActive(entry.target.id);
        });
      },
      { rootMargin: "-12% 0px -60% 0px" },
    );

    NAV_SECTIONS.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [menuOpen]);

  return (
    <header className="fixed inset-x-0 top-0 z-30 border-b border-white/10 bg-[#0a0a0bee] backdrop-blur-lg">
      <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" aria-label="Ali Tleis, home" className="inline-flex">
          <Wordmark />
        </Link>

        <div
          className={`hidden items-center gap-4 lg:flex xl:gap-6 ${
            entering ? "enter-swap enter-swap-1" : ""
          }`}
        >
          <nav className="flex items-center gap-4 text-sm xl:gap-6">
            {NAV_SECTIONS.map(({ id, label }) => (
              <a
                key={id}
                href={`#${id}`}
                aria-current={active === id ? "location" : undefined}
                className={`whitespace-nowrap transition-colors duration-200 ${
                  active === id
                    ? "text-[#ffb465]"
                    : "text-white/75 hover:text-white"
                }`}
              >
                {label}
              </a>
            ))}
          </nav>

          {/* Opens the palette via a window event rather than lifted state,
              the two components share nothing else. */}
          <button
            type="button"
            onClick={() =>
              window.dispatchEvent(new Event("open-command-palette"))
            }
            aria-label="Ask AI about this site"
            className="ai-pill relative inline-flex items-center gap-2 rounded-full border border-[var(--border-hairline)] px-3.5 py-1.5 text-[12px] text-white/70 transition-colors duration-200 hover:bg-white/[0.03] hover:text-white"
          >
            Ask AI
            <kbd className="rounded border border-[var(--border-hairline)] px-1 font-mono text-[10px] tracking-wider text-[var(--text-faint)]">
              ⌘K
            </kbd>
          </button>

        </div>

        <div className="ml-auto flex items-center justify-end gap-3 lg:ml-0">
          <a href={RESUME_HREF} aria-label="Download resume, PDF" download className="inline-flex h-10 items-center text-sm font-medium text-[#ffb465] sm:hidden">
            Resume
          </a>
          <AmbientAudio />
          <div className="hidden shrink-0 sm:block">
            <ViewSwitch tone="document" />
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3 lg:hidden">
          <button
            type="button"
            className="flex size-10 flex-col items-center justify-center gap-[5px]"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
          >
            <span
              className={`block h-[1.5px] w-5 origin-center bg-white/80 transition-all duration-200 ${menuOpen ? "translate-y-[7px] rotate-45" : ""}`}
            />
            <span
              className={`block h-[1.5px] w-5 bg-white/80 transition-opacity duration-200 ${menuOpen ? "opacity-0" : ""}`}
            />
            <span
              className={`block h-[1.5px] w-5 origin-center bg-white/80 transition-all duration-200 ${menuOpen ? "-translate-y-[7px] -rotate-45" : ""}`}
            />
          </button>
        </div>
      </div>

      {menuOpen ? (
        <div className="max-h-[calc(100dvh-4rem)] overflow-auto lg:hidden">
          <div className="mx-4 mb-4 flex flex-col gap-1 rounded-2xl border border-[var(--border-soft)] bg-[rgba(16,16,18,0.96)] p-3 text-sm backdrop-blur-xl">
            {NAV_SECTIONS.map(({ id, label }) => (
              <a
                key={id}
                href={`#${id}`}
                aria-current={active === id ? "location" : undefined}
                onClick={() => setMenuOpen(false)}
                className={`rounded-xl px-4 py-2.5 transition-colors duration-200 ${
                  active === id
                    ? "bg-white/[0.06] text-white"
                    : "text-white/70 hover:bg-white/[0.04] hover:text-white"
                }`}
              >
                {label}
              </a>
            ))}
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                window.dispatchEvent(new Event("open-command-palette"));
              }}
              className="mt-2 inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border-soft)] px-4 py-2.5 text-sm font-medium text-white/90 transition-colors duration-200 hover:border-white/25 hover:bg-white/[0.04]"
            >
              Ask AI
            </button>

            <a
              href={RESUME_HREF}
              download
              onClick={() => setMenuOpen(false)}
              className="inline-flex items-center justify-center rounded-xl border border-[var(--border-soft)] px-4 py-2.5 text-center text-sm font-medium text-white/90 transition-colors duration-200 hover:border-white/25 hover:bg-white/[0.04]"
            >
              Download Resume
            </a>

            {/* Without this a phone on the reading view has no route back to
                the editing suite, since the switcher above is desktop only. */}
            <Link
              prefetch={false}
              href="/studio"
              onClick={() => setMenuOpen(false)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border-soft)] px-4 py-2.5 text-center sm:hidden text-sm font-medium text-white/90 transition-colors duration-200 hover:border-white/25 hover:bg-white/[0.04]"
            >
              <LuClapperboard aria-hidden />
              Editing suite
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}
