"use client";

import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import { staggerChild, staggerParent } from "../../lib/animations";
import { useState } from "react";
import { LuArrowUpRight } from "react-icons/lu";
import { followerLabel, offClockProfile, offClockFrames, offClockExtras, withBasePath } from "../../data";
import Lightbox, { type LightboxState } from "../Lightbox";
import SectionHeading from "../SectionHeading";

const GALLERY = [offClockProfile, ...offClockFrames, ...offClockExtras];

export default function OffClock() {
  const [lightbox, setLightbox] = useState<LightboxState>(null);

  return (
    <section id="offclock" className="relative pt-16 sm:pt-20">
      <SectionHeading>Off the clock</SectionHeading>
      <div className="grid items-center gap-7 md:grid-cols-2 md:gap-12">
        <Link href="/#edits" className="group block">
          <div className="relative aspect-video overflow-hidden rounded-lg border border-white/15">
            <Image src={withBasePath("/reel/still/edits.webp")} alt="My TikTok profile on an iPhone standing in dark water, with raindrops hanging round it"
              fill sizes="(min-width: 768px) 480px, 90vw"
              className="object-cover motion-safe:transition-transform motion-safe:duration-700 group-hover:scale-105" />
          </div>
          <span className="mt-3 flex items-center gap-1.5 text-sm font-medium text-[#ffc36b] group-hover:text-white">
            See it in the reel <LuArrowUpRight aria-hidden className="transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
        <div>
          <div className="mb-4 flex items-center gap-4">
            <button type="button" className="relative size-16 shrink-0 overflow-hidden rounded-full ring-1 ring-white/25 hover:ring-[#f2a93b]"
              aria-label="View TikTok profile screenshot"
              onClick={() => setLightbox({ images: GALLERY, index: 0, title: "TikTok profile" })}>
              <Image src={offClockProfile.src} width={1260} height={2168} alt=""
                className="absolute top-[-52%] left-[-408%] w-[546%] max-w-none" />
            </button>
            <div>
              <a href={offClockProfile.href} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-lg font-medium hover:text-[#ffc36b]">
                {offClockProfile.handle} <LuArrowUpRight aria-hidden className="text-base text-[#ffc36b]" />
              </a>
              <p className="text-sm text-white/65">{followerLabel} followers on TikTok</p>
            </div>
          </div>
          <p className="text-base leading-[1.7] text-white/85">
            For fun, I cut anime clips to music in After Effects and DaVinci Resolve.
            The reel on the home page opens two of them. You can also take one apart
            in <Link href="/studio/" className="text-[#ffc36b] underline underline-offset-4 hover:text-white">the editor I built</Link>.
          </p>
          <motion.div className="mt-5 grid grid-cols-3 gap-2" variants={staggerParent}
            initial="hidden" whileInView="visible" viewport={{ once: true, amount: .2 }}>
            {offClockFrames.map((frame, i) => (
              <motion.button variants={staggerChild} key={frame.id} type="button" aria-label={`Open ${frame.label} full size`}
                className="relative aspect-video overflow-hidden rounded-md border border-white/10 hover:border-[#f2a93b]"
                onClick={() => setLightbox({ images: GALLERY, index: i + 1, title: "Video editing" })}>
                <Image src={frame.src} alt={frame.alt} fill sizes="160px" className="object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:hover:scale-110" />
              </motion.button>
            ))}
          </motion.div>
        </div>
      </div>
      <Lightbox state={lightbox} onClose={() => setLightbox(null)}
        onIndexChange={(i) => setLightbox((s) => s ? { ...s, index: i } : s)} />
    </section>
  );
}
