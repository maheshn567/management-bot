# Design brief: website receptionist chatbot

This is the context for designing the UI and UX of the chatbot widget. The working prototype is in `demo/src/widget/`. Run it with `./start.sh` (see `README.md`).

## What it is
A chat widget embedded on a company website. It acts like a **receptionist**, not a plain Q&A box:
1. **Greets** the visitor first, and adapts to the page they're on.
2. **Helps** with the page (for example, summarising or explaining an article).
3. Runs a short **discovery**: 7 questions answered by tapping cards, typing or speaking.
4. Shows a **result**: an estimated AI-readiness level (1–5), what the visitor needs, and 2–3 matching services.
5. **Hands off** to the team: book a call, email the report, or talk to a human (a short form with consent).

## Who uses it
- People arriving from LinkedIn posts onto an **article page**. They came to read and must not feel pushed into a sales form.
- **Homepage** visitors: business leaders (founders, CTOs, ops, support, HR leads) curious about AI.
- Many are on **mobile**.

## Goals for the design
- It should feel like a helpful receptionist: warm, quick, never pushy.
- Answering should be effortless: **one tap** should be enough, with typing or voice always available.
- Make progress visible during discovery, and let visitors skip, pause or leave at any point.
- The **result** should be the "wow" moment: worth screenshotting and sharing.
- Ask for contact details only after the visitor has seen value, with clear consent.

## Screens and states to design
| # | Screen / state | Notes |
|---|---|---|
| 1 | **Launcher** (closed) | A floating button, bottom right. Could show a small "Hi 👋" prompt after a delay (not built yet). |
| 2 | **Greeting**, article page | Message + 3 cards: "Summarize this in 30 seconds", "How does this apply to my company?", "Talk to <company>". |
| 3 | **Greeting**, homepage | Message + 3 cards: "What does <company> do?", "Check my AI readiness", "Talk to someone". |
| 4 | **Answer** (Q&A) | Bot text with short bullets and links; follow-up cards underneath. |
| 5 | **Typing / loading** | Real AI replies take 2–6 seconds; card taps are instant. |
| 6 | **Discovery question** | "Step n of 7" progress bar, the question, 4–8 answer cards, a quieter **Skip**, a text box and mic. |
| 7 | **Typed answer filled several questions** | The progress bar jumps ahead (e.g. step 2 → 5). Show it was understood. |
| 8 | **Side question mid-discovery** | Answer, then "Back to where we were? (Step n of 7)" with Continue / Not now. |
| 9 | **After 3 skips** | An extra card: "Show my result now". |
| 10 | **Result card** | Level badge (n of 5) with a name and one-line description, a 5-segment meter, 3 "What you need" bullets, 2–3 service cards (title, why it fits, description), and a link to a full assessment. A "rough estimate" note when questions were skipped. |
| 11 | **Hand-off choices** | Book a call · Email me this report · Talk to a human. |
| 12 | **Contact form** | Name, work email, company (optional), timeline (optional), a consent checkbox, Send. Inline errors. |
| 13 | **Thank you / done** | Thanks with the first name, and a "Start over" card. Text input disabled. |
| 14 | **Welcome back** | After a page reload mid-discovery: "Pick up where you left off? (Step n of 7)". |
| 15 | **Errors** | Can't reach the server · sending too fast (wait a minute) · the AI couldn't answer (offer "Talk to someone"). |
| 16 | **Voice** | The mic is listening, and the words appear in the input before sending. Hidden on browsers without speech support. |

## The 7 discovery questions
| Question | Answer cards |
|---|---|
| What best describes your role? | CEO / Founder · CIO / CTO / IT · COO / Operations · Sales / Marketing · Customer support · HR / Learning · Other |
| How many people work at your company? | Under 100 · 100–249 · 250–999 · 1,000+ |
| Which industry are you in? | Software / SaaS · IT services / MSP · Financial services · Healthcare · Manufacturing · Retail / e-commerce · Other |
| How is your company using AI today? | Not yet · Experimenting · A few use cases live · Used across teams |
| What would you most like AI to help with? | 8 goals (answer customers faster, train my team, automate repetitive work, …) |
| What's the biggest thing holding you back? | No in-house AI skills · Data not ready · Not sure where AI helps · Security / compliance · Budget · Nothing major |
| How would you prefer to get this done? | Expert advice & a plan · Add engineers · Have someone run it · A platform we run ourselves · Under our own brand · Not sure yet |

## Constraints
- **Widget size:** about 400 × 640 px on desktop. Full-width or a bottom sheet on mobile (not built yet; please design it).
- **Accessibility:** keyboard reachable, visible focus, screen-reader labels, enough contrast, motion kept subtle.
- **Brand:** colours come from CSS variables (`--c-paper`, `--c-ink`, `--c-accent`, `--c-line`, `--gradient-button`, …) in `demo/src/index.css`. The repo ships a neutral palette, and the real brand palette is applied locally. Design with tokens, not fixed colours.
- **Stack:** React 18 + Tailwind 3, no component library. Cards are simple buttons.
- **Content is data:** messages, cards and results come from the server as JSON (see `demo/src/widget/api.ts`, type `BotReply`). The design should handle long and short text, 2–8 cards, and 1–3 services.

## Open design questions
- Should answered cards stay visible (as now) or collapse into a compact summary of the answers?
- Should the result be a separate full-panel view rather than a card in the chat?
- Should the launcher have a proactive teaser on article pages, and after how long?
- How should a visitor go back and change an answer?
- Should the "readiness level" be shareable (an image or link)?

## Files to look at
- `demo/src/widget/ChatWidget.tsx`: panel, messages, cards, progress, input, mic.
- `demo/src/widget/ResultCard.tsx`: the result.
- `demo/src/widget/ContactForm.tsx`: the hand-off form.
- `demo/src/pages/`: the two demo pages the widget sits on.
- `server/src/flow.ts`, `server/src/questions.ts`: the conversation flow and question copy.
