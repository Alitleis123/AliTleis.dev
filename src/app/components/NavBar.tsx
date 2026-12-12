"use client";

import { LuSearch } from "react-icons/lu";
import AmbientAudio from "./AmbientAudio";
import PageLink from "./PageLink";
import ViewSwitch from "./ViewSwitch";
import Wordmark from "./Wordmark";
import { OPEN_EVENT } from "./CommandPalette";

export default function NavBar() {
  return (
    <header className="fixed inset-x-0 top-0 z-30 border-b border-white/8 bg-[#0a0a0bee] backdrop-blur-lg">
      <div className="mx-auto flex h-16 max-w-[1680px] items-center justify-between gap-1 px-3 sm:grid sm:grid-cols-[1fr_minmax(15rem,2fr)_1fr] sm:gap-5 sm:px-[4vw]">
        <PageLink href="/" aria-label="Ali Tleis, home" className="inline-flex w-fit">
          <Wordmark />
        </PageLink>
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label="Search sections or ask AI"
          onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}
          className="group mx-auto flex h-10 min-w-0 items-center justify-center gap-1.5 rounded-full border border-white/10 bg-white/[.04] px-2 text-[13px] text-white/70 hover:border-[#ffbe7d]/55 hover:bg-white/[.07] hover:text-white sm:w-full sm:max-w-[480px] sm:justify-start sm:gap-3 sm:px-4 sm:text-sm"
        >
          <LuSearch aria-hidden className="shrink-0 text-base text-[#f2c089] motion-safe:transition-transform group-hover:scale-110" />
          <span className="hidden truncate sm:inline">Find a section or ask AI about Ali</span>
          <span className="whitespace-nowrap max-[355px]:hidden sm:hidden">Search</span>
          <kbd className="ml-auto hidden shrink-0 font-mono text-xs text-white/55 md:inline">⌘ K</kbd>
        </button>
        <div className="flex items-center justify-end gap-0 sm:gap-3">
          <AmbientAudio />
          <ViewSwitch tone="document" />
        </div>
      </div>
    </header>
  );
}
