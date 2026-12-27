import { Vector2, type Object3D } from "three";
import { beat, beatOf } from "../cuts";
import { clamp, facing, type Kit } from "../kit";

/**
 * One gallop from the footage behind his edit. Every fourth frame is a drawing
 * from the show and the three after it were drawn by Upflow2x, which also
 * upscaled all of them. 24 frames, four across and six down.
 */
export const N = 24;
export const cellOf = (i: number): [number, number] => [(i % 4) / 4, 1 - (Math.floor(i / 4) + 1) / 6];

/** While the clip stutters it moves in quarter beats. */
export const STEP = 1 / 4;
const RATE = 2 / 3;

/** When it runs again after the upscale, on the screen of a PC. */
const AWAY = 47.4;

/** Where the gallop is, in strides. It steps from drawing to drawing, waits for the missing ones, runs from the fourth one on, holds still for the upscale, and runs on in the next chapter. */
export function stride(k: number) {
  if (k < 37) return ((3 + Math.floor((k - 33) / STEP + 1e-4)) % 6) / 6;
  if (k < 40.95) return 0;
  /* Fast enough to be on the full size drawing when it stops. */
  const slow = clamp((k - 42.4) / 0.5);
  if (k < AWAY) return 1 / 6 + ((Math.min(k, 42.4) - 40.95 + (slow - (slow * slow) / 2) * 0.5) * (4 / 3)) / 1.7;
  return 0.5 + (k - AWAY) * RATE;
}

/** The lens every chapter uses where one hands its picture to the next, as the tangent of half its height. */
export const FIT = 0.36;

export const clipUniforms = (kit: Kit) => ({
  uTex: { value: kit.textures.gallop }, uStill: { value: kit.textures.drawing },
  uA: { value: new Vector2() }, uB: { value: new Vector2() }, uMix: { value: 0 }, uHold: { value: 0 },
});
/** Blends each frame into the next. While the gallop holds still it shows the full size drawing. */
export const FRAME = /* glsl */ `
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

/** The spot on the picture where the camera goes in, and how much of its width is left when it gets there. */
export const SPOT = [0.437, 0.63], LEFT = 1 / 70;
/** Straight at the picture on `o`. `e` runs from all of it to a handful of its pixels. */
export function closeUp(o: Object3D, w: number, h: number, va: number, e: number, off: [number, number] = [0, 0], keep = 0.9) {
  const z = Math.pow(LEFT, e), x = (SPOT[0] - 0.5) * w, y = (SPOT[1] - 0.5) * h;
  return { ...facing(o, w, h, FIT, va, keep * z, [x + (off[0] - x) * z, y + (off[1] - y) * z]), fov: 0, half: FIT, near: Math.min(0.05, 0.25 * h * z) };
}

export function runClip(u: ReturnType<typeof clipUniforms>, t: number) {
  const k = beatOf(t), at = (((stride(k) % 1) + 1) % 1) * N, i = Math.floor(at + 1e-4);
  u.uA.value.set(...cellOf(i % N));
  u.uB.value.set(...cellOf((i + 1) % N));
  u.uMix.value = k < 40.95 ? 0 : clamp(at - i);
  u.uHold.value = t >= beat(42.9) && t < beat(AWAY) ? 1 : 0;
}
