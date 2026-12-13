// The HTTP entry point: handler(req) → Response, the same shape as a Supabase Edge Function.
import type { Config } from "./config.ts";
import type { Llm } from "./llm.ts";
import { BadEvent, handleEvent } from "./bot.ts";
import { corsHeaders, MAX_BODY_BYTES, parseChatRequest } from "./guard.ts";
import { ConversationStore, RateLimiter } from "./store.ts";
import type { BotReply } from "./types.ts";

export type HandlerDeps = { config: Config; llm: Llm; now?: () => number };

const MINUTE = 60_000;
const DAY = 86_400_000;

export function createHandler({ config, llm, now = Date.now }: HandlerDeps): (req: Request) => Promise<Response> {
  const store = new ConversationStore();
  // Typed messages (which call the AI) get the spec's limit. Card taps call no AI, and a visitor taps
  // ~10 cards in under a minute in discovery, so all events share a looser limit. A per-IP limit
  // stops new conversations from resetting either one.
  const perConversationText = new RateLimiter([{ limit: 10, ms: MINUTE }, { limit: 100, ms: DAY }]);
  const perConversation = new RateLimiter([{ limit: 30, ms: MINUTE }, { limit: 300, ms: DAY }]);
  const perIp = new RateLimiter([{ limit: 60, ms: MINUTE }, { limit: 600, ms: DAY }]);

  return async (req) => {
    const origin = req.headers.get("origin");
    const cors = corsHeaders(origin, config.allowedOrigins);
    const json = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });

    if (new URL(req.url).pathname !== "/chat") return json({ error: "Not found." }, 404);
    if (origin && !config.allowedOrigins.includes(origin)) return json({ error: "This site isn't allowed to use the chat." }, 403);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

    if (Number(req.headers.get("content-length")) > MAX_BODY_BYTES) return json({ error: "The request is too large." }, 413);
    const raw = await req.text();
    if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) return json({ error: "The request is too large." }, 413);
    let body: unknown;
    try { body = JSON.parse(raw); } catch { return json({ error: "Send valid JSON." }, 400); }
    const parsed = parseChatRequest(body);
    if (typeof parsed === "string") return json({ error: parsed }, 400);

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const t = now();
    if (!perIp.check(ip, t)) return json({ error: "Too many messages. Please wait a minute." }, 429);

    let conv = store.get(parsed.conversationId, parsed.pageId);
    if (!conv) conv = store.create(parsed.pageId, parsed.pageType);
    const key = `${ip}:${conv.id}`;
    const limited = !perConversation.check(key, t) || (parsed.event.type === "text" && !perConversationText.check(key, t));
    if (limited) return json({ error: "Too many messages. Please wait a minute." }, 429);

    // A conversation we don't know (server restarted, other page) always starts with a greeting.
    const event = conv.isNew ? { type: "open" as const } : parsed.event;
    conv.isNew = false;

    try {
      const reply = await handleEvent(conv, event, { config, llm });
      const out: BotReply = {
        conversationId: conv.id, cards: [], allowFreeText: true, step: null, result: null, form: null, done: false,
        ...reply, phase: conv.phase, profile: conv.profile,
      };
      return json(out);
    } catch (error) {
      if (error instanceof BadEvent) return json({ error: error.message }, 400);
      console.error("[chat] unexpected error:", error instanceof Error ? error.message : "unknown");
      return json({ error: "Something went wrong. Please try again." }, 500);
    }
  };
}
