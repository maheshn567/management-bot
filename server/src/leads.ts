// Stores consented leads as JSON lines. The email is a stub: real sending goes through an email service later.
import { appendFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import type { Profile } from "./types.ts";

export type Lead = {
  conversationId: string;
  pageId: string;
  name: string;
  email: string;
  company?: string;
  timeline?: string;
  consent: true;
  profile: Profile;
  level?: { id: number; name: string; provisional: boolean };
  services?: string[];
  createdAt: string;
};

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const TIMELINES = ["this_month", "this_quarter", "this_year", "exploring"];

export async function saveLead(dataDir: string, lead: Lead): Promise<void> {
  await mkdir(dataDir, { recursive: true });
  await appendFile(join(dataDir, "leads.jsonl"), JSON.stringify(lead) + "\n", "utf8");
  console.log(`[email stub] lead saved for ${lead.pageId}`);
}
