"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useLayoutEffect, type ComponentProps } from "react";

let arrived: (() => void) | undefined;

// Next commits the destination asynchronously. Hold the old view until then.
export function usePageArrival() {
  const path = usePathname();
  useLayoutEffect(() => {
    arrived?.();
    arrived = undefined;
  }, [path]);
}

export default function PageLink({ href, ...props }: ComponentProps<typeof Link> & { href: string }) {
  const router = useRouter();
  const path = usePathname();
  return (
    <Link {...props} href={href} prefetch={false} onNavigate={(event) => {
      if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      event.preventDefault();
      const root = document.documentElement;
      if (path === "/") root.dataset.open = href.startsWith("/galaxy") ? "developer" : "editor";
      const transition = document.startViewTransition(() => new Promise<void>((resolve) => {
        arrived = resolve;
        window.setTimeout(resolve, 1100);
        router.push(href);
      }));
      void transition.finished.finally(() => { delete root.dataset.open; });
    }} />
  );
}
