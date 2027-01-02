import type { FxDef, Param } from "./types.ts";

function slider(id: string, name: string, def: number, min = 0, max = 1, step = 0.01, unit?: string): Param {
  return { id, name, min, max, step, def, unit };
}

const amt = (value: number) => slider("amt", "Amount", value);
const hue = (value: number) => slider("hue", "Hue", value, 0, 360, 1, "°");
const angle = (value: number) => slider("angle", "Angle", value, -180, 180, 1, "°");
const size = (value: number) => slider("size", "Size", value);
const blur = (value: number) => slider("blur", "Blur", value);
const center = [slider("x", "Center X", 0.5), slider("y", "Center Y", 0.5)];

export const FX: FxDef[] = [
  { id: "bloom", name: "Bloom", group: "Light", when: "hold", blurb: "Bright areas cast a soft glow",
    params: [amt(0.55), size(0.5), slider("threshold", "Threshold", 0.64)] },
  { id: "glow", name: "Color glow", group: "Light", when: "hold", blurb: "Make one color light up",
    params: [amt(0.85), hue(143), slider("range", "Range", 59, 1, 180, 1, "°"), size(0.63)] },
  { id: "rays", name: "Light rays", group: "Light", when: "hold", blurb: "Cast beams through the highlights",
    params: [amt(0.65), ...center, slider("length", "Length", 0.65)] },
  { id: "flash", name: "Flash", group: "Light", when: "hit", blurb: "Flood the picture with light",
    params: [amt(0.85), hue(38), slider("tint", "Tint", 0.22)] },

  { id: "shake", name: "Shake", group: "Motion", when: "beat", blurb: "Jolt the camera and trail the movement",
    params: [amt(0.55), slider("speed", "Speed", 12, 1, 30, 1), blur(0.45)] },
  { id: "punch", name: "Punch", group: "Motion", when: "hit", blurb: "Snap closer and settle back",
    params: [amt(0.6), ...center, blur(0.55)] },
  { id: "zoom", name: "Zoom blur", group: "Motion", when: "beat", blurb: "Pull streaks toward a point",
    params: [amt(0.5), ...center] },
  { id: "spin", name: "Spin blur", group: "Motion", when: "beat", blurb: "Smear the picture around its center",
    params: [amt(0.45), ...center] },
  { id: "blur", name: "Directional blur", group: "Motion", when: "hit", blurb: "Blur along a straight line",
    params: [amt(0.45), angle(25)] },

  { id: "grade", name: "Grade", group: "Color", when: "hold", blurb: "Adjust light, color and contrast",
    params: [amt(1), slider("exposure", "Exposure", 0.1, -3, 3, 0.01, " EV"),
      slider("contrast", "Contrast", 0.18, -1), slider("saturation", "Saturation", 0.22, -1),
      slider("temp", "Temperature", 0.1, -1)] },
  { id: "duo", name: "Duotone", group: "Color", when: "hold", blurb: "Tint shadows and highlights separately",
    params: [amt(1), slider("dark", "Shadows", 245, 0, 360, 1, "°"), slider("light", "Highlights", 33, 0, 360, 1, "°")] },
  { id: "mono", name: "Black and white", group: "Color", when: "hold", blurb: "Drain color from the picture",
    params: [amt(1)] },
  { id: "invert", name: "Invert", group: "Color", when: "hit", blurb: "Turn each color into its opposite",
    params: [amt(1)] },

  { id: "rgb", name: "RGB split", group: "Break", when: "beat", blurb: "Pull the color channels apart",
    params: [amt(0.45), angle(0)] },
  { id: "glitch", name: "Glitch", group: "Break", when: "hit", blurb: "Tear strips of the picture sideways",
    params: [amt(0.6), size(0.45), slider("split", "Color split", 0.5)] },
  { id: "ink", name: "Ink", group: "Break", when: "hold", blurb: "Draw manga lines and dotted shadows",
    params: [amt(1), slider("black", "Blacks", 0.34), slider("dots", "Dot size", 0.5)] },
  { id: "film", name: "Film grain", group: "Break", when: "hold", blurb: "Add grain and fine scan lines",
    params: [amt(0.55), size(0.35), slider("lines", "Scan lines", 0.4)] },
  { id: "mirror", name: "Mirror", group: "Break", when: "hold", blurb: "Reflect one side across a line",
    params: [amt(1), angle(0), slider("offset", "Offset", 0, -0.5, 0.5)] },
  { id: "pixel", name: "Pixelate", group: "Break", when: "hit", blurb: "Break the picture into square pixels",
    params: [amt(0.45), size(0.45)] },
  { id: "vignette", name: "Vignette", group: "Light", when: "hold", blurb: "Darken the edges around the subject",
    params: [amt(0.58), size(0.5)] },
];
