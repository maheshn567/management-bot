// Conversation logic: what the bot says for each event. No HTTP here.
import type { Config } from "./config.ts";
import type { Llm, ChatMessage } from "./llm.ts";
import { loadKnowledge } from "./kb.ts";
import { buildQaSystemPrompt, wrapVisitor } from "./prompts.ts";
import { MAX_TURNS, type Conversation } from "./store.ts";
import type { Card, ChatEvent, Reply } from "./types.ts";
import { FLOW_CARDS, FlowError, applyCard, backToStep, nextQuestion, resumeOffer } from "./flow.ts";
import { extractFields, looksLikeQuestion } from "./extract.ts";
import { FIELDS } from "./questions.ts";
import { buildResult } from "./result.ts";
import { EMAIL, TIMELINES, saveLead } from "./leads.ts";

export type BotDeps = { config: Config; llm: Llm };
export type { Reply };

export class BadEvent extends Error {}

export const HISTORY_LIMIT = 10;
const MAX_TOKENS = 500;

export const CARD = {
  talk: { id: "talk", label: "Talk to someone" },
  startDiscovery: { id: "start_discovery", label: "Check my AI readiness" },
  applyToMe: { id: "start_discovery", label: "How does this apply to my company?" },
  seeHow: { id: "start_discovery", label: "See how this applies to my company" },
  summarize: { id: "summarize", label: "Summarize this in 30 seconds" },
} satisfies Record<string, Card>;

const talkTo = (company: string): Card => ({ id: "talk", label: `Talk to ${company}` });
const whatIs = (company: string): Card => ({ id: "ask:what_company", label: `What does ${company} do?` });
const fallback = (company: string) => `Sorry, I couldn't answer that just now. You can talk to the ${company} team directly.`;

export async function handleEvent(conv: Conversation, event: ChatEvent, deps: BotDeps): Promise<Reply> {
  conv.turns += 1;
  if (conv.turns > MAX_TURNS && event.type !== "contact") {
    return { message: `We've covered a lot! The best next step is a quick chat with the ${deps.config.companyName} team.`, cards: [CARD.talk] };
  }
  switch (event.type) {
    case "open":
      return conv.phase === "discovery" ? resumeOffer(conv) : greet(conv, deps.config.companyName);
    case "text":
      return onText(conv, event.text, deps);
    case "card":
      return onCard(conv, event.cardId, deps);
    case "contact":
      return onContact(conv, event, deps);
  }
}

/** Saves a consented lead. Contact details go only to the lead store, never to the AI or history. */
async function onContact(conv: Conversation, ev: Extract<ChatEvent, { type: "contact" }>, deps: BotDeps): Promise<Reply> {
  if (conv.phase !== "handoff") throw new BadEvent("Contact details aren't expected right now.");
  const name = ev.name.trim();
  const email = ev.email.trim();
  const company = ev.company?.trim() || undefined;
  if (!ev.consent) throw new BadEvent("Please tick the box to agree we can contact you.");
  if (!name || name.length > 100) throw new BadEvent("Please enter your name.");
  if (!EMAIL.test(email)) throw new BadEvent("Please enter a valid email address.");
  if (company && company.length > 120) throw new BadEvent("Please shorten the company name.");
  if (ev.timeline && !TIMELINES.includes(ev.timeline)) throw new BadEvent("Please pick a timeline from the list.");
  const r = conv.result;
  await saveLead(deps.config.dataDir, {
    conversationId: conv.id, pageId: conv.pageId, name, email, company, timeline: ev.timeline, consent: true,
    profile: conv.profile,
    level: r ? { id: r.level.id, name: r.level.name, provisional: r.level.provisional } : undefined,
    services: r?.services.map((s) => s.key),
    createdAt: new Date().toISOString(),
  });
  conv.phase = "end";
  const first = name.split(/\s+/)[0];
  return {
    message: `Thanks, ${first}! The ${deps.config.companyName} team will be in touch soon${r ? " with your report" : ""}.`,
    cards: [{ id: "start_over", label: "Start over" }],
    allowFreeText: false,
    done: true,
  };
}

function handoff(conv: Conversation, cardId: string, deps: BotDeps): Reply {
  conv.phase = "handoff";
  if (cardId === "book") {
    return {
      message: `Here's where you can book a call with the ${deps.config.companyName} team: ${deps.config.bookingUrl}`,
      cards: [{ id: "email_report", label: "Email me this report" }, { id: "start_over", label: "Start over" }],
    };
  }
  return {
    message: cardId === "email_report"
      ? "Where should we send your report? We'll only use your details to follow up on this conversation."
      : `Leave your details and someone from ${deps.config.companyName} will get back to you. We'll only use them to follow up on this conversation.`,
    form: "contact",
    allowFreeText: false,
  };
}

function greet(conv: Conversation, company: string): Reply {
  conv.phase = "greet";
  if (conv.pageType === "article") {
    return {
      message: "Hi there 👋 Want a quick take on this article, or to see how it applies to your business?",
      cards: [CARD.summarize, CARD.applyToMe, talkTo(company)],
    };
  }
  return {
    message: `Hi there 👋 Welcome to ${company}. What brings you here today?`,
    cards: [whatIs(company), CARD.startDiscovery, CARD.talk],
  };
}

