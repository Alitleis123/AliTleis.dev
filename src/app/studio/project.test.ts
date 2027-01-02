import assert from "node:assert/strict";
import { test } from "node:test";
import { FPS, clip, end, envelope, joined, keysOf, moveKeys, num, place, remove, retime, setNum, snap, split, swap, timeAt, toggleKey, total, trim, used, type Clip } from "./project.ts";

const shot = (c: Partial<Clip> = {}) => clip({ track: "V1", at: 30, len: 60, media: "a", from: 10, ...c });
const spans = () => ({ from: 9, to: 14 });
const near = (a: number, b: number, by = 1e-9) => assert.ok(Math.abs(a - b) < by, `${a} is not ${b}`);

test("splitting keeps every frame showing what it showed", () => {
  for (const c of [shot(), shot({ speed: 0.5 }), shot({ back: true }), shot({ back: true, speed: 2 })]) {
    const [a, b] = split([c], 50);
    assert.deepEqual([a.at, a.len, b.at, b.len], [30, 20, 50, 40]);
    for (let f = 0; f < 60; f++) near(f < 20 ? timeAt(a, f) : timeAt(b, f - 20), timeAt(c, f));
  }
});

test("splitting or trimming a ramp changes none of its frames", () => {
  for (const ramp of ["burst", "rush", "dip"] as const) for (const back of [false, true]) {
    const c = shot({ ramp, back }), [a, b] = split([c], 50), [d, e] = split([b], 70);
    for (let f = 0; f <= 60; f++) near(f < 20 ? timeAt(a, f) : f < 40 ? timeAt(d, f - 20) : timeAt(e, f - 40), timeAt(c, f));
    const late = trim(c, "start", 60, spans), short = trim(c, "end", 60, spans);
    for (let f = 0; f < 30; f++) { near(timeAt(late, f), timeAt(c, f + 30)); near(timeAt(short, f), timeAt(c, f)); }
    const again = trim(late, "start", 30, spans);
    for (let f = 0; f < 60; f++) near(timeAt(again, f), timeAt(c, f));
    for (const side of ["start", "end"] as const) { const t = trim(c, side, side === "start" ? 0 : 999, spans); assert.ok(t.from > 9 - 1e-5 && t.from + used(t) < 14 + 1e-5 && t.len > 60); }
  }
});

test("the second half of a cut carries on instead of starting over", () => {
  const e = { id: "e", type: "flash", fade: 10, v: {} }, [, b] = split([shot({ words: { text: "a", font: "sans", size: 1, color: "", outline: false, enter: "rise" }, fx: [{ ...e, when: "hit" }, { ...e, when: "hold" }] })], 50);
  assert.equal(b.words?.late, 20);
  assert.equal(split([b], 60)[1].words?.late, 30);
  assert.deepEqual(b.fx.map((x) => x.when), ["hold"]);
});

test("a new speed keeps the cuts where they are", () => {
  const slow = retime(shot(), 0.5, spans), fast = retime(shot(), 4, spans), back = retime(shot({ back: true }), 0.5, spans);
  assert.deepEqual([slow.at, slow.len, slow.from, used(slow)], [30, 60, 10, 1]);
  assert.deepEqual([fast.len, fast.from, used(fast)], [30, 10, 4]);
  near(timeAt(back, 0), 12);
});

test("a stretch never leaves a clip without a frame", () => {
  const tiny = split([shot({ speed: 0.1, ramp: "rush" })], 31)[0], s = trim(tiny, "end", 31, spans, true);
  assert.ok(s.len >= 1 && Number.isFinite(s.speed));
});

test("keys move together and replace what was there", () => {
  const c = moveKeys(shot({ x: [{ f: 0, v: 0 }, { f: 10, v: 1 }, { f: 20, v: 2 }], y: [{ f: 10, v: 5 }] }), 10, 20);
  assert.deepEqual(keysOf(c), [0, 20]);
  assert.deepEqual([c.x, c.y], [[{ f: 0, v: 0 }, { f: 20, v: 1 }], [{ f: 20, v: 5 }]]);
});

test("clips that touch are joined and a gap breaks it", () => {
  const [a, b, c, d] = [0, 60, 120, 190].map((at) => shot({ at }));
  assert.ok(joined([a, b, c, d], a, c));
  assert.ok(!joined([a, b, c, d], a, d));
});

