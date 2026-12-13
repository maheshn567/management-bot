import { test } from "node:test";
import assert from "node:assert/strict";
import { makeBot, spyLlm, ORIGIN } from "./helpers.ts";

const open = { pageId: "home", pageType: "home", event: { type: "open" } };

test("403 for unknown origin", async () => {
  const { post } = makeBot(spyLlm().llm);
  assert.equal((await post(open, { origin: "https://evil.example" })).status, 403);
});

test("204 preflight", async () => {
  const { handler } = makeBot(spyLlm().llm);
  const res = await handler(new Request("http://x/chat", { method: "OPTIONS", headers: { origin: ORIGIN } }));
  assert.equal(res.status, 204);
  assert.equal(res.headers.get("access-control-allow-origin"), ORIGIN);
});

test("413 when body > 8192", async () => {
  const { post } = makeBot(spyLlm().llm);
  assert.equal((await post({ ...open, pad: "x".repeat(9000) })).status, 413);
});

test("400 for bad event", async () => {
  const { post } = makeBot(spyLlm().llm);
  assert.equal((await post({ pageId: "home", pageType: "home", event: { type: "dance" } })).status, 400);
  assert.equal((await post("not json")).status, 400);
  assert.equal((await post({ pageId: "../x", pageType: "home", event: { type: "open" } })).status, 400);
});

test("open on home returns greeting + 3 cards", async () => {
  const { first } = await makeBot(spyLlm().llm).start("home");
  assert.equal(first.status, 200);
  assert.match(first.body.message, /Hi there 👋/);
  assert.deepEqual(first.body.cards.map((c: { label: string }) => c.label), ["What does Acme AI do?", "Check my AI readiness", "Talk to someone"]);
  assert.equal(first.body.phase, "greet");
  assert.match(first.body.conversationId, /^[0-9a-f-]{36}$/);
});

test("open on article returns article cards", async () => {
  const { first } = await makeBot(spyLlm().llm).start("article");
  assert.deepEqual(first.body.cards.map((c: { id: string }) => c.id), ["summarize", "start_discovery", "talk"]);
});

test("text in help phase calls llm with wrapped visitor text and last ≤10 messages", async () => {
  const spy = spyLlm();
  const { send } = await makeBot(spy.llm).start("home");
  for (let i = 0; i < 7; i++) await send({ type: "text", text: `question ${i}` });
  const last = spy.calls.at(-1)!;
  assert.ok(last.messages.length <= 10);
  assert.equal(last.messages.at(-1)!.content, "<visitor_message>question 6</visitor_message>");
  assert.equal(last.messages[0].role, "user");
  assert.equal(last.maxTokens, 500);
});

test("message over 2000 chars → 400", async () => {
  const { send } = await makeBot(spyLlm().llm).start();
  assert.equal((await send({ type: "text", text: "a".repeat(2001) })).status, 400);
});

test("11th typed message in a minute → 429", async () => {
  const { send } = await makeBot(spyLlm().llm).start("home", "home", "9.9.9.9");
  const statuses = [];
  for (let i = 0; i < 11; i++) statuses.push((await send({ type: "text", text: "hi" })).status);
  assert.equal(statuses.at(-1), 429);
  assert.equal(statuses.filter((s) => s === 200).length, 10);
});

test("rate limit resets after a minute", async () => {
  const bot = makeBot(spyLlm().llm);
  const { send } = await bot.start("home", "home", "8.8.8.8");
  for (let i = 0; i < 11; i++) await send({ type: "text", text: "hi" });
  bot.advance(61_000);
  assert.equal((await send({ type: "text", text: "hi" })).status, 200);
});

test("turn 41 → reply suggests handoff, no llm call", async () => {
  const spy = spyLlm();
  const bot = makeBot(spy.llm);
  const { send } = await bot.start("home", "home", "7.7.7.7");
  for (let i = 0; i < 39; i++) { bot.advance(10_000); await send({ type: "text", text: "hi" }); }
  const before = spy.calls.length;
  bot.advance(10_000);
  const r = await send({ type: "text", text: "one more" });
  assert.equal(r.status, 200);
  assert.equal(spy.calls.length, before);
  assert.ok(r.body.cards.some((c: { id: string }) => c.id === "talk"));
});

test("unknown conversationId starts fresh", async () => {
  const { post } = makeBot(spyLlm().llm);
  const id = "11111111-1111-4111-8111-111111111111";
  const r = await post({ ...open, conversationId: id });
  assert.equal(r.status, 200);
  assert.notEqual(r.body.conversationId, id);
  assert.equal(r.body.phase, "greet");
});

test("llm error → fallback message + talk card", async () => {
  const { send } = await makeBot(spyLlm("__throw__").llm).start();
  const r = await send({ type: "text", text: "hello?" });
  assert.equal(r.status, 200);
  assert.match(r.body.message, /couldn't answer/i);
  assert.ok(r.body.cards.some((c: { id: string }) => c.id === "talk"));
});

test("after 2 answers the reply includes start_discovery card", async () => {
  const { send } = await makeBot(spyLlm().llm).start();
  const a = await send({ type: "text", text: "q1" });
  assert.ok(!a.body.cards.some((c: { id: string }) => c.id === "start_discovery"));
  const b = await send({ type: "text", text: "q2" });
  assert.ok(b.body.cards.some((c: { id: string }) => c.id === "start_discovery"));
});

test("summarize card on article calls llm with a summarize instruction", async () => {
  const spy = spyLlm("Short summary.");
  const { send } = await makeBot(spy.llm).start("article");
  const r = await send({ type: "card", cardId: "summarize" });
  assert.equal(r.body.message, "Short summary.");
  assert.match(spy.calls[0].messages.at(-1)!.content, /summar/i);
  assert.match(spy.calls[0].system, /AI agents for business/);
});

test("tapping through discovery quickly is not rate limited", async () => {
  const { send } = await makeBot(spyLlm("{}").llm).start("home", "home", "6.6.6.6");
  const cards = ["start_discovery", "role:hr", "size:under_100", "industry:software", "aiUse:experimenting", "goal:train", "blocker:no_skills", "approach:advice", "email_report"];
  for (const cardId of cards) assert.equal((await send({ type: "card", cardId })).status, 200, cardId);
});

test("after the article summary, the apply-to-my-company card stays available", async () => {
  const { send } = await makeBot(spyLlm("Summary.").llm).start("article");
  const r = await send({ type: "card", cardId: "summarize" });
  assert.deepEqual(r.body.cards.map((c: { id: string }) => c.id), ["start_discovery", "talk"]);
});

test("Q&A calls ask for caching and share one system prompt per page", async () => {
  const { llm, calls } = spyLlm("answer");
  const { start } = makeBot(llm);
  const v1 = await start("article", "ai-agents-for-business", "10.1.1.1");
  await v1.send({ type: "text", text: "What is an agent?" });
  await v1.send({ type: "text", text: "And a second question?" });
  const v2 = await start("article", "ai-agents-for-business", "10.1.1.2");
  await v2.send({ type: "text", text: "Totally different question" });
  const qa = calls.filter((c) => c.model.includes("sonnet"));
  assert.equal(qa.length, 3, `Q&A calls: ${qa.length}`);
  assert.ok(qa.every((c) => c.cache === true), "every Q&A call asks for caching");
  assert.ok(qa.every((c) => c.system === qa[0].system), "same system prompt for every visitor on the page");
});
