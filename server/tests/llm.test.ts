import { test } from "node:test";
import assert from "node:assert/strict";
import { createLlm, LlmError } from "../src/llm.ts";
import { loadConfig } from "../src/config.ts";

const cliConfig = loadConfig({ LLM_BACKEND: "claude-cli" });
const opts = { system: "SYS", messages: [{ role: "user" as const, content: "hi" }], model: "claude-sonnet-5-5", maxTokens: 500 };

test("cli backend passes no-tools flags", async () => {
  let seen: string[] = [];
  const llm = createLlm(cliConfig, { runCli: async (args) => { seen = args; return JSON.stringify({ result: "ok" }); } });
  await llm.complete(opts);
  const i = seen.indexOf("--tools");
  assert.ok(i >= 0, "has --tools");
  assert.equal(seen[i + 1], "");
  for (const flag of ["-p", "--strict-mcp-config", "--no-session-persistence", "--setting-sources", "--system-prompt"]) {
    assert.ok(seen.includes(flag), `has ${flag}`);
  }
  assert.equal(seen[seen.indexOf("--model") + 1], "claude-sonnet-5-5");
});

test("cli backend returns .result", async () => {
  const llm = createLlm(cliConfig, { runCli: async () => JSON.stringify({ result: "hello there" }) });
  assert.equal(await llm.complete(opts), "hello there");
});

test("cli backend error result throws LlmError", async () => {
  const llm = createLlm(cliConfig, { runCli: async () => JSON.stringify({ is_error: true, result: "boom" }) });
  await assert.rejects(llm.complete(opts), LlmError);
});

test("mock returns string", async () => {
  const llm = createLlm(loadConfig({ LLM_BACKEND: "mock" }));
  const out = await llm.complete(opts);
  assert.equal(typeof out, "string");
  assert.ok(out.length > 0);
});

test("mock returns {} for extraction prompts", async () => {
  const llm = createLlm(loadConfig({ LLM_BACKEND: "mock" }));
  assert.equal(await llm.complete({ ...opts, system: "Return only JSON ... EXTRACTION" }), "{}");
});
