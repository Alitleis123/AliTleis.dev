import { Vector2 } from "three";
import { beat, beatOf } from "../cuts";
import { clamp, type Kit } from "../kit";

/**
 * One gallop from the footage behind his edit. Every fourth frame is a drawing
 * from the show and the three after it were drawn by Upflow2x, which also
 * upscaled all of them. 24 frames, four across and six down.
 */
const N = 24;
export const cellOf = (i: number): [number, number] => [(i % 4) / 4, 1 - (Math.floor(i / 4) + 1) / 6];

/** While the clip stutters, everything moves in quarter beats. */
export const STEP = 1 / 4;
const RATE = 2 / 3;

/** Where the gallop is, in strides. It steps, waits for the drawings, runs, holds still for the upscale, and runs on in the next chapter. */
function stride(k: number) {
  if (k < 25) return ((3 + Math.floor((k - 21) / STEP + 1e-4)) % 6) / 6;
  if (k < 28.8) return 0;
  const slow = clamp((k - 30.8) / 0.5);
  if (k < 33.2) return (Math.min(k, 30.8) - 28.8) * RATE + (slow - (slow * slow) / 2) * 0.5 * RATE;
  return 0.5 + (k - 33.2) * RATE;
}

export const clipUniforms = (kit: Kit) => ({
  uTex: { value: kit.textures.gallop }, uStill: { value: kit.textures.drawing },
  uA: { value: new Vector2() }, uB: { value: new Vector2() }, uMix: { value: 0 }, uHold: { value: 0 },
});
/** Blends each frame into the next. While the gallop holds still it shows the full size drawing. */
export const CLIP = /* glsl */ `
  uniform sampler2D uTex, uStill; uniform vec2 uA, uB; uniform float uMix, uHold;
  vec3 clip(vec2 q){
    q = clamp(q, .002, .998); vec2 s = q * vec2(.25, 1. / 6.);
    if (uHold > .5) return texture2D(uStill, q).rgb;
    return mix(texture2D(uTex, uA + s).rgb, texture2D(uTex, uB + s).rgb, uMix);
  }`;

export function runClip(u: ReturnType<typeof clipUniforms>, t: number) {
  const k = beatOf(t), at = (((stride(k) % 1) + 1) % 1) * N, i = Math.floor(at + 1e-4);
  u.uA.value.set(...cellOf(i % N));
  u.uB.value.set(...cellOf((i + 1) % N));
  u.uMix.value = k < 28.8 ? 0 : clamp(at - i);
  u.uHold.value = t >= beat(31.3) && t < beat(33.25) ? 1 : 0;
}
