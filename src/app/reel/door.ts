import { END, START } from "./cuts";

/**
 * The way in and out. The last thing the finger does is dot the i, in "Ali" on
 * the way in and in "hi" on the way out. That dot is clear glass with the reel
 * behind it, and the camera goes through it.
 */
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const OPENS = 0.16, SHUTS = [0.95, 1.4];

/** How long after the reel ends the finger starts on "Say hi". */
export const HELLO = 0.78;
/** 0 in the room, 1 with the dot around the whole screen. A push that starts slow and goes through on the beat, then the same thing backwards. */
export const dive = (t: number) => {
  if (t < END / 2) { const x = clamp((t - 0.04) / (START + 0.02)); return x * (0.34 + 0.66 * x); }
  return Math.pow(1 - clamp((t - END + 0.12) / 2.35), 2.5);
};
/** How much of the reel shows in the dot. */
export const lit = (t: number) => (t < END / 2 ? clamp(t / OPENS) : 1 - clamp((t - END - SHUTS[0]) / (SHUTS[1] - SHUTS[0])));
/** When the reel is behind the glass, and when there is glass at all. */
export const outside = (t: number) => t > 0.004 && t < END + SHUTS[1];
export const inside = (t: number) => t < START + 0.07 || t > END - 0.12;
