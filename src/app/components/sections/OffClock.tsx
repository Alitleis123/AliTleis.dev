"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { LuArrowUpRight, LuPlay } from "react-icons/lu";
import { followerLabel, offClockProfile, offClockFrames, offClockExtras, withBasePath } from "../../data";
import Lightbox, { type LightboxState } from "../Lightbox";
import SectionHeading from "../SectionHeading";

const GALLERY = [offClockProfile, ...offClockFrames, ...offClockExtras];

export default function OffClock() {
  const [lightbox, setLightbox] = useState<LightboxState>(null);

  return (
    <section id="offclock" className="relative mx-auto max-w-6xl px-6 pt-16 md:pt-24">
      <SectionHeading number="04">Video editing</SectionHeading>
      <div className="grid items-center gap-7 md:grid-cols-2 md:gap-12">
        <Link href="/studio/" prefetch={false}
          className="group relative flex aspect-video items-end overflow-hidden rounded-xl bg-black p-5 sm:p-7">
          <Image src={withBasePath("/studio/reflection.webp")} alt="" fill
            sizes="(min-width: 768px) 520px, 90vw" className="object-cover motion-safe:transition-transform motion-safe:duration-700 group-hover:scale-105" />
          <span className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent" />
          <span className="relative flex items-center gap-3 font-medium">
            <span className="grid size-10 place-items-center rounded-full bg-[#ffb465] text-black">
              <LuPlay aria-hidden fill="currentColor" />
            </span>
            Watch the edit <span className="font-mono text-xs text-white/75">00:45</span>
          </span>
        </Link>
        <div>
          <p className="text-base leading-[1.7] text-white/85">
            I edit anime in After Effects and DaVinci Resolve for {followerLabel} followers.
            When I slowed a shot down, my tools blurred drawings that were meant to hold still.
            That&apos;s why I built Upflow2x. It finds those holds before it draws the frames in between.
          </p>
          <div className="mt-5 grid grid-cols-3 gap-2">
            {offClockFrames.map((frame, i) => (
              <button key={frame.id} type="button" aria-label={`Open ${frame.label} full size`}
                className="relative aspect-video overflow-hidden rounded-md border border-white/10 hover:border-[#ffb465]"
                onClick={() => setLightbox({ images: GALLERY, index: i + 1, title: "Video editing" })}>
                <Image src={frame.src} alt={frame.alt} fill sizes="160px" className="object-cover" />
              </button>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 text-sm">
            <a href={offClockProfile.href} target="_blank" rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center gap-2 text-[#ffb465]">
              {offClockProfile.handle} <LuArrowUpRight aria-hidden />
            </a>
            <button type="button" className="min-h-10 text-white/75 hover:text-white"
              onClick={() => setLightbox({ images: GALLERY, index: 0, title: "Video editing" })}>
              View profile screenshot
            </button>
          </div>
        </div>
      </div>
      <Lightbox state={lightbox} onClose={() => setLightbox(null)}
        onIndexChange={(i) => setLightbox((s) => s ? { ...s, index: i } : s)} />
    </section>
  );
}
