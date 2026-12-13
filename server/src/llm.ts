// One function to call a model, with three swappable backends (see README).
import Anthropic from "@anthropic-ai/sdk";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Config } from "./config.ts";

export type ChatMessage = { role: "user" | "assistant"; content: string };
export type CompleteOptions = {
  system: string; messages: ChatMessage[]; model: string; maxTokens: number;
  /** Mark the system prompt for prompt caching (anthropic-api only). Use only when it's the same for every visitor on a page. */
  cache?: boolean;
};
export interface Llm { complete(opts: CompleteOptions): Promise<string> }

export class LlmError extends Error {}

export const LLM_TIMEOUT_MS = 20_000;
// claude -p starts a whole Claude Code process, so it gets longer. Dev-only backend.
const CLI_TIMEOUT_MS = 90_000;

type RunCli = (args: string[], stdin: string) => Promise<string>;
/** The part of the Anthropic client we use, so tests can pass a fake. */
export type AnthropicLike = { beta: { messages: { create(body: any): Promise<any> } } };

export function createLlm(config: Config, deps: { runCli?: RunCli; client?: AnthropicLike } = {}): Llm {
  if (config.backend === "mock") return mockLlm;
  if (config.backend === "claude-cli") return cliLlm(deps.runCli ?? runClaudeCli);
  return anthropicLlm(deps.client ?? new Anthropic({ apiKey: config.apiKey, timeout: LLM_TIMEOUT_MS, maxRetries: 1 }));
}

// ---- mock: no AI. Extraction-style prompts (asking for JSON) get "{}".
const mockLlm: Llm = {
  async complete({ system }) {
    if (system.includes("Return only JSON")) return "{}";
    return "This is a demo reply (mock mode, no AI connected). With an API key, I'd answer from this page and the company's services.";
  },
};

// ---- anthropic-api: the real backend.
function anthropicLlm(client: AnthropicLike): Llm {
  return {
    async complete({ system, messages, model, maxTokens, cache }) {
      const isSonnet55 = model === "claude-sonnet-5-5";
      const isHaiku55 = model === "claude-haiku-5-5";
      try {
        const body: Parameters<Anthropic["beta"]["messages"]["create"]>[0] = {
          model,
          max_tokens: maxTokens,
          // Cached: the fixed rules + knowledge are stored for 5 minutes and reread at a fraction of the price.
          system: cache ? [{ type: "text" as const, text: system, cache_control: { type: "ephemeral" as const } }] : system,
          messages,
          // Short chat replies: no thinking, low effort, so max_tokens goes to the answer.
          ...(isSonnet55 ? { thinking: { type: "between_tools" as const } } : {}),
          ...(isHaiku55 ? { thinking: { type: "disabled" as const } } : {}),
          output_config: { effort: "low" },
          // If Sonnet 5.5 declines on safety grounds, let the API retry on a fallback model.
          ...(isSonnet55 ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
        };
        const response = await client.beta.messages.create(body);
        logUsage(model, response.usage);
        if (response.stop_reason === "refusal") throw new LlmError("The model declined this request.");
        const text = response.content.flatMap((b: { type: string; text?: string }) => (b.type === "text" ? [b.text] : [])).join("").trim();
        if (!text) throw new LlmError("The model returned no text.");
        return text;
      } catch (error) {
        if (error instanceof LlmError) throw error;
        if (error instanceof Anthropic.AuthenticationError) throw new LlmError("The Anthropic API key was rejected.");
        if (error instanceof Anthropic.RateLimitError) throw new LlmError("The Anthropic API rate limit was hit.");
        if (error instanceof Anthropic.APIError) throw new LlmError(`Anthropic API error ${error.status ?? ""}`.trim());
        throw new LlmError("Could not reach the Anthropic API.");
      }
    },
  };
}

/** One line per call with token counts only (never prompt or visitor text), to check what caching saves. */
function logUsage(model: string, u: { input_tokens?: number; cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null; output_tokens?: number } | undefined) {
  if (!u) return;
  console.log(`[llm] ${model} in=${u.input_tokens ?? 0} cache_read=${u.cache_read_input_tokens ?? 0} cache_write=${u.cache_creation_input_tokens ?? 0} out=${u.output_tokens ?? 0}`);
}

// ---- claude-cli: local developer testing only. No tools, our system prompt, no settings/MCP/session.
function cliLlm(runCli: RunCli): Llm {
  return {
    async complete({ system, messages, model }) {
      const args = [
        "-p", "--model", model, "--tools", "", "--system-prompt", system,
        "--output-format", "json", "--setting-sources", "", "--strict-mcp-config", "--no-session-persistence",
      ];
      const raw = await runCli(args, renderTranscript(messages));
      let parsed: { result?: unknown; is_error?: boolean };
      try { parsed = JSON.parse(raw); } catch { throw new LlmError("claude -p returned output that isn't JSON."); }
      if (parsed.is_error || typeof parsed.result !== "string" || !parsed.result.trim()) {
        throw new LlmError("claude -p returned an error.");
      }
      return parsed.result.trim();
    },
  };
}

function renderTranscript(messages: ChatMessage[]): string {
  if (messages.length === 1) return messages[0].content;
  const lines = messages.map((m) => `${m.role === "user" ? "VISITOR" : "ASSISTANT"}: ${m.content}`);
  return `Conversation so far:\n\n${lines.join("\n\n")}\n\nWrite the ASSISTANT's reply to the last VISITOR message. Reply with the text only.`;
}

/** The environment for `claude -p`: the developer's own login, never the bot's API key from .env. */
export function cliEnv(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const { ANTHROPIC_API_KEY: _key, ANTHROPIC_AUTH_TOKEN: _token, ...rest } = env;
  return rest;
}

let cliCwd: string | undefined;
const runClaudeCli: RunCli = (args, stdin) =>
  new Promise((resolve, reject) => {
    // Run in an empty folder so no project CLAUDE.md or files are picked up.
    cliCwd ??= mkdtempSync(join(tmpdir(), "chat-cli-"));
    const child = spawn("claude", args, { cwd: cliCwd, env: cliEnv(process.env), stdio: ["pipe", "pipe", "pipe"] });
    let out = "";
    const timer = setTimeout(() => { child.kill(); reject(new LlmError("claude -p timed out.")); }, CLI_TIMEOUT_MS);
    child.stdout.on("data", (d) => (out += d));
    child.on("error", () => { clearTimeout(timer); reject(new LlmError("Could not start `claude`. Is Claude Code installed?")); });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(out);
      else reject(new LlmError(`claude -p exited with code ${code}.`));
    });
    child.stdin.end(stdin);
  });
