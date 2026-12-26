"use client";

import { useEffect } from "react";
import { withBasePath } from "../data";

/** Where each chapter of the old reel lives on the home page. */
const CHAPTERS: Record<string, string> = {
  intro: "", projects: "#upflow2x", timeline: "#experience", stack: "#lincoln-lab", offclock: "#edits", resume: "#contact", contact: "#contact",
};

export default function Moved() {
  useEffect(() => {
    const chapter = new URLSearchParams(location.search).get("c") ?? "offclock";
    location.replace(withBasePath(`/${CHAPTERS[chapter] ?? "#edits"}`));
  }, []);
  return (
    <main className="grid min-h-svh place-items-center bg-[#f2a93b] p-6 text-[#120c0a]">
      <p className="text-xl">The editing suite is part of the reel now. <a className="underline underline-offset-4" href={withBasePath("/#edits")}>See my edits</a></p>
    </main>
  );
}
