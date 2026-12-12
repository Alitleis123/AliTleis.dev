"use client";

import Link from "next/link";
import { LuFilm, LuPanelsTopLeft } from "react-icons/lu";
import PageLink from "../components/PageLink";
import Wordmark from "../components/Wordmark";
import ViewSwitch from "../components/ViewSwitch";
import {
  AUDIO_LABEL,
  COMPS,
  FPS,
  STARTS,
  TOTAL,
  clipLength,
  compAt,
  timecode,
} from "./comps";

/**
 * The project panel. A list of comps, which is how an editor opens one.
 *
 * Rows carry a poster frame rather than a drawn icon. Seven 47px rows left
 * roughly 370px of empty panel underneath them, which read as a layout bug
 * rather than as breathing room, and a 24x18 outlined square with a dot in it
 * was standing in for artwork that already exists on disk.
 */
export function ProjectPanel({
  time,
  onSeek,
}: {
  time: number;
  onSeek: (t: number) => void;
}) {
  const active = compAt(time);

  /*
   * From md rather than lg, and narrower until lg.
   *
   * The comp list is the only place the sections are named, sized and
   * reachable in one go. Gated at lg it vanished for every laptop window
   * narrower than 1024, which is most of them once a browser is not
   * maximised, and the route it left behind had no list of its own: the
   * clips carry names but the short ones truncate to a letter, and nothing
   * else states a duration.
   *
   * 180px between md and lg. The full 216 takes a quarter of a 768px window,
   * and the rows still read at 180 because the poster frame is fixed width
   * and only the label column gives anything up.
   */
  return (
    <aside className="st-boot-panel hidden w-[180px] shrink-0 flex-col border-r border-[var(--st-line)] bg-[var(--st-panel)] md:flex lg:w-[216px]">
      <div className="flex shrink-0 items-center gap-2 border-b border-[var(--st-line)] bg-[var(--st-panel-hi)] px-3 py-2">
        <span className="st-label">Project</span>
        <span className="st-tc ml-auto text-[var(--st-faint)]">
          {COMPS.length}
        </span>
      </div>

      {/* The separators carry on past the last item.
          Seven rows in a panel this tall leave roughly 250px underneath them,
          and a hard stop followed by flat grey read as a broken layout. A bin
          in list view keeps ruling the empty rows, so the rhythm continues and
          the space stops looking like a mistake. */}
      <div
        className="min-h-0 flex-1 overflow-y-auto"
        style={{
          backgroundImage:
            "repeating-linear-gradient(to bottom, transparent 0 55.25px, var(--st-line) 55.25px 56.25px)",
        }}
      >
        {COMPS.map((c, i) => {
          const on = i === active;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onSeek(STARTS[i] + 0.01)}
              className={`relative flex w-full items-center gap-2.5 border-b border-[var(--st-line)] px-3 py-2.5 text-left transition-colors duration-150 ${
                on ? "bg-[var(--st-sel)]" : "hover:bg-[var(--st-hover)]"
              }`}
            >
              {/* Selected marker, full-bleed on the leading edge the way a
                  highlighted row is flagged in a real bin. */}
              <span
                aria-hidden
                className="absolute inset-y-0 left-0 w-[2px]"
                style={{ background: on ? "var(--st-accent)" : "transparent" }}
              />

              {/* Poster frame, taken from the clip's own filmstrip. 400% wide
                  isolates frame one of the four the strip holds. */}
              <span
                aria-hidden
                className="h-[26px] w-[44px] shrink-0 rounded-[2px] border"
                style={{
                  borderColor: on
                    ? "var(--st-sel-line)"
                    : "var(--st-line-strong)",
                  backgroundImage: `url(${c.thumb})`,
                  backgroundSize: "400% 100%",
                  backgroundPosition: "0 0",
                  filter: on ? "none" : "saturate(0.45) brightness(0.8)",
                }}
              />

              <span className="min-w-0 flex-1">
                <span
                  className={`block truncate text-[12.5px] tracking-[-0.01em] ${
                    on ? "text-[var(--st-text)]" : "text-[var(--st-dim)]"
                  }`}
                >
                  {c.name}
                </span>
                <span className="st-tc block text-[10px] text-[var(--st-faint)]">
                  {clipLength(c.duration)}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Project info. A real bin puts the sequence's settings at the bottom,
          and it is the honest way to fill the space the list does not use.

          The second link out to the written page used to live here. Two
          controls that looked nothing alike, in opposite corners, both going
          to the same place and neither saying so plainly, is worse than one.
          It is in the top bar only now. */}
      <div className="shrink-0 border-t border-[var(--st-line)] bg-[var(--st-panel-hi)] px-3 py-2.5">
        {[
          ["Duration", timecode(TOTAL)],
          ["Frame rate", `${FPS} fps`],
          ["Tracks", "V1 · A1"],
        ].map(([k, v]) => (
          <div key={k} className="flex items-baseline gap-2 py-[3px]">
            <span className="st-label shrink-0">{k}</span>
            <span className="st-tc ml-auto text-[10px] text-[var(--st-dim)]">
              {v}
            </span>
          </div>
        ))}

        {/* What A1 is playing, spelled out here as well as on the clip. The
            panel is the one place a screen reader reaches it: the lane sits
            inside the timeline's slider, whose own label is what gets read.

            Stacked rather than set in a key and value row like the three
            above. Those are all short and fixed. A title and an artist runs
            to four lines against a 180px panel, and wrapping it right
            aligned leaves a ragged left edge that reads as a broken row
            rather than as one value. Given its own line it has the full
            width and stays a single block of text.

            The nowrap override is needed because st-tc sets it from outside
            a layer, which beats the utility. */}
        <div className="pt-[5px]">
          <span className="st-label block">Music</span>
          <span className="st-tc mt-1 block whitespace-normal! break-words text-[10px] leading-[1.5] text-[var(--st-dim)]">
            {AUDIO_LABEL}
          </span>
        </div>
      </div>
    </aside>
  );
}

export function TopBar({ featured = false, entering = false }: {
  featured?: boolean;
  entering?: boolean;
}) {
  return (
    <header className="relative z-40 flex shrink-0 flex-wrap items-center justify-between gap-x-2 border-b border-white/10 bg-[#0d0d0e] px-4 sm:px-6">
      <PageLink href="/" aria-label="Ali Tleis, home" className="flex h-14 items-center">
        <Wordmark />
      </PageLink>
      <nav
        aria-label="Studio sequences"
        className={`flex items-stretch justify-center gap-6 text-[13px] max-sm:order-last max-sm:w-full sm:h-14 ${entering ? "enter-swap enter-swap-1" : ""}`}
      >
        {[
          { label: "Featured edit", href: "/studio/", active: featured, Icon: LuFilm },
          { label: "Portfolio reel", href: "/studio/?c=intro", active: !featured, Icon: LuPanelsTopLeft },
        ].map(({ label, href, active, Icon }) => (
          <Link
            key={label}
            href={href}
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
