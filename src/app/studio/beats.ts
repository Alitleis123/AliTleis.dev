/** A song's beat: how many seconds between beats, and where the first one is. */
export type Beat = { gap: number; first: number };

const HOP = 256;

/** How much louder each moment is than the one before it, in the lows and in the highs. */
function onsets(x: Float32Array, rate: number) {
  const n = Math.floor(x.length / HOP), out = new Float32Array(n), k = 1 - Math.exp((-2 * Math.PI * 160) / rate), h = 1 - Math.exp((-2 * Math.PI * 2500) / rate);
  let low = 0, mid = 0, was = [0, 0];
  for (let i = 0; i < n; i++) {
    let a = 0, b = 0;
    for (let j = i * HOP; j < (i + 1) * HOP; j++) { low += k * (x[j] - low); mid += h * (x[j] - mid); a += low * low; b += (x[j] - mid) ** 2; }
    const now = [Math.log1p(a * 40), Math.log1p(b * 200)];
    out[i] = Math.max(0, now[0] - was[0]) + Math.max(0, now[1] - was[1]);
    was = now;
  }
  /* Only what stands out from the second around it counts. */
  const wide = Math.round(rate / HOP / 2), sum = new Float32Array(n + 1);
  for (let i = 0; i < n; i++) sum[i + 1] = sum[i] + out[i];
  return out.map((v, i) => { const a = Math.max(0, i - wide), b = Math.min(n, i + wide); return Math.max(0, v - (sum[b] - sum[a]) / (b - a)); });
}

/** Finds the tempo by how well the song matches itself one, two, three and four beats later, then slides an even grid over it until it lands on the most hits. */
export function findBeat(x: Float32Array, rate: number): Beat | undefined {
  const raw = onsets(x, rate), fps = rate / HOP, n = raw.length;
  if (n < fps * 4) return;
  /* A hit is a few steps wide, so being a hair off still counts. */
  const o = raw.map((_, i) => 0.25 * (raw[i - 2] ?? 0) + 0.7 * (raw[i - 1] ?? 0) + raw[i] + 0.7 * (raw[i + 1] ?? 0) + 0.25 * (raw[i + 2] ?? 0));
  const most = Math.min(n - 1, Math.ceil(fps * 4)), same = new Float32Array(most + 1);
  for (let lag = 1; lag <= most; lag++) { let s = 0; for (let i = lag; i < n; i++) s += o[i] * o[i - lag]; same[lag] = s / (n - lag); }
  const mean = same.reduce((a, b) => a + b, 0) / most, at = (lag: number) => { const i = Math.floor(lag); return same[i] + ((same[i + 1] ?? same[i]) - same[i]) * (lag - i) - mean; };
  let best = { s: 0, gap: 0 };
  for (let bpm = 70; bpm < 180; bpm += 0.25) {
    const gap = (60 / bpm) * fps;
    /* Twice or half a tempo matches as well, so the ones people tap along to get a head start. */
    const s = (at(gap) + at(2 * gap) + at(3 * gap) + at(4 * gap)) * Math.exp(-0.5 * (Math.log2(bpm / 115) / 0.9) ** 2);
    if (s > best.s) best = { s, gap };
  }
  /* Silence, or nothing that repeats. */
  if (!best.gap) return;
  const near = (60 * fps) / best.gap;
  let grid = { s: -1, gap: 0, first: 0 };
  for (let bpm = near - 1; bpm <= near + 1; bpm += 0.02) {
    const gap = (60 / bpm) * fps;
    for (let first = 0; first < gap; first++) {
      let s = 0, k = 0;
      for (let t = first; t < n - 1; t += gap) { const i = Math.floor(t); s += o[i] + (o[i + 1] - o[i]) * (t - i); k++; }
      if (s / k > grid.s) grid = { s: s / k, gap, first };
    }
  }
  return { gap: grid.gap / fps, first: Math.max(0, grid.first / fps - 0.025) };
}
