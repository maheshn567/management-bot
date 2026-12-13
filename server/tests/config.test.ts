import { test } from "node:test";
import assert from "node:assert/strict";
import { loadConfig } from "../src/config.ts";

test("config fails fast without key", () => {
  assert.throws(() => loadConfig({ LLM_BACKEND: "anthropic-api" }), /ANTHROPIC_API_KEY/);
});

test("placeholder key rejected", () => {
  assert.throws(() => loadConfig({ LLM_BACKEND: "anthropic-api", ANTHROPIC_API_KEY: "your-key-here" }), /ANTHROPIC_API_KEY/);
});

test("error never echoes the key value", () => {
  try { loadConfig({ LLM_BACKEND: "nope", ANTHROPIC_API_KEY: "sk-secret-123" }); assert.fail("should throw"); }
  catch (e) { assert.doesNotMatch(String((e as Error).message), /sk-secret-123/); }
});

test("mock needs no key", () => {
  assert.equal(loadConfig({ LLM_BACKEND: "mock" }).backend, "mock");
});

test("defaults", () => {
  const c = loadConfig({ LLM_BACKEND: "mock" });
  assert.equal(c.chatModel, "claude-sonnet-5-5");
  assert.equal(c.extractModel, "claude-haiku-5-5");
  assert.equal(c.port, 8787);
  assert.deepEqual(c.allowedOrigins, ["http://localhost:5173"]);
});
