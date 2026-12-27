import { Vector2 } from "three";
import { beat, beatOf } from "../cuts";
import { clamp, type Kit } from "../kit";

/**
 * One gallop from the footage behind his edit. Every fourth frame is a drawing
 * from the show and the three after it were drawn by Upflow2x, which also
 * upscaled all of them. 24 frames, four across and six down.
 */
export const N = 24;
export const cellOf = (i: number): [number, number] => [(i % 4) / 4, 1 - (Math.floor(i / 4) + 1) / 6];

/** While the clip stutters it moves in quarter beats. */
const STEP = 1 / 4;
const RATE = 2 / 3;
/** It stutters from `CHOPPY`, holds still from `HELD` while the missing drawings are made, runs from `RUNS`, and slows to a stop on `STILL`. */
export const CHOPPY = 33, HELD = 36, RUNS = 39.1, STILL = 42.6;

/** When it runs again after the upscale, on the screen of a PC. */
const AWAY = 47.4;

/** Where the gallop is, in strides. It runs just fast enough to stop on the full size drawing. */
export function stride(k: number) {
  if (k < HELD) return (((Math.floor((k - CHOPPY) / STEP + 1e-4) % 6) + 6) % 6) / 6;
  if (k < RUNS) return 0;
  const slow = clamp((k - STILL + 0.5) / 0.5), gone = Math.min(k, STILL - 0.5) - RUNS + (slow - (slow * slow) / 2) * 0.5;
  if (k < AWAY) return 1 / 6 + (gone / (STILL - 0.5 - RUNS + 0.25)) * (7 / 3);
  return 0.5 + (k - AWAY) * RATE;
}

/** The lens every chapter uses where one hands its picture to the next, as the tangent of half its height. */
export const FIT = 0.36;

export const clipUniforms = (kit: Kit) => ({
  uTex: { value: kit.textures.gallop }, uStill: { value: kit.textures.drawing },
  uA: { value: new Vector2() }, uB: { value: new Vector2() }, uMix: { value: 0 }, uHold: { value: 0 },
});
/** Blends each frame into the next. While the gallop holds still it shows the full size drawing. */
const FRAME = /* glsl */ `
  uniform sampler2D uTex, uStill; uniform vec2 uA, uB; uniform float uMix, uHold;
  vec3 clip(vec2 q){
    q = clamp(q, .002, .998); vec2 s = q * vec2(.25, 1. / 6.);
    if (uHold > .5) return texture2D(uStill, q).rgb;
    return mix(texture2D(uTex, uA + s).rgb, texture2D(uTex, uB + s).rgb, uMix);
  }`;
export const CLIP = /* glsl */ `${FRAME}
  /* The same picture, made of the red, green and blue lights you see from very close. */
  vec3 pixels(vec2 q){
    vec2 g = q * vec2(1920., 1080.); float near = smoothstep(.5, .1, max(fwidth(g.x), fwidth(g.y)));
    if (near <= 0.) return clip(q);
    vec2 f = fract(g); vec3 c = clip((floor(g) + .5) / vec2(1920., 1080.));
    vec3 bar = abs(vec3(f.x) - vec3(.2, .5, .8));
    vec3 lit = smoothstep(.135, .085, bar) * smoothstep(.5, .42, abs(f.y - .5));
    return mix(clip(q), c * lit * 3.1 + c * .05, near);
  }`;

export function runClip(u: ReturnType<typeof clipUniforms>, t: number) {
  const k = beatOf(t), at = (((stride(k) % 1) + 1) % 1) * N, i = Math.floor(at + 1e-4);
  u.uA.value.set(...cellOf(i % N));
  u.uB.value.set(...cellOf((i + 1) % N));
  u.uMix.value = k < RUNS ? 0 : clamp(at - i);
  u.uHold.value = t >= beat(STILL) && t < beat(AWAY) ? 1 : 0;
}
