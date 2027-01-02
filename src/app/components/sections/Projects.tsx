"use client";

import Image from "next/image";
import { useState } from "react";
import { LuArrowUpRight, LuChevronDown, LuFolderOpen, LuImages, LuPlus } from "react-icons/lu";
import { motion } from "framer-motion";
import { featuredProjects, otherWork, type Project } from "../../data";
import { fadeUp } from "../../lib/animations";
import Disclosure from "../Disclosure";
import SectionHeading from "../SectionHeading";
import Lightbox, { type LightboxState } from "../Lightbox";

const summaries: Record<string, string> = {
  upflow2x: "Animation upscaling for DaVinci Resolve",
  "eternal-monitor": "An iPad as a second Windows display",
  "eternal-summary": "Article summaries and Q&A in Chrome",
  clawtrate: "A desktop app for managing AI agents",
};

function Links({ project }: { project: Project }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4">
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

function ProjectActions({ project }: { project: Project }) {
  return (
    <Disclosure
      className="build-toggle flex min-h-10 items-center gap-2 rounded-full border border-white/15 px-3.5 text-sm text-white/85 hover:border-[#ffbc74]/70 hover:text-[#ffca90]"
      links={<Links project={project} />}
      label={<>How I built it<span className="sr-only"> for {project.title}</span><LuChevronDown aria-hidden /></>}>
      <div className="mt-4 border-t border-white/10 pt-5 text-[15px] leading-[1.65] text-white/75">
        {project.gallery && <p>{project.desc}</p>}
        {project.metrics && (
          <p className="mt-3 text-sm">{project.metrics.map((m) => m.value + " " + m.label).join(" · ")}</p>
        )}
        <p className="my-4 text-sm leading-relaxed text-[#e7bb8f]">{project.range} · {project.tech?.join(" · ")}</p>
        {project.bullets.length > 0 && <ul className="list-disc space-y-4 pl-4 marker:text-white/40">
          {project.bullets.map((b) => <li key={b}>{b}</li>)}
        </ul>}
      </div>
    </Disclosure>
  );
}

export default function Projects() {
  const [gallery, setGallery] = useState<LightboxState>(null);

  return (
    <section id="projects" className="pt-16 sm:pt-20">
      <SectionHeading>Selected projects</SectionHeading>
      <div className="grid items-start gap-x-9 gap-y-14 md:grid-cols-2">
        {featuredProjects.map((project) => (
          <motion.article key={project.id} variants={fadeUp} initial="hidden" whileInView="visible"
            viewport={{ once: true, amount: .12 }}>
            {project.gallery && (
              <button type="button" className="group relative block aspect-video w-full overflow-hidden rounded-xl border border-white/15 bg-[#0b0c0d] hover:border-[#ffbc74]/80"
                aria-label={`Open ${project.title} gallery`}
                onClick={() => setGallery({ images: project.gallery!, index: 0, title: project.title })}>
                <Image src={project.gallery[0].src} alt={project.gallery[0].alt} fill
                  sizes="(min-width: 1100px) 510px, (min-width: 768px) 46vw, 90vw"
                  className="object-contain motion-safe:transition-transform motion-safe:duration-500 group-hover:scale-[1.035]" />
                <span className="absolute right-3 bottom-3 flex items-center gap-1.5 rounded-full border border-white/10 bg-black/85 px-3 py-2 text-xs text-white group-hover:bg-[#ffbc74] group-hover:text-black">
                  <LuImages aria-hidden /> {project.gallery.length} screenshots
                </span>
              </button>
            )}
            <h3 className="mt-4 text-2xl font-medium tracking-[-.035em]">{project.title}</h3>
            <p className="mt-1.5 text-[15px] text-white/75 sm:text-base">{summaries[project.id]}</p>
            <ProjectActions project={project} />
          </motion.article>
        ))}
      </div>
      <div className="other-projects mt-12 overflow-hidden rounded-xl border border-white/15 bg-white/[.035]">
        <Disclosure
          className="flex w-full items-center gap-3 px-5 py-5 text-xl font-medium tracking-[-.025em] hover:bg-white/5 sm:px-7"
          label={<>
            <LuFolderOpen aria-hidden className="text-[#ffbc74]" /> Other Projects
            <LuPlus aria-hidden className="ml-auto text-2xl" />
          </>}>
          <div className="divide-y divide-white/10 border-t border-white/10 px-5 sm:px-7">
            {otherWork.map((p) => (
              <article key={p.id} className="grid items-start gap-x-10 gap-y-2 py-6 sm:grid-cols-[29%_1fr]">
                <h3 className="text-lg font-medium leading-snug tracking-tight sm:text-xl">{p.title}</h3>
                <div>
                  <p className="max-w-[68ch] text-[15px] leading-relaxed text-white/80 sm:text-base">{p.desc}</p>
                  {p.bullets.length ? <ProjectActions project={p} /> : <Links project={p} />}
                </div>
              </article>
            ))}
          </div>
        </Disclosure>
      </div>
      <Lightbox state={gallery} onClose={() => setGallery(null)}
        onIndexChange={(index) => setGallery((g) => g && { ...g, index })} />
    </section>
  );
}
