import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

delete process.env.KV_REST_API_URL;
delete process.env.KV_REST_API_TOKEN;
const { POST } = await import("../api/ask.js");

const calls = [];
let openAI;
beforeEach(() => {
  calls.length = 0;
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
  calls.push({ url, headers: init.headers, body: JSON.parse(init.body) });
  if (url === "https://api.openai.com/v1/responses") return openAI;
  if (url.startsWith("https://generativelanguage.googleapis.com/")) {
    return Response.json({
      candidates: [{ finishReason: "STOP", content: { parts: [{ text: "Backup answer" }] } }],
    });
  }
  throw new Error("Unexpected request");
};

function ask() {
  return POST(new Request("https://api.test/api/ask", {
    method: "POST",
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
  assert.equal(calls.length, 1);
  assert.equal(calls[0].headers["x-goog-api-key"], "gemini-test");
  assert.deepEqual(calls[0].body.contents[1], { role: "model", parts: [{ text: "First reply" }] });
});

test("exhausted OpenAI credits fall back without forwarding credentials", async () => {
  openAI = Response.json({ error: { code: "credit_balance_exhausted" } }, { status: 429 });
  const res = await ask();
  assert.equal((await res.json()).answer, "Backup answer");
  assert.equal(calls.length, 2);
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
