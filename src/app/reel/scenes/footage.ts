/** The beats the video covers. scripts/make-reel-footage.py cuts it. */
export const FOOTAGE = { from: 8, to: 35 };
/** From this beat on it is the second edit. */
export const SECOND = 22.55;

/** Where a picture is on a sheet: its bottom left corner and its size. All of it means the video instead. */
export type Cell = [number, number, number, number];
export const PLAYING: Cell = [0, 0, 1, 1];
/** The covers of all his posts, the pinned ones first. */
export const POSTS = 61;
export const post = (i: number): Cell => [(i % 8) / 8, 1 - (Math.floor(i / 8) + 1) / 8, 1 / 8, 1 / 8];

/** Video comes in as it is stored, and everything else here is in linear light. */
export const VIDEO = /* glsl */ `
  uniform sampler2D uTex;
  vec3 done(vec2 q){ return pow(texture2D(uTex, clamp(q, .002, .998)).rgb, vec3(2.2)); }`;
