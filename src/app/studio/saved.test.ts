import assert from "node:assert/strict";
import { test } from "node:test";
import { findBeat } from "./beats.ts";
import { clip } from "./project.ts";
import { readSaved } from "./saved.ts";

const good = clip({ track: "V1", at: 5, len: 20, media: "a", x: [{ f: 0, v: 1 }], cut: { id: "flash", len: 10 }, fx: [{ id: "e", type: "glow", when: "hold", fade: 12, v: { amt: 0.4 } }] });

test("a saved project comes back the way it was", () => {
  const back = readSaved(JSON.stringify({ clips: [good], size: [720, 1280] }))!;
  assert.deepEqual(back.size, [720, 1280]);
  const [c] = back.clips;
  assert.deepEqual([c.id, c.at, c.len, c.media, c.x, c.cut, c.fx[0].v.amt], [good.id, 5, 20, "a", [{ f: 0, v: 1 }], { id: "flash", len: 10 }, 0.4]);
});

test("anything broken is left out and never throws", () => {
  for (const bad of [null, "", "{", "{}", "[]", "3", '{"clips":5}', '{"clips":[null,1,{}]}']) assert.equal(readSaved(bad), undefined, `${bad}`);
  assert.deepEqual(readSaved('{"clips":[]}')?.clips, []);
  const odd = { ...good, id: "odd", speed: "fast", ramp: "up", x: [{ f: null }], crop: 4, fx: [{ id: "a", type: "gone" }, null], cut: { id: "gone" }, words: 7, blend: "x", link: { href: "javascript:alert(1)" } };
  const back = readSaved(JSON.stringify({ clips: [good, good, odd, { ...good, id: "z", len: 0 }], size: ["a", 1e9] }))!;
  assert.equal(back.size, undefined);
  assert.deepEqual(back.clips.map((c) => c.id), [good.id, "odd"]);
  const c = back.clips[1];
  assert.deepEqual([c.speed, c.ramp, c.x, c.crop, c.fx, c.cut, c.words, c.blend, c.link], [1, "even", 0, [0, 0, 0, 0], [], undefined, undefined, "normal", undefined]);
});

test("silence has no beat", () => assert.equal(findBeat(new Float32Array(44100 * 5), 44100), undefined));

test("a steady click gives its tempo", () => {
  const x = new Float32Array(44100 * 12);
  for (let t = 0.3; t < 12; t += 0.5) for (let i = 0; i < 400; i++) x[Math.floor(t * 44100) + i] = Math.sin(i / 3) * (1 - i / 400);
  const b = findBeat(x, 44100)!;
  assert.ok(Math.abs(b.gap - 0.5) < 0.002, `${b.gap}`);
});
