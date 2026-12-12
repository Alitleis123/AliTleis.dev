"use client";

import { useId, useState, useSyncExternalStore, type ReactNode } from "react";

const subscribe = () => () => {};

type Props = {
  label: ReactNode;
  className: string;
  children: ReactNode;
  links?: ReactNode;
};

export default function Disclosure({ label, className, children, links }: Props) {
  // Keep the full text in exported HTML. During in-app navigation, mount
  // details on first open and retain them for the closing animation.
  const prerendered = useSyncExternalStore(subscribe, () => false, () => true);
  const [open, setOpen] = useState(prerendered ? false : undefined);
  const id = useId();
  const toggle = (
    <button type="button" aria-expanded={!!open} aria-controls={id}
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
        <div>{open !== undefined && children}</div>
      </div>
    </>
  );
}
