// Discovery: code decides which question comes next and when it's done. No AI calls here.
import { FIELDS, QUESTIONS, isAllowed } from "./questions.ts";
import type { Conversation } from "./store.ts";
import type { Card, Reply } from "./types.ts";

export class FlowError extends Error {}

export const FLOW_CARDS = new Set(["start_discovery", "skip", "show_result", "continue", "not_now", "resume", "restart"]);
export const SKIP_OFFER_AFTER = 3;
const TOTAL = QUESTIONS.length;

const done = (conv: Conversation) => FIELDS.filter((f) => f in conv.profile || conv.skipped.includes(f)).length;

export function stepOf(conv: Conversation) {
  return { current: Math.min(done(conv) + 1, TOTAL), total: TOTAL };
}

function currentQuestion(conv: Conversation) {
  return QUESTIONS.find((q) => !(q.field in conv.profile) && !conv.skipped.includes(q.field));
}

/** The next unanswered question, or "complete" when every question is answered or skipped. */
export function nextQuestion(conv: Conversation): Reply | "complete" {
  const q = currentQuestion(conv);
  if (!q) return "complete";
  conv.phase = "discovery";
  conv.stepIndex = done(conv);
  const cards: Card[] = [...q.options.map((opt) => ({ id: `${q.field}:${opt.value}`, label: opt.label })), { id: "skip", label: "Skip" }];
  if (conv.skipped.length >= SKIP_OFFER_AFTER) cards.push({ id: "show_result", label: "Show my result now" });
  const lead = conv.stepIndex === 0 ? "Great, a few quick questions so I can point you in the right direction. " : "Got it. ";
  return { message: lead + q.ask, cards, allowFreeText: true, step: stepOf(conv) };
}

/** The prompt shown after answering a side question during discovery. */
export function backToStep(conv: Conversation): { text: string; cards: Card[] } {
  return {
    text: `Back to where we were? (Step ${stepOf(conv).current} of ${TOTAL})`,
    cards: [{ id: "continue", label: "Continue" }, { id: "not_now", label: "Not now" }],
  };
}

export function applyCard(conv: Conversation, cardId: string): Reply | "complete" {
  switch (cardId) {
    case "start_discovery":
    case "continue":
    case "resume":
      return nextQuestion(conv);
    case "skip": {
      const q = currentQuestion(conv);
      if (conv.phase !== "discovery" || !q) throw new FlowError("There's no question to skip.");
      conv.skipped.push(q.field);
      return nextQuestion(conv);
    }
    case "show_result":
      return "complete";
    case "not_now":
      conv.phase = "help";
      return {
        message: "No problem. Ask me anything, or pick the questions back up whenever you like.",
        cards: [{ id: "continue", label: "Continue the questions" }, { id: "talk", label: "Talk to someone" }],
      };
    case "restart":
      Object.assign(conv, { phase: "greet", profile: {}, skipped: [], history: [], qaCount: 0, stepIndex: 0, result: undefined });
      return { message: "" }; // the caller replaces this with the greeting
  }
  const [field, value] = cardId.split(":");
  if (value === undefined || !isAllowed(field, value)) throw new FlowError("That option isn't available.");
  conv.profile[field] = value;
  conv.skipped = conv.skipped.filter((f) => f !== field);
  return nextQuestion(conv);
}

/** Shown when a visitor reopens the chat in the middle of discovery. */
export function resumeOffer(conv: Conversation): Reply {
  return {
    message: `Welcome back! Pick up where you left off? (Step ${stepOf(conv).current} of ${TOTAL})`,
    cards: [{ id: "resume", label: "Pick up where I left off" }, { id: "restart", label: "Start over" }],
  };
}
