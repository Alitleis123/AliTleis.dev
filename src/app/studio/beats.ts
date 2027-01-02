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

/** Lays an even grid over the song at every tempo and keeps the one that lands on the most hits. */
export function findBeat(x: Float32Array, rate: number): Beat | undefined {
  const o = onsets(x, rate), fps = rate / HOP;
  if (o.length < fps * 4) return;
  const score = (gap: number, first: number) => {
    let s = 0, n = 0;
    for (let t = first; t < o.length - 1; t += gap) { const i = Math.floor(t); s += o[i] + (o[i + 1] - o[i]) * (t - i); n++; }
    return s / n;
  };
  let best = { s: 0, gap: 0, first: 0 };
  const look = (bpm: number, step: number) => {
    const gap = (60 / bpm) * fps;
    /* Twice or half a tempo lands on hits as well, so the ones people tap along to get a head start. */
    const like = Math.exp(-0.5 * (Math.log2(bpm / 115) / 0.9) ** 2);
    for (let first = 0; first < gap; first += step) { const s = score(gap, first) * like; if (s > best.s) best = { s, gap, first }; }
  };
  for (let bpm = 70; bpm < 180; bpm += 0.25) look(bpm, 2);
  const near = (60 * fps) / best.gap;
  for (let bpm = near - 0.3; bpm <= near + 0.3; bpm += 0.02) look(bpm, 0.5);
  return best.s ? { gap: best.gap / fps, first: Math.max(0, best.first / fps - 0.025) } : undefined;
}
