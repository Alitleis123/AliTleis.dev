"use client";

import Image from "next/image";
import { useState } from "react";
import { LuChevronDown } from "react-icons/lu";
import { motion } from "framer-motion";
import { timeline, isCurrentEntry, entryDuration } from "../../data";
import { staggerChild, staggerParent } from "../../lib/animations";
import Lightbox, { type LightboxState } from "../Lightbox";
import SectionHeading from "../SectionHeading";

const highlights: Record<string, string> = {
  "mit-ll-2026": "I built the internal AI search used by 4,500+ engineers and cut query latency by 70%.",
  sideband: "I build video tools, browser extensions and the Windows side of a second display app.",
  "tcr-intern-2025": "I built the agent dashboard and automated record syncing, cutting reconciliation time by 30%.",
  "neu-edu": "I alternate coursework with full-time software engineering co-ops.",
  "rdr-intern-2023": "I automated setup for 20+ workstations and wrote a Python inventory tool.",
};

export default function Timeline() {
  const [gallery, setGallery] = useState<LightboxState>(null);

  return (
    <section id="timeline" className="pt-16 sm:pt-20">
      <SectionHeading>Experience &amp; education</SectionHeading>
      <motion.div variants={staggerParent} initial="hidden" whileInView="visible"
        viewport={{ once: true, amount: 0.05 }} className="career">
        {timeline.map((entry) => (
          <motion.article key={entry.id} variants={staggerChild} data-current={isCurrentEntry(entry)}>
            <motion.span aria-hidden className="stem" variants={{ hidden: { scaleY: 0 }, visible: { scaleY: 1, transition: { duration: .7 } } }} />
            <p className="dates">
              {isCurrentEntry(entry) ? entry.range.split(/\s[-\u2013]\s/)[0] + " to present" : entry.range}
            </p>
            <div>
              <div className="flex items-center gap-3.5">
                {entry.icon && <Image src={entry.icon} alt="" width={44} height={44}
                  className="size-10 shrink-0 rounded-lg object-contain sm:size-11" />}
                <div>
                  <h3 className="text-lg font-medium leading-tight tracking-[-.03em] sm:text-[22px]">{entry.title}</h3>
                  <p className="mt-1 text-[13px] text-[#eac7a5] sm:text-[15px]">{entry.subtitle}</p>
                </div>
              </div>
              <p className="mt-3 max-w-[68ch] text-[15px] leading-relaxed text-white/80 sm:text-base">{highlights[entry.id]}</p>
              <details className="group">
                <summary className="inline-flex min-h-10 items-center gap-2 text-sm text-white/65 hover:text-[#ffca90]">
                  {entry.education ? "Coursework" : "Role details"} <span className="sr-only">at {entry.title}</span>
                  <LuChevronDown aria-hidden className="motion-safe:transition-transform group-open:rotate-180" />
                </summary>
                <div className="max-w-[72ch] py-3 text-[15px] leading-[1.65] text-white/75">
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
              </details>
            </div>
          </motion.article>
        ))}
      </motion.div>
      <Lightbox state={gallery} onClose={() => setGallery(null)}
        onIndexChange={(index) => setGallery((g) => g && { ...g, index })} />
    </section>
  );
}
