import type { CutDef } from "./types.ts";

export const CUTS: CutDef[] = [
  { id: "dissolve", name: "Dissolve", both: true, frames: 18, blurb: "Fade one shot into the next" },
  { id: "zoom", name: "Zoom through", both: false, frames: 14, blurb: "Rush forward through the cut" },
  { id: "left", name: "Whip left", both: false, frames: 12, blurb: "Sweep both shots to the left" },
  { id: "up", name: "Whip up", both: false, frames: 12, blurb: "Sweep both shots up" },
  { id: "spin", name: "Spin", both: false, frames: 16, blurb: "Turn clockwise through the cut" },
  { id: "flash", name: "Flash", both: false, frames: 10, blurb: "Cut on a burst of white" },
  { id: "glitch", name: "Glitch", both: false, frames: 10, blurb: "Scramble the picture across the cut" },
  { id: "dip", name: "Dip to black", both: false, frames: 16, blurb: "Fade through black" },
  { id: "slash", name: "Slash", both: true, frames: 12, blurb: "Slice diagonally into the next shot" },
];
