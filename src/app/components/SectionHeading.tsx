export default function SectionHeading({ children }: { children: React.ReactNode }) {
  return <h2 className="serif mb-7 text-[clamp(2.4rem,4.2vw,3.6rem)]">{children}</h2>;
}
