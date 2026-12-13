# Prompt caching for Q&A answers: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Q&A calls on the `anthropic-api` backend cache the fixed system prompt (rules, services, page), so repeat questions on a page cost about 70% less.

**Architecture:**
- `CompleteOptions` gets an opt-in `cache` flag.
- The Anthropic backend turns it into a `cache_control` system block and logs token usage.
- `answer()` opts in.

**Tech Stack:** Node 26 with native TypeScript, `@anthropic-ai/sdk` 1.20.0 (`client.beta.messages.create`) and `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-13-prompt-caching-design.md`

## Global Constraints
- Leave the `claude-cli` and `mock` backends unchanged.
- The cache marker is exactly `cache_control: { type: "ephemeral" }` (5-minute TTL), on a single system text block.
- Only `answer()` (Q&A and summaries) passes `cache: true`.
- Don't commit. The project rule is no commits without asking, so skip each commit step and leave the changes for review.
- All commands run from `poc/server`.

## Review Focus
1. Calls without `cache` must send `system` as a plain string, exactly as today, so extraction and polish calls don't change. Test: in Task 1.
2. The Q&A system prompt must be identical for two visitors on the same page, even after different chat histories. Test: in Task 2.
3. A response without `usage`, or with missing cache fields, must not crash the usage log. Test: in Task 1, using a fake response with no `usage`.
4. The fallback and refusal handling must behave as before when `cache` is set. The existing behaviour is unchanged, so no new test.
5. Logging must never print visitor text or the prompt, only counts. Covered by the log format in Task 1.

---

### Task 1: Cache option and usage log in the Anthropic backend

**Files:**
- Modify: `src/llm.ts`
- Test: `tests/llm.test.ts`

**Interfaces:**
- Produces: `CompleteOptions` gains `cache?: boolean`. `createLlm(config, deps: { runCli?: RunCli; client?: AnthropicLike })`, where `AnthropicLike = { beta: { messages: { create(body: any): Promise<any> } } }`.

- [ ] **Step 1: Write the failing tests** in `tests/llm.test.ts`:
  - `"anthropic-api: cache:true sends a cache-marked system block"`
    - A fake client records the request body and returns `{ stop_reason: "end_turn", content: [{ type: "text", text: "hi" }], usage: { input_tokens: 10, cache_read_input_tokens: 900, cache_creation_input_tokens: 0, output_tokens: 5 } }`.
    - Assert `body.system` deep-equals `[{ type: "text", text: "SYS", cache_control: { type: "ephemeral" } }]`.
  - `"anthropic-api: without cache, system stays a plain string"`
    - Assert `body.system === "SYS"`.
  - `"anthropic-api: a response without usage still returns its text"`
    - The fake returns no `usage`; assert the result is `"hi"`.
  - All three use `loadConfig({ LLM_BACKEND: "anthropic-api", ANTHROPIC_API_KEY: "sk-test-not-real" })`.

- [ ] **Step 2: Run** `node --test tests/llm.test.ts`
  - Expected: the 3 new tests FAIL, because `deps.client` is ignored and a real client is built.

- [ ] **Step 3: Implement**
  - Use `deps.client` when given.
  - Set `system: opts.cache ? [{ type: "text", text: system, cache_control: { type: "ephemeral" } }] : system`.
  - After a successful call, log `[llm] ${model} in=${input_tokens} cache_read=${…} cache_write=${…} out=${output_tokens}`, with `0` for missing fields. Skip the log when `usage` is missing.

- [ ] **Step 4: Run** `npm test`
  - Expected: all tests pass.
  - Run `npx tsc -p .`. Expected: clean.

### Task 2: Q&A opts in, with a stable prompt

**Files:**
- Modify: `src/bot.ts` (`answer()`)
- Test: `tests/handler.test.ts`

**Interfaces:**
- Consumes: `CompleteOptions.cache` from Task 1.

- [ ] **Step 1: Write the failing test** `"Q&A calls ask for caching and share one system prompt per page"`
  - Build a handler with a recording fake `Llm` that pushes each `opts` to an array and returns `"answer"`.
  - Two conversations (different IPs) on the article page `ai-agents-for-business`:
    - visitor 1 sends `"What is an agent?"`, then `"And a second question?"`;
    - visitor 2 sends `"Totally different question"`.
  - Assert every recorded Q&A call has `cache === true`, and all three `system` strings are identical.

- [ ] **Step 2: Run** `node --test tests/handler.test.ts`
  - Expected: FAIL on `cache === true`.

- [ ] **Step 3: Implement**
  - Pass `cache: true` in the `deps.llm.complete` call in `answer()`.

- [ ] **Step 4: Run** `npm test` and `npx tsc -p .`
  - Expected: everything passes and the type check is clean.
  - Then run `npm run eval` with the local `claude-cli` backend. Expected: 11/11, which shows nothing changed for that backend.
