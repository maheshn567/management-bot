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

test("claude-cli child process never gets the bot's API key", async () => {
  const { cliEnv } = await import("../src/llm.ts");
  const env = cliEnv({ PATH: "/bin", HOME: "/home/x", ANTHROPIC_API_KEY: "your-key-here", ANTHROPIC_AUTH_TOKEN: "t", OTHER: "1" });
  assert.equal(env.ANTHROPIC_API_KEY, undefined);
  assert.equal(env.ANTHROPIC_AUTH_TOKEN, undefined);
  assert.equal(env.PATH, "/bin");
  assert.equal(env.HOME, "/home/x");
});

// ---- anthropic-api with a fake client (no key, no network)
const apiConfig = loadConfig({ LLM_BACKEND: "anthropic-api", ANTHROPIC_API_KEY: "sk-test-not-real" });
function fakeClient(response: unknown) {
  const bodies: any[] = [];
  const client = { beta: { messages: { async create(body: any) { bodies.push(body); return response; } } } };
  return { client, bodies };
}
const okResponse = { stop_reason: "end_turn", content: [{ type: "text", text: "hi" }],
  usage: { input_tokens: 10, cache_read_input_tokens: 900, cache_creation_input_tokens: 0, output_tokens: 5 } };

test("anthropic-api: cache:true sends a cache-marked system block", async () => {
  const { client, bodies } = fakeClient(okResponse);
  const out = await createLlm(apiConfig, { client }).complete({ ...opts, cache: true });
  assert.equal(out, "hi");
  assert.deepEqual(bodies[0].system, [{ type: "text", text: "SYS", cache_control: { type: "ephemeral" } }]);
});

test("anthropic-api: without cache, system stays a plain string", async () => {
  const { client, bodies } = fakeClient(okResponse);
  await createLlm(apiConfig, { client }).complete(opts);
  assert.equal(bodies[0].system, "SYS");
});

test("anthropic-api: a response without usage still returns its text", async () => {
  const { client } = fakeClient({ stop_reason: "end_turn", content: [{ type: "text", text: "hi" }] });
  assert.equal(await createLlm(apiConfig, { client }).complete({ ...opts, cache: true }), "hi");
});
