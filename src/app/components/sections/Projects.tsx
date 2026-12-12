"use client";

import { useState } from "react";
import { LuArrowUpRight, LuChevronDown, LuImages } from "react-icons/lu";
import { motion } from "framer-motion";
import { featuredProjects, otherWork, type Project } from "../../data";
import ProjectArt from "./ProjectArt";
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
  const [gallery, setGallery] = useState<LightboxState>(null);

  return (
    <motion.section id="projects" className="pt-16 sm:pt-20" variants={fadeUp}
      initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.04 }}>
      <SectionHeading>Selected projects</SectionHeading>
      <div className="grid items-start gap-x-7 gap-y-9 md:grid-cols-2">
        {featuredProjects.map((project) => (
          <motion.article key={project.id} variants={fadeUp} initial="hidden" whileInView="visible"
            viewport={{ once: true, amount: .12 }}>
            {project.gallery ? (
              <button type="button" className="group relative block w-full"
                aria-label={`Open ${project.title} gallery`}
                onClick={() => setGallery({ images: project.gallery!, index: 0, title: project.title })}>
                <ProjectArt id={project.id} />
                <span className="absolute right-3 bottom-3 flex items-center gap-1.5 rounded-full border border-white/10 bg-black/70 px-2.5 py-1.5 text-xs text-white/75 group-hover:text-white">
                  <LuImages aria-hidden /> {project.gallery.length} screenshots
                </span>
              </button>
            ) : <ProjectArt id={project.id} />}
            <h3 className="mt-4 text-2xl font-medium tracking-[-.035em]">{project.title}</h3>
            <p className="mt-1.5 text-[15px] text-white/75 sm:text-base">{summaries[project.id]}</p>
            <Links project={project} />
            <details className="group border-t border-white/10">
              <summary className="flex min-h-11 items-center justify-between gap-2 text-sm text-white/75 hover:text-[#ffca90]">
                <span>How I built it<span className="sr-only">, {project.title}</span></span>
                <LuChevronDown className="shrink-0 transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <div className="pb-5 text-[15px] leading-[1.65] text-white/75">
                <p>{project.desc}</p>
                {project.metrics && (
                  <p className="mt-3 text-sm">{project.metrics.map((m) => m.value + " " + m.label).join(" · ")}</p>
                )}
                <p className="my-4 text-sm leading-relaxed text-[#e7bb8f]">{project.range} · {project.tech?.join(" · ")}</p>
                <ul className="list-disc space-y-4 pl-4 marker:text-white/40">
                  {project.bullets.map((b) => <li key={b}>{b}</li>)}
                </ul>
              </div>
            </details>
          </motion.article>
        ))}
      </div>
      <div className="mt-5 border-y border-white/15 text-sm">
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
