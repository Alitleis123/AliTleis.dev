"use client";

import { LuSparkles } from "react-icons/lu";
import Link from "next/link";
import ViewSwitch from "./ViewSwitch";
import Wordmark from "./Wordmark";
import { OPEN_EVENT } from "./CommandPalette";

export default function NavBar() {
  return (
    <header className="fixed inset-x-0 top-0 z-30 border-b border-white/8 bg-[#0a0a0bee] backdrop-blur-lg">
      <div className="mx-auto flex h-16 max-w-[1680px] items-center justify-between gap-1 px-3 sm:grid sm:grid-cols-[1fr_minmax(15rem,2fr)_1fr] sm:gap-5 sm:px-[4vw]">
        <Link prefetch={false} href="/" aria-label="Ali Tleis, home" className="inline-flex w-fit">
          <Wordmark />
        </Link>
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label="AI Search, find a section or ask about Ali"
          onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}
          className="ai-trigger group mx-auto flex h-10 min-w-0 items-center gap-1.5 rounded-full px-3 text-[13px] sm:w-full sm:max-w-[460px] sm:gap-3 sm:px-4 sm:text-sm"
        >
          <LuSparkles aria-hidden className="shrink-0 text-base text-[#ffcb88] max-[350px]:hidden" />
          <span className="shrink-0 font-medium text-[#ffdfaf]">AI Search</span>
          <span className="hidden truncate border-l border-white/20 pl-3 text-white/65 lg:inline">Ask about Ali or jump to a section</span>
          <kbd className="ml-auto hidden shrink-0 font-mono text-xs text-white/60 sm:inline">⌘ K</kbd>
        </button>
        <div className="flex justify-end">
          <ViewSwitch tone="document" />
        </div>
      </div>
    </header>
  );
}
