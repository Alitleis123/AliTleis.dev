import Image from "next/image";
import { FaGithub, FaLinkedin } from "react-icons/fa";
import { LuArrowUpRight, LuCodeXml, LuMail, LuShieldCheck } from "react-icons/lu";
import { aboutClearance, RESUME_HREF, socials, withBasePath } from "../../data";

export default function Intro() {
  return (
    <section id="about" className="intro grid grid-cols-[1fr_auto] items-center gap-y-5 pt-12 sm:gap-x-12 sm:pt-20 lg:pt-24">
      <div className="intro-title">
        <p className="mb-3 flex items-center gap-2 font-mono text-xs tracking-[.14em] text-[#ffbf78] uppercase sm:text-sm">
          <LuCodeXml aria-hidden className="text-lg" /> Software developer
        </p>
        <h1 className="-ml-[.045em] text-[clamp(2.8rem,7vw,6.25rem)] font-[525] leading-none tracking-[-.065em]">Ali Tleis<span className="text-[#ffbb70]">.</span></h1>
      </div>
      <div className="orbit-photo">
        <span aria-hidden /><span aria-hidden />
        <Image src={withBasePath("/portrait/ali.webp")} alt="Ali Tleis" width={900} height={1050} priority
          className="relative aspect-square w-full rounded-full border border-white/20 object-cover object-[50%_36%]" />
      </div>
      <p className="max-w-[52ch] max-sm:col-span-2 text-[17px] leading-[1.65] tracking-[-.012em] text-white/75 sm:text-[19px]">
        I study computer science and sociology at Northeastern and build video tools at Sideband. At <strong className="font-medium text-white">MIT Lincoln Laboratory</strong>, I cut search latency by 70%.
        <span className="mt-3 flex items-center gap-2 text-[15px] text-white/90">
          <LuShieldCheck aria-hidden className="text-lg text-[#ffbf78]" /> {aboutClearance} clearance
        </span>
      </p>
      <div className="flex flex-wrap items-center max-sm:col-span-2 gap-x-5 gap-y-2 pt-1 text-sm sm:gap-x-6">
        <a href={RESUME_HREF} target="_blank" rel="noopener noreferrer"
          className="inline-flex h-11 items-center gap-2 rounded-full bg-[#ffbc74] px-5 font-medium text-black hover:bg-[#ffcc93]">
          View resume <LuArrowUpRight aria-hidden className="text-base" />
        </a>
        {[
          { name: "GitHub", href: socials.github, Icon: FaGithub },
          { name: "LinkedIn", href: socials.linkedin, Icon: FaLinkedin },
          { name: "Email", href: `mailto:${socials.email}`, Icon: LuMail },
        ].map(({ name, href, Icon }) => (
          <a key={name} href={href} aria-label={name}
            target={name === "Email" ? undefined : "_blank"} rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-2 text-white/75 hover:text-[#ffca90]">
            <Icon aria-hidden className="text-xl sm:text-base" />
            <span className="hidden md:inline">{name}</span>
          </a>
        ))}
      </div>
    </section>
  );
}
