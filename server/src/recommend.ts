// Rules that pick up to 3 offerings. Which offering each answer points to, and the reason shown,
// come from reasons.json in the knowledge folder (sample in knowledge/, real copy in knowledge.local/).
import type { Profile } from "./types.ts";

export type Rule = { key: string; reason: string };
export type Reasons = Record<string, Rule>;

export function recommend(p: Profile, level: number, reasons: Reasons): Rule[] {
  const candidates: (Rule | undefined)[] = [
    p.goal ? reasons[`goal:${p.goal}`] : undefined,
    p.approach ? reasons[`approach:${p.approach}`] : undefined,
    p.role ? reasons[`role:${p.role}`] : undefined,
    p.industry ? reasons[`industry:${p.industry}`] : undefined,
    level <= 2 ? reasons.early : undefined,
    p.size === "under_100" ? reasons.small_team : reasons.fallback,
    reasons.fallback,
  ];
  const picked: Rule[] = [];
  for (const rule of candidates) {
    if (rule && !picked.some((r) => r.key === rule.key)) picked.push(rule);
    if (picked.length === 3) break;
  }
  return picked;
}
