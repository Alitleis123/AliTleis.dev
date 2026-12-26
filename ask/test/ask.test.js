import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

process.env.KV_REST_API_URL = "https://kv.test";
process.env.KV_REST_API_TOKEN = "test-token";
delete process.env.VERCEL_ENV;
const { POST, OFF_TOPIC } = await import("../api/ask.js");

const calls = [];
const counters = new Map();
let counterDown;
let openAI;
beforeEach(() => {
  calls.length = 0;
  counters.clear();
  counterDown = false;
  process.env.OPENAI_API_KEY = "openai-test";
  process.env.GEMINI_API_KEY = "gemini-test";
  openAI = Response.json({
    status: "completed",
    output: [
      { type: "reasoning", content: [{ type: "reasoning_text", text: "Private" }] },
      { type: "message", content: [{ type: "output_text", text: "Test answer" }] },
    ],
  });
});

globalThis.fetch = async (url, init) => {
  if (url.endsWith("/ask-context.txt")) return new Response("Sample profile");
  if (url.startsWith("https://api.ipapi.is/")) return Response.json({});
  if (url === "https://kv.test/pipeline") {
    const commands = JSON.parse(init.body);
    if (counterDown && commands[0][0] === "INCR") return new Response(null, { status: 503 });
    return Response.json(commands.map(([cmd, key]) => {
      if (cmd !== "INCR") return { result: 1 };
      const result = (counters.get(key) ?? 0) + 1;
      counters.set(key, result);
      return { result };
    }));
  }
  calls.push({ url, headers: init.headers, body: JSON.parse(init.body) });
  if (url === "https://api.openai.com/v1/responses") return openAI.clone();
  if (url.startsWith("https://generativelanguage.googleapis.com/")) {
    return Response.json({
      candidates: [{ finishReason: "STOP", content: { parts: [{ text: "Backup answer" }] } }],
    });
  }
  throw new Error("Unexpected request");
};

function ask(post = POST, ip = "") {
  return post(new Request("https://api.test/api/ask", {
    method: "POST",
    headers: { "x-forwarded-for": ip },
    body: JSON.stringify({
      history: [{ q: "First question", a: "First reply" }],
      question: "Follow-up",
    }),
  }));
}

test("OpenAI receives the profile and follow-up, and only the answer goes back", async () => {
  const res = await ask();
  assert.deepEqual(await res.json(), { answer: "Test answer", model: "gpt-6-luna" });
  assert.equal(calls.length, 1);
  const { headers, body } = calls[0];
  assert.equal(headers.Authorization, "Bearer openai-test");
  assert.equal(body.store, false);
  assert.match(body.instructions, /Sample profile/);
  assert.match(body.instructions, /only answer questions about Ali and about this portfolio/);
  assert.ok(body.instructions.includes(`reply with exactly this and nothing more: "${OFF_TOPIC}"`));
  assert.deepEqual(body.input, [
    { role: "user", content: "First question" },
    { role: "assistant", content: "First reply" },
    { role: "user", content: "Follow-up" },
  ]);
});

test("Gemini still works without an OpenAI key", async () => {
  delete process.env.OPENAI_API_KEY;
  const res = await ask();
  assert.equal((await res.json()).answer, "Backup answer");
  assert.equal(counters.size, 0);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].headers["x-goog-api-key"], "gemini-test");
  assert.deepEqual(calls[0].body.contents[1], { role: "model", parts: [{ text: "First reply" }] });
});

test("two instances share 100 OpenAI calls until Eastern midnight", async (t) => {
  const { POST: other } = await import("../api/ask.js?other-instance");
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-07-02T03:59:59Z") });
  const replies = await Promise.all(Array.from({ length: 105 }, (_, i) =>
    ask(i % 2 ? POST : other, `192.0.2.${i + 1}`).then((res) => res.json())));
  assert.equal(replies.filter((r) => r.model === "gpt-6-luna").length, 100);
  assert.equal(replies.filter((r) => r.answer === "Backup answer").length, 5);
  assert.equal(calls.filter((c) => c.url.startsWith("https://api.openai.com/")).length, 100);
  assert.equal(counters.size, 1);
  t.mock.timers.tick(1000);
  const next = await ask(other, "192.0.2.1");
  assert.equal((await next.json()).model, "gpt-6-luna");
  assert.equal(counters.size, 2);
});

test("an unavailable counter skips OpenAI", async () => {
  counterDown = true;
  const res = await ask();
  assert.equal((await res.json()).answer, "Backup answer");
  assert.equal(calls.length, 1);
});

test("exhausted OpenAI credits fall back without forwarding credentials", async () => {
  openAI = Response.json({ error: { code: "credit_balance_exhausted" } }, { status: 429 });
  const res = await ask();
  assert.equal((await res.json()).answer, "Backup answer");
  assert.equal(calls.length, 2);
  assert.deepEqual([...counters.values()], [1]);
  assert.equal(calls[1].headers.Authorization, undefined);
});

test("without either provider, the browser can take over without a model request", async () => {
  delete process.env.GEMINI_API_KEY;
  delete process.env.OPENAI_API_KEY;
  assert.equal((await ask()).status, 503);
  assert.equal(calls.length, 0);
});

test("a truncated OpenAI response never becomes a chat answer", async () => {
  delete process.env.GEMINI_API_KEY;
  openAI = Response.json({
    status: "incomplete",
    output: [{ type: "message", content: [{ type: "output_text", text: "A partial" }] }],
  });
  assert.equal((await ask()).status, 502);
  assert.equal(calls.length, 1);
});
