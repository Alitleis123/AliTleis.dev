import type { Library, Strip } from "./media";
import { peakAt } from "./media";
import { FPS, clamp, end, keysOf, timeAt, type Clip, type TrackId } from "./project";

export const RULER = 26;
export type Row = { track: TrackId; top: number; h: number };
const AMBER = "#ffba76";

const thumb = (x: CanvasRenderingContext2D, s: Strip, t: number, left: number, top: number, w: number, h: number) => {
  const i = clamp(Math.floor(t / s.gap), 0, s.n - 1);
  x.drawImage(s.img, (i % s.cols) * s.w, Math.floor(i / s.cols) * s.h, s.w, s.h, left, top, w, h);
};

/** Draws the part of the timeline that is in view: the ruler, the beats, and what is inside each clip. */
export function drawTracks(x: CanvasRenderingContext2D, o: { clips: Clip[]; lib: Library; rows: Row[]; beats: number[]; picked: Set<string>; off: Set<TrackId>; zoom: number; left: number; w: number; h: number; mono: string }) {
  const { clips, lib, rows, zoom, left, w, h } = o, X = (f: number) => f * zoom - left;
  x.clearRect(0, 0, w, h);
  for (const r of rows) { x.fillStyle = r.track[0] === "V" ? "#111113" : "#0f1312"; x.fillRect(0, r.top, w, r.h); }

  /* A label every so many seconds, as close together as they fit. */
  const every = [1, 2, 5, 10, 15, 30, 60, 120].find((s) => s * FPS * zoom > 62) ?? 300, minor = every * FPS * zoom > 300 ? every / 10 : every / 5;
  x.font = `10.5px ${o.mono}`; x.textBaseline = "middle"; x.fillStyle = "#b8b5b9"; x.strokeStyle = "#ffffff38"; x.beginPath();
  for (let s = Math.floor(left / zoom / FPS / minor) * minor; X(s * FPS) < w; s += minor) {
    const px = Math.round(X(s * FPS)) + 0.5, big = Math.abs(s / every - Math.round(s / every)) < 1e-6;
    x.moveTo(px, RULER - (big ? 9 : 4)); x.lineTo(px, RULER);
    if (big && s >= 0) { const n = Math.round(s); x.fillText(`${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`, px + 5, RULER / 2 - 1); }
  }
  x.stroke();

  /* The beats of the song, so a cut can be put on one by eye. */
  if (o.beats.length && (o.beats[1] - o.beats[0]) * zoom > 5) {
    x.fillStyle = "#ffba7626";
    for (const b of o.beats) { const px = X(b); if (px > -1 && px < w) x.fillRect(Math.round(px), RULER, 1, h); }
    x.fillStyle = "#ffba76b0";
    for (const b of o.beats) { const px = X(b); if (px > -1 && px < w) x.fillRect(Math.round(px) - 1, RULER - 2, 3, 2); }
  }

  for (const r of rows) for (const c of clips) {
    if (c.track !== r.track || X(end(c)) < 0 || X(c.at) > w) continue;
    const a = X(c.at), b = X(end(c)), top = r.top + 1, high = r.h - 2, m = lib.get(c.media), s = lib.has(c.media), sound = r.track[0] === "A";
    const from = Math.max(a, 0), to = Math.min(b, w), picked = o.picked.has(c.id);
    x.save();
    x.globalAlpha = o.off.has(r.track) ? 0.35 : 1;
    x.beginPath(); x.roundRect(a + 0.5, top, Math.max(1, b - a - 1), high, Math.min(5, (b - a) / 3)); x.clip();
    x.fillStyle = sound ? "#153631" : c.words ? "#4a3018" : m ? "#271d17" : "#2b2b31";
    x.fillRect(from, top, to - from, high);
    const tw = (high * 16) / 9, at = (px: number) => timeAt(c, clamp((px - a) / zoom, 0, c.len));
    if (m?.kind === "image" && s?.image) {
      const k = Math.max(tw / s.w, high / s.h);
      for (let px = a + Math.floor((from - a) / tw) * tw; px < to; px += tw) x.drawImage(s.image, (s.w - tw / k) / 2, (s.h - high / k) / 2, tw / k, high / k, px, top, tw, high);
    } else if (s?.strip) for (let px = a + Math.floor((from - a) / tw) * tw; px < to; px += tw) thumb(x, s.strip, at(Math.min(px + tw / 2, b)), px, top, tw, high);
    if (s?.peaks && (sound || c.len * zoom > 30)) {
      const tall = sound ? high - 4 : 12, base = top + high - 2;
      x.fillStyle = sound ? "#61ae9d" : "#8fd6c5b0"; x.beginPath();
      for (let px = Math.floor(from / 3) * 3; px < to; px += 3) { if (px < a) continue; const v = Math.max(1, (peakAt(s, at(px)) / 255) * tall); x.rect(px, base - v, 2, v); }
      x.fill();
    }
    if (!sound && m) { const g = x.createLinearGradient(0, top + high * 0.35, 0, top + high); g.addColorStop(0, "#100b0800"); g.addColorStop(1, "#100b08d9"); x.fillStyle = g; x.fillRect(from, top, to - from, high); }
    if (b - a > 26) {
      x.fillStyle = picked ? "#ffcf99" : "#fffdf8"; x.font = `500 11px ${o.mono}`; x.textBaseline = sound ? "top" : "alphabetic";
      const name = c.words ? c.words.text.replace(/\n/g, " ") : m?.name ?? (c.media ? "Missing file" : "Adjustment"), speed = Math.abs(c.speed - 1) > 0.01 || c.back ? ` ${c.back ? "-" : ""}${Math.round(c.speed * 100)}%` : "";
      x.fillText(name + speed, Math.max(a, 0) + 7, sound ? top + 5 : top + high - (picked && keysOf(c).length ? 16 : 7));
    }
    if (c.fx.length && b - a > 34) { x.fillStyle = "#17100b"; x.beginPath(); x.roundRect(b - 23, top + high - 18, 18, 13, 3); x.fill(); x.fillStyle = AMBER; x.font = `600 9px ${o.mono}`; x.textBaseline = "middle"; x.fillText("fx", b - 19.5, top + high - 11.5); }
    x.fillStyle = "#0009";
    if (c.fadeIn) { x.beginPath(); x.moveTo(a, top); x.lineTo(a + c.fadeIn * zoom, top); x.lineTo(a, top + high); x.fill(); }
    if (c.fadeOut) { x.beginPath(); x.moveTo(b, top); x.lineTo(b - c.fadeOut * zoom, top); x.lineTo(b, top + high); x.fill(); }
    if (picked) { x.fillStyle = AMBER; for (const f of keysOf(c)) { const px = a + f * zoom, y = top + high - 7; x.beginPath(); x.moveTo(px, y - 4); x.lineTo(px + 4, y); x.lineTo(px, y + 4); x.lineTo(px - 4, y); x.fill(); } }
    x.restore();
  }

  for (const r of rows) for (const c of clips) {
    if (c.track !== r.track || !c.cut) continue;
    const wide = Math.max(9, c.cut.len * zoom), px = X(c.at) - wide / 2, top = r.top + 3;
    if (px > w || px + wide < 0) continue;
    x.fillStyle = "#ffba76d9"; x.beginPath(); x.roundRect(px, top, wide, 12, 3); x.fill();
    x.fillStyle = "#1b110a"; x.beginPath(); const mid = px + wide / 2; x.moveTo(mid - 4, top + 3); x.lineTo(mid, top + 6); x.lineTo(mid - 4, top + 9); x.moveTo(mid + 4, top + 3); x.lineTo(mid, top + 6); x.lineTo(mid + 4, top + 9); x.fill();
  }
}
