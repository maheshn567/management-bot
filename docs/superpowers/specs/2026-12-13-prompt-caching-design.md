# Prompt caching for Q&A answers (short design)

**Approved:** 13 Dec 2026.

## Why
Lower the cost per question while still letting the bot see every passage of the page. Today every Q&A call sends the full page plus `services.md` (up to ~4–5k input tokens on the long test articles) at the full input price.

## Goals
- About 70% lower cost per Q&A question on the `anthropic-api` backend when the same page gets several questions within 5 minutes.
- No change to answer quality: the bot still reads the whole page.
- Savings can be checked: log the cached and uncached token counts for each call.

## Non-goals and anti-goals
- No search or retrieval. That's for later, when the bot covers many site pages.
- No change to the `claude-cli` or `mock` backends.
- Anti-goal: anything visitor-specific in the cached part. That would quietly turn every call into a cache miss (still correct, just more expensive).

## Approaches considered
| | Cost / question (long article, Sonnet 5.5) | Trade-off |
|---|---|---|
| **A. Prompt caching (chosen)** | ~$0.004 (−70%) | 1.25× cost on the first question per page every 5 minutes. Nothing can be missed. |
| B. Search in code, top passages only | ~$0.006 (−55%) | Can miss passages; weaker on "overall" questions. |
| C. Search tool the model calls | ~$0.011 (−15%), +2–4 s | Two model calls per answer. Worth it only for site-wide knowledge. |

The project owner chose A because it is the cheapest option that still finds every passage.

## Design
- `CompleteOptions` gets an optional `cache?: boolean`.
- When `cache` is true, the `anthropic-api` backend sends `system` as one text block with `cache_control: { type: "ephemeral" }` (5-minute TTL). It keeps everything else on the request as it is today.
- `answer()` in `bot.ts` (Q&A and article summaries) passes `cache: true`. The extraction and reason-polish calls don't: their prompts are under the 512-token minimum, or change per visitor.
- The Q&A system prompt already depends only on the page type, page id, company name and knowledge files. A test pins this: two different visitors on the same page must produce a byte-identical system prompt.
- After each call, the `anthropic-api` backend logs one line: `[llm] model in=… cache_read=… cache_write=… out=…`.
- `createLlm` accepts an injected client (`deps.client`), so tests can check the exact request without a key.

## Left to the builder
The exact log format; whether `eval.ts` prints a cache total (nice to have).
