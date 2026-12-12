import Image from "next/image";
import { FaGithub, FaLinkedin } from "react-icons/fa";
import { LuArrowUpRight, LuMail } from "react-icons/lu";
import { RESUME_HREF, socials, withBasePath } from "../../data";

export default function Intro() {
  return (
    <section id="about" className="intro grid items-center gap-x-10 gap-y-5 pt-12 sm:grid-cols-[1fr_auto] sm:pt-20 md:gap-x-16">
      <div className="flex items-center gap-5">
        <Image src={withBasePath("/portrait/ali.webp")} alt="Ali Tleis" width={900} height={1050} priority
          className="size-16 shrink-0 rounded-full object-cover object-[50%_36%] sm:hidden" />
        <div>
          <h1 className="text-[clamp(2.75rem,5.6vw,4.75rem)] font-medium leading-none tracking-[-.055em]">Ali Tleis</h1>
          <p className="mt-2 text-base text-[#f5c590] sm:mt-3 sm:text-lg">Software developer</p>
        </div>
      </div>
      <Image src={withBasePath("/portrait/ali.webp")} alt="Ali Tleis" width={900} height={1050} priority
        className="col-start-2 row-span-3 row-start-1 hidden w-[clamp(135px,17vw,190px)] rounded-2xl sm:block" />
      <p className="max-w-[53ch] text-[17px] leading-[1.65] tracking-[-.012em] text-white/75 sm:text-[19px]">
        I study computer science and sociology at Northeastern and build video tools at Sideband. At MIT Lincoln Laboratory, I cut search latency by 70%.
      </p>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-sm sm:gap-x-6">
        <a href={RESUME_HREF} target="_blank" rel="noopener noreferrer"
          className="inline-flex h-11 items-center gap-2 rounded-full bg-[#f5eee4] px-5 font-medium text-black hover:bg-[#ffcc93]">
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
