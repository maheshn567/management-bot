// A quick maturity estimate from two answers. A full readiness assessment asks many more questions; this is a hint.
import type { Profile } from "./types.ts";

const BASE: Record<string, number> = { not_yet: 1, experimenting: 2, few_live: 3, across_teams: 4 };
export const PROVISIONAL_SKIPS = 3;

export function scoreLevel(p: Profile, skippedCount = 0): { id: 1 | 2 | 3 | 4 | 5; provisional: boolean } {
  const base = p.aiUse ? BASE[p.aiUse] : undefined;
  if (!base) return { id: 1, provisional: true };
  let id = base;
  if (p.blocker === "nothing_major" && base >= 4) id += 1;
  if ((p.blocker === "no_skills" || p.blocker === "data_not_ready") && base >= 3) id -= 1;
  return { id: Math.min(5, Math.max(1, id)) as 1 | 2 | 3 | 4 | 5, provisional: skippedCount >= PROVISIONAL_SKIPS };
}
