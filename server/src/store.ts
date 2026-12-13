// In-memory conversation store and rate limiter. Both become database tables later.
import type { ChatMessage } from "./llm.ts";
import type { FieldId, PageType, Phase, Profile, Result } from "./types.ts";

export type Conversation = {
  id: string;
  pageId: string;
  pageType: PageType;
  phase: Phase;
  profile: Profile;
  skipped: FieldId[];
  history: ChatMessage[];
  qaCount: number;
  turns: number;
  stepIndex: number;
  returnTo?: Phase;
  result?: Result;
  isNew: boolean;
};

export const MAX_TURNS = 40;

export class ConversationStore {
  #items = new Map<string, Conversation>();

  get(id: string | undefined, pageId: string): Conversation | undefined {
    if (!id) return undefined;
    const conv = this.#items.get(id);
    return conv && conv.pageId === pageId ? conv : undefined;
  }

  create(pageId: string, pageType: PageType): Conversation {
    const conv: Conversation = {
      id: crypto.randomUUID(), pageId, pageType, phase: "greet", profile: {}, skipped: [],
      history: [], qaCount: 0, turns: 0, stepIndex: 0, isNew: true,
    };
    this.#items.set(conv.id, conv);
    return conv;
  }
}

type Window = { limit: number; ms: number };

export class RateLimiter {
  #windows: Window[];
  #hits = new Map<string, number[]>();

  constructor(windows: Window[]) {
    this.#windows = windows;
  }

  /** Records a hit and returns false if any window is already full. */
  check(key: string, now: number): boolean {
    const longest = Math.max(...this.#windows.map((w) => w.ms));
    const hits = (this.#hits.get(key) ?? []).filter((t) => now - t < longest);
    const full = this.#windows.some((w) => hits.filter((t) => now - t < w.ms).length >= w.limit);
    if (!full) hits.push(now);
    this.#hits.set(key, hits);
    return !full;
  }
}
