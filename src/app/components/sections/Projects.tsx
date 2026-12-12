"use client";

import { useState } from "react";
import { LuArrowUpRight, LuChevronDown, LuImages } from "react-icons/lu";
import { motion } from "framer-motion";
import { featuredProjects, otherWork, type Project } from "../../data";
import { COVER_MAP } from "../../lib/projectCovers";
import { fadeUp } from "../../lib/animations";
import SectionHeading from "../SectionHeading";
import Lightbox, { type LightboxState } from "../Lightbox";

const summaries: Record<string, string> = {
  upflow2x: "Animation upscaling for DaVinci Resolve",
  "eternal-monitor": "An iPad as a second Windows display",
  "eternal-summary": "Article summaries and Q&A in Chrome",
  "exerly-fitness": "Nutrition, workouts and sleep on iOS and web",
};

function Links({ project }: { project: Project }) {
  return (
    <div className="flex flex-wrap items-center gap-x-5">
      {[["Website", project.demo], ["Web Store", project.store], ["GitHub", project.repo]].map(([name, href]) =>
        href && <a key={href} href={href} target="_blank" rel="noopener noreferrer"
          aria-label={`${project.title} ${name}`}
          className="inline-flex min-h-10 items-center gap-1 text-sm text-[#ffca90] hover:text-white">
          {name} <LuArrowUpRight aria-hidden />
        </a>,
      )}
    </div>
  );
}

export default function Projects() {
  const [project, select] = useState(featuredProjects[0]);
  const [gallery, setGallery] = useState<LightboxState>(null);
  const Cover = COVER_MAP[project.coverKey!];

  return (
    <motion.section id="projects" className="pt-16 sm:pt-20" variants={fadeUp}
      initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.04 }}>
      <SectionHeading>Selected projects</SectionHeading>
      <div className="grid items-start gap-6 md:grid-cols-[.92fr_1.08fr] md:gap-12">
        <div className="grid grid-cols-2 gap-1 md:grid-cols-1">
          {featuredProjects.map((item) => (
            <button type="button" key={item.id} onClick={() => select(item)} aria-pressed={project === item}
              className="group relative rounded-lg py-3 text-[14px] tracking-[-.02em] text-white/70 hover:text-white aria-pressed:bg-white/[.065] aria-pressed:text-white min-[375px]:text-base md:px-5 md:py-4 md:text-left md:text-lg">
              <span className="font-medium">{item.title}</span>
              <span className="mt-1 hidden text-sm text-white/60 md:block">{summaries[item.id]}</span>
              <span aria-hidden className="absolute inset-x-5 bottom-0 h-0.5 origin-left scale-x-0 rounded-full bg-[#ffbf82] transition-transform duration-300 group-aria-pressed:scale-x-100 md:inset-y-4 md:left-0 md:h-auto md:w-0.5" />
            </button>
          ))}
        </div>
        <div key={project.id} className="project-preview min-w-0" aria-live="polite">
          {project.gallery ? (
            <button className="group relative block aspect-video w-full overflow-hidden rounded-xl" type="button"
              aria-label={`Open ${project.title} gallery`}
              onClick={() => setGallery({ images: project.gallery!, index: 0, title: project.title })}>
              <div className="absolute inset-0 motion-safe:transition-transform motion-safe:duration-500 group-hover:scale-[1.025]"><Cover /></div>
              <span className="absolute right-3 bottom-3 flex items-center gap-1.5 rounded-md bg-black/80 px-2.5 py-1.5 text-xs">
                <LuImages aria-hidden /> {project.gallery.length} screenshots
              </span>
            </button>
          ) : <div className="relative aspect-video overflow-hidden rounded-xl"><Cover /></div>}
          <p className="mt-4 text-[15px] leading-relaxed text-white/80">{project.desc}</p>
          {project.metrics && (
            <p className="mt-3 text-sm text-white/65">{project.metrics.map((m) => m.value + " " + m.label).join(" · ")}</p>
          )}
          <Links project={project} />
        </div>
      </div>

      <div className="mt-5 divide-y divide-white/10 border-y border-white/10 text-sm">
        <details key={project.id} className="group">
          <summary className="flex items-center justify-between gap-2 py-4 hover:text-[#ffca90]">
            How I built {project.title}
            <LuChevronDown className="shrink-0 transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <div className="max-w-[76ch] pb-7 text-[15px] leading-[1.7] text-white/75">
            <p className="mb-5 text-sm text-[#e7bb8f]">{project.range} · {project.tech?.join(" · ")}</p>
            <ul className="list-disc space-y-4 pl-4 marker:text-white/40">
              {project.bullets.map((b) => <li key={b}>{b}</li>)}
            </ul>
          </div>
        </details>
        <details className="group">
          <summary className="flex items-center justify-between py-4 hover:text-[#ffca90]">
            {otherWork.length} more projects
            <LuChevronDown className="transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <div className="grid gap-x-10 gap-y-6 pt-3 pb-6 sm:grid-cols-2">
            {otherWork.map((p) => (
              <article key={p.id}>
                <h3 className="mb-1 text-base font-medium">{p.title}</h3>
                <p className="leading-relaxed text-white/65">{p.desc}</p>
                <Links project={p} />
              </article>
            ))}
          </div>
        </details>
      </div>
      <Lightbox state={gallery} onClose={() => setGallery(null)}
        onIndexChange={(index) => setGallery((g) => g && { ...g, index })} />
    </motion.section>
  );
}
