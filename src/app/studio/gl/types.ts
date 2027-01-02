/** What the editor and the picture engine agree on. Everything is a plain number, so any of it can be keyframed. */

export type Param = { id: string; name: string; min: number; max: number; step: number; def: number; unit?: string };

/** When an effect shows: all through the clip, at the clip's first frame and then fading, or on every beat of the song. */
export type When = "hold" | "hit" | "beat";

export type FxDef = {
  id: string;
  name: string;
  /** One short line that says what you will see. */
  blurb: string;
  group: "Light" | "Motion" | "Color" | "Break";
  when: When;
  /** The first one is always `amt`, from 0 to 1. At 0 the picture must come out exactly as it went in. */
  params: [Param, ...Param[]];
};

export type CutDef = {
  id: string;
  name: string;
  blurb: string;
  /** Needs both clips on screen for the whole transition, like a dissolve. The others only ever bend the clip that is showing. */
  both: boolean;
  /** How long it lasts when you add it, in frames at 30 a second. */
  frames: number;
};

export type Tex = { id: WebGLTexture; w: number; h: number };

export type Blend = "normal" | "add" | "screen" | "multiply" | "overlay" | "difference";

export type Layer = {
  /** Nothing here makes it an adjustment: its effects go over everything already drawn below it. */
  tex: Tex | null;
  /** How the picture fills the frame at a scale of 1. */
  fit: "cover" | "contain";
  /** The middle of the picture, away from the middle of the frame, as a share of the frame's width and height. Down is positive. */
  x: number;
  y: number;
  scale: number;
  /** Degrees, clockwise. */
  rot: number;
  opacity: number;
  blend: Blend;
  /** How much is cut off the left, top, right and bottom of the picture, from 0 to 1. */
  crop: [number, number, number, number];
  flip: boolean;
  /** In the order they run. Values are already worked out for this frame. */
  fx: { id: string; v: Record<string, number> }[];
  /** Where it is in a transition. `p` goes from 0 to 1 across the whole transition and the cut itself is at 0.5. */
  cut?: { id: string; side: "out" | "in"; p: number };
  /** Stays the same for a clip, so two clips don't shake alike. */
  seed: number;
};

/** The same layers at the same time always give the same picture, so an export matches the preview. */
export interface Compositor {
  readonly canvas: HTMLCanvasElement | OffscreenCanvas;
  size(w: number, h: number): void;
  tex(): Tex;
  put(tex: Tex, src: TexImageSource, w: number, h: number): void;
  drop(tex: Tex): void;
  /** Bottom layer first. `t` is seconds into the project. */
  draw(layers: Layer[], t: number): void;
  dispose(): void;
}
