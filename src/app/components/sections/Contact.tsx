import { aboutLanguages, LOCATION, RESUME_HREF, socials } from "../../data";

export default function Contact() {
  return (
    <section id="contact" className="pt-16 pb-6 sm:pt-20">
      <h2 className="serif text-[clamp(4rem,9vw,7.5rem)] leading-[.9]">Say hi</h2>
      <a href={`mailto:${socials.email}`}
        className="mt-6 inline-block py-1.5 text-[clamp(1.2rem,2.6vw,2.2rem)] font-medium tracking-[-.02em] text-[#ffc36b] underline decoration-2 underline-offset-8 wrap-anywhere hover:text-white">
        {socials.email}
      </a>
      <div className="mt-3 flex flex-wrap gap-x-6 text-base">
        {[["GitHub", socials.github], ["LinkedIn", socials.linkedin], ["TikTok", socials.tiktok], ["Resume", RESUME_HREF]].map(([name, href]) => (
          <a key={name} href={href} target="_blank" rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center underline decoration-white/40 underline-offset-[6px] hover:text-[#ffc36b]">{name}</a>
        ))}
      </div>
      <p className="mt-4 text-sm text-white/75">{LOCATION} · {aboutLanguages.map((l) => l.name).join(" & ")}</p>
    </section>
  );
}
