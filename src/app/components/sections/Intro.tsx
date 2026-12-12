import Image from "next/image";
import { FaGithub, FaLinkedin } from "react-icons/fa";
import { LuArrowUpRight, LuCodeXml, LuGraduationCap, LuLanguages, LuMail, LuShieldCheck } from "react-icons/lu";
import {
  aboutClearance, aboutLanguages, LOCATION, RESUME_HREF, socials, withBasePath,
} from "../../data";

export default function Intro() {
  return (
    <section id="about" className="relative mx-auto max-w-6xl px-6 pt-9 sm:pt-16 lg:pt-20">
      <div className="grid items-center gap-6 sm:grid-cols-[1.35fr_1fr] md:gap-10">
        <div className="relative z-10">
          <div className="flex items-center gap-3 font-mono text-xs uppercase tracking-[0.12em] text-[#ffb465] sm:text-[13px]">
            <LuCodeXml aria-hidden className="text-xl" />
            Software developer
          </div>
          <h1 className="mt-3 -ml-[.045em] text-[clamp(3rem,12vw,6rem)] leading-none font-[550] tracking-[-.05em] sm:text-[clamp(4rem,8.2vw,7rem)]">
            Ali Tleis<span className="text-[#ffb465]">.</span>
          </h1>
          <p className="mt-5 max-w-[48ch] text-[17px] leading-[1.6] tracking-[-.012em] text-white/85 md:text-[19px]">
            I built the internal AI search at <strong className="font-semibold text-white">MIT Lincoln Laboratory</strong> during my co-op.
            I&apos;m also a founding engineer at <strong className="font-semibold text-white">Sideband</strong>, where I build video tools and an app that turns an iPad into a second monitor.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-x-2 gap-y-3 text-sm font-medium min-[370px]:gap-x-5 md:gap-x-6">
            <a href={RESUME_HREF} target="_blank" rel="noopener noreferrer"
              className="inline-flex h-12 items-center gap-3 rounded-full bg-[#ffb465] px-3.5 min-[370px]:px-5 text-black hover:bg-[#ffcc93]">
              View resume <LuArrowUpRight aria-hidden className="text-lg" />
            </a>
            {[
              { name: "GitHub", href: socials.github, Icon: FaGithub },
              { name: "LinkedIn", href: socials.linkedin, Icon: FaLinkedin },
              { name: "Email", href: `mailto:${socials.email}`, Icon: LuMail },
            ].map(({ name, href, Icon }) => (
              <a key={name} href={href} aria-label={name}
                target={name === "Email" ? undefined : "_blank"} rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center justify-center gap-2 text-white/85 hover:text-[#ffb465] max-lg:min-w-8">
                <Icon aria-hidden className="text-xl lg:text-lg" />
                <span className="hidden lg:inline">{name}</span>
              </a>
            ))}
          </div>
        </div>

        <div className="orbit-portrait">
          <Image src={withBasePath("/choose/eclipse.webp")} width={1254} height={1254}
            alt="" className="pointer-events-none absolute top-1/2 left-1/2 w-[177%] max-w-none -translate-1/2 rounded-full [mask-image:radial-gradient(black_45%,transparent_71%)]" />
          <Image src={withBasePath("/portrait/ali.webp")} width={900} height={1050}
            alt="Ali Tleis" priority
            className="relative aspect-square w-full rounded-full border border-white/20 object-cover object-[50%_36%]" />
        </div>
      </div>

      <div className="relative mt-8 grid gap-4 border-y border-white/15 py-5 text-[14px] sm:mt-12 sm:grid-cols-[1.5fr_1fr_1fr] sm:py-6 md:text-[15px] lg:mt-16">
        <div className="flex items-start gap-3">
          <LuGraduationCap aria-hidden className="mt-0.5 shrink-0 text-xl text-[#ffb465]" />
          <div>Northeastern University<p className="mt-0.5 text-sm text-white/70">CS &amp; Sociology · Expected Aug 2028</p></div>
        </div>
        <div className="flex items-start gap-3">
          <LuShieldCheck aria-hidden className="mt-0.5 shrink-0 text-xl text-[#ffb465]" />
          <div>{aboutClearance}<p className="mt-0.5 text-sm text-white/70">Security clearance</p></div>
        </div>
        <div className="flex items-start gap-3">
          <LuLanguages aria-hidden className="mt-0.5 shrink-0 text-xl text-[#ffb465]" />
          <div>{aboutLanguages.map((l) => l.name).join(" & ")}<p className="mt-0.5 text-sm text-white/70">{LOCATION}</p></div>
        </div>
      </div>
    </section>
  );
}
