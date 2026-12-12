export default function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-7 flex items-center gap-4 text-[clamp(1.5rem,2.7vw,2.25rem)] font-medium leading-tight tracking-[-.04em]">
      {children}
      <span aria-hidden className="h-px flex-1 bg-gradient-to-r from-[#ffbf72]/35 to-transparent" />
    </h2>
  );
}
