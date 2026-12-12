import Image from "next/image";
import { LuArrowDownToLine, LuArrowUpRight } from "react-icons/lu";
import { RESUME_HREF, RESUME_PREVIEW_SRC } from "../../data";

export default function Resume() {
  return (
    <section id="resume" className="relative mx-auto max-w-6xl px-6 pt-16">
      <div className="relative flex flex-wrap items-center gap-6 overflow-hidden rounded-2xl border border-white/15 bg-[#141415] p-6 sm:gap-12 sm:p-10">
        <a href={RESUME_HREF} target="_blank" rel="noopener noreferrer"
          aria-label="Open the resume PDF in a new tab"
          className="absolute top-8 right-[6%] hidden w-52 rotate-[7deg] overflow-hidden rounded-sm transition-transform hover:-translate-y-2 lg:block">
          <Image src={RESUME_PREVIEW_SRC} alt="Page one of Ali Tleis's resume" width={900} height={1165} sizes="208px" />
        </a>
        <div>
          <h2 className="text-3xl font-medium tracking-[-.045em]">Resume</h2>
          <p className="mt-2 text-sm text-white/70">
            PDF{process.env.NEXT_PUBLIC_RESUME_DATE && ` · Updated ${process.env.NEXT_PUBLIC_RESUME_DATE}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-5 text-sm font-medium">
          <a href={RESUME_HREF} download className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-black hover:bg-[#ffcc93]">
            <LuArrowDownToLine aria-hidden /> Download PDF
          </a>
          <a href={RESUME_HREF} target="_blank" rel="noopener noreferrer"
            className="inline-flex h-11 items-center gap-1.5 hover:text-[#ffb465]">
            Open PDF <LuArrowUpRight aria-hidden />
          </a>
        </div>
      </div>
    </section>
  );
}
