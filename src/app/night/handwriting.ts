/**
 * Words as strokes a finger would make, in order. Each stroke is a list of
 * points on a sheet where a capital is 100 tall and y runs down.
 */
type Point = readonly [number, number];
type Stroke = readonly Point[];

const ALI: Stroke[] = [
  [[-2, 101], [9, 74], [21, 40], [33, 4], [37, 1], [44, 28], [53, 62], [63, 92], [70, 101]],
  [[9, 66], [28, 62], [46, 60], [62, 61]],
  [[90, -4], [87, 26], [85, 60], [87, 88], [94, 100], [103, 95]],
  [[120, 48], [117, 70], [118, 91], [125, 100], [135, 94]],
  [[123, 22], [124, 23]],
];

const TLEIS: Stroke[] = [
  [[-4, 9], [18, 5], [44, 3], [72, 1]],
  [[36, 4], [34, 34], [31, 70], [31, 101]],
  [[84, -6], [80, 26], [77, 62], [79, 89], [86, 100], [94, 94]],
  [[101, 76], [115, 75], [127, 66], [124, 52], [113, 48], [102, 58], [98, 76], [103, 94], [116, 101], [131, 92]],
  [[147, 49], [144, 70], [145, 91], [152, 100], [161, 94]],
  [[150, 23], [151, 24]],
  [[199, 54], [187, 47], [175, 53], [175, 66], [188, 74], [197, 84], [190, 98], [177, 101], [166, 94]],
];

const SAY: Stroke[] = [
  [[56, 13], [40, 1], [18, 4], [7, 20], [15, 38], [36, 50], [51, 67], [47, 89], [27, 102], [2, 91]],
  [[101, 57], [88, 47], [73, 55], [67, 75], [72, 95], [85, 99], [96, 85], [101, 58]],
  [[103, 47], [101, 70], [104, 91], [113, 99]],
  [[126, 49], [127, 69], [136, 81], [148, 73], [154, 49]],
  [[155, 48], [155, 84], [149, 116], [135, 130], [121, 121]],
];

const HI: Stroke[] = [
  [[8, -5], [5, 38], [3, 100]],
  [[4, 68], [17, 51], [32, 52], [38, 69], [38, 91], [45, 100]],
  [[64, 48], [61, 70], [62, 91], [71, 99]],
  [[67, 22], [68, 23]],
];

/** Where water collects and runs: which word, where on the sheet, how far. */
type Run = { word: number; x: number; y: number; len: number; at: number };
/** `dotted` words start with the dot of their last letter already there, because the camera has just come out of it. */
type Text = { words: Stroke[][]; gap: number; runs: Run[]; dotted?: boolean };

const NAME: Text = {
  words: [ALI, TLEIS],
  gap: 176,
  runs: [
    { word: 0, x: 70, y: 101, len: 74, at: 0.4 },
    { word: 0, x: 0, y: 101, len: 30, at: 1.6 },
    { word: 1, x: 31, y: 101, len: 96, at: 0.2 },
    { word: 1, x: 116, y: 101, len: 26, at: 2.2 },
    { word: 1, x: 184, y: 101, len: 58, at: 1 },
  ],
};
const HELLO: Text = {
  words: [SAY, HI],
  dotted: true,
  gap: 200,
  runs: [
    { word: 0, x: 27, y: 102, len: 60, at: 0.3 },
    { word: 0, x: 85, y: 99, len: 34, at: 1.4 },
    { word: 1, x: 3, y: 100, len: 88, at: 0.6 },
    { word: 1, x: 62, y: 91, len: 40, at: 1.9 },
  ],
};

/** Points along a Catmull-Rom curve, close enough together to draw as dots. */
function smooth(stroke: Stroke) {
  const out: Point[] = [];
  for (let i = 0; i < stroke.length - 1; i++) {
    const [a, b, c, d] = [stroke[Math.max(0, i - 1)], stroke[i], stroke[i + 1], stroke[Math.min(stroke.length - 1, i + 2)]];
    const steps = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 1.5));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const f = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
      out.push([f(0), f(1)]);
    }
  }
  out.push(stroke[stroke.length - 1]);
  return out;
}

const SPEED = 660;
const LIFT = 0.0375;
const planned = (text: Text) => {
  let at = 0;
  const strokes = text.words.flatMap((word, w) => {
    if (w) at += 0.08;
    return word.map((stroke) => {
      const points = smooth(stroke);
      const from = at;
      at += Math.max(0.035, (points.length * 1.5) / SPEED) + LIFT;
      return { word: w, points, from, to: at - LIFT };
    });
  });
  if (text.dotted) { const dot = strokes[strokes.length - 1]; dot.from = dot.to = -1; }
  return { ...text, strokes, time: Math.max(...strokes.map((s) => s.to)) };
};
export const WRITING = { name: planned(NAME), hello: planned(HELLO) };
export type Writing = keyof typeof WRITING;

