// Ask one question through the configured backend: node scripts/smoke.ts "question" [article-id]
import { loadConfig } from "../src/config.ts";
import { createLlm } from "../src/llm.ts";
import { loadKnowledge } from "../src/kb.ts";
import { buildQaSystemPrompt, wrapVisitor } from "../src/prompts.ts";

const [question = "What does your company do?", articleId] = process.argv.slice(2);
const config = loadConfig(process.env);
const pageType = articleId ? "article" : "home";
const k = await loadKnowledge(config, pageType, articleId ?? "home");
const started = Date.now();
const answer = await createLlm(config).complete({
  system: buildQaSystemPrompt(k, pageType, config.companyName),
  messages: [{ role: "user", content: wrapVisitor(question) }],
  model: config.chatModel,
  maxTokens: 500,
});
console.log(`[${config.backend}, ${Date.now() - started} ms]\n${answer}`);
