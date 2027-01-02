import { FPS, type Font, type Words } from "./project";

const FAMILY: Record<Font, string> = { sans: "var(--font-geist-sans)", serif: "Instrument Serif", mono: "var(--font-geist-mono)" };
const WEIGHT: Record<Font, string> = { sans: "800", serif: "italic 400", mono: "600" };

/** Canvas can't read CSS variables. */
function family(f: Font) {
  const v = FAMILY[f].match(/^var\((.+)\)$/);
  return v ? getComputedStyle(document.documentElement).getPropertyValue(v[1]) || "sans-serif" : `"${FAMILY[f]}"`;
}
export const fontOf = (w: Words, px: number) => `${WEIGHT[w.font]} ${px}px ${family(w.font)}, serif`;
/** Canvas draws with whatever is there, so the letters have to be fetched first. */
export const loadFonts = () => Promise.all((Object.keys(FAMILY) as Font[]).map((f) => document.fonts.load(fontOf({ font: f } as Words, 40), "Aa"))).then(() => {}, () => {});

const ease = (x: number) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;

/** How far in the words are, for telling whether they have to be drawn again. */
export function stage(w: Words, f: number, beat: number) {
  if (w.enter === "beat") return beat;
  const n = w.enter === "type" ? w.text.length * 2 : w.enter === "rise" ? 14 + w.text.split(/\s+/).length * 3 : 0;
  return Math.min(f, n);
}

/** Draws words in the middle of a see-through picture the size of the frame. `beat` is how many beats the clip has had. */
export function drawWords(x: CanvasRenderingContext2D, w: Words, f: number, beat: number) {
  const { width: W, height: H } = x.canvas, px = w.size * H;
  x.clearRect(0, 0, W, H);
  x.font = fontOf(w, px);
  x.textBaseline = "middle"; x.lineJoin = "round";
  x.letterSpacing = w.font === "mono" ? "0px" : `${-0.03 * px}px`;
  x.fillStyle = x.strokeStyle = w.color; x.lineWidth = Math.max(1.5, px * 0.026);
  const lines = w.text.split("\n"), row = px * (w.font === "serif" ? 0.92 : 1.02);
  let letter = 0, word = 0;
  lines.forEach((line, i) => {
    let left = (W - x.measureText(line).width) / 2;
    const y = H / 2 + (i - (lines.length - 1) / 2) * row;
    for (const part of line.split(/(\s+)/)) {
      const wide = x.measureText(part).width;
      if (part.trim()) {
        let text = part, up = 0, alpha = 1;
        if (w.enter === "type") text = part.slice(0, Math.max(0, Math.floor(f / 2) + 1 - letter));
        if (w.enter === "rise") { const p = ease((f - word * 3) / (FPS * 0.45)); up = (1 - p) * px * 0.5; alpha = p; }
        if (w.enter === "beat" && word >= beat) alpha = 0;
        if (alpha > 0 && text) { x.globalAlpha = alpha; if (w.outline) x.strokeText(text, left, y + up); else x.fillText(text, left, y + up); x.globalAlpha = 1; }
        word++;
      }
      letter += part.length; left += wide;
    }
  });
}
