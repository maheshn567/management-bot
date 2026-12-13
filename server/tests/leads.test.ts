import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { makeBot, spyLlm } from "./helpers.ts";

async function atResult(llm = spyLlm("{}")) {
  const bot = makeBot(llm.llm);
  const conv = await bot.start("article");
  await conv.send({ type: "card", cardId: "start_discovery" });
  for (const a of ["role:hr", "size:under_100", "industry:software", "aiUse:experimenting", "goal:train", "blocker:no_skills", "approach:advice"]) {
    bot.advance(7_000);
    await conv.send({ type: "card", cardId: a });
  }
  return { ...bot, ...conv, spy: llm };
}

const contact = { type: "contact", name: "Priya Rao", email: "priya@example.com", company: "Acme", timeline: "this_quarter", consent: true };

test("email_report shows the contact form", async () => {
  const { send } = await atResult();
  const r = await send({ type: "card", cardId: "email_report" });
  assert.equal(r.body.form, "contact");
  assert.equal(r.body.phase, "handoff");
});

test("no consent → 400", async () => {
  const { send } = await atResult();
  await send({ type: "card", cardId: "email_report" });
  const r = await send({ ...contact, consent: false });
  assert.equal(r.status, 400);
  assert.match(r.body.error, /consent|agree/i);
});

test("bad email → 400", async () => {
  const { send } = await atResult();
  await send({ type: "card", cardId: "email_report" });
  assert.equal((await send({ ...contact, email: "not-an-email" })).status, 400);
});

test("contact before the form is shown → 400", async () => {
  const { send } = await makeBot(spyLlm().llm).start("home");
  assert.equal((await send(contact)).status, 400);
});

test("valid contact appends one line with profile and level", async () => {
  const { send, config } = await atResult();
  await send({ type: "card", cardId: "email_report" });
  const r = await send(contact);
  assert.equal(r.status, 200);
  assert.equal(r.body.done, true);
  assert.equal(r.body.phase, "end");
  assert.match(r.body.message, /Priya/);
  const file = join(config.dataDir, "leads.jsonl");
  assert.ok(existsSync(file));
  const lines = readFileSync(file, "utf8").trim().split("\n");
  assert.equal(lines.length, 1);
  const lead = JSON.parse(lines[0]);
  assert.equal(lead.email, "priya@example.com");
  assert.equal(lead.profile.goal, "train");
  assert.equal(lead.level.id, 2);
  assert.equal(lead.services.length >= 1, true);
  assert.equal(lead.pageId, "ai-agents-for-business");
  assert.equal(lead.consent, true);
});

test("contact text never reaches llm", async () => {
  const ctx = await atResult();
  await ctx.send({ type: "card", cardId: "email_report" });
  await ctx.send(contact);
  await ctx.send({ type: "card", cardId: "start_over" });
  await ctx.send({ type: "text", text: "what is an agent?" });
  const all = JSON.stringify(ctx.spy.calls);
  assert.doesNotMatch(all, /priya@example\.com|Priya Rao/);
});

test("book card returns bookingUrl in message", async () => {
  const { send, config } = await atResult();
  const r = await send({ type: "card", cardId: "book" });
  assert.ok(r.body.message.includes(config.bookingUrl));
  assert.equal(r.body.phase, "handoff");
});

test("talk from greeting opens the form", async () => {
  const { send } = await makeBot(spyLlm().llm).start("home");
  const r = await send({ type: "card", cardId: "talk" });
  assert.equal(r.body.form, "contact");
});

test("start_over returns the greeting with an empty profile", async () => {
  const { send } = await atResult();
  const r = await send({ type: "card", cardId: "start_over" });
  assert.equal(r.body.phase, "greet");
  assert.deepEqual(r.body.profile, {});
});
