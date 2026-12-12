export default function SectionHeading({ number, children }: {
  number: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-7 flex items-center gap-4 sm:mb-9">
      <span aria-hidden className="font-mono text-[13px] text-[#ffb465]">{number}</span>
      <h2 className="text-[clamp(1.7rem,3.1vw,2.65rem)] font-medium leading-[1.1] tracking-[-.045em] text-white">
        {children}
      </h2>
      <span aria-hidden className="h-px flex-1 bg-white/15" />
    </div>
  );
}
