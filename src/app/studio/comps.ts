import { withBasePath } from "../data";

export const AUDIO_SRC = withBasePath("/audio/reel.m4a");
export const COMPS = [
  { id: "intro", name: "Intro", start: 0, art: "boston" },
  { id: "projects", name: "Projects", start: 6, art: "skyline" },
  { id: "timeline", name: "Experience", start: 28, art: "beacon-hill" },
  { id: "stack", name: "Skills", start: 48, art: "lens" },
  { id: "offclock", name: "Editing", start: 55, art: "reflection" },
  { id: "resume", name: "Resume", start: 64, art: "stage-end" },
  { id: "contact", name: "Contact", start: 69, art: "after-hours" },
];

export const TOTAL = 75;
export const clock = (t: number) =>
  `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
