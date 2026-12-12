import { withBasePath } from "../data";

export const AUDIO_SRC = withBasePath("/audio/reel.m4a");
export const COMPS = [
  { id: "intro", name: "Intro", start: 0, art: "window" },
  { id: "projects", name: "Projects", start: 6, art: "plate-projects" },
  { id: "timeline", name: "Experience", start: 28, art: "plate-experience" },
  { id: "stack", name: "Skills", start: 48, art: "plate-stack" },
  { id: "offclock", name: "Editing", start: 55, art: "plate-offclock" },
  { id: "resume", name: "Resume", start: 64, art: "plate-resume" },
  { id: "contact", name: "Contact", start: 69, art: "stage-end" },
];

export const TOTAL = 75;
export const clock = (t: number) =>
  `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
