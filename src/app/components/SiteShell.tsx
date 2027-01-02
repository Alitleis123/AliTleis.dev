"use client";

import { MotionConfig } from "framer-motion";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { BUILD_YEAR, withBasePath } from "../data";
import Backdrop from "./Backdrop";
import Glass from "./Glass";
import NavBar from "./NavBar";
import CommandPalette from "./CommandPalette";
import { askEndpoint } from "../lib/askApi";

/** The referrer and ?ref= belong to the page load, so only its first view sends them. */
let firstView = true;

export default function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  // Counts each page view for the Site screen in Media Pool, Ali's own app,
  // which reads the log. Opening the site once with ?notrack stops counting
  // this browser, so Ali's own visits stay out of it, and ?notrack=off counts
  // it again. The /mediapool door sets the same flag on a device that reaches
  // Media Pool.
  useEffect(() => {
    if (pathname?.startsWith("/mediapool")) return;
    const params = new URLSearchParams(window.location.search);
    const flag = params.get("notrack");
    const src = params.get("ref") ?? params.get("utm_source");
    // The last ?ref= this browser arrived with, kept so a return visit from a
    // named link is still named without the link.
    let tag: string | null = null;
    try {
      if (flag === "off") localStorage.removeItem("notrack");
      else if (flag !== null) localStorage.setItem("notrack", "1");
      if (localStorage.getItem("notrack")) return;
      if (src) localStorage.setItem("ref-tag", src.slice(0, 80));
      tag = localStorage.getItem("ref-tag");
    } catch {
      // Storage is blocked, so only this URL's own ?notrack can opt out.
      if (flag !== null && flag !== "off") return;
      tag = src;
    }
    navigator.sendBeacon?.(
      askEndpoint("visit"),
      JSON.stringify({
        path: pathname,
        first: firstView,
        ref: firstView ? document.referrer : null,
        src: firstView ? src : null,
        tag,
      }),
    );
    firstView = false;
  }, [pathname]);

  // Three routes bring their own frame. The home page has its own header over
  // one moving picture, the Media Pool door is a full screen, and /studio only
  // sends old links on to the home page.
  const bare =
    pathname?.startsWith("/studio") ||
    pathname?.startsWith("/mediapool") ||
    pathname === "/" ||
    pathname === "";

  if (bare) return <>{children}</>;

  // reducedMotion="user" drops the reading view's slide-ins to a plain fade
  // for visitors who ask for less motion. Every section rises in on scroll
  // through Framer Motion, and none of it checked the preference before.
  return (
    <MotionConfig reducedMotion="user">
      <Backdrop />
      <Glass />
      <NavBar />

      <main className="relative z-10 overflow-x-clip pt-16">
        {children}
      </main>

      <footer className="river">
        <img src={withBasePath("/night/river.webp")} alt="" width={1600} height={675} loading="lazy" />
        <div className="relative mx-auto flex max-w-[1120px] items-center justify-between gap-4 px-5 py-6 text-sm text-white/80 sm:px-8">
          <span>&copy; {BUILD_YEAR} Ali Tleis</span>
          <a className="py-2 hover:text-white" href="#about">Back to top &uarr;</a>
        </div>
      </footer>
      <CommandPalette />
    </MotionConfig>
  );
}
