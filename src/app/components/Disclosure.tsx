"use client";

import { useId, useState, type ReactNode } from "react";

type Props = {
  label: ReactNode;
  className: string;
  children: ReactNode;
  links?: ReactNode;
};

export default function Disclosure({ label, className, children, links }: Props) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const toggle = (
    <button type="button" aria-expanded={open} aria-controls={id}
      className={`disclosure-toggle ${className}`} onClick={() => setOpen((value) => !value)}>
      {label}
    </button>
  );

  return (
    <>
      {links ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          {links}
          {toggle}
        </div>
      ) : toggle}
      <div id={id} className="disclosure-body" inert={!open}>
        <div>{children}</div>
      </div>
    </>
  );
}
