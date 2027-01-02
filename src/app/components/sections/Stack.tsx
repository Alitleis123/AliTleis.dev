"use client";

import Disclosure from "../Disclosure";
import SectionHeading from "../SectionHeading";

import { LuChevronDown } from "react-icons/lu";
import { motion } from "framer-motion";
import { staggerParent, staggerChild } from "../../lib/animations";
import { coreStack, stackGroups, type StackItem } from "../../data";
import { ICON_MAP, techColor } from "../../lib/techIcons";

function Chip({ item }: { item: StackItem }) {
  const Icon = item.iconKey ? ICON_MAP[item.iconKey] : null;
  const color = techColor(item.name);
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-white/[0.025] px-3 py-1.5 text-[12px] tracking-tight text-white/85 transition-[border-color,background-color,color] duration-200 hover:border-[var(--border-soft)] hover:bg-white/[0.05] hover:text-white">
      {Icon ? <Icon className="text-[13px]" style={{ color }} /> : null}
      {item.name}
    </span>
  );
}

function CoreTile({ item }: { item: StackItem }) {
  const Icon = item.iconKey ? ICON_MAP[item.iconKey] : null;
  const color = techColor(item.name);
  return (
    <div
      className="group relative flex flex-col items-center justify-center gap-2.5 overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-1)] py-4 transition-[border-color,background-color,translate] duration-300 motion-safe:hover:-translate-y-1 hover:border-[var(--border-soft)] hover:bg-[var(--surface-2)]"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background: `radial-gradient(60% 60% at 50% 0%, ${color}1f, transparent 70%)`,
        }}
      />
      {Icon ? (
        <Icon className="relative text-[28px] transition-transform duration-300 group-hover:scale-110" style={{ color }} />
      ) : null}
      <span className="relative text-[clamp(10px,2.6vw,13px)] tracking-tight text-white/85">{item.name}</span>
    </div>
  );
}

export default function Stack() {
  return (
    <section id="stack" className="relative pt-16 sm:pt-20">
      <SectionHeading>Technical skills</SectionHeading>

      {/* Core grid, featured, visual */}
      <motion.div
        variants={staggerParent}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.1 }}
        className="grid grid-cols-4 gap-2 lg:grid-cols-8"
      >
        {coreStack.map((item) => (
          <motion.div key={item.name} variants={staggerChild}>
            <CoreTile item={item} />
          </motion.div>
        ))}
      </motion.div>

      {/* Categorical breakdown, labeled rows */}
      <div className="mt-5 rounded-xl border border-white/10 bg-[var(--surface-1)]">
        <Disclosure
          className="flex w-full items-center justify-between px-5 py-4 text-[15px] font-medium text-white/85 hover:text-white"
          label={<>Full stack by category <LuChevronDown aria-hidden /></>}>
          <div className="grid gap-x-10 gap-y-5 px-5 pb-6 md:grid-cols-[180px_1fr]">
            {stackGroups.map((group, i) => (
              <RowEntry key={group.title} group={group} divider={i > 0} />
            ))}
          </div>
        </Disclosure>
      </div>
    </section>
  );
}

function RowEntry({
  group,
  divider,
}: {
  group: { title: string; items: StackItem[] };
  divider: boolean;
}) {
  return (
    <>
      <div
        className={`flex items-start ${divider ? "md:border-t md:border-[var(--border-hairline)] md:pt-7" : ""}`}
      >
        <span className="text-[13px] font-medium text-[var(--text-dim)]">
          {group.title}
        </span>
      </div>
      <div
        className={`flex flex-wrap gap-1.5 ${divider ? "md:border-t md:border-[var(--border-hairline)] md:pt-7" : ""}`}
      >
        {group.items.map((item) => (
          <Chip key={item.name} item={item} />
        ))}
      </div>
    </>
  );
}
