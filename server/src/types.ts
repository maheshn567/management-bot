// Shared types for the chat server. The widget keeps its own copy in demo/src/widget/api.ts.

export type PageType = "home" | "article";
export type Phase = "greet" | "help" | "discovery" | "result" | "handoff" | "end";
export type FieldId = "role" | "size" | "industry" | "aiUse" | "goal" | "blocker" | "approach";
export type Profile = Partial<Record<FieldId, string>>;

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
  phase: Phase;
  step: { current: number; total: number } | null;
  profile: Profile;
  result: Result | null;
  form: "contact" | null;
  done: boolean;
};

export type ChatEvent =
  | { type: "open" }
  | { type: "card"; cardId: string }
  | { type: "text"; text: string }
  | { type: "contact"; name: string; email: string; company?: string; timeline?: string; consent: boolean };

export type ChatRequest = { conversationId?: string; pageId: string; pageType: PageType; event: ChatEvent };

/** What a conversation step returns; the handler fills in conversationId, phase, profile and defaults. */
export type Reply = Partial<Omit<BotReply, "conversationId" | "phase" | "profile">> & { message: string };
