export default function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-5 text-[clamp(1.55rem,2.4vw,2.15rem)] font-medium leading-tight tracking-[-.038em]">
      {children}
    </h2>
  );
}
