import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { scoreLevel } from "../src/scoring.ts";
import { recommend } from "../src/recommend.ts";
import { buildResult } from "../src/result.ts";
import { loadConfig } from "../src/config.ts";
import { spyLlm, makeBot, NO_LOCAL } from "./helpers.ts";

const config = loadConfig({ LLM_BACKEND: "mock", LOCAL_KNOWLEDGE_DIR: NO_LOCAL });
const offerings = JSON.parse(readFileSync(`${config.knowledgeDir}/offerings.json`, "utf8")).cards;
const levels = JSON.parse(readFileSync(`${config.knowledgeDir}/levels.json`, "utf8"));
const reasons = JSON.parse(readFileSync(`${config.knowledgeDir}/reasons.json`, "utf8"));

test("experimenting + no_skills → level 2", () => {
  assert.deepEqual(scoreLevel({ aiUse: "experimenting", blocker: "no_skills" }), { id: 2, provisional: false });
});

test("few_live + data_not_ready → level 2", () => {
  assert.equal(scoreLevel({ aiUse: "few_live", blocker: "data_not_ready" }).id, 2);
});

test("across_teams + nothing_major → level 5", () => {
  assert.equal(scoreLevel({ aiUse: "across_teams", blocker: "nothing_major" }).id, 5);
});

test("missing aiUse → level 1 provisional; 3 skips → provisional", () => {
  assert.deepEqual(scoreLevel({}), { id: 1, provisional: true });
  assert.equal(scoreLevel({ aiUse: "few_live" }, 3).provisional, true);
});

test("goal customers → its offering comes first", () => {
  assert.equal(recommend({ goal: "customers" }, 3, reasons)[0].key, reasons["goal:customers"].key);
});

test("no duplicates, max 3", () => {
  const recs = recommend({ goal: "brand", approach: "brand", industry: "it_msp", role: "cio_cto" }, 1, reasons);
  assert.ok(recs.length <= 3);
  assert.equal(new Set(recs.map((r) => r.key)).size, recs.length);
  assert.equal(recs[0].key, "white-label");
});

test("every reason points at an offering that exists (sample and local copy)", () => {
  const local = `${config.knowledgeDir}/../knowledge.local`;
  const sets = [[offerings, reasons]];
  try {
    sets.push([JSON.parse(readFileSync(`${local}/offerings.json`, "utf8")).cards, JSON.parse(readFileSync(`${local}/reasons.json`, "utf8"))]);
  } catch { /* no local copy on this machine */ }
  for (const [offs, rs] of sets) {
    for (const [trigger, r] of Object.entries(rs as Record<string, { key: string; reason: string }>)) {
      assert.ok(offs[r.key], `${trigger} → ${r.key} missing`);
      assert.ok(r.reason.length > 0);
    }
    for (const needed of ["early", "fallback", "small_team"]) assert.ok((rs as Record<string, unknown>)[needed], needed);
  }
});

test("all skipped still gives a result", async () => {
  const r = await buildResult({}, 7, spyLlm("{}").llm, config);
  assert.equal(r.level.id, 1);
  assert.equal(r.level.provisional, true);
  assert.ok(r.services.length >= 1);
  assert.equal(r.needs.length, 3);
});

test("llm failure keeps rule reasons", async () => {
  const r = await buildResult({ goal: "train" }, 0, spyLlm("__throw__").llm, config);
  const train = reasons["goal:train"];
  assert.equal(r.services[0].key, train.key);
  assert.equal(r.services[0].reason, train.reason);
  assert.equal(r.services[0].title, offerings[train.key].title);
});

test("llm polish replaces reasons only for shown services, with length cap", async () => {
  const k = reasons["goal:train"].key;
  const r = await buildResult({ goal: "train" }, 0, spyLlm(`{"${k}":"Your team needs AI skills fast.","not-shown":"x","advisory":"${"y".repeat(400)}"}`).llm, config);
  assert.equal(r.services.find((s) => s.key === k)!.reason, "Your team needs AI skills fast.");
  assert.ok(!r.services.some((s) => s.reason === "x"));
  assert.ok(r.services.every((s) => s.reason.length <= 240));
});

test("level names match levels.json", async () => {
  const r = await buildResult({ aiUse: "few_live" }, 0, spyLlm("{}").llm, config);
  const lvl = levels.find((l: { id: number }) => l.id === 3);
  assert.equal(r.level.name, lvl.name);
  assert.equal(r.level.description, lvl.description);
  assert.equal(r.fullAssessmentUrl, config.fullAssessmentUrl);
});

test("finishing discovery returns the result card and handoff options", async () => {
  const { start } = makeBot(spyLlm("{}").llm);
  const { send } = await start("home");
  await send({ type: "card", cardId: "start_discovery" });
  for (const a of ["role:hr", "size:under_100", "industry:software", "aiUse:experimenting", "goal:train", "blocker:no_skills"]) {
    await send({ type: "card", cardId: a });
  }
  const r = await send({ type: "card", cardId: "approach:advice" });
  assert.equal(r.body.phase, "result");
  assert.equal(r.body.result.level.name, levels[1].name);
  assert.equal(r.body.result.services[0].key, reasons["goal:train"].key);
  assert.deepEqual(r.body.cards.map((c: { id: string }) => c.id), ["book", "email_report", "talk"]);
  assert.equal(r.body.step, null);
});
