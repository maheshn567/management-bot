// Request checks: CORS, size and shape. Same pattern as a Supabase Edge Function with an origin allowlist.
import type { ChatEvent, ChatRequest, PageType } from "./types.ts";

export const MAX_BODY_BYTES = 8192;
export const MAX_MESSAGE_CHARS = 2000;

const PAGE_ID = /^[a-z0-9-]{1,80}$/;
const CONV_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CARD_ID = /^[a-zA-Z_]{1,40}(:[a-z0-9_]{1,40})?$/;
const PAGE_TYPES: PageType[] = ["home", "article"];

export function corsHeaders(origin: string | null, allowed: string[]): Record<string, string> {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
    "Cache-Control": "no-store",
  };
  if (origin && allowed.includes(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

const str = (v: unknown, max: number): v is string => typeof v === "string" && v.length <= max;

/** Returns the parsed request, or an error message for a 400. */
export function parseChatRequest(body: unknown): ChatRequest | string {
  if (!body || typeof body !== "object") return "Send a JSON object.";
  const b = body as Record<string, unknown>;
  if (!str(b.pageId, 80) || !PAGE_ID.test(b.pageId)) return "pageId is invalid.";
  if (!PAGE_TYPES.includes(b.pageType as PageType)) return "pageType must be home or article.";
  if (b.conversationId !== undefined && (!str(b.conversationId, 36) || !CONV_ID.test(b.conversationId))) {
    return "conversationId is invalid.";
  }
  const event = parseEvent(b.event);
  if (typeof event === "string") return event;
  return { pageId: b.pageId, pageType: b.pageType as PageType, conversationId: b.conversationId as string | undefined, event };
}

function parseEvent(e: unknown): ChatEvent | string {
  if (!e || typeof e !== "object") return "event is missing.";
  const ev = e as Record<string, unknown>;
  switch (ev.type) {
    case "open":
      return { type: "open" };
    case "card":
      return str(ev.cardId, 81) && CARD_ID.test(ev.cardId) ? { type: "card", cardId: ev.cardId } : "cardId is invalid.";
    case "text":
      if (typeof ev.text !== "string") return "text is missing.";
      if (ev.text.length > MAX_MESSAGE_CHARS) return `Please keep messages under ${MAX_MESSAGE_CHARS} characters.`;
      return { type: "text", text: ev.text };
    case "contact":
      if (!str(ev.name, 200) || !str(ev.email, 320)) return "name and email are required.";
      if (ev.company !== undefined && !str(ev.company, 200)) return "company is invalid.";
      if (ev.timeline !== undefined && !str(ev.timeline, 40)) return "timeline is invalid.";
      return {
        type: "contact", name: ev.name, email: ev.email, consent: ev.consent === true,
        company: ev.company as string | undefined, timeline: ev.timeline as string | undefined,
      };
    default:
      return "event type is not supported.";
  }
}
