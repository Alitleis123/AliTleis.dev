import { END, START } from "./cuts";
import type { View } from "./kit";

/**
 * The way from Ali's room out over the river, and back in at the end.
 *
 * The skyline in the reel was cut from the picture in the window, so the two
 * can be lined up exactly. The room's camera pushes past Ali to a spot on the
 * skyline, the reel looks at the same spot at the same size, and one fades
 * into the other while both keep moving.
 */

/** The spot, in the window picture's units. Its height is 1 and its middle is 0, 0. */
export const SPOT: [number, number] = [0.262, -0.055];
/** How much of the picture's height is on screen when the reel takes over. */
export const CLOSE = 0.34;
/** Picture height to the tangent of the angle it covers in the reel. */
const TAN = 1.0655;

const clamp = (x: number) => Math.min(1, Math.max(0, x));
/** 0 in the room, 1 out over the water. Slow to leave and quick through the glass. */
export const goOut = (t: number) => { const x = clamp((t - 0.18) / (START + 0.1 - 0.18)); return x * x * (0.55 + 0.45 * x); };
export const comeIn = (t: number) => { const x = clamp((t - END + 0.1) / 2.7); return Math.pow(1 - x, 2.6); };
/** The hand that clears the glass goes first, and the fog comes back last. */
export const wiped = (t: number) => (t < END - 1 ? clamp(t / 0.72) : 1 - clamp((t - END - 0.55) / 1.9));
/** How much of the reel shows over the window. */
export const over = (t: number) => {
  const x = t < END - 1 ? clamp((t - START + 0.3) / 0.38) : 1 - clamp((t - END + 0.1) / 0.45);
  return x * x * (3 - 2 * x);
};

/** Height of the picture on screen before anything moves. */
export const roomHeight = (va: number) => (va < 0.9 ? 1.56 : Math.min(0.97, 2.132 / va));
export const seen = (far: number, va: number) => { const h = roomHeight(va); return h * Math.pow(CLOSE / h, far); };

/** The reel's camera while it lines up with the window, standing at `pos`. */
export function outlook(pos: [number, number, number], far: number, va: number): View {
  const angle = (SPOT[0] - 0.2793) * TAN, lift = ((0.1447 - SPOT[1]) / 0.5897) * 37.7 - 0.35;
  const yaw = Math.atan(angle) + YAW;
  return { pos, look: [pos[0] + Math.sin(yaw) * 60, lift, pos[2] - Math.cos(yaw) * 60], fov: 0, half: (seen(far, va) * TAN) / 2, shift: [0, 0] };
}
/** Which way the middle of the picture lies on the ring of skyline. */
const YAW = 0;