test("splitting moves the keys with their picture and only touches the clips it was given", () => {
  const c = shot({ x: [{ f: 0, v: 0 }, { f: 40, v: 1 }] }), other = shot({ track: "V2" });
  const out = split([c, other], 50, new Set([c.id]));
  assert.equal(out.length, 3);
  near(num(out[1].x, 0), num(c.x, 20));
  near(num(out[1].x, 20), 1);
  assert.equal(split([c], 30).length, 1);
  assert.equal(split([c], 90).length, 1);
});

test("trimming stops where the footage does", () => {
  assert.equal(trim(shot(), "end", 999, spans).len, 120);
  const s = trim(shot(), "start", 0, spans);
  assert.deepEqual([s.at, s.len, s.from], [0, 90, 9]);
  const inside = trim(shot(), "start", 45, spans);
  near(timeAt(inside, 0), timeAt(shot(), 15));
  assert.equal(end(inside), 90);
});

test("trimming a clip that runs backwards keeps the same frames on screen", () => {
  const c = shot({ back: true });
  near(timeAt(trim(c, "start", 40, spans), 0), timeAt(c, 10));
  near(timeAt(trim(c, "end", 70, spans), 5), timeAt(c, 5));
  assert.equal(trim(c, "start", -50, spans).at, 0);
  assert.equal(trim(c, "end", 999, spans).len, 90);
});

test("stretching keeps the footage and changes the speed", () => {
  const s = trim(shot(), "end", 150, spans, true);
  assert.equal(s.len, 120);
  near(s.speed, 0.5);
  near(used(s), used(shot()));
  assert.equal(end(trim(shot(), "start", 60, spans, true)), 90);
});

test("a clip with no footage can be any length", () => assert.equal(trim(clip({ track: "V3", at: 0, len: 10 }), "end", 900, spans).len, 900));

test("putting a clip down cuts away what was under it", () => {
  const long = shot({ at: 0, len: 90 }), other = shot({ track: "V2", at: 0 }), out = place([long, other], [shot({ at: 30, len: 30 })]);
  assert.deepEqual(out.filter((c) => c.track === "V1").map((c) => [c.at, c.len]).sort((a, b) => a[0] - b[0]), [[0, 30], [30, 30], [60, 30]]);
  assert.equal(out.length, 4);
  const moved = { ...long, at: 10 };
  assert.deepEqual(place([long], [moved]), [moved]);
});

test("removing leaves a gap unless it is asked to close it", () => {
  const [a, b, c] = [0, 60, 120].map((at) => shot({ at })), other = shot({ track: "A1", at: 120 });
  assert.equal(total(remove([a, b, c], new Set([b.id]))), 180);
  const out = remove([a, b, c, other], new Set([a.id, b.id]), true);
  assert.deepEqual(out.map((x) => x.at), [0, 120]);
});

test("swapping keeps the slot and slows short footage down to fill it", () => {
  const c = swap(shot({ len: 60, back: true }), "b", { from: 3, to: 4 });
  assert.deepEqual([c.at, c.len, c.from, c.speed, c.back], [30, 60, 3, 0.5, false]);
  assert.equal(swap(shot(), "c", { from: 0, to: 20 }).speed, 1);
  assert.equal(swap(shot(), "photo", undefined).speed, 1);
});

test("keys ease, and the last one leaves its number behind", () => {
  let n = toggleKey(0.5, 10);
  n = setNum(n, 30, 1);
  assert.deepEqual([num(n, 0), num(n, 20), num(n, 99)], [0.5, 0.75, 1]);
  n = toggleKey(n, 10);
  assert.equal(toggleKey(n, 30), 1);
});

test("snapping takes the closest point in reach", () => {
  assert.deepEqual(snap([10, 40], [12, 39, 90], 5), { by: -1, to: 39 });
  assert.equal(snap([10], [90], 5).by, 0);
});

test("hits fade and holds don't", () => {
  const e = { id: "", type: "flash", fade: 10, v: {} };
  assert.equal(envelope({ ...e, when: "hold" }, 500, 3), 1);
  assert.equal(envelope({ ...e, when: "hit" }, 0, 3), 1);
  assert.equal(envelope({ ...e, when: "hit" }, 10, 0), 0);
  assert.equal(envelope({ ...e, when: "beat" }, 500, 5), 0.25);
  assert.equal(FPS, 30);
});
