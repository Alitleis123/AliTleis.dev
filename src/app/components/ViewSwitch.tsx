import { LuArrowUpRight } from "react-icons/lu";
import Link from "next/link";

export default function ViewSwitch({ tone = "studio" }: { tone?: "document" | "studio" }) {
  const studio = tone === "studio";
  return (
    <Link prefetch={false} href={studio ? "/galaxy/" : "/studio/"}
      className="group inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap text-[13px] font-medium text-[#ffca90] hover:text-white sm:text-sm">
      {studio ? "Developer portfolio" : "Editing suite"}
      <LuArrowUpRight aria-hidden className="text-base motion-safe:transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
    </Link>
  );
}
