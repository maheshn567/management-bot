import { loadConfig } from "../src/config.ts";
import { createHandler } from "../src/handler.ts";
import type { Llm, CompleteOptions } from "../src/llm.ts";
import { LlmError } from "../src/llm.ts";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const ORIGIN = "http://localhost:5173";
/** Tests always use the committed sample knowledge, never the local company copy. */
export const NO_LOCAL = "/nonexistent-local-knowledge";

export function spyLlm(reply: string | ((o: CompleteOptions) => string) = "An answer.") {
  const calls: CompleteOptions[] = [];
  const llm: Llm = {
    async complete(o) {
      calls.push(o);
      const out = typeof reply === "function" ? reply(o) : reply;
      if (out === "__throw__") throw new LlmError("down");
      return out;
    },
  };
  return { llm, calls };
}

export function makeBot(llm: Llm, env: Record<string, string> = {}) {
  const config = loadConfig({ LLM_BACKEND: "mock", LOCAL_KNOWLEDGE_DIR: NO_LOCAL, DATA_DIR: mkdtempSync(join(tmpdir(), "chat-test-")), ...env });
  let t = 1_000_000;
  const handler = createHandler({ config, llm, now: () => t });
  const post = async (body: unknown, headers: Record<string, string> = {}) => {
    const res = await handler(new Request("http://x/chat", {
      method: "POST",
      headers: { "content-type": "application/json", origin: ORIGIN, "x-forwarded-for": "1.2.3.4", ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }));
    return { status: res.status, body: res.status === 204 ? null : await res.json() };
  };
  // Start a conversation and return a sender bound to it.
  const start = async (pageType: "home" | "article" = "home", pageId = pageType === "home" ? "home" : "ai-agents-for-business", ip = "1.2.3.4") => {
    const first = await post({ pageId, pageType, event: { type: "open" } }, { "x-forwarded-for": ip });
    const id = first.body.conversationId as string;
    const send = (event: unknown) => post({ conversationId: id, pageId, pageType, event }, { "x-forwarded-for": ip });
    return { first, id, send };
  };
  return { handler, post, start, config, advance: (ms: number) => { t += ms; } };
}
