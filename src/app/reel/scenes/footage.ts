/** The beats the video covers. scripts/make-reel-footage.py cuts it, with four pictures in every frame. */
export const FOOTAGE = { from: 8, to: 35 };

/** Where a picture is in the video: its bottom left corner and its size. */
export type Cell = [number, number, number, number];
/** The two on the left and the two on the right. What is on the phone is always the top left one. */
export const A: Cell = [0, 0.5, 0.5, 0.5], B: Cell = [0.5, 0.5, 0.5, 0.5], C: Cell = [0, 0, 0.5, 0.5], D: Cell = [0.5, 0, 0.5, 0.5];
/** Until the drops fall, the two on the right are 32 small ones. */
export const small = (i: number): Cell => [0.5 + (i % 4) / 8, (i % 32 < 16 ? 1 : 0.5) - (Math.floor((i % 16) / 4) + 1) / 8, 1 / 8, 1 / 8];

/** Video comes in as it is stored, and everything else here is in linear light. Past its edges a picture carries on mirrored. */
export const VIDEO = /* glsl */ `
  uniform sampler2D uTex;
  vec3 shot(vec4 cell, vec2 q){ q = clamp(1. - abs(1. - mod(q, 2.)), .006, .994); return pow(texture2D(uTex, cell.xy + q * cell.zw).rgb, vec3(2.2)); }
  vec3 done(vec2 q){ return shot(vec4(${A.map((x) => x.toFixed(2)).join(", ")}), clamp(q, 0., 1.)); }`;
