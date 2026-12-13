import { test } from "node:test";
import assert from "node:assert/strict";
import { applyCard, nextQuestion, FlowError } from "../src/flow.ts";
import { QUESTIONS } from "../src/questions.ts";
import { ConversationStore } from "../src/store.ts";
import { makeBot, spyLlm } from "./helpers.ts";

const fresh = () => new ConversationStore().create("home", "home");
const ids = (r: { cards?: { id: string }[] }) => (r.cards ?? []).map((c) => c.id);

test("questions match the spec order", () => {
  assert.deepEqual(QUESTIONS.map((q) => q.field), ["role", "size", "industry", "aiUse", "goal", "blocker", "approach"]);
});

test("start_discovery asks role at step 1 of 7", () => {
  const conv = fresh();
  const out = applyCard(conv, "start_discovery");
  assert.equal(conv.phase, "discovery");
  assert.ok(out !== "complete");
  assert.deepEqual(out.step, { current: 1, total: 7 });
  assert.ok(ids(out).includes("role:ceo_founder"));
  assert.ok(ids(out).includes("skip"));
  assert.equal(out.allowFreeText, true);
});

test("answer card stores value and advances", () => {
  const conv = fresh();
  applyCard(conv, "start_discovery");
  const out = applyCard(conv, "role:cio_cto");
  assert.equal(conv.profile.role, "cio_cto");
  assert.ok(out !== "complete");
  assert.deepEqual(out.step, { current: 2, total: 7 });
  assert.ok(ids(out).includes("size:under_100"));
});

test("invalid value for field throws FlowError", () => {
  const conv = fresh();
  applyCard(conv, "start_discovery");
  assert.throws(() => applyCard(conv, "role:emperor"), FlowError);
  assert.throws(() => applyCard(conv, "level:5"), FlowError);
  assert.throws(() => applyCard(conv, "nonsense"), FlowError);
});

test("skip records skipped and advances", () => {
  const conv = fresh();
  applyCard(conv, "start_discovery");
  const out = applyCard(conv, "skip");
  assert.deepEqual(conv.skipped, ["role"]);
  assert.ok(out !== "complete");
  assert.deepEqual(out.step, { current: 2, total: 7 });
});

test("after 3 skips the show_result card appears", () => {
  const conv = fresh();
  applyCard(conv, "start_discovery");
  applyCard(conv, "skip");
  const two = applyCard(conv, "skip");
  assert.ok(two !== "complete" && !ids(two).includes("show_result"));
  const three = applyCard(conv, "skip");
  assert.ok(three !== "complete" && ids(three).includes("show_result"));
  assert.equal(applyCard(conv, "show_result"), "complete");
});

test("answered fields are not asked again", () => {
  const conv = fresh();
  conv.profile = { role: "hr", size: "under_100" };
  conv.phase = "discovery";
  const out = nextQuestion(conv);
  assert.ok(out !== "complete");
  assert.ok(ids(out).includes("industry:software"));
  assert.deepEqual(out.step, { current: 3, total: 7 });
});

test("last answer completes discovery", () => {
  const conv = fresh();
  applyCard(conv, "start_discovery");
  const answers = ["role:hr", "size:under_100", "industry:software", "aiUse:experimenting", "goal:train", "blocker:budget"];
  for (const a of answers) assert.notEqual(applyCard(conv, a), "complete");
  assert.equal(applyCard(conv, "approach:advice"), "complete");
});

test("side question in discovery returns to step with continue/not_now", async () => {
  const { start } = makeBot(spyLlm("Agents finish tasks.").llm);
  const { send } = await start("article");
  await send({ type: "card", cardId: "start_discovery" });
  await send({ type: "card", cardId: "role:hr" });
  const r = await send({ type: "text", text: "Wait, what is an AI agent?" });
  assert.equal(r.status, 200);
  assert.match(r.body.message, /Agents finish tasks\./);
  assert.match(r.body.message, /Step 2 of 7/);
  assert.deepEqual(ids(r.body), ["continue", "not_now"]);
  const c = await send({ type: "card", cardId: "continue" });
  assert.deepEqual(c.body.step, { current: 2, total: 7 });
});

test("resume on reopen offers resume/restart when phase is discovery", async () => {
  const { start } = makeBot(spyLlm().llm);
  const { send } = await start("home");
  await send({ type: "card", cardId: "start_discovery" });
  await send({ type: "card", cardId: "role:hr" });
  const reopen = await send({ type: "open" });
  assert.deepEqual(ids(reopen.body), ["resume", "restart"]);
  const resumed = await send({ type: "card", cardId: "resume" });
  assert.deepEqual(resumed.body.step, { current: 2, total: 7 });
  const restarted = await send({ type: "card", cardId: "restart" });
  assert.deepEqual(restarted.body.profile, {});
  assert.equal(restarted.body.phase, "greet");
});
