// Reads settings from environment variables. Errors name the variable, never its value.

export type Backend = "anthropic-api" | "claude-cli" | "mock";

export type Config = {
  backend: Backend;
  /** The company the bot speaks for, e.g. in greetings. Set COMPANY_NAME in .env. */
  companyName: string;
  apiKey?: string;
  chatModel: string;
  extractModel: string;
  allowedOrigins: string[];
  port: number;
  bookingUrl: string;
  fullAssessmentUrl: string;
  knowledgeDir: string;
  /** Real company copy, gitignored. Files here override the samples in knowledgeDir. */
  localKnowledgeDir: string;
  dataDir: string;
};

export class ConfigError extends Error {}

const BACKENDS: Backend[] = ["anthropic-api", "claude-cli", "mock"];
const PLACEHOLDER = "your-key-here";

export function loadConfig(env: Record<string, string | undefined>): Config {
  const backend = (env.LLM_BACKEND?.trim() || "anthropic-api") as Backend;
  if (!BACKENDS.includes(backend)) {
    throw new ConfigError(`LLM_BACKEND must be one of: ${BACKENDS.join(", ")}.`);
  }
  const apiKey = env.ANTHROPIC_API_KEY?.trim();
  if (backend === "anthropic-api" && (!apiKey || apiKey === PLACEHOLDER)) {
    throw new ConfigError(
      "ANTHROPIC_API_KEY is missing. Copy .env.example to .env and add your Anthropic API key, " +
        "or set LLM_BACKEND=mock to run without AI.",
    );
  }
  const port = Number(env.PORT ?? 8787);
  if (!Number.isInteger(port) || port <= 0) throw new ConfigError("PORT must be a positive whole number.");

  return {
    backend,
    companyName: env.COMPANY_NAME?.trim() || "Acme AI",
    apiKey: backend === "anthropic-api" ? apiKey : undefined,
    chatModel: env.CHAT_MODEL?.trim() || "claude-sonnet-5-5",
    extractModel: env.EXTRACT_MODEL?.trim() || "claude-haiku-5-5",
    allowedOrigins: (env.ALLOWED_ORIGINS ?? "http://localhost:5173").split(",").map((o) => o.trim()).filter(Boolean),
    port,
    bookingUrl: env.BOOKING_URL?.trim() || "https://example.com/contact",
    fullAssessmentUrl: env.FULL_ASSESSMENT_URL?.trim() || "https://example.com/assessment",
    knowledgeDir: env.KNOWLEDGE_DIR?.trim() || new URL("../../knowledge", import.meta.url).pathname,
    localKnowledgeDir: env.LOCAL_KNOWLEDGE_DIR?.trim() || new URL("../../knowledge.local", import.meta.url).pathname,
    dataDir: env.DATA_DIR?.trim() || new URL("../../data", import.meta.url).pathname,
  };
}
