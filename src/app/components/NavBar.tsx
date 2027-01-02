"use client";

import { LuPlay, LuSparkles } from "react-icons/lu";
import Link from "next/link";
import Wordmark from "./Wordmark";
import { OPEN_EVENT } from "./CommandPalette";

export default function NavBar() {
  return (
    <header className="topbar fixed inset-x-0 top-0 z-30">
      <div className="mx-auto flex h-16 items-center justify-between gap-1 px-5 sm:grid sm:grid-cols-[1fr_minmax(15rem,2fr)_1fr] sm:gap-5 sm:px-[clamp(20px,3.6vw,64px)]">
        <Link href="/" aria-label="Ali Tleis, home" className="inline-flex w-fit">
          <Wordmark />
        </Link>
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label="AI Search, find a section or ask about Ali"
          onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}
          className="ai-trigger group mx-auto flex h-10 min-w-0 items-center gap-1.5 rounded-full px-3 text-[13px] sm:w-full sm:max-w-[460px] sm:gap-3 sm:px-4 sm:text-sm"
        >
          <LuSparkles aria-hidden className="shrink-0 text-base text-[#f2a93b] max-[350px]:hidden" />
          <span className="shrink-0 font-medium text-[#ffd9a0]">AI Search</span>
          <span className="hidden truncate border-l border-white/20 pl-3 text-white/65 lg:inline">Ask about Ali or jump to a section</span>
          <kbd className="ml-auto hidden shrink-0 font-mono text-xs text-white/60 sm:inline">⌘ K</kbd>
        </button>
        <div className="flex justify-end">
          <Link href="/" className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap text-[15px] font-medium text-[#ffc36b] hover:text-white">
            <LuPlay aria-hidden className="fill-current" /> Play the reel
          </Link>
        </div>
      </div>
    </header>
  );
}