type Place = { x: number; y: number; size: number; stacked: boolean };
const origins = (what: Writing, { x, y, size, stacked }: Place) => (word: number) => {
  const k = size / 100;
  return word === 0 ? [x, y] : stacked ? [x + 8 * k, y + 134 * k] : [x + WRITING[what].gap * k, y];
};
/** The dot on the last i, which is the way in and out of the reel. */
export function dotOf(what: Writing, at: Place) {
  const { strokes } = WRITING[what], word = what === "name" ? 0 : 1;
  const [px, py] = strokes.findLast((s) => s.word === word && s.points.length < 6)!.points[1];
  const [ox, oy] = origins(what, at)(word);
  return { x: ox + (px * at.size) / 100, y: oy + (py * at.size) / 100, r: at.size * 0.05 };
}

/** Draws the words as far as they have got after `t` seconds. Red is the finger, green the hand. `lens` is the part of the glass to draw, as its middle and how far in. */
export function write(ctx: CanvasRenderingContext2D, what: Writing, t: number, at: Place, lens: { x: number; y: number; z: number }) {
  const { size, stacked } = at;
  const { strokes, runs, time } = WRITING[what];
  const k = size / 100, origin = origins(what, at);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(lens.z, 0, 0, lens.z, ctx.canvas.width / 2 - lens.x * lens.z, ctx.canvas.height / 2 - lens.y * lens.z);
  ctx.lineCap = ctx.lineJoin = "round";
  /* The heel of a hand, dragged under the name so the skyline shows. */
  const palm = Math.min(1, (t - time - 0.12) / 0.25);
  if (palm > 0) {
    /* Where the wipe starts, how far it goes, and how much it bows. */
    const [x0, reach, y0, bow] = stacked ? [0.03, 0.97, 0.52, 0.018] : [0.075, 0.555, 0.585, 0.035];
    const { width: w, height: h } = ctx.canvas;
    const go = 1 - Math.pow(1 - palm, 3);
    ctx.globalCompositeOperation = "lighter";
    for (let lane = 0; lane < 23; lane++) {
      const off = (lane - 11) / 11;
      ctx.strokeStyle = `rgba(0,255,0,${(0.3 + 0.12 * Math.sin(lane * 2.7)) * (1 - off * off * 0.55)})`;
      ctx.lineWidth = h * 0.032;
      ctx.beginPath();
      const end = go * (0.97 - Math.abs(off - 0.1) * 0.09 + 0.022 * Math.sin(lane * 1.9));
      for (let i = 0; i <= 40; i++) {
        const u = (i / 40) * end;
        const px = (x0 + Math.abs(off) * 0.012 + u * reach) * w;
        const py = (y0 - Math.sin(u * 2.5) * bow + u * 0.02 + off * 0.098 * (0.72 + 0.28 * Math.sin(u * 3))) * h;
        if (i) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      }
      ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
  }
  for (const { word, points, from, to } of strokes) {
    if (t <= from) continue;
    const [ox, oy] = origin(word);
    const n = Math.max(2, Math.ceil(points.length * Math.min(1, (t - from) / (to - from))));
    const path = new Path2D();
    points.slice(0, n).forEach(([px, py], i) => (i ? path.lineTo(ox + px * k, oy + py * k) : path.moveTo(ox + px * k, oy + py * k)));
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = "rgba(82,0,0,1)";
    ctx.lineWidth = 14.5 * k;
    ctx.stroke(path);
    ctx.strokeStyle = "#f00";
    ctx.lineWidth = 9.6 * k;
    ctx.stroke(path);
  }
  for (const run of runs) {
    const p = Math.min(1, (t - time - run.at) / 7);
    if (p <= 0) continue;
    const [ox, oy] = origin(run.word);
    const down = run.len * (1 - Math.pow(1 - p, 2.2));
    const rx = ox + run.x * k;
    const ry = oy + run.y * k;
    ctx.strokeStyle = "#f00";
    ctx.lineWidth = 3 * k;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.bezierCurveTo(rx + 1.6 * k, ry + down * 0.3 * k, rx - 1.6 * k, ry + down * 0.7 * k, rx, ry + down * k);
    ctx.stroke();
    ctx.fillStyle = "#f00";
    ctx.beginPath();
    ctx.ellipse(rx, ry + down * k, 2.7 * k, 3.7 * k, 0, 0, 7);
    ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
}
