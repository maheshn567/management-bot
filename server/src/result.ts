// Builds the result card: level, what you need, services. AI only rewrites the "why it fits" lines.
import type { Config } from "./config.ts";
import type { Llm } from "./llm.ts";
import { labelFor } from "./questions.ts";
import { recommend, type Reasons } from "./recommend.ts";
import { readKnowledgeJson, type KnowledgeDirs } from "./kb.ts";
import { scoreLevel } from "./scoring.ts";
import type { FieldId, Profile, Result } from "./types.ts";

type Offering = { title: string; description: string };
const MAX_REASON = 240;

type Content = { offerings: Record<string, Offering>; levels: { id: number; name: string; description: string }[]; reasons: Reasons };
const cached = new Map<string, Content>();
function content(dirs: KnowledgeDirs): Content {
  const key = `${dirs.localKnowledgeDir}|${dirs.knowledgeDir}`;
  if (!cached.has(key)) {
    cached.set(key, {
      offerings: readKnowledgeJson<{ cards: Record<string, Offering> }>(dirs, "offerings.json").cards,
      levels: readKnowledgeJson(dirs, "levels.json"),
      reasons: readKnowledgeJson(dirs, "reasons.json"),
    });
  }
  return cached.get(key)!;
}

const NEED_BY_LEVEL: Record<number, string> = {
  1: "An owner and a simple plan for AI",
  2: "To move from individual experiments to one shared use case in real work",
  3: "Solid foundations (data, rules, measurement) under the use cases you already run",
  4: "Governance and measurement that keep AI reliable as it spreads",
  5: "Continuous improvement of the AI you already run",
};
const NEED_BY_BLOCKER: Record<string, string> = {
  no_skills: "People who can set up and run AI, inside your team or alongside it",
  data_not_ready: "Your key processes and know-how written down where AI can use them",
  unclear_use: "A short list of the use cases worth doing first",
  security: "Clear AI rules, and checks on AI output before it reaches customers",
  budget: "A small first project with a clear, measurable return",
  nothing_major: "A way to measure what your AI delivers as you scale it",
};
const NEED_BY_GOAL: Record<string, string> = {
  customers: "Fast, consistent answers for customers, sourced from your own documents",
  signals: "Automatic tracking of the sources and signals your business depends on",
  train: "Role-specific AI training built from your own material",
  build_apps: "A faster path from idea to shipped software",
  automate: "Repetitive work handed to agents that deliver finished results",
  safe: "Regular checks that your AI is accurate, safe and compliant",
  brand: "AI products you can sell under your own brand",
  strategy: "A written AI roadmap with the first projects to do",
};
const NEED_DEFAULTS = ["A clear picture of where AI fits in your business", "One first project that's easy to check and measure"];

function needsFor(p: Profile, level: number): string[] {
  const list = [
    NEED_BY_LEVEL[level],
    p.blocker ? NEED_BY_BLOCKER[p.blocker] : undefined,
    p.goal ? NEED_BY_GOAL[p.goal] : undefined,
    ...NEED_DEFAULTS,
  ].filter((n): n is string => !!n);
  return [...new Set(list)].slice(0, 3);
}

export async function buildResult(p: Profile, skippedCount: number, llm: Llm, config: Config): Promise<Result> {
  const { offerings, levels, reasons } = content(config);
  const { id, provisional } = scoreLevel(p, skippedCount);
  const lvl = levels.find((l) => l.id === id)!;
  const services = recommend(p, id, reasons)
    .filter((r) => offerings[r.key])
    .map((r) => ({ key: r.key, title: offerings[r.key].title, description: offerings[r.key].description, reason: r.reason }));
  const polished = await polishReasons(p, services, llm, config.chatModel, config.companyName);
  for (const s of services) if (polished[s.key]) s.reason = polished[s.key];
  return {
    level: { id, name: lvl.name, description: lvl.description, provisional },
    needs: needsFor(p, id),
    services,
    fullAssessmentUrl: config.fullAssessmentUrl,
  };
}

/** One short AI call to personalise the reasons. Any problem keeps the rule-based reasons. */
async function polishReasons(p: Profile, services: { key: string; title: string; description: string; reason: string }[], llm: Llm, model: string, company: string): Promise<Record<string, string>> {
  const answers = Object.entries(p).map(([f, v]) => `${f}: ${labelFor(f as FieldId, v!) ?? v}`).join("\n") || "(no answers)";
  const list = services.map((s) => `- ${s.key}: ${s.title}. ${s.description} (rule reason: ${s.reason})`).join("\n");
  const system = `You write one short sentence per ${company} service saying why it fits this visitor.
Use only the visitor's answers and the service descriptions below. Don't invent facts, prices or promises. At most 25 words each, second person ("you").
Return only JSON, with no other text: {"<service key>": "<sentence>"}

Visitor's answers:
${answers}

Services:
${list}`;
  try {
    const raw = await llm.complete({ system, messages: [{ role: "user", content: "Write the sentences." }], model, maxTokens: 400 });
    const parsed = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
    const out: Record<string, string> = {};
    for (const s of services) {
      const v = parsed?.[s.key];
      if (typeof v === "string" && v.trim() && v.length <= MAX_REASON) out[s.key] = v.trim();
    }
    return out;
  } catch {
    return {};
  }
}
