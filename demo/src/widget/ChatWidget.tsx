// The embeddable receptionist widget: <ChatWidget pageId="..." pageType="article" />
import { Fragment, useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ChatError, sendEvent, type BotReply, type ChatEvent, type ContactDetails, type PageType, type Result } from "./api";
import { ContactForm } from "./ContactForm";
import { ResultCard } from "./ResultCard";
import { useVoice } from "./useVoice";

type Item = { from: "bot"; text: string; result?: Result | null } | { from: "user"; text: string };
type Props = { pageId: string; pageType: PageType; companyName: string };

const storageKey = (pageId: string) => `chat:${pageId}`;

export function ChatWidget({ pageId, pageType, companyName }: Props) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Item[]>([]);
  const [latest, setLatest] = useState<BotReply | null>(null);
  const [busy, setBusy] = useState(false);
  const [input, setInput] = useState("");
  const [formError, setFormError] = useState<string>();
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastBotRef = useRef<HTMLDivElement>(null);
  const voice = useVoice(useCallback((t: string) => setInput(t), []));

  const send = useCallback(async (event: ChatEvent, userText?: string) => {
    if (userText) setItems((prev) => [...prev, { from: "user", text: userText }]);
    setBusy(true);
    setFormError(undefined);
    try {
      const reply = await sendEvent({ conversationId: sessionStorage.getItem(storageKey(pageId)) ?? undefined, pageId, pageType, event });
      sessionStorage.setItem(storageKey(pageId), reply.conversationId);
      setItems((prev) => [...prev, { from: "bot", text: reply.message, result: reply.result }]);
      setLatest(reply);
    } catch (error) {
      const message = error instanceof ChatError ? error.message : "Something went wrong. Please try again.";
      if (event.type === "contact" && error instanceof ChatError && error.status === 400) setFormError(message);
      else setItems((prev) => [...prev, { from: "bot", text: message }]);
    } finally {
      setBusy(false);
    }
  }, [pageId, pageType]);

  // Greet (or offer to resume) the first time the panel opens on this page.
  useEffect(() => {
    if (open && items.length === 0 && !busy) void send({ type: "open" });
  }, [open, items.length, busy, send]);

  // Scroll to the newest message; a result card opens at its top so the level is visible first.
  useEffect(() => {
    const last = items.at(-1);
    if (last?.from === "bot" && last.result && lastBotRef.current && listRef.current) {
      listRef.current.scrollTo({ top: lastBotRef.current.offsetTop - listRef.current.offsetTop - 12, behavior: "smooth" });
      return;
    }
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [items, busy, latest]);

  useEffect(() => {
    if (open && !busy) inputRef.current?.focus();
  }, [open, busy]);

  const submitText = (e: FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    void send({ type: "text", text }, text);
  };

  const submitContact = (d: ContactDetails) => void send({ type: "contact", ...d });

  return (
    <>
      {open && (
        <section
          aria-label={`${companyName} assistant`}
          className="fixed bottom-24 right-4 z-50 flex h-[min(640px,calc(100vh-8rem))] w-[min(400px,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl border border-line bg-paper shadow-card"
        >
          <header className="flex items-center justify-between border-b border-line-soft bg-surface px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-flame" aria-hidden />
              <p className="font-semibold">{companyName} assistant</p>
            </div>
            <button onClick={() => setOpen(false)} className="rounded-lg p-1 text-muted hover:text-ink" aria-label="Close chat">
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden><path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
            </button>
          </header>

          {latest?.step && (
            <div className="border-b border-line-soft bg-surface px-4 pb-2.5 pt-1">
              <p className="text-xs text-label">Step {latest.step.current} of {latest.step.total}</p>
              <div className="mt-1 h-1.5 rounded-full bg-track">
                <div className="h-1.5 rounded-full bg-accent transition-all" style={{ width: `${(latest.step.current / latest.step.total) * 100}%` }} />
              </div>
            </div>
          )}

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
            {items.map((item, i) => item.from === "user" ? (
              <div key={i} className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-ink px-3.5 py-2 text-sm text-white">{item.text}</div>
            ) : (
              <div key={i} ref={i === items.length - 1 ? lastBotRef : undefined} className="max-w-[92%]">
                <div className="w-fit rounded-2xl rounded-bl-md border border-line-soft bg-surface px-3.5 py-2 text-sm">
                  <MessageText text={item.text} />
                </div>
                {item.result && <ResultCard result={item.result} companyName={companyName} />}
              </div>
            ))}
            {busy && <Typing />}
            {!busy && latest?.form === "contact" && <ContactForm onSubmit={submitContact} error={formError} busy={busy} companyName={companyName} />}
            {!busy && latest && latest.cards.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {latest.cards.map((card) => (
                  <button
                    key={card.id}
                    onClick={() => void send({ type: "card", cardId: card.id }, card.label)}
                    className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${card.id === "skip" ? "border-transparent text-muted hover:text-ink" : "border-line bg-surface hover:border-accent hover:text-accent"}`}
                  >
                    {card.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form onSubmit={submitText} className="flex items-center gap-2 border-t border-line-soft bg-surface px-3 py-3">
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={2000}
              disabled={busy || latest?.allowFreeText === false}
              placeholder={voice.listening ? "Listening…" : latest?.allowFreeText === false ? "Use the options above" : "Type your question or answer…"}
              aria-label="Message"
              className="min-w-0 flex-1 rounded-xl border border-line bg-paper px-3 py-2 text-sm focus:border-accent focus:outline-none disabled:opacity-60"
            />
            {voice.supported && (
              <button
                type="button"
                onClick={voice.toggle}
                disabled={busy || latest?.allowFreeText === false}
                aria-label={voice.listening ? "Stop listening" : "Speak your message"}
                aria-pressed={voice.listening}
                className={`rounded-xl border p-2 ${voice.listening ? "border-accent bg-accent text-white" : "border-line text-muted hover:text-ink"} disabled:opacity-60`}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden><rect x="9" y="3" width="6" height="11" rx="3" stroke="currentColor" strokeWidth="2" /><path d="M5 11a7 7 0 0014 0M12 18v3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
              </button>
            )}
            <button type="submit" disabled={busy || !input.trim()} aria-label="Send" className="rounded-xl bg-flame p-2 text-white disabled:opacity-50">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden><path d="M4 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          </form>
        </section>
      )}

      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "Close chat assistant" : "Open chat assistant"}
        aria-expanded={open}
        className="fixed bottom-5 right-4 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-flame text-white shadow-card transition-transform hover:scale-105"
      >
        {open ? (
          <svg width="22" height="22" viewBox="0 0 20 20" fill="none" aria-hidden><path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        ) : (
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden><path d="M4 5h16v11H9l-5 4V5z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
        )}
      </button>
    </>
  );
}

function Typing() {
  return (
    <div className="flex w-fit gap-1 rounded-2xl rounded-bl-md border border-line-soft bg-surface px-3.5 py-3" aria-label="Assistant is typing">
      {[0, 150, 300].map((d) => <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-label" style={{ animationDelay: `${d}ms` }} />)}
    </div>
  );
}

/** Renders bot text: paragraphs, "- " bullets, **bold** and clickable links. */
function MessageText({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let bullets: string[] = [];
  const flush = () => {
    if (bullets.length) blocks.push(<ul key={blocks.length} className="my-1 list-disc space-y-0.5 pl-5">{bullets.map((b, i) => <li key={i}>{inline(b)}</li>)}</ul>);
    bullets = [];
  };
  for (const line of text.split("\n")) {
    const m = line.match(/^\s*(?:[-•*]|\d+\.)\s+(.*)/);
    if (m) { bullets.push(m[1]); continue; }
    flush();
    if (line.trim()) blocks.push(<p key={blocks.length} className="my-1 first:mt-0 last:mb-0">{inline(line)}</p>);
  }
  flush();
  return <>{blocks}</>;
}

function inline(text: string): ReactNode {
  return text.split(/(\*\*[^*]+\*\*|https?:\/\/[^\s)]+)/g).map((part, i) => {
    if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (/^https?:\/\//.test(part)) {
      const url = part.replace(/[.,;:!?]+$/, "");
      return <Fragment key={i}><a href={url} target="_blank" rel="noreferrer" className="font-semibold text-accent underline">{url}</a>{part.slice(url.length)}</Fragment>;
    }
    return <Fragment key={i}>{part}</Fragment>;
  });
}
