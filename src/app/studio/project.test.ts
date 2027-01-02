import assert from "node:assert/strict";
import { test } from "node:test";
import { FPS, clip, end, envelope, num, place, remove, setNum, snap, split, swap, timeAt, toggleKey, total, trim, used, type Clip } from "./project.ts";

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

test("splitting a ramp keeps the footage in one piece", () => {
  const c = shot({ ramp: "burst" }), [a, b] = split([c], 50);
  near(timeAt(a, 20), timeAt(c, 20));
  near(b.from, timeAt(c, 20));
  near(used(a) + used(b), used(c));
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
