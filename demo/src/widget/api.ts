// Talks to the chat server. These types mirror server/src/types.ts.
export type PageType = "home" | "article";
export type Card = { id: string; label: string };
export type ServiceSuggestion = { key: string; title: string; description: string; reason: string };
export type Result = {
  level: { id: number; name: string; description: string; provisional: boolean };
  needs: string[];
  services: ServiceSuggestion[];
  fullAssessmentUrl: string;
};
export type BotReply = {
  conversationId: string;
  message: string;
  cards: Card[];
  allowFreeText: boolean;
  phase: string;
  step: { current: number; total: number } | null;
  profile: Record<string, string>;
  result: Result | null;
  form: "contact" | null;
  done: boolean;
};
export type ContactDetails = { name: string; email: string; company?: string; timeline?: string; consent: boolean };
export type ChatEvent =
  | { type: "open" }
  | { type: "card"; cardId: string }
  | { type: "text"; text: string }
  | ({ type: "contact" } & ContactDetails);

const CHAT_URL = (import.meta.env.VITE_CHAT_URL as string | undefined) ?? "http://localhost:8787";

export class ChatError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function sendEvent(req: { conversationId?: string; pageId: string; pageType: PageType; event: ChatEvent }): Promise<BotReply> {
  let res: Response;
  try {
    res = await fetch(`${CHAT_URL}/chat`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(req) });
  } catch {
    throw new ChatError("I can't reach the assistant right now. Please try again in a moment.", 0);
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ChatError(body.error ?? "Something went wrong. Please try again.", res.status);
  return body as BotReply;
}