async function onText(conv: Conversation, text: string, deps: BotDeps): Promise<Reply> {
  const trimmed = text.trim();
  if (!trimmed) return { message: "Didn't catch that. Could you say it another way?", cards: helpCards(conv, deps.config.companyName) };
  if (conv.phase === "discovery") return discoveryText(conv, trimmed, deps);
  return answer(conv, trimmed, deps);
}

/** Typed text during discovery: an answer (maybe several), a side question, or unclear. */
async function discoveryText(conv: Conversation, text: string, deps: BotDeps): Promise<Reply> {
  const current = FIELDS.find((f) => !(f in conv.profile) && !conv.skipped.includes(f)) ?? FIELDS[0];
  const { fields, isQuestion } = await extractFields(deps.llm, deps.config.extractModel, text, current);
  const found = Object.entries(fields);
  if (found.length > 0) {
    Object.assign(conv.profile, fields);
    conv.skipped = conv.skipped.filter((f) => !(f in fields));
    const next = nextQuestion(conv);
    return next === "complete" ? enterResult(conv, deps) : next;
  }
  if (isQuestion || looksLikeQuestion(text)) return sideQuestion(conv, text, deps);
  const again = nextQuestion(conv);
  if (again === "complete") return enterResult(conv, deps);
  return { ...again, message: `Sorry, I didn't catch that. ${again.message.replace(/^(Got it\. |Great, [^.]*\. )/, "")}` };
}

/** Answers a question asked mid-discovery, then offers to go back to the current step. */
async function sideQuestion(conv: Conversation, text: string, deps: BotDeps): Promise<Reply> {
  const reply = await answer(conv, text, deps);
  conv.phase = "discovery";
  const back = backToStep(conv);
  return { message: `${reply.message}\n\n${back.text}`, cards: back.cards };
}

async function onFlowCard(conv: Conversation, cardId: string, deps: BotDeps): Promise<Reply> {
  let out: Reply | "complete";
  try {
    out = applyCard(conv, cardId);
  } catch (error) {
    if (error instanceof FlowError) throw new BadEvent(error.message);
    throw error;
  }
  if (cardId === "restart") return greet(conv, deps.config.companyName);
  if (out === "complete") return enterResult(conv, deps);
  return out;
}

export const HANDOFF_CARDS: Card[] = [
  { id: "book", label: "Book a call" },
  { id: "email_report", label: "Email me this report" },
  { id: "talk", label: "Talk to a human" },
];

async function enterResult(conv: Conversation, deps: BotDeps): Promise<Reply> {
  conv.phase = "result";
  conv.result = await buildResult(conv.profile, conv.skipped.length, deps.llm, deps.config);
  const note = conv.result.level.provisional ? " It's a rough estimate, since a few questions were skipped." : "";
  return {
    message: `Thanks! Here's your quick AI readiness snapshot.${note} What would you like to do next?`,
    result: conv.result,
    cards: HANDOFF_CARDS,
  };
}

async function onCard(conv: Conversation, cardId: string, deps: BotDeps): Promise<Reply> {
  switch (cardId) {
    case "summarize": {
      const reply = await answer(conv, "Summarize this article in about 30 seconds of reading: 3 short bullet points.", deps);
      // The summary's natural next step is the one the greeting offered.
      if (reply.cards && !reply.cards.some((c) => c.id === "start_discovery")) reply.cards.unshift(CARD.applyToMe);
      return reply;
    }
    case "ask:what_company":
      return answer(conv, `What does ${deps.config.companyName} do?`, deps);
    case "book":
    case "email_report":
    case "talk":
      return handoff(conv, cardId, deps);
    case "start_over":
      applyCard(conv, "restart");
      return greet(conv, deps.config.companyName);
    default:
      if (FLOW_CARDS.has(cardId) || FIELDS.some((f) => cardId.startsWith(`${f}:`))) return onFlowCard(conv, cardId, deps);
      throw new BadEvent("That option isn't available right now.");
  }
}

/** A grounded answer from the page knowledge and services. */
export async function answer(conv: Conversation, question: string, deps: BotDeps): Promise<Reply> {
  if (conv.phase === "greet") conv.phase = "help";
  const k = await loadKnowledge(deps.config, conv.pageType, conv.pageId);
  const history: ChatMessage[] = [...conv.history, { role: "user", content: question }];
  const messages = history.slice(-HISTORY_LIMIT).map((m) => (m.role === "user" ? { ...m, content: wrapVisitor(m.content) } : m));
  // The API needs the first message to be from the user.
  while (messages.length && messages[0].role !== "user") messages.shift();
  try {
    const text = await deps.llm.complete({
      system: buildQaSystemPrompt(k, conv.pageType, deps.config.companyName),
      messages,
      model: deps.config.chatModel,
      maxTokens: MAX_TOKENS,
      // The system prompt depends only on the page, so every visitor on it shares one cache entry.
      cache: true,
    });
    conv.history.push({ role: "user", content: question }, { role: "assistant", content: text });
    conv.qaCount += 1;
    return { message: text, cards: helpCards(conv, deps.config.companyName) };
  } catch {
    return { message: fallback(deps.config.companyName), cards: [CARD.talk] };
  }
}

function helpCards(conv: Conversation, company: string): Card[] {
  const cards: Card[] = [];
  if (conv.qaCount >= 2) cards.push(CARD.seeHow);
  cards.push(conv.pageType === "article" ? talkTo(company) : CARD.talk);
  return cards;
}
