// The 7 discovery questions and their answer cards.
import type { FieldId } from "./types.ts";

export type Question = { field: FieldId; ask: string; options: { value: string; label: string }[] };

const o = (value: string, label: string) => ({ value, label });

export const QUESTIONS: Question[] = [
  { field: "role", ask: "What best describes your role?", options: [
    o("ceo_founder", "CEO / Founder"), o("cio_cto", "CIO / CTO / IT"), o("coo_ops", "COO / Operations"),
    o("sales_marketing", "Sales / Marketing"), o("customer_support", "Customer support"), o("hr", "HR / Learning"), o("other", "Other"),
  ] },
  { field: "size", ask: "How many people work at your company?", options: [
    o("under_100", "Under 100"), o("100_249", "100–249"), o("250_999", "250–999"), o("1000_plus", "1,000+"),
  ] },
  { field: "industry", ask: "Which industry are you in?", options: [
    o("software", "Software / SaaS"), o("it_msp", "IT services / MSP"), o("financial", "Financial services"),
    o("healthcare", "Healthcare"), o("manufacturing", "Manufacturing"), o("retail", "Retail / e-commerce"), o("other", "Other"),
  ] },
  { field: "aiUse", ask: "How is your company using AI today?", options: [
    o("not_yet", "Not yet"), o("experimenting", "Experimenting"), o("few_live", "A few use cases live"), o("across_teams", "Used across teams"),
  ] },
  { field: "goal", ask: "What would you most like AI to help with?", options: [
    o("customers", "Answer customers faster"), o("signals", "Track market signals"), o("train", "Train my team"),
    o("build_apps", "Build apps quickly"), o("automate", "Automate repetitive work"), o("safe", "Make our AI safe & compliant"),
    o("brand", "Offer AI under our brand"), o("strategy", "Work out our AI strategy"),
  ] },
  { field: "blocker", ask: "What's the biggest thing holding you back?", options: [
    o("no_skills", "No in-house AI skills"), o("data_not_ready", "Data not ready"), o("unclear_use", "Not sure where AI helps"),
    o("security", "Security / compliance"), o("budget", "Budget"), o("nothing_major", "Nothing major"),
  ] },
  { field: "approach", ask: "Last one: how would you prefer to get this done?", options: [
    o("advice", "Expert advice & a plan"), o("engineers", "Add engineers to our team"), o("run_it", "Have someone run it"),
    o("platform", "A platform we run ourselves"), o("brand", "Under our own brand"), o("not_sure", "Not sure yet"),
  ] },
];

export const FIELDS = QUESTIONS.map((q) => q.field);

export function isAllowed(field: string, value: unknown): field is FieldId {
  const q = QUESTIONS.find((x) => x.field === field);
  return !!q && typeof value === "string" && q.options.some((opt) => opt.value === value);
}

export function labelFor(field: FieldId, value: string): string | undefined {
  return QUESTIONS.find((q) => q.field === field)?.options.find((opt) => opt.value === value)?.label;
}
