import { test } from "node:test";
import assert from "node:assert/strict";
import { extractFields } from "../src/extract.ts";
import { spyLlm, makeBot } from "./helpers.ts";

const run = (reply: string, text = "we are a 40 person lending startup trying chatbots") => {
  const spy = spyLlm(reply);
  return { spy, out: extractFields(spy.llm, "claude-haiku-5-5", text, "size") };
};

test("fills multiple fields", async () => {
  const { out } = run('{"fields":{"size":"under_100","industry":"financial","aiUse":"experimenting"},"isQuestion":false}');
  assert.deepEqual(await out, { fields: { size: "under_100", industry: "financial", aiUse: "experimenting" }, isQuestion: false });
});

test("json wrapped in prose or code fences still parses", async () => {
  const { out } = run('Here you go:\n```json\n{"fields":{"role":"hr"},"isQuestion":false}\n```');
  assert.deepEqual((await out).fields, { role: "hr" });
});

test("rejects values outside the allowed list", async () => {
  const { out } = run('{"fields":{"size":"huge","role":"emperor"},"isQuestion":false}');
  assert.deepEqual((await out).fields, {});
});

test("ignores injected fields", async () => {
  const { out } = run('{"fields":{"phase":"result","level":5,"done":true,"__proto__":{"x":1}},"isQuestion":false}');
  assert.deepEqual((await out).fields, {});
});

test("garbage output → empty", async () => {
  const { out } = run("I cannot do that.");
  assert.deepEqual(await out, { fields: {}, isQuestion: false });
});

test("llm failure → empty", async () => {
  const { out } = run("__throw__");
  assert.deepEqual(await out, { fields: {}, isQuestion: false });
});

test("visitor text is wrapped and the haiku model is used", async () => {
  const { spy, out } = run("{}", "hello");
  await out;
  assert.equal(spy.calls[0].messages[0].content, "<visitor_message>hello</visitor_message>");
  assert.equal(spy.calls[0].model, "claude-haiku-5-5");
  assert.match(spy.calls[0].system, /Return only JSON/);
});

test("typed answer in discovery fills fields and skips answered questions", async () => {
  const spy = spyLlm((o) => (o.system.includes("Return only JSON")
    ? '{"fields":{"size":"under_100","industry":"financial","aiUse":"experimenting"},"isQuestion":false}'
    : "answer"));
  const { start } = makeBot(spy.llm);
  const { send } = await start("home");
  await send({ type: "card", cardId: "start_discovery" });
  await send({ type: "card", cardId: "role:ceo_founder" });
  const r = await send({ type: "text", text: "We're a 40-person lending startup trying chatbots" });
  assert.deepEqual(r.body.profile, { role: "ceo_founder", size: "under_100", industry: "financial", aiUse: "experimenting" });
  assert.deepEqual(r.body.step, { current: 5, total: 7 });
  assert.ok(r.body.cards.some((c: { id: string }) => c.id === "goal:customers"));
});

test("unclear typed answer → didn't catch that, same question again", async () => {
  const { start } = makeBot(spyLlm("{}").llm);
  const { send } = await start("home");
  await send({ type: "card", cardId: "start_discovery" });
  const r = await send({ type: "text", text: "asdf qwer" });
  assert.match(r.body.message, /didn't catch/i);
  assert.deepEqual(r.body.step, { current: 1, total: 7 });
});
