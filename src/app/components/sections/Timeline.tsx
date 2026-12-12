"use client";

import Image from "next/image";
import { useState } from "react";
import { LuPlus } from "react-icons/lu";
import { motion } from "framer-motion";
import { timeline, isCurrentEntry, entryDuration } from "../../data";
import { staggerChild, staggerParent } from "../../lib/animations";
import Lightbox, { type LightboxState } from "../Lightbox";
import SectionHeading from "../SectionHeading";

export default function Timeline() {
  const [gallery, setGallery] = useState<LightboxState>(null);

  return (
    <section id="timeline" className="pt-16 sm:pt-20">
      <SectionHeading>Experience &amp; education</SectionHeading>
      <motion.div variants={staggerParent} initial="hidden" whileInView="visible"
        viewport={{ once: true, amount: 0.05 }} className="divide-y divide-white/10 border-y border-white/10">
        {timeline.map((entry) => (
          <motion.details key={entry.id} name="experience" variants={staggerChild} className="group">
            <summary className="flex items-center gap-3 py-5 sm:gap-5 sm:py-[1.375rem]">
              {entry.icon && (
                <Image src={entry.icon} alt="" width={44} height={44}
                  className="size-9 shrink-0 rounded-lg object-contain sm:size-11" />
              )}
              <span className="flex flex-1 flex-col gap-0.5 sm:grid sm:grid-cols-[1fr_auto] sm:gap-x-5">
                <span className="text-base font-medium tracking-[-.02em] group-hover:text-[#ffca90] sm:text-lg">{entry.title}</span>
                <span className="text-[13px] text-white/65 sm:col-start-1 sm:text-[15px]">{entry.subtitle}</span>
                <span className="mt-1 text-xs text-white/60 tabular-nums sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:my-auto sm:text-sm">
                  {isCurrentEntry(entry) ? entry.range.split(/\s[-\u2013]\s/)[0] + " to present" : entry.range}
                </span>
              </span>
              <LuPlus aria-hidden className="shrink-0 text-lg text-white/55 transition-transform duration-300 group-open:rotate-45 group-hover:text-[#ffca90]" />
            </summary>

            <div className="max-w-[77ch] pb-7 text-[15px] leading-[1.65] text-white/75 sm:ml-16">
              <p className="mb-4 text-sm text-[#e7bb8f]">
                {[entry.meta, !entry.education && !isCurrentEntry(entry) && entryDuration(entry), isCurrentEntry(entry) && entry.endKey && entry.range,
                  entry.education && "Expected " + entry.education.stats.find((s) => s.label === "Expected")?.value, entry.note].filter(Boolean).join(" · ")}
              </p>
              <ul className="list-disc space-y-3 pl-4 marker:text-white/40">
                {entry.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}
              </ul>
              <p className="mt-5 text-sm leading-relaxed text-white/60">
                {(entry.education?.coursework ?? entry.tech)?.join(" · ")}
              </p>
              {entry.images && (
                <div className="mt-5 flex gap-3">
                  {entry.images.map((image, index) => (
                    <button type="button" key={image.src} className="relative aspect-video w-1/3 max-w-40 overflow-hidden rounded-md"
                      onClick={() => setGallery({ images: entry.images!, index, title: entry.title })}>
                      <Image {...image} alt={image.alt} fill sizes="160px" className="object-cover transition-transform hover:scale-105" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </motion.details>
        ))}
      </motion.div>
      <Lightbox state={gallery} onClose={() => setGallery(null)}
        onIndexChange={(index) => setGallery((g) => g && { ...g, index })} />
    </section>
  );
}
