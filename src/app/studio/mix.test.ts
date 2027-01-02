import assert from "node:assert/strict";
import { test } from "node:test";
import { MIXES, mix } from "./mix.ts";
import { clip, end, newFx, type Clip } from "./project.ts";

const row = Array.from({ length: 24 }, (_, i) => clip({ track: "V1", at: i * 24, len: i === 5 ? 9 : 24, media: `m${i}` }));
const song = clip({ track: "A1", at: 0, len: 600, media: "song" }), title = clip({ track: "V3", at: 10, len: 40, words: { text: "hi", font: "serif", size: 0.2, color: "#fff", outline: false, enter: "cut" } });
const all = [...row, song, title], loud = (c: Clip) => (c.at * 7) % 24 + (c.at / 24) % 5;

test("a mix changes how clips look and never when they play", () => {
  for (const m of MIXES) {
    const out = mix(all, m, loud);
    assert.equal(out.length, all.length);
    out.forEach((c, i) => {
      assert.deepEqual([c.id, c.track, c.at, c.len, c.media, c.from, c.speed], [all[i].id, all[i].track, all[i].at, all[i].len, all[i].media, all[i].from, all[i].speed]);
      if (c.track === "V1") assert.ok(c.fx.length); else assert.equal(c, all[i]);
    });
  }
});

test("transitions only go where two clips touch and there is room", () => {
  for (const m of MIXES) {
    const out = mix(all, m, loud);
    assert.equal(out[0].cut, undefined);
    assert.equal(out[5].cut, undefined);
    assert.equal(out[6].cut, undefined, "clip 5 is short, so there is a hole before clip 6");
    for (const c of out) if (c.cut) assert.ok(c.cut.len <= c.len && out.some((b) => end(b) === c.at));
  }
});

test("flashes stay more than a second apart", () => {
  for (const m of MIXES) {
    const at = mix(all, m, () => 0).concat(mix(all, m, loud)).filter((c) => c.cut?.id === "flash" || c.fx.some((e) => e.type === "flash" || e.type === "invert")).map((c) => c.at);
    for (let i = 1; i < at.length; i++) assert.ok(at[i] < at[i - 1] || at[i] - at[i - 1] >= 40);
  }
});

test("another press swaps the look, and clips changed by hand stay", () => {
  const mine = { ...row[3], fx: [newFx("ink")] }, zoomed = { ...row[4], scale: 1.4 };
  const one = mix([...row.slice(0, 3), mine, zoomed], MIXES[0], loud), two = mix(one, MIXES[1], loud);
  assert.deepEqual([one[3], one[4], two[3], two[4]], [mine, zoomed, mine, zoomed]);
  assert.ok(two[0].fx.length && two[0].fx.every((e) => e.type !== "bloom"));
  const done = [mine];
  assert.equal(mix(done, MIXES[0], loud), done);
});
